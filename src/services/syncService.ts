import { doc, collection, onSnapshot, setDoc, updateDoc, Firestore, getDocs, deleteDoc, getDoc, getDocFromServer, addDoc, query, orderBy, limit, where, writeBatch } from 'firebase/firestore';
import { app, db, auth } from '../firebase';
import { getBatterySaverMode } from '../utils/batterySaverUtils';
import {
  getOfflineModeEnabled,
  setOfflineModeEnabled,
  getPendingSyncQueue,
  savePendingSyncQueue,
  enqueuePendingSyncItem,
  removeSyncedItemsFromQueue,
  markFailedSyncItems,
  recordLocalQuizProgress,
  getOfflineSyncMeta,
  saveOfflineSyncMeta,
  getOfflineSyncState,
  buildPendingDedupeKey,
  OFFLINE_MODE_STORAGE_KEY,
  OfflineSyncState,
  PendingSyncItem,
  resolveAutoQueueDecision,
} from '../utils/offlineModeUtils';
import {
  chunkItems,
  computeBulkJitterMs,
  readAllClientProgressFromIndexedDb,
  selectReadyPendingItems,
} from '../utils/offlineOutbox';
import {
  enqueueResponseForBackgroundSync,
  resolveBackgroundSyncItems,
  triggerBackgroundResponseSync,
  registerReconcileCallback,
} from './serviceWorkerManager';
import firebaseConfig from '../../firebase-applet-config.json';
import { GameState, UserResponse, FirebaseConfig, UserInfo, PingInfo, PingQuality, LatencyHistoryPoint, LatencyStats, EmergencyPoll, EmergencyPollHistoryItem, ActivityLogType, ActivityLogCategory, QrHistoryItem, QrScanEvent, HourlyScanDataPoint, QrScanTrendMetrics, ContestantPrediction, ChampionVote, LeaderboardSummaryDoc } from '../types';
import { INITIAL_QUESTION_BANK } from '../data/questionBank';
import {
  isStateValueEqual,
  checkAndFilterSpamText,
  calculateLatencyStatsFromHistory,
  generateSeedScanEventsData,
  computeHourlyScanDataFromEvents,
  computePollHistoryItemData,
  calculateTeamScoresFromData,
} from './syncAnalyticsHelpers';
import { getSecureRandomId, getSecureRandomInt, secureShuffle } from '../utils/cryptoUtils';
export { isStateValueEqual };
import {
  buildChampionVoteFallbackDocPath,
  buildPredictionFallbackDocPath,
  buildStructuredFirestoreErrorContext,
  CHAMPION_VOTE_FALLBACK_SEGMENTS,
  CONTESTANT_PREDICTION_FALLBACK_SEGMENTS,
  decideFirestoreFallbackAction,
  FirestoreOperationType,
  isOfflineOrTransientNetworkError,
  isPermissionDeniedError,
} from '../utils/firestoreFallbackUtils';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo: auth?.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const STORAGE_KEY_FIREBASE_CONFIG = 'BTI2026_FIREBASE_CONFIG';
const STORAGE_KEY_GAME_STATE = 'BTI2026_GAME_STATE';
const STORAGE_KEY_RESPONSES = 'BTI2026_RESPONSES';
const STORAGE_KEY_PRESENCE = 'BTI2026_PRESENCE';
const STORAGE_KEY_QR_SCAN_EVENTS = 'BTI2026_QR_SCAN_EVENTS';
const STORAGE_KEY_LOCAL_AUDIT_LOGS = 'BTI2026_LOCAL_AUDIT_LOGS';
const STORAGE_KEY_PREDICTIONS = 'BTI2026_CONTESTANT_PREDICTIONS';
const STORAGE_KEY_CHAMPION_VOTES = 'BTI2026_CHAMPION_VOTES';

export type FirestoreAdminSyncPhase = 'IDLE' | 'QUEUED' | 'SYNCING' | 'SYNCED' | 'ERROR';

export interface FirestoreAdminSyncStatus {
  phase: FirestoreAdminSyncPhase;
  actionKey: string | null;
  actionLabel: string | null;
  pendingCount: number;
  startedAt: number | null;
  lastSyncedAt: number | null;
  lastLatencyMs: number | null;
  errorMessage: string | null;
  isFirestoreConnected: boolean;
}

export interface AdminSyncActionMeta {
  actionKey?: string;
  actionLabel?: string;
}

export const DEFAULT_GAME_STATE: GameState = {
  active_module: 'GAME',
  lucky_draw: {
    status: 'IDLE',
    winner: null
  },
  lucky_draw_music_muted: false,
  lucky_draw_auto_stop_on_music_end: false,
  audience_light_show: null,
  grand_finale: null,
  event_schedule: {
    enabled: false,
    status: 'IN_PROGRESS',
    scheduled_start_time: Date.now() + 3600000,
    auto_start_on_time: false,
    title: 'Beyond The Internet 2027',
    location: 'Hội trường Trực tiếp & Trực tuyến BTI',
    briefing_note: 'Chào mừng các bạn khán giả! Vui lòng ổn định chỗ ngồi, kiểm tra kết nối mạng và sẵn sàng thi đấu.',
    concluding_message: 'Cảm ơn toàn thể quý thầy cô và các bạn khán giả đã tham gia và cổ vũ nhiệt tình cho Beyond The Internet 2027!',
    allow_early_registration: true
  },
  audience_survey: {
    enabled: false,
    form_url: 'https://docs.google.com/forms/d/e/1FAIpQLSc_ExampleFormKey/viewform',
    sample_rate: 10,
    title: 'Khảo Sát Khán Giả BTI 2027',
    description: 'Bạn là 1 trong 10% khán giả đại diện được chọn ngẫu nhiên tham gia khảo sát nhanh nhận quà tri ân từ Ban Tổ Chức!',
    gift_note: 'Hoàn tất khảo sát để nhận phần quà lưu niệm tại bàn Lễ tân.',
    auto_show_on_summary: true,
    force_active: false,
    allow_embedded_view: true,
    target_seed: 'BTI2027_FINALE_SURVEY'
  },
  round_name: INITIAL_QUESTION_BANK[0].round_name,
  round_type: INITIAL_QUESTION_BANK[0].round_type,
  question_id: INITIAL_QUESTION_BANK[0].id,
  question_text: INITIAL_QUESTION_BANK[0].question_text,
  category: INITIAL_QUESTION_BANK[0].category,
  options: INITIAL_QUESTION_BANK[0].options,
  eliminated_options: [],
  time_limit: INITIAL_QUESTION_BANK[0].time_limit,
  status: 'STANDBY',
  correct_key: '',
  explanation: INITIAL_QUESTION_BANK[0].explanation,
  server_start_time: 0,
  last_updated: Date.now(),
  projectorTheme: 'cyber_blue',
  qr_color_palette: 'purple_gold',
  qr_code_size: 280,
  qr_transparent_bg: false,
  projector_dimmed: false,
  projector_scale: 1.0,
  projector_layout_mode: 'FLUID',
  projector_safe_margin: 0,
  vcnv_clues: [false, false, false, false],
  vcnv_keyword: '',
  vcnv_status: 'IDLE',
  vcnv_summary_active: false,
  vcnv_risk_status: 'IDLE',
  vcnv_risk_question: 'Gợi ý Ô Mạo Hiểm: Kỹ thuật sử dụng trí tuệ nhân tạo (AI / Deep Learning) để tổng hợp hoặc giả mạo hình ảnh, âm thanh, video khuôn mặt và giọng nói của người thật với độ chân thực cực cao.',
  vcnv_risk_answer: 'DEEPFAKE',
  vcnv_risk_start_time: 0,
  vcnv_risk_claimed_by: null,
  show_qr: false,
  is_timer_paused: false,
  paused_remaining_seconds: 0,
  lobby_locked: false,
  power_save_presentation: false,
  power_save_auto_triggered: false,
  power_save_refresh_rate_ms: 1000,

  teams: [
    { id: 'team_alpha', name: 'Thí sinh Alpha', color: '#3b82f6' },
    { id: 'team_beta', name: 'Thí sinh Beta', color: '#ef4444' },
    { id: 'team_gamma', name: 'Thí sinh Gamma', color: '#22c55e' }
  ],

  qr_scan_count: 0,
  last_scan_at: 0,
  qr_history: [],
  announcer_overlay: null,
  emergency_poll: null,
  emergency_poll_history: [],
  featured_qa_question: null,
  qa_settings: {
    is_open: true,
    allow_anonymous: true,
    max_chars: 250,
    slow_mode_sec: 15
  },
  question_likes: {},
  question_likes_uids: {},
  champion_vote_open: true,
  champion_contestant_id: '',
  confidence_staking_open: true,
  confidence_staking_cutoff_notice: ''
};

export interface StateDiffResult {
  hasChanges: boolean;
  changedKeys: (keyof GameState)[];
  deltas: Partial<GameState>;
  previousState: GameState;
  nextState: GameState;
}

export type StateListener = (
  state: GameState,
  changedKeys?: (keyof GameState)[],
  deltas?: Partial<GameState>
) => void;

export type StateDeltaListener = (
  deltas: Partial<GameState>,
  changedKeys: (keyof GameState)[],
  fullState: GameState
) => void;

type ResponseListener = (responses: Record<string, UserResponse>) => void;
type AllResponsesListener = (allResponses: Record<string, Record<string, UserResponse>>) => void;
type PresenceListener = (count: number, users: Record<string, { online: boolean; last_active: number; name?: string; mssv?: string }>) => void;

// Pure helpers (isStateValueEqual, checkAndFilterSpamText, etc.) are imported from ./syncAnalyticsHelpers

class RealtimeSyncService {
  private firebaseApp: any = null;
  private db: Firestore | null = null;
  private broadcastChannel: BroadcastChannel | null = null;
  private isFirebaseConnected: boolean = false;
  private isSyncingPendingQueue: boolean = false;
  private batterySaverInterval: any = null;
  private spamCounters: Record<string, number> = {};
  private currentConfig: FirebaseConfig | null = null;
  private connectionListeners: Set<(connected: boolean) => void> = new Set();
  private clientRole: 'AUDIENCE' | 'ADMIN' | 'PROJECTOR' = 'AUDIENCE';
  private audienceUid: string | null = null;
  private fullLeaderboardSyncCount: number = 0;
  private bootConnectionVerified: boolean = false;
  private pendingLocalSaveKinds: Set<'state' | 'responses' | 'predictions' | 'champion_votes' | 'presence' | 'scan_events' | 'audit_logs'> = new Set();
  private localSaveTimer: ReturnType<typeof setTimeout> | null = null;

  private shouldSyncFullCollections(): boolean {
    if (this.clientRole !== 'AUDIENCE') return true;
    return this.fullLeaderboardSyncCount > 0;
  }

  public setClientRole(role: 'AUDIENCE' | 'ADMIN' | 'PROJECTOR') {
    if (this.clientRole !== role) {
      this.clientRole = role;
      if (this.db) {
        this.attachFirebaseListeners();
      }
    }
  }

  public setAudienceUserId(uid: string | null) {
    const normalized = uid ? String(uid) : null;
    if (this.audienceUid !== normalized) {
      this.audienceUid = normalized;
      if (this.db && this.clientRole === 'AUDIENCE' && !this.shouldSyncFullCollections()) {
        this.attachFirebaseListeners();
      }
    }
  }

  public acquireFullLeaderboardSync(): () => void {
    const wasFull = this.shouldSyncFullCollections();
    this.fullLeaderboardSyncCount += 1;
    if (this.db && !wasFull && this.shouldSyncFullCollections()) {
      this.attachFirebaseListeners();
    }
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.fullLeaderboardSyncCount = Math.max(0, this.fullLeaderboardSyncCount - 1);
      if (this.db && this.clientRole === 'AUDIENCE' && !this.shouldSyncFullCollections()) {
        this.attachFirebaseListeners();
      }
    };
  }

  public getClientRole(): 'AUDIENCE' | 'ADMIN' | 'PROJECTOR' {
    return this.clientRole;
  }

  private stateListeners: Set<StateListener> = new Set();
  private stateDeltaListeners: Set<StateDeltaListener> = new Set();
  private responseListeners: Set<ResponseListener> = new Set();
  private allResponsesListeners: Set<AllResponsesListener> = new Set();
  private presenceListeners: Set<PresenceListener> = new Set();
  private pingListeners: Set<(info: PingInfo) => void> = new Set();
  private latencyHistoryListeners: Set<(history: LatencyHistoryPoint[], stats: LatencyStats) => void> = new Set();
  private latencyHistory: LatencyHistoryPoint[] = [];
  private globalNotificationListeners: Set<(notif: any) => void> = new Set();
  private globalNotificationRecallListeners: Set<() => void> = new Set();
  private adminAlertListeners = new Set<(msg: string) => void>();
  private scanEventsListeners: Set<(events: QrScanEvent[], hourlyData: HourlyScanDataPoint[], metrics: QrScanTrendMetrics) => void> = new Set();
  private auditLogListeners: Set<(logs: any[]) => void> = new Set();
  private predictionListeners: Set<(predictions: Record<string, Record<string, ContestantPrediction>>) => void> = new Set();
  private championVoteListeners: Set<(votes: Record<string, ChampionVote>) => void> = new Set();
  private leaderboardSummaryListeners: Set<(summary: LeaderboardSummaryDoc | null) => void> = new Set();
  private questionSyncListeners: Set<(isSyncing: boolean) => void> = new Set();
  private isSyncingQuestion: boolean = false;
  private questionSyncTimeout: any = null;
  private adminSyncListeners: Set<(status: FirestoreAdminSyncStatus) => void> = new Set();
  private adminSyncStatus: FirestoreAdminSyncStatus = {
    phase: 'IDLE',
    actionKey: null,
    actionLabel: null,
    pendingCount: 0,
    startedAt: null,
    lastSyncedAt: null,
    lastLatencyMs: null,
    errorMessage: null,
    isFirestoreConnected: false,
  };
  private adminSyncResetTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingAdminActionMeta: { actionKey: string; actionLabel: string } | null = null;
  private activeFirestoreWrites: number = 0;

  private cachedGameState: GameState = DEFAULT_GAME_STATE;
  private cachedResponses: Record<string, Record<string, UserResponse>> = {};
  private cachedPredictions: Record<string, Record<string, ContestantPrediction>> = {};
  private cachedChampionVotes: Record<string, ChampionVote> = {};
  private cachedLeaderboardSummary: LeaderboardSummaryDoc | null = null;
  private cachedPresence: Record<string, { online: boolean; last_active: number; name?: string; mssv?: string }> = {};
  private cachedScanEvents: QrScanEvent[] = [];
  private cachedAuditLogs: any[] = [];
  private currentPingInfo: PingInfo = {
    latencyMs: null,
    quality: 'offline',
    lastChecked: 0
  };
  private serverTimeOffset: number = 0;
  
  private updateGameStateTimeout: any = null;
  private pendingGameStateDelta: Partial<GameState> = {};
  private gameStateUpdatePromise: Promise<void> | null = null;
  private gameStateUpdateResolve: (() => void) | null = null;
  private unsubscribes: (() => void)[] = [];
  private unsubChampionVotes: (() => void) | null = null;
  private unsubPredictions: (() => void) | null = null;
  private championVotesUseFallback: boolean = false;
  private predictionsUseFallback: boolean = false;
  private pingSchedulerTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectFlushTimer: ReturnType<typeof setTimeout> | null = null;

  public getSynchronizedNow(): number {
    return Date.now() + this.serverTimeOffset;
  }

  public updateServerOffset(serverOrHostTimestamp?: number) {
    // Disabled intentionally to prevent extreme time jumps when loading cached or old states.
    // Relying on native device time is safer for the admin dashboard.
    return;
  }

  constructor() {
    // Seed initial historical latency points for last 5 minutes (300 seconds)
    this.initLatencyHistorySeed();
    if (typeof window !== 'undefined') {
      window.addEventListener('bti_battery_saver_changed', (e: any) => {
        const enabled = e.detail?.enabled;
        this.logActivity('SYSTEM_EVENT', 'Battery Saver', `Chế độ siêu tiết kiệm pin: ${enabled ? 'BẬT' : 'TẮT'}`);
        if (this.db) {
          this.attachFirebaseListeners(); // Reattach with new mode
        }
      });
    }
    // Setup connection monitoring for online/offline events
    if (typeof window !== 'undefined') {
      registerReconcileCallback(() => this.syncPendingOfflineProgress(false));
      window.addEventListener('online', () => {
        if (!this.isFirebaseConnected) {
          this.initializeFirebase();
        }
        this.notifyConnectionChange();
        triggerBackgroundResponseSync().catch(() => {});
        const jitterDelay = computeBulkJitterMs(150, 1200);
        if (this.reconnectFlushTimer) clearTimeout(this.reconnectFlushTimer);
        this.reconnectFlushTimer = setTimeout(() => {
          this.reconnectFlushTimer = null;
          this.measurePing().then(() => {
            this.syncPendingOfflineProgress(false).catch(() => {});
          });
        }, jitterDelay);
      });
      window.addEventListener('offline', () => {
        this.setFirebaseConnected(false);
        this.currentPingInfo = {
          latencyMs: null,
          quality: 'offline',
          lastChecked: Date.now()
        };
        this.notifyPingListeners();
      });
      window.addEventListener('focus', () => {
        if ((typeof navigator === 'undefined' || navigator.onLine) && Date.now() - this.currentPingInfo.lastChecked > 8000) {
          this.measurePing();
        }
      });
      window.addEventListener('storage', (e: StorageEvent) => {
        if (e.key === OFFLINE_MODE_STORAGE_KEY) {
          const nextOffline = e.newValue === 'true';
          this.applyOfflineModeSideEffects(nextOffline).catch(() => {});
        }
      });
    }

    // Setup BroadcastChannel for cross-tab realtime sync
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        this.broadcastChannel = new BroadcastChannel('bti2026_sync_channel');
        this.broadcastChannel.onmessage = (event) => {
          const { type, payload } = event.data || {};
          if (type === 'GAME_STATE_UPDATE') {
            if (payload) {
              this.applyIncrementalGameStateUpdate(payload, {
                notifyListeners: true,
                persistLocal: false,
                postBroadcast: false,
                syncPulse: true,
                source: 'broadcast'
              });
            }
          } else if (type === 'RESPONSE_ADDED') {
            const { questionId, uid, response } = payload;
            this.cachedResponses = {
              ...this.cachedResponses,
              [questionId]: {
                ...(this.cachedResponses[questionId] || {}),
                [uid]: response
              }
            };
            this.saveLocalResponses();
            this.notifyResponseListeners();
          } else if (type === 'CONTESTANT_PREDICTION') {
            const pred = payload as ContestantPrediction;
            if (pred && pred.questionId && pred.uid) {
              if (!this.cachedPredictions[pred.questionId]) {
                this.cachedPredictions[pred.questionId] = {};
              }
              this.cachedPredictions[pred.questionId][pred.uid] = pred;
              this.saveLocalPredictions();
              this.notifyPredictionListeners();
            }
          } else if (type === 'CHAMPION_VOTE') {
            const vote = payload as ChampionVote;
            if (vote && vote.uid) {
              this.cachedChampionVotes[vote.uid] = vote;
              this.saveLocalChampionVotes();
              this.notifyChampionVoteListeners();
            }
          } else if (type === 'RESPONSES_CLEARED') {
            const { questionId } = payload;
            if (questionId) {
              delete this.cachedResponses[questionId];
            } else {
              this.cachedResponses = {};
            }
            this.saveLocalResponses();
            this.notifyResponseListeners();
          } else if (type === 'PRESENCE_PING') {
            const { uid, info } = payload;
            this.cachedPresence[uid] = {
              online: true,
              last_active: Date.now(),
              name: info?.name,
              mssv: info?.mssv
            };
            this.saveLocalPresence();
            this.notifyPresenceListeners();
          } else if (type === 'QUESTION_LIKES_UPDATED') {
            const { likes, likesUids } = payload || {};
            if (likes && likesUids) {
              this.applyIncrementalGameStateUpdate({
                question_likes: likes,
                question_likes_uids: likesUids
              }, {
                notifyListeners: true,
                persistLocal: true,
                postBroadcast: false,
                syncPulse: false,
                source: 'broadcast'
              });
            }
          } else if (type === 'ADMIN_ALERT') {
            this.adminAlertListeners.forEach(cb => cb(payload));
          } else if (type === 'GLOBAL_NOTIFICATION') {
            if (payload) {
              this.globalNotificationListeners.forEach(listener => {
                try { listener(payload); } catch (e) {}
              });
            }
          } else if (type === 'CLEAR_GLOBAL_NOTIFICATIONS') {
            this.globalNotificationRecallListeners.forEach(listener => {
              try { listener(); } catch (e) {}
            });
          } else if (type === 'QR_SCAN_EVENT_ADDED') {
            if (payload) {
              const existingIdx = this.cachedScanEvents.findIndex(e => e.id === payload.id);
              if (existingIdx === -1) {
                this.cachedScanEvents = [...this.cachedScanEvents, payload];
                this.saveLocalScanEvents();
                this.notifyScanEventListeners();
              }
            }
          } else if (type === 'QR_SCAN_EVENTS_CLEARED') {
            this.cachedScanEvents = [];
            this.saveLocalScanEvents();
            this.notifyScanEventListeners();
          }
        };
      } catch (e) {
        console.warn('BroadcastChannel not available', e);
      }
    }

    // Load initial local data & migrate any legacy offline queue
    this.loadLocalData();
    getPendingSyncQueue();
    const initialMeta = getOfflineSyncMeta();
    if (initialMeta.isSyncing) {
      saveOfflineSyncMeta({ ...initialMeta, isSyncing: false });
    }

    // Always connect to Firebase when available; Offline Mode acts as local backup when network drops
    if (!this.loadStoredFirebaseConfig()) {
      this.initializeFirebase();
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', () => this.flushLocalSaves());
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.flushLocalSaves();
        }
      });
    }

    // Setup local presence heartbeat cleaner
    const presenceCleanerTimer = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        this.cleanStalePresence();
      }
    }, 10000);
    if (typeof (presenceCleanerTimer as any).unref === 'function') {
      (presenceCleanerTimer as any).unref();
    }

    // Periodic jittered ping measurement (8s–14s when tab is active) via lightweight /api/health
    this.scheduleNextPing();
  }

  private scheduleNextPing() {
    if (this.pingSchedulerTimer) {
      clearTimeout(this.pingSchedulerTimer);
    }
    const delayMs = computeBulkJitterMs(8000, 14000);
    this.pingSchedulerTimer = setTimeout(() => {
      this.pingSchedulerTimer = null;
      if (typeof document !== 'undefined' && !document.hidden && this.getIsFirebaseConnected()) {
        this.measurePing().finally(() => this.scheduleNextPing());
      } else {
        this.scheduleNextPing();
      }
    }, delayMs);
    if (typeof (this.pingSchedulerTimer as any)?.unref === 'function') {
      (this.pingSchedulerTimer as any).unref();
    }
  }

  private initLatencyHistorySeed() {
    const now = Date.now();
    const windowMs = 5 * 60 * 1000; // 5 minutes
    const stepMs = 10 * 1000; // every 10s = 30 points
    const points: LatencyHistoryPoint[] = [];

    // Realistic baseline latency around 38-68ms with minor jitter
    for (let t = now - windowMs; t <= now - stepMs; t += stepMs) {
      const noise = Math.floor(Math.sin(t / 25000) * 12 + Math.cos(t / 15000) * 8 + (getSecureRandomInt(0, 6) - 3));
      const lat = Math.max(28, 48 + noise);
      const timeDate = new Date(t);
      const timeFormatted = timeDate.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      points.push({
        timestamp: t,
        timeFormatted,
        latencyMs: lat,
        displayLatency: lat,
        quality: lat < 100 ? 'excellent' : lat < 250 ? 'good' : lat < 500 ? 'fair' : 'poor',
        status: 'ONLINE'
      });
    }
    this.latencyHistory = points;
  }

  private loadLocalData() {
    if (typeof window === 'undefined') return;
    try {
      const savedState = localStorage.getItem(STORAGE_KEY_GAME_STATE);
      if (savedState) {
        this.cachedGameState = { ...DEFAULT_GAME_STATE, ...JSON.parse(savedState) };
      }
      const savedResponses = localStorage.getItem(STORAGE_KEY_RESPONSES);
      if (savedResponses) {
        this.cachedResponses = JSON.parse(savedResponses);
      }
      const savedPredictions = localStorage.getItem(STORAGE_KEY_PREDICTIONS);
      if (savedPredictions) {
        this.cachedPredictions = JSON.parse(savedPredictions);
      }
      const savedChampionVotes = localStorage.getItem(STORAGE_KEY_CHAMPION_VOTES);
      if (savedChampionVotes) {
        this.cachedChampionVotes = JSON.parse(savedChampionVotes);
      }
      const savedPresence = localStorage.getItem(STORAGE_KEY_PRESENCE);
      if (savedPresence) {
        this.cachedPresence = JSON.parse(savedPresence);
      }
      const savedScanEvents = localStorage.getItem(STORAGE_KEY_QR_SCAN_EVENTS);
      if (savedScanEvents) {
        this.cachedScanEvents = JSON.parse(savedScanEvents);
      } else {
        // Initialize with default historical scan points matching qr_scan_count or default baseline
        const initialCount = Number(this.cachedGameState.qr_scan_count) || 0;
        if (initialCount > 0) {
          this.cachedScanEvents = this.generateSeedScanEvents(initialCount);
          this.saveLocalScanEvents();
        }
      }
      const savedAuditLogs = localStorage.getItem(STORAGE_KEY_LOCAL_AUDIT_LOGS);
      if (savedAuditLogs) {
        this.cachedAuditLogs = JSON.parse(savedAuditLogs);
      }
    } catch (e) {
      console.warn('Error loading localStorage sync state', e);
    }
  }

  private scheduleLocalSave(kind: 'state' | 'responses' | 'predictions' | 'champion_votes' | 'presence' | 'scan_events' | 'audit_logs') {
    if (typeof window === 'undefined') return;
    this.pendingLocalSaveKinds.add(kind);
    if (this.localSaveTimer) return;
    this.localSaveTimer = setTimeout(() => {
      this.localSaveTimer = null;
      const runFlush = () => this.flushLocalSaves();
      if (typeof (window as any).requestIdleCallback === 'function') {
        (window as any).requestIdleCallback(runFlush, { timeout: 1200 });
      } else {
        runFlush();
      }
    }, 800);
  }

  public flushLocalSaves() {
    if (typeof window === 'undefined') return;
    if (this.localSaveTimer) {
      clearTimeout(this.localSaveTimer);
      this.localSaveTimer = null;
    }
    if (this.pendingLocalSaveKinds.size === 0) return;
    const kinds = Array.from(this.pendingLocalSaveKinds);
    this.pendingLocalSaveKinds.clear();
    for (const kind of kinds) {
      try {
        if (kind === 'state') {
          localStorage.setItem(STORAGE_KEY_GAME_STATE, JSON.stringify(this.cachedGameState));
        } else if (kind === 'responses') {
          localStorage.setItem(STORAGE_KEY_RESPONSES, JSON.stringify(this.cachedResponses));
        } else if (kind === 'predictions') {
          localStorage.setItem(STORAGE_KEY_PREDICTIONS, JSON.stringify(this.cachedPredictions));
        } else if (kind === 'champion_votes') {
          localStorage.setItem(STORAGE_KEY_CHAMPION_VOTES, JSON.stringify(this.cachedChampionVotes));
        } else if (kind === 'presence') {
          localStorage.setItem(STORAGE_KEY_PRESENCE, JSON.stringify(this.cachedPresence));
        } else if (kind === 'scan_events') {
          localStorage.setItem(STORAGE_KEY_QR_SCAN_EVENTS, JSON.stringify(this.cachedScanEvents));
        } else if (kind === 'audit_logs') {
          localStorage.setItem(STORAGE_KEY_LOCAL_AUDIT_LOGS, JSON.stringify(this.cachedAuditLogs.slice(0, 300)));
        }
      } catch {}
    }
  }

  private saveLocalAuditLogs() {
    this.scheduleLocalSave('audit_logs');
  }

  private saveLocalState() {
    this.scheduleLocalSave('state');
  }

  private saveLocalResponses() {
    this.scheduleLocalSave('responses');
  }

  private saveLocalPredictions() {
    this.scheduleLocalSave('predictions');
  }

  private saveLocalChampionVotes() {
    this.scheduleLocalSave('champion_votes');
  }

  private saveLocalPresence() {
    this.scheduleLocalSave('presence');
  }

  private saveLocalScanEvents() {
    this.scheduleLocalSave('scan_events');
  }

  public getFirebaseConfig(): FirebaseConfig | null {
    return this.currentConfig;
  }

  public getIsFirebaseConnected(): boolean {
    // Reflect actual Firebase and browser network connectivity
    return this.isFirebaseConnected && (typeof navigator === 'undefined' || navigator.onLine);
  }

  public isOfflineModeEnabled(): boolean {
    return getOfflineModeEnabled();
  }

  public getOfflineSyncStatus(): OfflineSyncState {
    return getOfflineSyncState();
  }

  public getLocalAuditLogs(): any[] {
    return this.cachedAuditLogs;
  }

  public subscribeToAuditLogs(callback: (logs: any[]) => void): () => void {
    this.auditLogListeners.add(callback);
    callback(this.cachedAuditLogs);
    return () => {
      this.auditLogListeners.delete(callback);
    };
  }

  public addLocalAuditLog(
    type: ActivityLogType | string,
    title: string,
    description: string,
    optionsOrMetadata?: Record<string, any>
  ): any {
    const now = Date.now();
    const meta = optionsOrMetadata || {};
    
    let category = meta.category;
    if (!category) {
      if (type.startsWith('ADMIN_')) category = 'ADMIN_CONTROL';
      else if (type === 'QUESTION_SUBMITTED' || type === 'USER_JOINED') category = 'USER_INTERACTION';
      else if (type === 'VCNV_PREDICTION' || type === 'VCNV_REVEAL') category = 'VCNV_WORKFLOW';
      else if (type === 'EMERGENCY_POLL') category = 'POLL_SURVEY';
      else if (type === 'LUCKY_DRAW_WIN') category = 'LUCKY_DRAW';
      else if (type === 'ITEM_ANALYSIS') category = 'PSYCHOMETRICS';
      else category = 'ADMIN_CONTROL';
    }

    const newLogItem = {
      id: meta.id || `audit_local_${now}_${getSecureRandomInt(1000, 9999)}`,
      type,
      category,
      title,
      description,
      timestamp: now,
      timestamp_iso: new Date(now).toISOString(),
      actor_id: meta.actor_id || meta.uid || 'ADMIN_CONSOLE',
      actor_role: meta.actor_role || (type.startsWith('ADMIN_') ? 'ADMIN' : 'SYSTEM'),
      actor_name: meta.actor_name || meta.name || 'Ban Kỹ Thuật',
      round_id: meta.round_id || this.cachedGameState?.round_name || '',
      question_id: meta.question_id || meta.questionId || this.cachedGameState?.question_id || '',
      latency_ms: typeof meta.latency_ms === 'number' ? meta.latency_ms : (meta.latency_sec ? Math.round(meta.latency_sec * 1000) : null),
      score_delta: meta.score_delta ?? null,
      research_tags: meta.research_tags || ['LOCAL_AUDIT'],
      metadata: meta
    };

    // Prepend and limit to latest 300 entries in memory
    this.cachedAuditLogs = [newLogItem, ...this.cachedAuditLogs.filter(l => l.id !== newLogItem.id)].slice(0, 300);
    this.saveLocalAuditLogs();

    this.auditLogListeners.forEach(cb => {
      try { cb(this.cachedAuditLogs); } catch {}
    });

    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage({ type: 'LOCAL_AUDIT_LOG_ADDED', payload: newLogItem });
      } catch {}
    }

    return newLogItem;
  }

  public clearLocalAuditLogs(): void {
    this.cachedAuditLogs = [];
    this.saveLocalAuditLogs();
    this.auditLogListeners.forEach(cb => {
      try { cb([]); } catch {}
    });
  }

  public async logActivity(
    type: ActivityLogType | string,
    title: string,
    description: string,
    optionsOrMetadata?: Record<string, any>
  ): Promise<void> {
    // Always record locally in memory first
    const localEntry = this.addLocalAuditLog(type, title, description, optionsOrMetadata);

    if (!this.db || !this.getIsFirebaseConnected()) return;
    try {
      const now = localEntry.timestamp;
      const meta = optionsOrMetadata || {};
      const category = localEntry.category;

      await addDoc(collection(this.db, 'activity_logs'), {
        type,
        category,
        title,
        description,
        timestamp: now,
        timestamp_iso: localEntry.timestamp_iso,
        actor_id: localEntry.actor_id,
        actor_role: localEntry.actor_role,
        actor_name: localEntry.actor_name,
        round_id: localEntry.round_id,
        question_id: localEntry.question_id,
        latency_ms: localEntry.latency_ms,
        score_delta: localEntry.score_delta,
        research_tags: localEntry.research_tags,
        metadata: meta
      });
    } catch (error) {
      console.warn('Failed to log activity to Firestore:', error);
    }
  }

  public subscribeToConnection(callback: (connected: boolean) => void): () => void {
    this.connectionListeners.add(callback);
    callback(this.getIsFirebaseConnected());
    return () => {
      this.connectionListeners.delete(callback);
    };
  }

  private notifyConnectionChange() {
    const isConnected = this.getIsFirebaseConnected();
    const notify = () => {
      this.connectionListeners.forEach(listener => {
        try {
          listener(isConnected);
        } catch (e) {
          console.warn('Error in connection listener:', e);
        }
      });
    };
    if (typeof queueMicrotask === 'function') {
      queueMicrotask(notify);
    } else {
      setTimeout(notify, 0);
    }
  }

  private autoReconnectTimer: any = null;
  private autoReconnectAttempt = 0;

  public scheduleAutoReconnect() {
    if (this.autoReconnectTimer) return;
    const baseDelay = Math.min(18000, Math.pow(1.65, this.autoReconnectAttempt) * 1000 + computeBulkJitterMs(400, 2500));
    this.autoReconnectTimer = setTimeout(() => {
      this.autoReconnectTimer = null;
      if (!this.isFirebaseConnected) {
        this.autoReconnectAttempt++;
        if (typeof navigator === 'undefined' || navigator.onLine) {
          this.attachFirebaseListeners();
          this.measurePing().catch(() => {});
        }
      } else {
        this.autoReconnectAttempt = 0;
      }
    }, baseDelay);
    if (typeof this.autoReconnectTimer?.unref === 'function') {
      this.autoReconnectTimer.unref();
    }
  }

  public cancelAutoReconnect() {
    if (this.autoReconnectTimer) {
      clearTimeout(this.autoReconnectTimer);
      this.autoReconnectTimer = null;
    }
    this.autoReconnectAttempt = 0;
  }

  private setFirebaseConnected(status: boolean) {
    const isBrowserOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    const nextStatus = isBrowserOffline ? false : status;
    const wasConnected = this.isFirebaseConnected;
    if (wasConnected !== nextStatus) {
      this.isFirebaseConnected = nextStatus;
      this.adminSyncStatus = {
        ...this.adminSyncStatus,
        isFirestoreConnected: nextStatus,
      };
      this.notifyAdminSyncListeners();
      this.notifyConnectionChange();
      if (!wasConnected && nextStatus) {
        this.cancelAutoReconnect();
        const pending = getPendingSyncQueue();
        if (pending.length > 0) {
          const jitterDelay = computeBulkJitterMs(150, 1200);
          if (this.reconnectFlushTimer) clearTimeout(this.reconnectFlushTimer);
          this.reconnectFlushTimer = setTimeout(() => {
            this.reconnectFlushTimer = null;
            this.syncPendingOfflineProgress(false).catch(() => {});
          }, jitterDelay);
        }
      } else if (!nextStatus) {
        this.scheduleAutoReconnect();
      }
    }
  }

  public loadStoredFirebaseConfig(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      const saved = localStorage.getItem(STORAGE_KEY_FIREBASE_CONFIG);
      if (saved) {
        const config = JSON.parse(saved) as FirebaseConfig;
        if (config && config.databaseURL) {
          return this.initializeFirebase(config);
        }
      }
    } catch (e) {
      console.warn('Failed to load stored Firebase config', e);
    }
    return false;
  }

  public initializeFirebase(config?: FirebaseConfig): boolean {
    if (this.isFirebaseConnected && this.firebaseApp && this.unsubscribes.length > 0) return true;
    try {
      const activeConfig = config ? {
        apiKey: config.apiKey || firebaseConfig.apiKey,
        authDomain: config.authDomain || firebaseConfig.authDomain,
        projectId: config.projectId || firebaseConfig.projectId,
        appId: config.appId || firebaseConfig.appId,
        storageBucket: config.storageBucket || firebaseConfig.storageBucket,
        messagingSenderId: config.messagingSenderId || firebaseConfig.messagingSenderId,
        firestoreDatabaseId: (config as any).firestoreDatabaseId || (firebaseConfig as any).firestoreDatabaseId
      } : firebaseConfig;

      this.currentConfig = activeConfig as any;
      this.firebaseApp = app;
      this.db = db;
      this.setFirebaseConnected(true);
      this.attachFirebaseListeners();
      if (!this.bootConnectionVerified) {
        this.bootConnectionVerified = true;
        this.verifyFirebaseServerConnection().then((ok) => {
          if (!ok && typeof navigator !== 'undefined' && !navigator.onLine) {
            this.setFirebaseConnected(false);
          }
        }).catch(() => {});
      }
      setTimeout(() => {
        this.measurePing();
      }, 500);
      return true;
    } catch (error) {
      console.error('Firestore Init Error:', error);
      this.setFirebaseConnected(false);
      return false;
    }
  }

  private clearFirestoreListeners() {
    const activeUnsubs = [...this.unsubscribes];
    this.unsubscribes = [];
    activeUnsubs.forEach(unsub => {
      try {
        unsub();
      } catch {}
    });
    if (this.unsubChampionVotes) {
      try { this.unsubChampionVotes(); } catch {}
      this.unsubChampionVotes = null;
    }
    if (this.unsubPredictions) {
      try { this.unsubPredictions(); } catch {}
      this.unsubPredictions = null;
    }
    if (this.batterySaverInterval) {
      clearInterval(this.batterySaverInterval);
      this.batterySaverInterval = null;
    }
  }

  private async applyOfflineModeSideEffects(enabled: boolean): Promise<{ syncedCount: number; failedCount: number; pendingCount: number }> {
    // Always keep Firebase listeners active when online; Offline Mode enables local backup when network drops
    if (!this.db || this.unsubscribes.length === 0) {
      this.initializeFirebase();
    }

    if (enabled) {
      this.addLocalAuditLog(
        'SYSTEM_EVENT',
        'Offline Mode',
        'Đã bật Chế độ Ngoại tuyến — Nếu mất WiFi/4G, tiến trình quiz vẫn được lưu cục bộ và tự đồng bộ khi có mạng.'
      );
      if (this.getIsFirebaseConnected() && getPendingSyncQueue().length > 0) {
        return this.syncPendingOfflineProgress(false);
      }
      return {
        syncedCount: 0,
        failedCount: 0,
        pendingCount: getPendingSyncQueue().length
      };
    }

    const pendingCount = getPendingSyncQueue().length;
    if (pendingCount > 0 && (typeof navigator === 'undefined' || navigator.onLine)) {
      const syncResult = await this.syncPendingOfflineProgress(false);
      this.addLocalAuditLog(
        'SYSTEM_EVENT',
        'Offline Mode',
        `Đã tắt Chế độ Ngoại tuyến (${syncResult.syncedCount} mục chờ đã được đồng bộ).`
      );
      return syncResult;
    }

    this.addLocalAuditLog(
      'SYSTEM_EVENT',
      'Offline Mode',
      'Đã tắt Chế độ Ngoại tuyến (chỉ đồng bộ trực tuyến).'
    );
    return {
      syncedCount: 0,
      failedCount: 0,
      pendingCount
    };
  }

  public async setOfflineMode(enabled: boolean): Promise<{ syncedCount: number; failedCount: number; pendingCount: number }> {
    setOfflineModeEnabled(enabled);
    return this.applyOfflineModeSideEffects(enabled);
  }

  private async verifyFirebaseServerConnection(timeoutMs: number = 4500): Promise<boolean> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
    const targetDb = this.db || db;
    if (!targetDb) return false;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Firebase server check timeout')), timeoutMs);
      });
      await Promise.race([
        getDocFromServer(doc(targetDb, 'game_state', 'current')),
        timeoutPromise
      ]);
      return true;
    } catch {
      return false;
    }
  }

  private async withWriteTimeout<T>(promise: Promise<T>, timeoutMs: number = 4500): Promise<T> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Network offline');
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      return await Promise.race([
        promise,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Firestore write timeout (network interrupted)')), timeoutMs);
        })
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  private async reconcileIndexedDbOutboxIntoQueue(currentQueue: PendingSyncItem[]): Promise<PendingSyncItem[]> {
    try {
      const idbRows = await readAllClientProgressFromIndexedDb();
      if (!idbRows || idbRows.length === 0) return currentQueue;
      const existingDedupe = new Set(currentQueue.map((item) => item.dedupeKey));
      let merged = [...currentQueue];
      let mutated = false;

      for (const row of idbRows) {
        if (!row?.dedupeKey || existingDedupe.has(row.dedupeKey)) continue;
        const p = row.payload || {};
        if (row.dedupeKey.startsWith('response:') && p.questionId && p.uid && p.response) {
          merged.push({
            id: row.id,
            dedupeKey: row.dedupeKey,
            type: 'response',
            questionId: p.questionId,
            uid: p.uid,
            payload: p.response,
            savedAt: row.enqueuedAt || Date.now(),
            attempts: row.attempts || 0,
            nextRetryAt: row.nextRetryAt,
            autoQueued: true,
          });
          existingDedupe.add(row.dedupeKey);
          mutated = true;
        } else if (row.dedupeKey.startsWith('prediction:') && p.questionId && p.uid && p.prediction) {
          merged.push({
            id: row.id,
            dedupeKey: row.dedupeKey,
            type: 'prediction',
            questionId: p.questionId,
            uid: p.uid,
            payload: p.prediction,
            savedAt: row.enqueuedAt || Date.now(),
            attempts: row.attempts || 0,
            nextRetryAt: row.nextRetryAt,
            autoQueued: true,
          });
          existingDedupe.add(row.dedupeKey);
          mutated = true;
        } else if (row.dedupeKey.startsWith('champion_vote:') && p.uid && p.vote) {
          merged.push({
            id: row.id,
            dedupeKey: row.dedupeKey,
            type: 'champion_vote',
            uid: p.uid,
            payload: p.vote,
            savedAt: row.enqueuedAt || Date.now(),
            attempts: row.attempts || 0,
            nextRetryAt: row.nextRetryAt,
            autoQueued: true,
          });
          existingDedupe.add(row.dedupeKey);
          mutated = true;
        } else if (row.dedupeKey.startsWith('user_profile:') && p.uid && p.userInfo) {
          merged.push({
            id: row.id,
            dedupeKey: row.dedupeKey,
            type: 'user_profile',
            uid: p.uid,
            payload: p.userInfo,
            savedAt: row.enqueuedAt || Date.now(),
            attempts: row.attempts || 0,
            nextRetryAt: row.nextRetryAt,
            autoQueued: true,
          });
          existingDedupe.add(row.dedupeKey);
          mutated = true;
        }
      }
      if (mutated) {
        merged.sort((a, b) => a.savedAt - b.savedAt);
        savePendingSyncQueue(merged);
      }
      return merged;
    } catch {
      return currentQueue;
    }
  }

  private async syncSinglePendingItem(
    item: PendingSyncItem,
    syncedIds: string[],
    failuresById: Record<string, string>
  ): Promise<void> {
    if (item.type === 'response' && item.questionId && item.uid) {
      const path = `responses/${item.questionId}_${item.uid}`;
      try {
        await this.withWriteTimeout(
          setDoc(
            doc(this.db!, 'responses', `${item.questionId}_${item.uid}`),
            this.removeUndefined({
              questionId: item.questionId,
              uid: item.uid,
              response: {
                ...item.payload,
                isOfflineSync: true,
                syncedAt: Date.now()
              }
            })
          ),
          4500
        );
        syncedIds.push(item.id);
        this.notifyBackendReconcileForResponse(item);
      } catch (err: any) {
        if (err?.code === 'permission-denied' || /insufficient permissions/i.test(String(err?.message || ''))) {
          try { handleFirestoreError(err, OperationType.WRITE, path); } catch (loggedErr: any) {
            failuresById[item.id] = loggedErr?.message || 'Permission denied';
          }
        } else {
          failuresById[item.id] = err?.message || 'Firestore write failed';
        }
      }
    } else if (item.type === 'prediction' && item.questionId && item.uid) {
      const path = `contestant_predictions/${item.questionId}_${item.uid}`;
      try {
        await this.withWriteTimeout(this.writePredictionToFirestore(item.payload as ContestantPrediction), 4500);
        syncedIds.push(item.id);
      } catch (err: any) {
        if (isPermissionDeniedError(err)) {
          try { handleFirestoreError(err, OperationType.WRITE, path); } catch (loggedErr: any) {
            failuresById[item.id] = loggedErr?.message || 'Permission denied';
          }
        } else {
          failuresById[item.id] = err?.message || 'Firestore write failed';
        }
      }
    } else if (item.type === 'champion_vote' && item.uid) {
      const path = `champion_votes/${item.uid}`;
      try {
        await this.withWriteTimeout(this.writeChampionVoteToFirestore(item.payload as ChampionVote), 4500);
        syncedIds.push(item.id);
      } catch (err: any) {
        if (isPermissionDeniedError(err)) {
          try { handleFirestoreError(err, OperationType.WRITE, path); } catch (loggedErr: any) {
            failuresById[item.id] = loggedErr?.message || 'Permission denied';
          }
        } else {
          failuresById[item.id] = err?.message || 'Firestore write failed';
        }
      }
    } else if (item.type === 'user_profile' && item.uid) {
      const path = `users/${item.uid}`;
      try {
        await this.withWriteTimeout(
          setDoc(
            doc(this.db!, 'users', item.uid),
            this.removeUndefined(item.payload),
            { merge: true }
          ),
          4500
        );
        syncedIds.push(item.id);
      } catch (err: any) {
        if (err?.code === 'permission-denied' || /insufficient permissions/i.test(String(err?.message || ''))) {
          try { handleFirestoreError(err, OperationType.WRITE, path); } catch (loggedErr: any) {
            failuresById[item.id] = loggedErr?.message || 'Permission denied';
          }
        } else {
          failuresById[item.id] = err?.message || 'Firestore write failed';
        }
      }
    } else {
      syncedIds.push(item.id);
    }
  }

  private notifyBackendReconcileForResponse(item: PendingSyncItem): void {
    if (typeof fetch !== 'function' || item.type !== 'response' || !item.questionId || !item.uid) return;
    try {
      void fetch('/api/responses/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionId: item.questionId,
          uid: item.uid,
          choice: item.payload?.choice ?? '',
          dedupeKey: item.dedupeKey,
        }),
      }).catch(() => {});
    } catch {}
  }

  public async syncPendingOfflineProgress(force: boolean = false): Promise<{ syncedCount: number; failedCount: number; pendingCount: number }> {
    let queue = await this.reconcileIndexedDbOutboxIntoQueue(getPendingSyncQueue());
    if (this.isSyncingPendingQueue) {
      return { syncedCount: 0, failedCount: 0, pendingCount: queue.length };
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const meta = getOfflineSyncMeta();
      if (queue.length > 0) {
        saveOfflineSyncMeta({
          ...meta,
          isSyncing: false,
          lastSyncError: 'Thiết bị đang mất kết nối mạng. Sẽ tự đồng bộ ngay khi có WiFi/4G lại.'
        });
      }
      return { syncedCount: 0, failedCount: 0, pendingCount: queue.length };
    }
    if (queue.length === 0) {
      triggerBackgroundResponseSync().catch(() => {});
      const meta = getOfflineSyncMeta();
      if (meta.isSyncing || meta.lastSyncError) {
        saveOfflineSyncMeta({
          ...meta,
          isSyncing: false,
          lastSyncError: null
        });
      }
      return { syncedCount: 0, failedCount: 0, pendingCount: 0 };
    }

    const readyItems = selectReadyPendingItems(queue, Date.now(), force);
    if (readyItems.length === 0) {
      return { syncedCount: 0, failedCount: 0, pendingCount: queue.length };
    }

    triggerBackgroundResponseSync().catch(() => {});

    this.isSyncingPendingQueue = true;
    const prevMeta = getOfflineSyncMeta();
    saveOfflineSyncMeta({
      ...prevMeta,
      isSyncing: true,
      lastSyncError: null
    });

    try {
      this.firebaseApp = this.firebaseApp || app;
      this.db = this.db || db;

      const reachable = await this.verifyFirebaseServerConnection();
      if (!reachable && !force) {
        saveOfflineSyncMeta({
          ...getOfflineSyncMeta(),
          isSyncing: false,
          lastSyncError: 'Không thể kết nối tới Firebase. Tiến trình cục bộ vẫn được giữ nguyên.'
        });
        return { syncedCount: 0, failedCount: queue.length, pendingCount: queue.length };
      }

      if (reachable && !this.isFirebaseConnected) {
        this.isFirebaseConnected = true;
        this.notifyConnectionChange();
      }

      const syncedIds: string[] = [];
      const failuresById: Record<string, string> = {};
      const chunks = chunkItems(readyItems, 25);

      for (const chunk of chunks) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) break;
        const canBatchAll =
          chunk.length > 1 &&
          chunk.every((item) => {
            if (item.type === 'prediction') return !this.predictionsUseFallback;
            if (item.type === 'champion_vote') return !this.championVotesUseFallback;
            return true;
          });

        if (canBatchAll && this.db) {
          try {
            const batch = writeBatch(this.db);
            const nowTs = Date.now();
            for (const item of chunk) {
              if (item.type === 'response' && item.questionId && item.uid) {
                batch.set(
                  doc(this.db, 'responses', `${item.questionId}_${item.uid}`),
                  this.removeUndefined({
                    questionId: item.questionId,
                    uid: item.uid,
                    response: {
                      ...item.payload,
                      isOfflineSync: true,
                      syncedAt: nowTs,
                    },
                  })
                );
              } else if (item.type === 'prediction' && item.questionId && item.uid) {
                batch.set(
                  doc(this.db, 'contestant_predictions', `${item.questionId}_${item.uid}`),
                  this.removeUndefined({
                    ...item.payload,
                    updatedAt: nowTs,
                  }),
                  { merge: true }
                );
              } else if (item.type === 'champion_vote' && item.uid) {
                batch.set(
                  doc(this.db, 'champion_votes', item.uid),
                  this.removeUndefined({
                    ...item.payload,
                    updatedAt: nowTs,
                  }),
                  { merge: true }
                );
              } else if (item.type === 'user_profile' && item.uid) {
                batch.set(
                  doc(this.db, 'users', item.uid),
                  this.removeUndefined(item.payload),
                  { merge: true }
                );
              }
            }
            await this.withWriteTimeout(batch.commit(), 6000);
            for (const item of chunk) {
              syncedIds.push(item.id);
              this.notifyBackendReconcileForResponse(item);
            }
            continue;
          } catch {
            // Fall back to per-item sync inside this chunk so 1 item failure/permission fallback never blocks others
          }
        }

        for (const item of chunk) {
          if (typeof navigator !== 'undefined' && !navigator.onLine) break;
          await this.syncSinglePendingItem(item, syncedIds, failuresById);
        }
      }

      const resolvedKeys = queue
        .filter((item) => syncedIds.includes(item.id))
        .flatMap((item) => [item.id, item.dedupeKey]);
      if (resolvedKeys.length > 0) {
        resolveBackgroundSyncItems(resolvedKeys).catch(() => {});
      }

      const afterRemoval = removeSyncedItemsFromQueue(getPendingSyncQueue(), syncedIds);
      const finalQueue = markFailedSyncItems(afterRemoval, failuresById);
      savePendingSyncQueue(finalQueue);

      const failedCount = Object.keys(failuresById).length;
      const syncedCount = syncedIds.length;
      const now = Date.now();

      saveOfflineSyncMeta({
        ...getOfflineSyncMeta(),
        isSyncing: false,
        lastSyncedAt: syncedCount > 0 ? now : getOfflineSyncMeta().lastSyncedAt,
        syncedCountLastRun: syncedCount,
        lastSyncError:
          failedCount > 0
            ? `${failedCount} mục chưa thể đồng bộ lên Firebase, sẽ tự thử lại khi kết nối ổn định.`
            : null,
      });

      if (syncedCount > 0 && typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('bti_offline_sync_completed', {
            detail: { syncedCount, failedCount, pendingCount: finalQueue.length },
          })
        );
      }

      return { syncedCount, failedCount, pendingCount: finalQueue.length };
    } finally {
      this.isSyncingPendingQueue = false;
    }
  }

  public disconnectFirebase() {
    this.setFirebaseConnected(false);
    this.clearFirestoreListeners();
    this.firebaseApp = null;
    this.db = null;
    this.currentConfig = null;
    this.currentPingInfo = {
      latencyMs: null,
      quality: 'offline',
      lastChecked: Date.now()
    };
    this.notifyPingListeners();
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY_FIREBASE_CONFIG);
    }
  }

  private attachFirebaseListeners() {
    if (!this.db) return;
    
    this.clearFirestoreListeners();

    const isBatterySaver = getBatterySaverMode();
    const syncFullCollections = this.shouldSyncFullCollections();

    if (isBatterySaver) {
      // BẬT CHẾ ĐỘ TIẾT KIỆM PIN: POLLING 10s một lần thay vì onSnapshot realtime
      this.batterySaverInterval = setInterval(async () => {
        if (!this.db) return;
        if (typeof document !== 'undefined' && document.hidden) return;

        // Skip network polling if client is offline
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          this.setFirebaseConnected(false);
          return;
        }

        try {
          // Poll game_state
          const stateSnap = await getDoc(doc(this.db, 'game_state', 'current'));
          if (stateSnap.exists()) {
            this.setFirebaseConnected(true);
            const data = stateSnap.data() as GameState;
            const fullIncoming: GameState = { ...DEFAULT_GAME_STATE, ...data };
            this.applyIncrementalGameStateUpdate(fullIncoming, {
              notifyListeners: true,
              persistLocal: true,
              postBroadcast: false,
              syncPulse: true,
              source: 'polling'
            });
          }

          // Poll leaderboard_summary/current (1-doc summary for Audience & Projector)
          const summarySnap = await getDoc(doc(this.db, 'leaderboard_summary', 'current'));
          if (summarySnap.exists()) {
            const summaryData = summarySnap.data() as LeaderboardSummaryDoc;
            if (!this.cachedLeaderboardSummary || summaryData.updatedAt >= this.cachedLeaderboardSummary.updatedAt) {
              this.cachedLeaderboardSummary = summaryData;
              this.notifyLeaderboardSummaryListeners();
            }
          }

          // Poll responses (full for Admin/Projector/leaderboard, user-scoped for Audience)
          if (syncFullCollections || this.audienceUid) {
            const respQuery = syncFullCollections
              ? collection(this.db, 'responses')
              : query(collection(this.db, 'responses'), where('uid', '==', this.audienceUid!));
            const respsSnap = await getDocs(respQuery);
            const rData: Record<string, Record<string, UserResponse>> = syncFullCollections ? {} : { ...this.cachedResponses };
            respsSnap.forEach(docSnap => {
              const docData = docSnap.data();
              const qId = docData.questionId;
              const uid = docData.uid;
              if (qId && uid) {
                if (!rData[qId]) rData[qId] = {};
                rData[qId] = { ...rData[qId], [uid]: docData.response };
              }
            });
            this.cachedResponses = rData;
            this.saveLocalResponses();
            this.notifyResponseListeners();
          }

        } catch (err: any) {
          const isOffline =
            (typeof navigator !== 'undefined' && !navigator.onLine) ||
            err?.code === 'unavailable' ||
            err?.message?.includes('client is offline') ||
            err?.message?.includes('offline');

          if (isOffline) {
            this.setFirebaseConnected(false);
          } else {
            console.warn('Polling warning in Battery Saver mode:', err?.message || err);
            this.setFirebaseConnected(false);
          }
        }
      }, 10000);

    } else {
      // CHẾ ĐỘ BÌNH THƯỜNG: REALTIME ONSNAPSHOT
      // 1. Listen to game_state
      this.unsubscribes.push(onSnapshot(doc(this.db, 'game_state', 'current'), (snapshot) => {
        this.setFirebaseConnected(true);
        if (snapshot.exists()) {
          const data = snapshot.data() as GameState;
          const prevShouldFull = this.shouldSyncFullCollections();
          const fullIncoming: GameState = { ...DEFAULT_GAME_STATE, ...data };
          const diff = this.applyIncrementalGameStateUpdate(fullIncoming, {
            notifyListeners: true,
            persistLocal: true,
            postBroadcast: false,
            syncPulse: true,
            source: 'firestore'
          });
          if (diff.hasChanges && !prevShouldFull && this.shouldSyncFullCollections()) {
            this.attachFirebaseListeners();
          }
        }
      }, (error) => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          console.warn('Firestore game_state listener paused (device offline)');
        } else {
          console.error('Firestore game_state listener error:', JSON.stringify(buildStructuredFirestoreErrorContext(error, FirestoreOperationType.GET, 'game_state/current', auth?.currentUser)));
        }
        this.setFirebaseConnected(false);
      }));

      // 2. Listen to responses (incremental docChanges deltas; user-scoped for active Audience)
      if (syncFullCollections || this.audienceUid) {
        const responsesTarget = syncFullCollections
          ? collection(this.db, 'responses')
          : query(collection(this.db, 'responses'), where('uid', '==', this.audienceUid!));

        let isInitialFullSync = syncFullCollections;
        this.unsubscribes.push(onSnapshot(responsesTarget, (snapshot) => {
          this.setFirebaseConnected(true);
          const changes = snapshot.docChanges();
          if (changes.length === 0 && !isInitialFullSync) {
            return;
          }

          if (isInitialFullSync) {
            isInitialFullSync = false;
            const nextData: Record<string, Record<string, UserResponse>> = {};
            snapshot.forEach(docSnap => {
              const docData = docSnap.data();
              const qId = docData.questionId;
              const uid = docData.uid;
              if (qId && uid) {
                if (!nextData[qId]) nextData[qId] = {};
                nextData[qId][uid] = docData.response;
              }
            });
            this.cachedResponses = nextData;
          } else {
            let nextData = { ...this.cachedResponses };
            const touchedQuestions = new Set<string>();
            let mutated = false;
            for (const change of changes) {
              const docData = change.doc.data();
              const qId = docData?.questionId;
              const uid = docData?.uid;
              if (!qId || !uid) continue;

              if (!touchedQuestions.has(qId)) {
                nextData[qId] = nextData[qId] ? { ...nextData[qId] } : {};
                touchedQuestions.add(qId);
              }

              if (change.type === 'removed') {
                if (nextData[qId][uid] !== undefined) {
                  delete nextData[qId][uid];
                  if (Object.keys(nextData[qId]).length === 0) {
                    delete nextData[qId];
                  }
                  mutated = true;
                }
              } else {
                nextData[qId][uid] = docData.response;
                mutated = true;
              }
            }
            if (!mutated) return;
            this.cachedResponses = nextData;
          }

          this.saveLocalResponses();
          this.notifyResponseListeners();
        }, (error) => {
          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            console.warn('Firestore responses listener paused (device offline)');
          } else {
            console.error('Firestore responses listener error:', JSON.stringify(buildStructuredFirestoreErrorContext(error, FirestoreOperationType.LIST, 'responses', auth?.currentUser)));
          }
          this.setFirebaseConnected(false);
        }));
      }
    }

    // 3. Listen to presence (Only ADMIN & PROJECTOR need full contestant presence list)
    if (!isBatterySaver && this.clientRole !== 'AUDIENCE') {
      this.unsubscribes.push(onSnapshot(collection(this.db, 'presence'), (snapshot) => {
        this.setFirebaseConnected(true);
        const changes = snapshot.docChanges();
        if (changes.length === 0) return;
        const nextPresence: Record<string, any> = { ...this.cachedPresence };
        changes.forEach(change => {
          if (change.type === 'removed') {
            delete nextPresence[change.doc.id];
          } else {
            nextPresence[change.doc.id] = change.doc.data();
          }
        });
        this.cachedPresence = nextPresence;
        this.saveLocalPresence();
        this.notifyPresenceListeners();
      }, (error) => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          console.warn('Firestore presence listener paused (device offline)');
        } else {
          console.error('Firestore presence listener error:', JSON.stringify(buildStructuredFirestoreErrorContext(error, FirestoreOperationType.LIST, 'presence', auth?.currentUser)));
        }
        this.setFirebaseConnected(false);
      }));
    }

    // 4. Listen to qr_scans (Scan History for Hourly Trends - Only needed for Admin Portal)
    if (this.clientRole === 'ADMIN') {
      try {
        const qScans = query(collection(this.db, 'qr_scans'), orderBy('timestamp', 'asc'), limit(500));
        this.unsubscribes.push(onSnapshot(qScans, (snapshot) => {
        const events: QrScanEvent[] = [];
        snapshot.forEach(docSnap => {
          const docData = docSnap.data();
          events.push({
            id: docSnap.id,
            timestamp: docData.timestamp || Date.now(),
            timestamp_iso: docData.timestamp_iso || new Date(docData.timestamp || Date.now()).toISOString(),
            hour_key: docData.hour_key || '',
            hour_number: typeof docData.hour_number === 'number' ? docData.hour_number : new Date(docData.timestamp || Date.now()).getHours(),
            day_str: docData.day_str || '',
            source: docData.source || 'mobile_qr',
            device_type: docData.device_type || 'Mobile',
            round_context: docData.round_context || ''
          });
        });
        if (events.length > 0) {
          this.cachedScanEvents = events;
          this.saveLocalScanEvents();
          this.notifyScanEventListeners();
        }
      }, (error) => {
        console.warn('Firestore qr_scans listener note:', error);
      }));
    } catch (e) {
      console.warn('Could not attach Firestore qr_scans listener:', e);
    }
    }

    // 5. Listen to contestant_predictions and champion_votes (role-scoped for Audience, full for Admin/Projector/Leaderboard)
    if (!isBatterySaver) {
      this.attachPredictionsListener(this.predictionsUseFallback);
      this.attachChampionVotesListener(this.championVotesUseFallback);
    }

    // 6. Listen to 1-document pre-aggregated leaderboard_summary/current (scales to 500+ audience clients)
    if (!isBatterySaver) {
      this.unsubscribes.push(
        onSnapshot(
          doc(this.db, 'leaderboard_summary', 'current'),
          (snap) => {
            if (!snap.exists()) return;
            const summaryData = snap.data() as LeaderboardSummaryDoc;
            if (!this.cachedLeaderboardSummary || summaryData.updatedAt >= this.cachedLeaderboardSummary.updatedAt) {
              this.cachedLeaderboardSummary = summaryData;
              this.notifyLeaderboardSummaryListeners();
            }
          },
          (error) => {
            if (!isPermissionDeniedError(error)) {
              console.warn('Firestore leaderboard_summary listener note:', error);
            }
          }
        )
      );
    }
  }

  private attachPredictionsListener(useFallback: boolean) {
    if (!this.db) return;
    if (this.unsubPredictions) {
      try { this.unsubPredictions(); } catch {}
      this.unsubPredictions = null;
    }

    const syncFull = this.shouldSyncFullCollections();
    if (!syncFull && !this.audienceUid) return;

    const baseCol = useFallback
      ? collection(
          this.db,
          CONTESTANT_PREDICTION_FALLBACK_SEGMENTS[0],
          CONTESTANT_PREDICTION_FALLBACK_SEGMENTS[1],
          CONTESTANT_PREDICTION_FALLBACK_SEGMENTS[2]
        )
      : collection(this.db, 'contestant_predictions');

    const targetQuery = syncFull
      ? baseCol
      : query(baseCol, where('uid', '==', this.audienceUid!));

    this.unsubPredictions = onSnapshot(
      targetQuery,
      (snapshot) => {
        let changed = false;
        const changes = snapshot.docChanges();
        if (changes.length === 0) return;

        const nextPredictions = { ...this.cachedPredictions };
        for (const change of changes) {
          const pred = change.doc.data() as ContestantPrediction & { updatedAt?: number };
          if (pred && pred.questionId && pred.uid && pred.contestantId) {
            if (!nextPredictions[pred.questionId]) {
              nextPredictions[pred.questionId] = {};
            } else {
              nextPredictions[pred.questionId] = { ...nextPredictions[pred.questionId] };
            }
            if (change.type === 'removed') {
              if (nextPredictions[pred.questionId][pred.uid]) {
                delete nextPredictions[pred.questionId][pred.uid];
                changed = true;
              }
            } else {
              const existing = nextPredictions[pred.questionId][pred.uid] as
                | (ContestantPrediction & { updatedAt?: number })
                | undefined;
              const incomingTs = pred.updatedAt ?? pred.timestamp ?? 0;
              const existingTs = existing?.updatedAt ?? existing?.timestamp ?? 0;
              if (!existing || incomingTs >= existingTs) {
                nextPredictions[pred.questionId][pred.uid] = pred;
                changed = true;
              }
            }
          }
        }
        if (changed) {
          this.cachedPredictions = nextPredictions;
          this.saveLocalPredictions();
          this.notifyPredictionListeners();
        }
      },
      (error) => {
        if (isPermissionDeniedError(error) && !useFallback) {
          this.predictionsUseFallback = true;
          console.warn(
            'Firestore contestant_predictions listener switched to permitted channel:',
            JSON.stringify(
              buildStructuredFirestoreErrorContext(
                error,
                FirestoreOperationType.LIST,
                'contestant_predictions',
                auth?.currentUser
              )
            )
          );
          this.attachPredictionsListener(true);
        } else if (!isPermissionDeniedError(error)) {
          console.warn('Firestore predictions listener note:', error);
        }
      }
    );
  }

  private attachChampionVotesListener(useFallback: boolean) {
    if (!this.db) return;
    if (this.unsubChampionVotes) {
      try { this.unsubChampionVotes(); } catch {}
      this.unsubChampionVotes = null;
    }

    const syncFull = this.shouldSyncFullCollections();
    if (!syncFull && !this.audienceUid) return;

    const baseCol = useFallback
      ? collection(
          this.db,
          CHAMPION_VOTE_FALLBACK_SEGMENTS[0],
          CHAMPION_VOTE_FALLBACK_SEGMENTS[1],
          CHAMPION_VOTE_FALLBACK_SEGMENTS[2]
        )
      : collection(this.db, 'champion_votes');

    if (!syncFull && this.audienceUid) {
      const userDocRef = useFallback
        ? (() => {
            const [c0, c1, c2, docId] = buildChampionVoteFallbackDocPath(this.audienceUid!);
            return doc(this.db!, c0, c1, c2, docId);
          })()
        : doc(this.db, 'champion_votes', this.audienceUid);

      this.unsubChampionVotes = onSnapshot(
        userDocRef,
        (docSnap) => {
          if (!docSnap.exists()) return;
          const vote = docSnap.data() as ChampionVote & { updatedAt?: number };
          if (vote && vote.uid && vote.contestantId) {
            const existing = this.cachedChampionVotes[vote.uid] as
              | (ChampionVote & { updatedAt?: number })
              | undefined;
            const incomingTs = vote.updatedAt ?? vote.timestamp ?? 0;
            const existingTs = existing?.updatedAt ?? existing?.timestamp ?? 0;
            if (!existing || incomingTs >= existingTs) {
              this.cachedChampionVotes = { ...this.cachedChampionVotes, [vote.uid]: vote };
              this.saveLocalChampionVotes();
              this.notifyChampionVoteListeners();
            }
          }
        },
        (error) => {
          if (isPermissionDeniedError(error) && !useFallback) {
            this.championVotesUseFallback = true;
            this.attachChampionVotesListener(true);
          } else if (!isPermissionDeniedError(error)) {
            console.warn('Firestore champion_votes user doc listener note:', error);
          }
        }
      );
      return;
    }

    this.unsubChampionVotes = onSnapshot(
      baseCol,
      (snapshot) => {
        let changed = false;
        const changes = snapshot.docChanges();
        if (changes.length === 0) return;

        const nextVotes = { ...this.cachedChampionVotes };
        for (const change of changes) {
          const vote = change.doc.data() as ChampionVote & { updatedAt?: number };
          if (vote && vote.uid && vote.contestantId) {
            if (change.type === 'removed') {
              if (nextVotes[vote.uid]) {
                delete nextVotes[vote.uid];
                changed = true;
              }
            } else {
              const existing = nextVotes[vote.uid] as
                | (ChampionVote & { updatedAt?: number })
                | undefined;
              const incomingTs = vote.updatedAt ?? vote.timestamp ?? 0;
              const existingTs = existing?.updatedAt ?? existing?.timestamp ?? 0;
              if (!existing || incomingTs >= existingTs) {
                nextVotes[vote.uid] = vote;
                changed = true;
              }
            }
          }
        }
        if (changed) {
          this.cachedChampionVotes = nextVotes;
          this.saveLocalChampionVotes();
          this.notifyChampionVoteListeners();
        }
      },
      (error) => {
        if (isPermissionDeniedError(error) && !useFallback) {
          this.championVotesUseFallback = true;
          console.warn(
            'Firestore champion_votes listener switched to permitted channel:',
            JSON.stringify(
              buildStructuredFirestoreErrorContext(
                error,
                FirestoreOperationType.LIST,
                'champion_votes',
                auth?.currentUser
              )
            )
          );
          this.attachChampionVotesListener(true);
        } else if (!isPermissionDeniedError(error)) {
          console.warn('Firestore champion_votes listener note:', error);
        }
      }
    );
  }

  private async writePredictionToFirestore(prediction: ContestantPrediction): Promise<void> {
    if (!this.db) {
      throw new Error('Firestore not initialized');
    }
    const { questionId, uid } = prediction;
    const payload = this.removeUndefined({
      ...prediction,
      updatedAt: Date.now(),
    });

    if (!this.predictionsUseFallback) {
      try {
        await setDoc(doc(this.db, 'contestant_predictions', `${questionId}_${uid}`), payload, {
          merge: true,
        });
        return;
      } catch (err) {
        if (!isPermissionDeniedError(err)) {
          throw err;
        }
        this.predictionsUseFallback = true;
        console.warn(
          'Firestore contestant_predictions write switched to fallback channel:',
          JSON.stringify(
            buildStructuredFirestoreErrorContext(
              err,
              FirestoreOperationType.WRITE,
              `contestant_predictions/${questionId}_${uid}`,
              auth?.currentUser
            )
          )
        );
        this.attachPredictionsListener(true);
      }
    }

    const [c0, c1, c2, docId] = buildPredictionFallbackDocPath(questionId, uid);
    await setDoc(doc(this.db, c0, c1, c2, docId), payload, { merge: true });
  }

  private async writeChampionVoteToFirestore(vote: ChampionVote): Promise<void> {
    if (!this.db) {
      throw new Error('Firestore not initialized');
    }
    const payload = this.removeUndefined({
      ...vote,
      updatedAt: Date.now(),
    });

    if (!this.championVotesUseFallback) {
      try {
        await setDoc(doc(this.db, 'champion_votes', vote.uid), payload, { merge: true });
        return;
      } catch (err) {
        if (!isPermissionDeniedError(err)) {
          throw err;
        }
        this.championVotesUseFallback = true;
        console.warn(
          'Firestore champion_votes write switched to fallback channel:',
          JSON.stringify(
            buildStructuredFirestoreErrorContext(
              err,
              FirestoreOperationType.WRITE,
              `champion_votes/${vote.uid}`,
              auth?.currentUser
            )
          )
        );
        this.attachChampionVotesListener(true);
      }
    }

    const [c0, c1, c2, docId] = buildChampionVoteFallbackDocPath(vote.uid);
    await setDoc(doc(this.db, c0, c1, c2, docId), payload, { merge: true });
  }
  // --- Broadcast / Local Notifications ---
  private notifyStateListeners(changedKeys?: (keyof GameState)[], deltas?: Partial<GameState>) {
    this.stateListeners.forEach(listener => {
      try {
        listener(this.cachedGameState, changedKeys, deltas);
      } catch (err) {
        console.error('Error in state listener:', err);
      }
    });

    if (changedKeys && changedKeys.length > 0 && deltas) {
      this.stateDeltaListeners.forEach(listener => {
        try {
          listener(deltas, changedKeys, this.cachedGameState);
        } catch (err) {
          console.error('Error in state delta listener:', err);
        }
      });
    }
  }

  /**
   * Applies an incremental diffing strategy for GameState updates.
   * Compares incoming values against cachedGameState using structural deep equality.
   * - If no keys actually changed: returns { hasChanges: false } and avoids reference re-creation,
   *   localStorage disk I/O, and triggering React listener re-renders.
   * - If keys changed: merges ONLY changed fields so all unchanged sub-objects (options, teams,
   *   event_schedule, etc.) preserve identical memory references.
   * - Emits deltas and changed keys to subscribers, minimizing React reconciliation cycles.
   */
  public applyIncrementalGameStateUpdate(
    incoming: Partial<GameState> | GameState,
    options?: {
      notifyListeners?: boolean;
      persistLocal?: boolean;
      postBroadcast?: boolean;
      syncPulse?: boolean;
      source?: 'firestore' | 'polling' | 'broadcast' | 'local';
    }
  ): StateDiffResult {
    const notify = options?.notifyListeners ?? true;
    const persist = options?.persistLocal ?? true;
    const postBroadcast = options?.postBroadcast ?? false;
    const syncPulse = options?.syncPulse ?? true;

    const prev = this.cachedGameState;
    const changedKeys: (keyof GameState)[] = [];
    const deltas: Partial<GameState> = {};

    const incomingKeys = Object.keys(incoming) as (keyof GameState)[];
    for (let i = 0; i < incomingKeys.length; i++) {
      const key = incomingKeys[i];
      const incomingVal = (incoming as any)[key];
      if (incomingVal === undefined) continue;

      const prevVal = prev[key];
      if (!isStateValueEqual(prevVal, incomingVal)) {
        changedKeys.push(key);
        (deltas as any)[key] = incomingVal;
      }
    }

    if (changedKeys.length === 0) {
      return {
        hasChanges: false,
        changedKeys: [],
        deltas: {},
        previousState: prev,
        nextState: prev,
      };
    }

    // Retain exact memory reference for all unchanged properties
    const next: GameState = {
      ...prev,
      ...deltas,
    };

    const questionIdChanged = deltas.question_id !== undefined && deltas.question_id !== prev.question_id;
    const statusBecameActive = deltas.status === 'ACTIVE' && prev.status !== 'ACTIVE';

    if (syncPulse && (questionIdChanged || statusBecameActive)) {
      this.triggerQuestionSyncPulse(380);
    }

    this.cachedGameState = next;

    if (persist) {
      this.saveLocalState();
    }

    if (notify) {
      this.notifyStateListeners(changedKeys, deltas);
      if (questionIdChanged) {
        this.notifyResponseListeners();
      }
    }

    if (postBroadcast && this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage({
          type: 'GAME_STATE_UPDATE',
          payload: next,
          changedKeys,
          deltas,
        });
      } catch (err) {}
    }

    return {
      hasChanges: true,
      changedKeys,
      deltas,
      previousState: prev,
      nextState: next,
    };
  }

  private notifyResponseListeners() {
    const currentQResponses = this.cachedResponses[this.cachedGameState.question_id] || {};
    this.responseListeners.forEach(listener => listener(currentQResponses));
    this.allResponsesListeners.forEach(listener => listener(this.cachedResponses));
  }

  private notifyPredictionListeners() {
    this.predictionListeners.forEach(listener => {
      try {
        listener(this.cachedPredictions);
      } catch (err) {}
    });
  }

  private notifyChampionVoteListeners() {
    this.championVoteListeners.forEach(listener => {
      try {
        listener(this.cachedChampionVotes);
      } catch (err) {}
    });
  }

  private checkAutoPowerSavePresentation() {
    // Projector power save auto-trigger removed per user requirement
    return;
  }

  private notifyPresenceListeners() {
    const activeCount = Object.values(this.cachedPresence).filter(p => p.online && (Date.now() - p.last_active < 30000)).length;
    this.checkAutoPowerSavePresentation();
    this.presenceListeners.forEach(listener => listener(Math.max(1, activeCount), this.cachedPresence));
  }

  private cleanStalePresence() {
    const now = Date.now();
    let hasChanges = false;
    Object.keys(this.cachedPresence).forEach(uid => {
      if (now - this.cachedPresence[uid].last_active > 45000) {
        delete this.cachedPresence[uid];
        hasChanges = true;
      }
    });
    if (hasChanges) {
      this.saveLocalPresence();
      this.notifyPresenceListeners();
    }
  }

  // --- Public Subscription Methods ---
  public subscribeToState(callback: StateListener): () => void {
    this.stateListeners.add(callback);
    callback(this.cachedGameState);
    return () => {
      this.stateListeners.delete(callback);
    };
  }

  public subscribeToStateDeltas(callback: StateDeltaListener): () => void {
    this.stateDeltaListeners.add(callback);
    return () => {
      this.stateDeltaListeners.delete(callback);
    };
  }

  public subscribeToQuestionSync(callback: (isSyncing: boolean) => void): () => void {
    this.questionSyncListeners.add(callback);
    callback(this.isSyncingQuestion);
    return () => {
      this.questionSyncListeners.delete(callback);
    };
  }

  public getIsSyncingQuestion(): boolean {
    return this.isSyncingQuestion;
  }

  public triggerQuestionSyncPulse(durationMs: number = 380): void {
    this.isSyncingQuestion = true;
    this.questionSyncListeners.forEach(listener => {
      try {
        listener(true);
      } catch (e) {}
    });
    if (this.questionSyncTimeout) {
      clearTimeout(this.questionSyncTimeout);
    }
    this.questionSyncTimeout = setTimeout(() => {
      this.isSyncingQuestion = false;
      this.questionSyncTimeout = null;
      this.questionSyncListeners.forEach(listener => {
        try {
          listener(false);
        } catch (e) {}
      });
    }, durationMs);
  }

  private notifyAdminSyncListeners(): void {
    const snapshot: FirestoreAdminSyncStatus = {
      ...this.adminSyncStatus,
      isFirestoreConnected: this.getIsFirebaseConnected(),
    };
    this.adminSyncListeners.forEach((listener) => {
      try {
        listener(snapshot);
      } catch (e) {}
    });
  }

  private updateAdminSyncStatus(patch: Partial<FirestoreAdminSyncStatus>): void {
    this.adminSyncStatus = {
      ...this.adminSyncStatus,
      ...patch,
      isFirestoreConnected: patch.isFirestoreConnected ?? this.getIsFirebaseConnected(),
    };
    this.notifyAdminSyncListeners();
  }

  private scheduleAdminSyncIdleReset(delayMs: number = 3500): void {
    if (this.adminSyncResetTimer) {
      clearTimeout(this.adminSyncResetTimer);
      this.adminSyncResetTimer = null;
    }
    this.adminSyncResetTimer = setTimeout(() => {
      this.adminSyncResetTimer = null;
      if (this.adminSyncStatus.phase === 'SYNCED' && this.activeFirestoreWrites === 0 && !this.updateGameStateTimeout) {
        this.updateAdminSyncStatus({
          phase: 'IDLE',
          actionKey: null,
          actionLabel: null,
          pendingCount: 0,
          startedAt: null,
          errorMessage: null,
        });
      }
    }, delayMs);
    if (typeof (this.adminSyncResetTimer as any)?.unref === 'function') {
      (this.adminSyncResetTimer as any).unref();
    }
  }

  private inferAdminActionMeta(newState: Partial<GameState>, meta?: AdminSyncActionMeta): { actionKey: string; actionLabel: string } {
    if (meta?.actionKey && meta?.actionLabel) {
      return { actionKey: meta.actionKey, actionLabel: meta.actionLabel };
    }
    if (newState.question_id !== undefined && newState.status === 'STANDBY') {
      return {
        actionKey: meta?.actionKey || 'LOAD_QUESTION',
        actionLabel: meta?.actionLabel || `Nạp câu hỏi ${newState.question_id}`,
      };
    }
    if (newState.status === 'ACTIVE') {
      return {
        actionKey: meta?.actionKey || 'START_QUESTION',
        actionLabel: meta?.actionLabel || 'Mở câu hỏi & đếm ngược',
      };
    }
    if (newState.status === 'LOCKED') {
      return {
        actionKey: meta?.actionKey || 'LOCK_VOTING',
        actionLabel: meta?.actionLabel || 'Khóa bình chọn',
      };
    }
    if (newState.status === 'REVEAL') {
      return {
        actionKey: meta?.actionKey || 'REVEAL_RESULTS',
        actionLabel: meta?.actionLabel || 'Công bố đáp án',
      };
    }
    if (newState.status === 'STANDBY') {
      return {
        actionKey: meta?.actionKey || 'RETURN_STANDBY',
        actionLabel: meta?.actionLabel || 'Đưa về chế độ chờ',
      };
    }
    if (newState.lobby_locked !== undefined) {
      return {
        actionKey: meta?.actionKey || 'LOBBY_LOCK',
        actionLabel: meta?.actionLabel || (newState.lobby_locked ? 'Khóa sảnh chờ' : 'Mở sảnh chờ'),
      };
    }
    return {
      actionKey: meta?.actionKey || 'GAME_STATE_UPDATE',
      actionLabel: meta?.actionLabel || 'Cập nhật trạng thái sân khấu',
    };
  }

  public getAdminSyncStatus(): FirestoreAdminSyncStatus {
    return {
      ...this.adminSyncStatus,
      isFirestoreConnected: this.getIsFirebaseConnected(),
    };
  }

  public subscribeToAdminSyncStatus(callback: (status: FirestoreAdminSyncStatus) => void): () => void {
    this.adminSyncListeners.add(callback);
    callback(this.getAdminSyncStatus());
    return () => {
      this.adminSyncListeners.delete(callback);
    };
  }

  public subscribeToResponses(callback: ResponseListener): () => void {
    this.responseListeners.add(callback);
    const currentQResponses = this.cachedResponses[this.cachedGameState.question_id] || {};
    callback(currentQResponses);
    return () => {
      this.responseListeners.delete(callback);
    };
  }

  public subscribeToAllResponses(callback: AllResponsesListener): () => void {
    this.allResponsesListeners.add(callback);
    callback(this.cachedResponses);
    return () => {
      this.allResponsesListeners.delete(callback);
    };
  }

  public subscribeToPresence(callback: PresenceListener): () => void {
    this.presenceListeners.add(callback);
    const activeCount = Object.values(this.cachedPresence).filter(p => p.online && (Date.now() - p.last_active < 30000)).length;
    callback(Math.max(1, activeCount), this.cachedPresence);
    return () => {
      this.presenceListeners.delete(callback);
    };
  }

  public subscribeToPing(callback: (info: PingInfo) => void): () => void {
    this.pingListeners.add(callback);
    callback(this.currentPingInfo);
    if (Date.now() - this.currentPingInfo.lastChecked > 15000) {
      this.measurePing();
    }
    return () => {
      this.pingListeners.delete(callback);
    };
  }

  public getPingInfo(): PingInfo {
    return this.currentPingInfo;
  }

  private notifyPingListeners() {
    const info = this.currentPingInfo;
    const notify = () => {
      this.pingListeners.forEach(listener => {
        try {
          listener(info);
        } catch (e) {
          console.warn('Error in ping listener:', e);
        }
      });
    };
    if (typeof queueMicrotask === 'function') {
      queueMicrotask(notify);
    } else {
      setTimeout(notify, 0);
    }
  }

  private recordLatencyPoint(latencyMs: number | null, quality: PingQuality) {
    const now = Date.now();
    const timeFormatted = new Date(now).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const isOnline = latencyMs !== null && quality !== 'offline';

    const newPoint: LatencyHistoryPoint = {
      timestamp: now,
      timeFormatted,
      latencyMs: latencyMs,
      displayLatency: isOnline ? (latencyMs as number) : 0,
      quality,
      status: isOnline ? 'ONLINE' : 'OFFLINE'
    };

    // Keep points within the last 5 minutes (300,000 ms)
    const cutoff = now - (5 * 60 * 1000);
    this.latencyHistory = [...this.latencyHistory.filter(p => p.timestamp >= cutoff), newPoint];

    const stats = this.calculateLatencyStats();
    this.latencyHistoryListeners.forEach(listener => listener(this.latencyHistory, stats));
  }

  public calculateLatencyStats(): LatencyStats {
    return calculateLatencyStatsFromHistory(this.latencyHistory, this.currentPingInfo.latencyMs);
  }

  public subscribeToLatencyHistory(callback: (history: LatencyHistoryPoint[], stats: LatencyStats) => void): () => void {
    this.latencyHistoryListeners.add(callback);
    callback(this.latencyHistory, this.calculateLatencyStats());
    return () => {
      this.latencyHistoryListeners.delete(callback);
    };
  }

  public getLatencyHistory(): LatencyHistoryPoint[] {
    return this.latencyHistory;
  }

  public getLatencyStats(): LatencyStats {
    return this.calculateLatencyStats();
  }

  public async measurePing(): Promise<PingInfo> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.currentPingInfo = {
        latencyMs: null,
        quality: 'offline',
        lastChecked: Date.now()
      };
      this.recordLatencyPoint(null, 'offline');
      this.notifyPingListeners();
      return this.currentPingInfo;
    }

    const startTime = performance.now();
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = setTimeout(() => {
        try { controller?.abort(); } catch {}
      }, 4000);

      try {
        if (typeof fetch === 'function') {
          const resp = await fetch(`/api/health?t=${Date.now()}`, {
            method: 'GET',
            cache: 'no-store',
            signal: controller?.signal,
          });
          if (!resp.ok) {
            throw new Error(`Health ping HTTP ${resp.status}`);
          }
        } else if (this.db) {
          await getDoc(doc(this.db, 'game_state', 'current'));
        }
      } finally {
        clearTimeout(timer);
      }

      const rtt = Math.round(performance.now() - startTime);

      let quality: PingQuality = 'excellent';
      if (rtt < 100) {
        quality = 'excellent';
      } else if (rtt < 250) {
        quality = 'good';
      } else if (rtt < 500) {
        quality = 'fair';
      } else {
        quality = 'poor';
      }

      this.currentPingInfo = {
        latencyMs: rtt,
        quality,
        lastChecked: Date.now()
      };
      this.recordLatencyPoint(rtt, quality);
      this.notifyPingListeners();
      return this.currentPingInfo;
    } catch {
      this.currentPingInfo = {
        latencyMs: null,
        quality: 'offline',
        lastChecked: Date.now()
      };
      this.recordLatencyPoint(null, 'offline');
      this.notifyPingListeners();
      return this.currentPingInfo;
    }
  }

  // --- Operations / Mutations ---

  private removeUndefined<T>(obj: T, seen = new WeakSet<object>(), depth = 0): T {
    if (obj === null || typeof obj !== 'object' || depth > 32) return obj;
    if (seen.has(obj as object)) return obj;
    if (typeof obj === 'object') {
      seen.add(obj as object);
    }
    if (Array.isArray(obj)) return obj.map(item => this.removeUndefined(item, seen, depth + 1)) as unknown as T;
    const clean: any = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        const val = (obj as any)[key];
        if (val !== undefined) {
          clean[key] = this.removeUndefined(val, seen, depth + 1);
        }
      }
    }
    return clean as T;
  }

  public async autoAssignTeamsRoundRobin(): Promise<number> {
    if (!this.db) return 0;
    if (!this.cachedGameState.teams || this.cachedGameState.teams.length === 0) return 0;
    
    try {
      const usersRef = collection(this.db, 'users');
      const snap = await getDocs(usersRef);
      const users = [];
      snap.forEach(docSnap => {
        const data = docSnap.data();
        if (data && data.uid) {
          users.push(data);
        }
      });
      
      // Sort by join time
      users.sort((a, b) => (a.registeredAt || 0) - (b.registeredAt || 0));
      
      const batch = writeBatch(this.db);
      const teams = this.cachedGameState.teams;
      let batchCount = 0;
      let updatedUsers = 0;
      
      for (let i = 0; i < users.length; i++) {
        const user = users[i];
        const team = teams[i % teams.length];
        
        if (user.teamId !== team.id) {
          const userRef = doc(this.db, 'users', user.uid);
          batch.update(userRef, { 
            teamId: team.id,
            teamName: team.name
          });
          batchCount++;
          updatedUsers++;
          
          if (batchCount >= 490) {
            await batch.commit();
            batchCount = 0;
          }
        }
      }
      
      if (batchCount > 0) {
        await batch.commit();
      }
      
      return updatedUsers;
    } catch (e) {
      console.error('Error auto assigning teams:', e);
      return 0;
    }
  }

  public async reShuffleTeamsRandomly(): Promise<number> {
    if (!this.db) return 0;
    if (!this.cachedGameState.teams || this.cachedGameState.teams.length === 0) return 0;
    
    try {
      const usersRef = collection(this.db, 'users');
      const snap = await getDocs(usersRef);
      const onlineUsers = [];
      const now = Date.now();
      snap.forEach(docSnap => {
        const data = docSnap.data();
        const presence = this.cachedPresence[data.uid];
        const isOnline = presence && presence.online && (now - presence.last_active < 120000);
        if (data && data.uid && isOnline) {
          onlineUsers.push(data);
        }
      });
      
      const shuffledUsers = secureShuffle(onlineUsers);
      
      const batch = writeBatch(this.db);
      const teams = this.cachedGameState.teams;
      let batchCount = 0;
      let updatedUsers = 0;
      
      for (let i = 0; i < shuffledUsers.length; i++) {
        const user = shuffledUsers[i];
        const team = teams[i % teams.length];
        
        if (user.teamId !== team.id) {
          const userRef = doc(this.db, 'users', user.uid);
          batch.update(userRef, { 
            teamId: team.id,
            teamName: team.name
          });
          batchCount++;
          updatedUsers++;
          
          if (batchCount >= 490) {
            await batch.commit();
            batchCount = 0;
          }
        }
      }
      
      if (batchCount > 0) {
        await batch.commit();
      }
      
      return updatedUsers;
    } catch (e) {
      console.error('Error shuffling teams:', e);
      return 0;
    }
  }

  public updateGameState(newState: Partial<GameState>, meta?: AdminSyncActionMeta): Promise<void> {
    const prev = this.cachedGameState;
    const resolvedMeta = this.inferAdminActionMeta(newState, meta);
    const updated: GameState = { ...prev, ...newState, last_updated: Date.now() };

    // Detect and record audit logs for major state changes
    if (newState.lobby_locked !== undefined && newState.lobby_locked !== prev.lobby_locked) {
      this.addLocalAuditLog(
        'ADMIN_LOBBY_TOGGLE',
        newState.lobby_locked ? '🔒 Khóa Sảnh Chờ (Lobby Locked)' : '🔓 Mở Sảnh Chờ (Lobby Unlocked)',
        `Cập nhật trạng thái sảnh chờ khán giả: ${newState.lobby_locked ? 'ĐÃ KHÓA TRUY CẬP' : 'CHO PHÉP THAM GIA'}`,
        { field: 'lobby_locked', value: newState.lobby_locked }
      );
    }

    if ((newState as any).qr_config !== undefined || newState.qr_custom_caption !== undefined || newState.show_qr !== undefined) {
      this.addLocalAuditLog(
        'ADMIN_QR_CONFIG_UPDATE',
        '📱 Cập Nhật Cấu Hình Mã QR',
        `Admin đã cập nhật cấu hình mã QR hiển thị sân khấu (Tiêu đề: ${newState.qr_custom_caption || prev.qr_custom_caption || 'Truy cập BTI'}, Hiển thị: ${newState.show_qr ?? prev.show_qr ? 'HIỂN THỊ' : 'ẨN'})`,
        { field: 'qr_config', caption: newState.qr_custom_caption, show_qr: newState.show_qr }
      );
    }

    if (newState.lookup_locked !== undefined && newState.lookup_locked !== prev.lookup_locked) {
      this.addLocalAuditLog(
        'ADMIN_SECURITY_UPDATE',
        newState.lookup_locked ? '🛡️ Khóa Tra Cứu Khán Giả (Anti-Lookup ON)' : '🔓 Mở Tra Cứu Khán Giả (Anti-Lookup OFF)',
        `Cơ chế bảo mật chống tra cứu dữ liệu khán giả: ${newState.lookup_locked ? 'BẬT' : 'TẮT'}`,
        { field: 'lookup_locked', value: newState.lookup_locked }
      );
    }

    if (newState.anti_exit_protection !== undefined && newState.anti_exit_protection !== prev.anti_exit_protection) {
      this.addLocalAuditLog(
        'ADMIN_SECURITY_UPDATE',
        newState.anti_exit_protection ? '🛡️ Bật Chế Độ Chống Thoát Trình Duyệt' : '🔓 Tắt Chế Độ Chống Thoát Trình Duyệt',
        `Cơ chế cảnh báo chống thoát ứng dụng: ${newState.anti_exit_protection ? 'BẬT' : 'TẮT'}`,
        { field: 'anti_exit_protection', value: newState.anti_exit_protection }
      );
    }

    if (newState.seb_mode_enabled !== undefined && newState.seb_mode_enabled !== prev.seb_mode_enabled) {
      this.addLocalAuditLog(
        'ADMIN_SECURITY_UPDATE',
        newState.seb_mode_enabled ? '🔒 Bật Kiosk Chống Gian Lận SEB' : '🔓 Tắt Kiosk Chống Gian Lận SEB',
        `Chế độ Safe Exam Browser Kiosk toàn màn hình: ${newState.seb_mode_enabled ? 'ĐÃ BẬT' : 'ĐÃ TẮT'}`,
        { field: 'seb_mode_enabled', value: newState.seb_mode_enabled }
      );
    }

    if (newState.status !== undefined && newState.status !== prev.status) {
      this.addLocalAuditLog(
        'ADMIN_MATCH_STATUS',
        '⚡ Chuyển Trạng Thái Thi Đấu',
        `Chuyển trạng thái trận đấu từ [${prev.status || 'STANDBY'}] ➔ [${newState.status}]`,
        { field: 'status', from: prev.status, to: newState.status }
      );
    }

    if (newState.question_id !== undefined && newState.question_id !== prev.question_id) {
      this.triggerQuestionSyncPulse(380);
      this.addLocalAuditLog(
        'ADMIN_QUESTION_LOAD',
        '❓ Nạp Câu Hỏi Mới Vào Sân Sân',
        `Đã tải câu hỏi [${newState.question_id}] (${newState.round_name || prev.round_name || 'Vòng thi'})`,
        { field: 'question_id', value: newState.question_id }
      );
    } else if (newState.status === 'ACTIVE' && prev.status !== 'ACTIVE') {
      this.triggerQuestionSyncPulse(340);
    }

    const nowTs = Date.now();
    this.applyIncrementalGameStateUpdate({
      ...newState,
      last_updated: nowTs
    }, {
      notifyListeners: true,
      persistLocal: true,
      postBroadcast: true,
      syncPulse: true,
      source: 'local'
    });

    this.pendingGameStateDelta = {
      ...this.pendingGameStateDelta,
      ...newState,
      last_updated: nowTs,
    };
    
    if (this.db && this.isFirebaseConnected) {
      if (this.adminSyncResetTimer) {
        clearTimeout(this.adminSyncResetTimer);
        this.adminSyncResetTimer = null;
      }
      this.pendingAdminActionMeta = resolvedMeta;

      if (!this.gameStateUpdatePromise) {
        this.gameStateUpdatePromise = new Promise<void>((resolve) => {
          this.gameStateUpdateResolve = resolve;
        });
      }

      if (this.updateGameStateTimeout) {
        clearTimeout(this.updateGameStateTimeout);
      }

      const p = this.gameStateUpdatePromise;

      this.updateAdminSyncStatus({
        phase: 'QUEUED',
        actionKey: resolvedMeta.actionKey,
        actionLabel: resolvedMeta.actionLabel,
        pendingCount: this.activeFirestoreWrites + 1,
        startedAt: nowTs,
        errorMessage: null,
        isFirestoreConnected: true,
      });
      
      this.updateGameStateTimeout = setTimeout(async () => {
        const batchMeta = this.pendingAdminActionMeta || resolvedMeta;
        this.pendingAdminActionMeta = null;
        const resolve = this.gameStateUpdateResolve;
        this.gameStateUpdatePromise = null;
        this.gameStateUpdateResolve = null;
        this.updateGameStateTimeout = null;

        const deltaPayload = this.removeUndefined(this.pendingGameStateDelta);
        this.pendingGameStateDelta = {};

        if (Object.keys(deltaPayload).length === 0) {
          if (resolve) resolve();
          return;
        }

        this.activeFirestoreWrites += 1;
        const writeStartedAt = Date.now();
        this.updateAdminSyncStatus({
          phase: 'SYNCING',
          actionKey: batchMeta.actionKey,
          actionLabel: batchMeta.actionLabel,
          pendingCount: this.activeFirestoreWrites + (this.updateGameStateTimeout ? 1 : 0),
          startedAt: writeStartedAt,
          errorMessage: null,
          isFirestoreConnected: true,
        });

        try {
          try {
            await updateDoc(doc(this.db!, 'game_state', 'current'), deltaPayload as any);
          } catch (err: any) {
            if (err?.code === 'not-found' || /no document to update/i.test(String(err?.message || ''))) {
              const cleanedFull = this.removeUndefined(this.cachedGameState);
              await setDoc(doc(this.db!, 'game_state', 'current'), cleanedFull);
            } else {
              throw err;
            }
          }

          const completedAt = Date.now();
          const latencyMs = Math.max(1, completedAt - writeStartedAt);
          this.activeFirestoreWrites = Math.max(0, this.activeFirestoreWrites - 1);
          const hasPendingFollowup = Boolean(this.updateGameStateTimeout) || this.activeFirestoreWrites > 0;

          if (!hasPendingFollowup) {
            this.updateAdminSyncStatus({
              phase: 'SYNCED',
              actionKey: batchMeta.actionKey,
              actionLabel: batchMeta.actionLabel,
              pendingCount: 0,
              startedAt: writeStartedAt,
              lastSyncedAt: completedAt,
              lastLatencyMs: latencyMs,
              errorMessage: null,
              isFirestoreConnected: true,
            });
            this.scheduleAdminSyncIdleReset(3500);
          } else {
            this.updateAdminSyncStatus({
              phase: this.activeFirestoreWrites > 0 ? 'SYNCING' : 'QUEUED',
              pendingCount: this.activeFirestoreWrites + (this.updateGameStateTimeout ? 1 : 0),
              lastSyncedAt: completedAt,
              lastLatencyMs: latencyMs,
              isFirestoreConnected: true,
            });
          }
        } catch (err: any) {
          console.error('Failed to update game_state in Firestore:', err);
          this.activeFirestoreWrites = Math.max(0, this.activeFirestoreWrites - 1);
          this.updateAdminSyncStatus({
            phase: 'ERROR',
            actionKey: batchMeta.actionKey,
            actionLabel: batchMeta.actionLabel,
            pendingCount: this.activeFirestoreWrites + (this.updateGameStateTimeout ? 1 : 0),
            errorMessage: err?.message || 'Lỗi đồng bộ Firestore',
            isFirestoreConnected: this.getIsFirebaseConnected(),
          });
        } finally {
          if (resolve) resolve();
        }
      }, 280); // 280ms debounce with delta writes
      
      return p;
    }
    
    return Promise.resolve();
  }

  private notifyLeaderboardSummaryListeners() {
    this.leaderboardSummaryListeners.forEach((listener) => {
      try {
        listener(this.cachedLeaderboardSummary);
      } catch {}
    });
  }

  public getLeaderboardSummary(): LeaderboardSummaryDoc | null {
    return this.cachedLeaderboardSummary;
  }

  public subscribeToLeaderboardSummary(callback: (summary: LeaderboardSummaryDoc | null) => void): () => void {
    this.leaderboardSummaryListeners.add(callback);
    callback(this.cachedLeaderboardSummary);
    return () => {
      this.leaderboardSummaryListeners.delete(callback);
    };
  }

  public async publishLeaderboardSummary(summary: Omit<LeaderboardSummaryDoc, 'updatedAt'> & { updatedAt?: number }): Promise<void> {
    const normalized: LeaderboardSummaryDoc = {
      ...summary,
      entries: Array.isArray(summary.entries) ? summary.entries.slice(0, 150) : [],
      teamScores: Array.isArray(summary.teamScores) ? summary.teamScores.slice(0, 20) : [],
      updatedAt: summary.updatedAt ?? Date.now(),
    };
    this.cachedLeaderboardSummary = normalized;
    this.notifyLeaderboardSummaryListeners();
    if (!this.db || !this.isFirebaseConnected) return;
    try {
      await setDoc(
        doc(this.db, 'leaderboard_summary', 'current'),
        this.removeUndefined(normalized)
      );
    } catch (err) {
      if (!isPermissionDeniedError(err)) {
        console.warn('Failed to publish leaderboard_summary:', err);
      }
    }
  }

  private checkAndFilterSpam(text: string): { isSpam: boolean; filteredText: string } {
    return checkAndFilterSpamText(text);
  }

  public async submitResponse(questionId: string, uid: string, response: UserResponse): Promise<void> {
    if (!this.cachedResponses[questionId]) this.cachedResponses[questionId] = {};

    let processedResponse = { ...response };
    const currentRoundType = this.cachedGameState.round_type;
    const isTextEntry = currentRoundType === 'SHORT_ANSWER' || currentRoundType === 'FILL_IN_BLANK' || currentRoundType === 'VCNV';
    
    if (isTextEntry && processedResponse.choice) {
      const { isSpam, filteredText } = this.checkAndFilterSpam(processedResponse.choice);
      processedResponse.choice = filteredText;
      
      if (isSpam) {
        if (!this.spamCounters[questionId]) this.spamCounters[questionId] = 0;
        this.spamCounters[questionId]++;
        
        // Cảnh báo Admin nếu có quá nhiều câu trả lời spam/vi phạm (ngưỡng = 5)
        if (this.spamCounters[questionId] === 5) {
          this.adminAlertListeners.forEach(cb => cb('Hệ thống Auto-Moderation phát hiện nhiều câu trả lời điền từ có dấu hiệu spam hoặc vi phạm từ ngữ ở câu hỏi hiện tại. Vui lòng kiểm tra!'));
          if (this.broadcastChannel) {
            this.broadcastChannel.postMessage({ type: 'ADMIN_ALERT', payload: 'Hệ thống Auto-Moderation phát hiện nhiều câu trả lời điền từ có dấu hiệu spam hoặc vi phạm từ ngữ ở câu hỏi hiện tại. Vui lòng kiểm tra!' });
          }
          this.logActivity(
            'SYSTEM_ALERT', 
            'Auto-Moderation', 
            `Đã đạt ngưỡng 5 câu trả lời vi phạm/spam ở câu hỏi ${questionId}.`, 
            { questionId, spamCount: this.spamCounters[questionId] }
          );
        }
      }
    }

    const offlineStorageEnabled = getOfflineModeEnabled();
    const isNetworkOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    const isDisconnected = !this.db || !this.getIsFirebaseConnected() || isNetworkOffline;

    const backupAndQueueLocally = (autoQueued: boolean) => {
      this.cachedResponses = {
        ...this.cachedResponses,
        [questionId]: {
          ...(this.cachedResponses[questionId] || {}),
          [uid]: processedResponse
        }
      };
      this.saveLocalResponses();
      recordLocalQuizProgress({
        uid,
        questionId,
        roundName: this.cachedGameState.round_name,
        roundType: this.cachedGameState.round_type,
        choice: processedResponse.choice,
        timestamp: processedResponse.timestamp || Date.now(),
      });
      const respId = `resp_${questionId}_${uid}_${Date.now()}`;
      const respSavedAt = processedResponse.timestamp || Date.now();
      enqueuePendingSyncItem({
        id: respId,
        type: 'response',
        questionId,
        uid,
        payload: { ...processedResponse, isOfflineSync: true },
        savedAt: respSavedAt,
        autoQueued,
      });
      enqueueResponseForBackgroundSync({
        id: respId,
        dedupeKey: buildPendingDedupeKey('response', uid, questionId),
        payload: { questionId, uid, response: { ...processedResponse, isOfflineSync: true } },
        savedAt: respSavedAt,
      }).catch(() => {});
      this.notifyResponseListeners();
      if (this.broadcastChannel) {
        this.broadcastChannel.postMessage({ type: 'RESPONSE_ADDED', payload: { questionId, uid, response: processedResponse } });
      }
    };

    if (isDisconnected) {
      const decision = resolveAutoQueueDecision({
        isOfflineModeEnabled: offlineStorageEnabled,
        isNetworkConnected: false,
      });
      if (decision === 'QUEUE_LOCALLY') {
        backupAndQueueLocally(!offlineStorageEnabled);
        return;
      }
      throw new Error('OFFLINE_MODE_DISABLED');
    }

    // Optimistically update in-memory UI & local backup snapshot
    const isNewResponse = !this.cachedResponses[questionId]?.[uid];
    this.cachedResponses = {
      ...this.cachedResponses,
      [questionId]: {
        ...(this.cachedResponses[questionId] || {}),
        [uid]: processedResponse
      }
    };
    this.notifyResponseListeners();
    if (this.broadcastChannel) {
      this.broadcastChannel.postMessage({ type: 'RESPONSE_ADDED', payload: { questionId, uid, response: processedResponse } });
    }
    if (offlineStorageEnabled) {
      this.saveLocalResponses();
      recordLocalQuizProgress({
        uid,
        questionId,
        roundName: this.cachedGameState.round_name,
        roundType: this.cachedGameState.round_type,
        choice: processedResponse.choice,
        timestamp: processedResponse.timestamp || Date.now(),
      });
    }

    const docPath = `responses/${questionId}_${uid}`;
    try {
      await this.withWriteTimeout(
        setDoc(doc(this.db!, 'responses', `${questionId}_${uid}`), this.removeUndefined({ questionId, uid, response: processedResponse })),
        4500
      );
      if (offlineStorageEnabled) {
        saveOfflineSyncMeta({
          ...getOfflineSyncMeta(),
          lastSyncedAt: Date.now(),
          lastSyncError: null,
        });
      }
      if (isNewResponse) {
        const userName = processedResponse.user_info?.name || 'Khán giả';
        this.logActivity('QUESTION_SUBMITTED', 'Gửi câu trả lời', `${userName} đã gửi đáp án cho câu hỏi ${questionId}.`, { questionId, uid, choice: processedResponse.choice });
      }
    } catch (err: any) {
      if (err?.code === 'permission-denied' || /insufficient permissions/i.test(String(err?.message || ''))) {
        handleFirestoreError(err, OperationType.WRITE, docPath);
      }
      const isTransient = isOfflineOrTransientNetworkError(err) || (typeof navigator !== 'undefined' && !navigator.onLine);
      this.setFirebaseConnected(false);
      const decision = resolveAutoQueueDecision({
        isOfflineModeEnabled: offlineStorageEnabled,
        isNetworkConnected: !isTransient,
        isTransientFailure: isTransient,
      });
      if (decision === 'QUEUE_LOCALLY') {
        backupAndQueueLocally(!offlineStorageEnabled);
        console.warn('Network interrupted during submit — auto-queued locally for sync:', err?.message || err);
        return;
      }
      delete this.cachedResponses[questionId][uid];
      this.notifyResponseListeners();
      throw err;
    }
  }

  public async saveUserProfile(userInfo: UserInfo): Promise<void> {
    if (!userInfo?.uid) return;
    const offlineStorageEnabled = getOfflineModeEnabled();
    const isDisconnected = !this.db || !this.getIsFirebaseConnected() || (typeof navigator !== 'undefined' && !navigator.onLine);

    const queueProfileLocally = (autoQueued: boolean) => {
      recordLocalQuizProgress({
        uid: userInfo.uid,
        timestamp: Date.now(),
      });
      const profileId = `profile_${userInfo.uid}_${Date.now()}`;
      const profileSavedAt = Date.now();
      enqueuePendingSyncItem({
        id: profileId,
        type: 'user_profile',
        uid: userInfo.uid,
        payload: userInfo,
        savedAt: profileSavedAt,
        autoQueued,
      });
      enqueueResponseForBackgroundSync({
        id: profileId,
        dedupeKey: buildPendingDedupeKey('user_profile', userInfo.uid),
        payload: { uid: userInfo.uid, userInfo },
        savedAt: profileSavedAt,
      }).catch(() => {});
    };

    if (offlineStorageEnabled) {
      recordLocalQuizProgress({
        uid: userInfo.uid,
        timestamp: Date.now(),
      });
    }

    if (isDisconnected) {
      const decision = resolveAutoQueueDecision({
        isOfflineModeEnabled: offlineStorageEnabled,
        isNetworkConnected: false,
      });
      if (decision === 'QUEUE_LOCALLY') {
        queueProfileLocally(!offlineStorageEnabled);
        return;
      }
      throw new Error('OFFLINE_MODE_DISABLED');
    }

    const docPath = `users/${userInfo.uid}`;
    try {
      await this.withWriteTimeout(
        setDoc(doc(this.db!, 'users', userInfo.uid), this.removeUndefined(userInfo), { merge: true }),
        4500
      );
    } catch (err: any) {
      if (err?.code === 'permission-denied' || /insufficient permissions/i.test(String(err?.message || ''))) {
        handleFirestoreError(err, OperationType.WRITE, docPath);
      }
      const isTransient = isOfflineOrTransientNetworkError(err) || (typeof navigator !== 'undefined' && !navigator.onLine);
      this.setFirebaseConnected(false);
      const decision = resolveAutoQueueDecision({
        isOfflineModeEnabled: offlineStorageEnabled,
        isNetworkConnected: !isTransient,
        isTransientFailure: isTransient,
      });
      if (decision === 'QUEUE_LOCALLY') {
        queueProfileLocally(!offlineStorageEnabled);
        console.warn('Failed to update user profile in Firestore (auto-queued locally):', err);
        return;
      }
      throw err;
    }
  }

  public async sendPresencePing(userInfo: UserInfo): Promise<void> {
    const { uid, name, mssv } = userInfo;
    if (!uid) return;
    const now = Date.now();
    const isNew = !this.cachedPresence[uid] || !this.cachedPresence[uid].online;
    this.cachedPresence[uid] = { online: true, last_active: now, name: name || '', mssv: mssv || '' };
    this.saveLocalPresence();
    this.notifyPresenceListeners();
    if (this.broadcastChannel) this.broadcastChannel.postMessage({ type: 'PRESENCE_PING', payload: { uid, info: { name: name || '', mssv: mssv || '' } } });
    
    if (this.db && this.isFirebaseConnected) {
      try {
        await setDoc(doc(this.db, 'presence', uid), this.removeUndefined({ online: true, last_active: now, name: name || '', mssv: mssv || '' }), { merge: true });
        if (isNew) {
          this.logActivity('USER_JOINED', 'Khán giả tham gia', `${name || 'Khán giả'} (${mssv || 'Khách'}) đã tham gia hoặc kết nối lại.`, { uid, name: name || '', mssv: mssv || '' });
        }
      } catch {}
    }
  }

  // --- QR Scan Tracking, History & Hourly Trends Analytics ---

  public notifyScanEventListeners() {
    const { hourlyData, metrics } = this.computeHourlyScanData(this.cachedScanEvents, 'today');
    this.scanEventsListeners.forEach(listener => {
      try {
        listener(this.cachedScanEvents, hourlyData, metrics);
      } catch (e) {
        console.warn('Error in scanEventListener:', e);
      }
    });
  }

  public subscribeToScanEvents(
    callback: (events: QrScanEvent[], hourlyData: HourlyScanDataPoint[], metrics: QrScanTrendMetrics) => void
  ): () => void {
    this.scanEventsListeners.add(callback);
    const { hourlyData, metrics } = this.computeHourlyScanData(this.cachedScanEvents, 'today');
    callback(this.cachedScanEvents, hourlyData, metrics);
    return () => {
      this.scanEventsListeners.delete(callback);
    };
  }

  public getScanEvents(): QrScanEvent[] {
    return this.cachedScanEvents;
  }

  public generateSeedScanEvents(count: number = 42): QrScanEvent[] {
    return generateSeedScanEventsData(count);
  }

  public computeHourlyScanData(
    eventsList: QrScanEvent[] = this.cachedScanEvents,
    timeRange: 'today' | 'last12h' | 'all' = 'today'
  ): { hourlyData: HourlyScanDataPoint[]; metrics: QrScanTrendMetrics } {
    return computeHourlyScanDataFromEvents(
      eventsList,
      Number(this.cachedGameState.qr_scan_count) || 0,
      timeRange
    );
  }

  public async recordQrScan(source: string = 'qr', deviceType?: string): Promise<void> {
    const current = Number(this.cachedGameState.qr_scan_count) || 0;
    const now = Date.now();
    const d = new Date(now);
    const hoursStr = `${String(d.getHours()).padStart(2, '0')}:00`;
    const dayStr = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    
    const newScanEvent: QrScanEvent = {
      id: getSecureRandomId(`scan_${now}_`, 7),
      timestamp: now,
      timestamp_iso: d.toISOString(),
      hour_key: `${dayStr} ${hoursStr}`,
      hour_number: d.getHours(),
      day_str: dayStr,
      source: source || 'mobile_qr',
      device_type: deviceType || (typeof navigator !== 'undefined' && /mobile/i.test(navigator.userAgent) ? 'Mobile' : 'Desktop'),
      round_context: this.cachedGameState.round_name || 'BTI 2027'
    };

    this.cachedScanEvents = [...this.cachedScanEvents, newScanEvent];
    this.saveLocalScanEvents();
    this.notifyScanEventListeners();

    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage({
          type: 'QR_SCAN_EVENT_ADDED',
          payload: newScanEvent
        });
      } catch (e) {}
    }

    await this.updateGameState({
      qr_scan_count: current + 1,
      last_scan_at: now,
    });

    if (this.db && this.isFirebaseConnected) {
      try {
        await addDoc(collection(this.db, 'qr_scans'), newScanEvent);
      } catch (err) {
        console.warn('Failed to record QR scan document in Firestore:', err);
      }
    }

    this.logActivity('QR_SCANNED', 'Khán giả quét QR', `Ghi nhận 1 lượt quét QR mới (${source}). Tổng cộng: ${current + 1} lượt.`, { source, count: current + 1, scanEvent: newScanEvent });
  }

  public async resetQrScanCount(): Promise<void> {
    this.cachedScanEvents = [];
    this.saveLocalScanEvents();
    this.notifyScanEventListeners();

    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage({
          type: 'QR_SCAN_EVENTS_CLEARED',
          payload: { timestamp: Date.now() }
        });
      } catch (e) {}
    }

    await this.updateGameState({
      qr_scan_count: 0,
      last_scan_at: 0,
    });

    if (this.db && this.isFirebaseConnected) {
      try {
        const querySnapshot = await getDocs(collection(this.db, 'qr_scans'));
        querySnapshot.forEach(async (docSnap) => {
          await deleteDoc(docSnap.ref);
        });
      } catch (err) {
        console.warn('Failed to clear qr_scans collection in Firestore:', err);
      }
    }

    this.logActivity('QR_RESET', 'Đặt lại bộ đếm QR & Lịch sử xu hướng', 'Admin đã đặt lại bộ đếm số lượt quét QR về 0.');
  }

  public async adjustQrScanCount(delta: number): Promise<void> {
    const current = Number(this.cachedGameState.qr_scan_count) || 0;
    const updated = Math.max(0, current + delta);
    const now = Date.now();

    if (delta > 0) {
      const addedEvents: QrScanEvent[] = [];
      const d = new Date(now);
      const hoursStr = `${String(d.getHours()).padStart(2, '0')}:00`;
      const dayStr = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

      for (let i = 0; i < delta; i++) {
        const evt: QrScanEvent = {
          id: getSecureRandomId(`manual_scan_${now}_${i}_`, 6),
          timestamp: now + i * 50,
          timestamp_iso: new Date(now + i * 50).toISOString(),
          hour_key: `${dayStr} ${hoursStr}`,
          hour_number: d.getHours(),
          day_str: dayStr,
          source: 'admin_test',
          device_type: 'Simulator',
          round_context: this.cachedGameState.round_name || 'BTI 2027'
        };
        addedEvents.push(evt);

        if (this.db && this.isFirebaseConnected) {
          try {
            addDoc(collection(this.db, 'qr_scans'), evt);
          } catch (e) {}
        }
      }

      this.cachedScanEvents = [...this.cachedScanEvents, ...addedEvents];
      this.saveLocalScanEvents();
      this.notifyScanEventListeners();
    } else if (delta < 0 && this.cachedScanEvents.length > 0) {
      const removeCount = Math.min(this.cachedScanEvents.length, Math.abs(delta));
      this.cachedScanEvents = this.cachedScanEvents.slice(0, this.cachedScanEvents.length - removeCount);
      this.saveLocalScanEvents();
      this.notifyScanEventListeners();
    }

    await this.updateGameState({
      qr_scan_count: updated,
      last_scan_at: delta > 0 ? now : this.cachedGameState.last_scan_at,
    });
  }

  public async generateSampleScanHistory(targetCount: number = 65): Promise<void> {
    const seedEvents = this.generateSeedScanEvents(targetCount);
    this.cachedScanEvents = seedEvents;
    this.saveLocalScanEvents();
    this.notifyScanEventListeners();

    await this.updateGameState({
      qr_scan_count: seedEvents.length,
      last_scan_at: Date.now()
    });

    if (this.db && this.isFirebaseConnected) {
      try {
        // Upload batch of seed events
        const recentSeed = seedEvents.slice(-20);
        for (const evt of recentSeed) {
          await addDoc(collection(this.db, 'qr_scans'), evt);
        }
      } catch (e) {
        console.warn('Failed to seed qr_scans to Firestore:', e);
      }
    }

    this.logActivity(
      'ADMIN_CONTROL', 
      'Tạo dữ liệu xu hướng quét mẫu', 
      `Admin đã khởi tạo bộ dữ liệu phân bổ ${seedEvents.length} lượt quét theo từng khung giờ trong ngày.`
    );
  }

  // --- QR Code History (Last 5 Generated Configurations) ---
  public async pushQrHistory(item: QrHistoryItem): Promise<void> {
    const currentHistory = Array.isArray(this.cachedGameState.qr_history) ? [...this.cachedGameState.qr_history] : [];
    
    // Deduplication check: Do not push if identical to the most recent configuration
    if (currentHistory.length > 0) {
      const latest = currentHistory[0];
      if (
        latest.palette === item.palette &&
        latest.size === item.size &&
        latest.transparentBg === item.transparentBg &&
        (latest.caption || '') === (item.caption || '') &&
        latest.url === item.url
      ) {
        return; // Already in history as latest
      }
    }

    // Keep up to 5 most recent QR versions (LIFO)
    const newHistory = [item, ...currentHistory.filter(h => h.id !== item.id)].slice(0, 5);
    await this.updateGameState({
      qr_history: newHistory,
    });
  }

  public async restoreQrHistoryVersion(historyItem: QrHistoryItem): Promise<void> {
    await this.updateGameState({
      qr_color_palette: historyItem.palette,
      qr_code_size: historyItem.size,
      qr_transparent_bg: historyItem.transparentBg,
      qr_custom_caption: historyItem.caption || '',
    });
    this.logActivity(
      'QR_RESTORED', 
      'Khôi phục phiên bản QR', 
      `Khôi phục cấu hình QR từ lịch sử (${historyItem.paletteName || historyItem.palette}, ${historyItem.size}px, ${historyItem.transparentBg ? 'Nền trong suốt' : 'Nền đặc'}).`,
      { historyItem }
    );
  }

  public async clearQrHistory(): Promise<void> {
    await this.updateGameState({
      qr_history: [],
    });
    this.logActivity('QR_RESET', 'Xóa lịch sử QR', 'Admin đã xóa sạch danh sách lịch sử cấu hình QR.');
  }

  public async clearResponses(questionId?: string): Promise<void> {
    if (questionId) {
      const next = { ...this.cachedResponses };
      delete next[questionId];
      this.cachedResponses = next;
    } else {
      this.cachedResponses = {};
    }
    this.saveLocalResponses();
    this.notifyResponseListeners();
    if (this.broadcastChannel) this.broadcastChannel.postMessage({ type: 'RESPONSES_CLEARED', payload: { questionId } });
    
    if (this.db && this.isFirebaseConnected) {
      if (this.adminSyncResetTimer) {
        clearTimeout(this.adminSyncResetTimer);
        this.adminSyncResetTimer = null;
      }
      const actionLabel = questionId ? `Xóa phản hồi ${questionId}` : 'Xóa toàn bộ phản hồi';
      this.activeFirestoreWrites += 1;
      const writeStartedAt = Date.now();
      this.updateAdminSyncStatus({
        phase: 'SYNCING',
        actionKey: 'CLEAR_RESPONSES',
        actionLabel,
        pendingCount: this.activeFirestoreWrites + (this.updateGameStateTimeout ? 1 : 0),
        startedAt: writeStartedAt,
        errorMessage: null,
        isFirestoreConnected: true,
      });

      try {
        const targetQuery = questionId
          ? query(collection(this.db, 'responses'), where('questionId', '==', questionId))
          : collection(this.db, 'responses');
        const querySnapshot = await getDocs(targetQuery);
        const docs = querySnapshot.docs;
        for (let i = 0; i < docs.length; i += 400) {
          const batch = writeBatch(this.db);
          const chunk = docs.slice(i, i + 400);
          chunk.forEach(docSnap => batch.delete(docSnap.ref));
          await batch.commit();
        }
        const completedAt = Date.now();
        const latencyMs = Math.max(1, completedAt - writeStartedAt);
        this.activeFirestoreWrites = Math.max(0, this.activeFirestoreWrites - 1);
        const hasPendingFollowup = Boolean(this.updateGameStateTimeout) || this.activeFirestoreWrites > 0;
        if (!hasPendingFollowup) {
          this.updateAdminSyncStatus({
            phase: 'SYNCED',
            actionKey: 'CLEAR_RESPONSES',
            actionLabel,
            pendingCount: 0,
            startedAt: writeStartedAt,
            lastSyncedAt: completedAt,
            lastLatencyMs: latencyMs,
            errorMessage: null,
            isFirestoreConnected: true,
          });
          this.scheduleAdminSyncIdleReset(3500);
        }
      } catch (err: any) {
        console.error('Failed to clear responses in Firestore:', err);
        this.activeFirestoreWrites = Math.max(0, this.activeFirestoreWrites - 1);
        this.updateAdminSyncStatus({
          phase: 'ERROR',
          actionKey: 'CLEAR_RESPONSES',
          actionLabel,
          pendingCount: this.activeFirestoreWrites + (this.updateGameStateTimeout ? 1 : 0),
          errorMessage: err?.message || 'Lỗi xóa phản hồi trên Firestore',
          isFirestoreConnected: this.getIsFirebaseConnected(),
        });
      }
    }
  }

  // --- Emergency Poll Workflow & History Archiving ---
  public computePollHistoryItem(poll: EmergencyPoll): EmergencyPollHistoryItem {
    return computePollHistoryItemData(
      poll,
      this.getEmergencyPollResponses(poll.id),
      this.cachedGameState.round_name || 'Khảo sát trực tiếp'
    );
  }

  public async launchEmergencyPoll(pollData: {
    question: string;
    type?: 'YES_NO' | 'TRUE_FALSE' | 'CUSTOM_2' | 'AGREE_DISAGREE' | 'MULTIPLE_CHOICE' | string;
    options?: Record<string, string>;
    time_limit?: number;
    source_type?: 'ADVISOR' | 'CONTESTANT' | 'JURY' | 'AUDIENCE' | 'HOST';
    source_name?: string;
    context_note?: string;
    correct_option?: string;
  }): Promise<void> {
    const existingPoll = this.cachedGameState.emergency_poll;
    let history = [...(this.cachedGameState.emergency_poll_history || [])];

    // If there was an existing active/revealed/locked poll that wasn't archived yet, archive it
    if (existingPoll && existingPoll.status !== 'DISMISSED') {
      const historyItem = this.computePollHistoryItem(existingPoll);
      const existingIdx = history.findIndex(h => h.id === existingPoll.id);
      if (existingIdx >= 0) {
        history[existingIdx] = historyItem;
      } else {
        history = [historyItem, ...history];
      }
    }

    const pollId = `POLL_${Date.now()}`;
    const defaultOptions = 
      pollData.options && Object.keys(pollData.options).length > 0
        ? pollData.options
        : pollData.type === 'TRUE_FALSE'
        ? { A: 'Đúng', B: 'Sai' }
        : pollData.type === 'AGREE_DISAGREE'
        ? { A: 'Đồng ý', B: 'Không đồng ý' }
        : pollData.type === 'MULTIPLE_CHOICE'
        ? { A: 'Lựa chọn A', B: 'Lựa chọn B', C: 'Lựa chọn C', D: 'Lựa chọn D' }
        : { A: 'Có', B: 'Không' };

    const emergencyPoll: EmergencyPoll = {
      id: pollId,
      question: pollData.question.trim(),
      type: pollData.type || 'YES_NO',
      options: defaultOptions,
      status: 'ACTIVE',
      time_limit: pollData.time_limit ?? 20,
      server_start_time: Date.now(),
      created_at: Date.now(),
      source_type: pollData.source_type || 'HOST',
      source_name: pollData.source_name?.trim() || '',
      context_note: pollData.context_note?.trim() || '',
      correct_option: pollData.correct_option?.trim() || undefined
    };

    await this.updateGameState({
      emergency_poll: emergencyPoll,
      emergency_poll_history: history
    });
  }

  public async lockEmergencyPoll(): Promise<void> {
    if (!this.cachedGameState.emergency_poll) return;
    await this.updateGameState({
      emergency_poll: {
        ...this.cachedGameState.emergency_poll,
        status: 'LOCKED'
      }
    });
  }

  public async revealEmergencyPoll(): Promise<void> {
    const poll = this.cachedGameState.emergency_poll;
    if (!poll) return;

    const revealedPoll: EmergencyPoll = {
      ...poll,
      status: 'REVEALED'
    };

    const historyItem = this.computePollHistoryItem(revealedPoll);
    let history = [...(this.cachedGameState.emergency_poll_history || [])];
    const existingIdx = history.findIndex(h => h.id === poll.id);
    if (existingIdx >= 0) {
      history[existingIdx] = historyItem;
    } else {
      history = [historyItem, ...history];
    }

    await this.updateGameState({
      emergency_poll: revealedPoll,
      emergency_poll_history: history
    });
  }

  public async dismissEmergencyPoll(): Promise<void> {
    const poll = this.cachedGameState.emergency_poll;
    if (!poll) return;

    const historyItem = this.computePollHistoryItem(poll);
    let history = [...(this.cachedGameState.emergency_poll_history || [])];
    const existingIdx = history.findIndex(h => h.id === poll.id);
    if (existingIdx >= 0) {
      history[existingIdx] = historyItem;
    } else {
      history = [historyItem, ...history];
    }

    await this.updateGameState({
      emergency_poll: {
        ...poll,
        status: 'DISMISSED'
      },
      emergency_poll_history: history
    });
  }

  public async deletePollFromHistory(pollId: string): Promise<void> {
    const currentHistory = this.cachedGameState.emergency_poll_history || [];
    const updated = currentHistory.filter(h => h.id !== pollId);
    await this.updateGameState({
      emergency_poll_history: updated
    });
  }

  public async clearPollHistory(): Promise<void> {
    await this.updateGameState({
      emergency_poll_history: []
    });
  }

  public getEmergencyPollResponses(pollId?: string): Record<string, UserResponse> {
    const targetPollId = pollId || this.cachedGameState.emergency_poll?.id;
    if (!targetPollId) return {};
    return this.cachedResponses[`EMERGENCY_POLL_${targetPollId}`] || {};
  }

  public getGameState(): GameState {
    return this.cachedGameState;
  }


  public calculateTeamScores(
    allResponses: Record<string, Record<string, UserResponse>>,
    gameState: GameState
  ): Record<string, { total: number; count: number; average: number }> {
    return calculateTeamScoresFromData(allResponses, gameState);
  }

  public getAllResponses(): Record<string, Record<string, UserResponse>> {
    return this.cachedResponses;
  }

  // --- Notifications ---
  public async sendDirectNotification(uid: string, message: string, title?: string): Promise<void> {
    if (this.db && this.isFirebaseConnected) {
      try {
        await addDoc(collection(this.db, 'notifications', uid, 'messages'), {
          message,
          title: title || 'Thông báo mới',
          timestamp: Date.now(),
          read: false
        });
      } catch (err) { console.error('Failed to send notification', err); }
    }
  }

  public async sendGlobalNotification(
    message: string, 
    title?: string, 
    type: 'URGENT' | 'ALERT' | 'INFO' = 'URGENT'
  ): Promise<void> {
    const notifObj = {
      id: `global_${Date.now()}`,
      message,
      title: title || (type === 'URGENT' ? '🚨 THÔNG BÁO KHẨN' : 'Thông Báo Hệ Thống'),
      type,
      channel: 'global',
      timestamp: Date.now(),
      read: false
    };

    // Notify in-process listeners immediately
    this.globalNotificationListeners.forEach(listener => {
      try { listener(notifObj); } catch (e) {}
    });

    // Broadcast across tabs/windows
    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage({
          type: 'GLOBAL_NOTIFICATION',
          payload: notifObj
        });
      } catch (err) {}
    }

    // Persist in Firestore
    if (this.db && this.isFirebaseConnected) {
      try {
        await addDoc(collection(this.db, 'notifications', 'global', 'messages'), notifObj);
      } catch (err) { console.error('Failed to send global notification to Firestore', err); }
    }
  }

  public subscribeToAdminAlerts(callback: (msg: string) => void): () => void {
    this.adminAlertListeners.add(callback);
    return () => this.adminAlertListeners.delete(callback);
  }

  public subscribeToGlobalNotificationBroadcast(callback: (notif: any) => void): () => void {
    this.globalNotificationListeners.add(callback);
    return () => {
      this.globalNotificationListeners.delete(callback);
    };
  }

  public subscribeToGlobalNotificationRecall(callback: () => void): () => void {
    this.globalNotificationRecallListeners.add(callback);
    return () => {
      this.globalNotificationRecallListeners.delete(callback);
    };
  }

  public async recallGlobalNotifications(): Promise<void> {
    // 1. Notify in-process recall listeners immediately
    this.globalNotificationRecallListeners.forEach(listener => {
      try { listener(); } catch (e) {}
    });

    // 2. Broadcast recall across tabs/windows
    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage({
          type: 'CLEAR_GLOBAL_NOTIFICATIONS',
          payload: { timestamp: Date.now() }
        });
      } catch (err) {}
    }

    // 3. Clear announcer overlay marquee in gameState if active
    if (this.cachedGameState.announcer_overlay?.active) {
      await this.updateGameState({
        announcer_overlay: null
      });
    }

    // 4. Mark unread global notification messages in Firestore as read/recalled
    if (this.db && this.isFirebaseConnected) {
      try {
        const q = query(
          collection(this.db, 'notifications', 'global', 'messages'),
          where('read', '==', false)
        );
        const snapshot = await getDocs(q);
        const updates = snapshot.docs.map(docSnap => 
          updateDoc(doc(this.db!, 'notifications', 'global', 'messages', docSnap.id), { 
            read: true,
            recalled: true,
            recalled_at: Date.now()
          })
        );
        await Promise.all(updates);
      } catch (err) {
        console.error('Failed to mark global notifications as recalled in Firestore', err);
      }
    }
  }

  public subscribeToNotifications(uid: string, callback: (notifications: any[]) => void): () => void {
    if (!this.db) return () => {};
    const q = query(collection(this.db, 'notifications', uid, 'messages'), orderBy('timestamp', 'desc'), limit(10));
    return onSnapshot(q, (snapshot) => {
      const notifs: any[] = [];
      snapshot.forEach(docSnap => notifs.push({ id: docSnap.id, ...docSnap.data() }));
      callback(notifs);
    }, (err) => {
      console.warn('Firestore notifications listener error:', err);
    });
  }

  public async markNotificationRead(uid: string, notificationId: string): Promise<void> {
    if (this.db && this.isFirebaseConnected) {
      try {
        await updateDoc(doc(this.db, 'notifications', uid, 'messages', notificationId), { read: true });
      } catch (err) {}
    }
  }

  public getCurrentQuestionResponses(): Record<string, UserResponse> {
    return this.cachedResponses[this.cachedGameState.question_id] || {};
  }

  // --- Realtime Question Likes & Upvotes ---
  public async toggleQuestionLike(questionId: string, uid: string): Promise<{ liked: boolean; count: number }> {
    if (!questionId || !uid) {
      return { liked: false, count: this.getQuestionLikes(questionId) };
    }

    const currentLikesMap = { ...(this.cachedGameState.question_likes || {}) };
    const currentUidsMap = { ...(this.cachedGameState.question_likes_uids || {}) };
    const uidsList = [...(currentUidsMap[questionId] || [])];
    
    const existingIndex = uidsList.indexOf(uid);
    let isNowLiked = false;

    if (existingIndex >= 0) {
      // Unlike
      uidsList.splice(existingIndex, 1);
      isNowLiked = false;
    } else {
      // Like
      uidsList.push(uid);
      isNowLiked = true;
    }

    currentUidsMap[questionId] = uidsList;
    currentLikesMap[questionId] = uidsList.length;

    // Update state locally and sync to listeners with incremental diffing
    this.applyIncrementalGameStateUpdate({
      question_likes: currentLikesMap,
      question_likes_uids: currentUidsMap
    }, {
      notifyListeners: true,
      persistLocal: false,
      postBroadcast: false,
      syncPulse: false,
      source: 'local'
    });

    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage({
          type: 'QUESTION_LIKES_UPDATED',
          payload: { likes: currentLikesMap, likesUids: currentUidsMap }
        });
      } catch (err) {}
    }

    // Persist in separate Firestore doc if connected
    if (this.db && this.isFirebaseConnected) {
      try {
        await setDoc(doc(this.db, 'question_likes', questionId), {
          question_id: questionId,
          count: uidsList.length,
          uids: uidsList,
          last_updated: Date.now()
        }, { merge: true });
      } catch (err) {
        console.warn('Failed to update question_likes doc in Firestore', err);
      }
    }

    return { liked: isNowLiked, count: uidsList.length };
  }

  public getQuestionLikes(questionId: string): number {
    if (!questionId) return 0;
    return this.cachedGameState.question_likes?.[questionId] || 0;
  }

  public isQuestionLikedByUser(questionId: string, uid?: string): boolean {
    if (!questionId || !uid) return false;
    const uids = this.cachedGameState.question_likes_uids?.[questionId];
    return Array.isArray(uids) && uids.includes(uid);
  }

  // --- Stage Contestant Confidence Predictions & Staking Sync ---
  public async submitContestantPrediction(prediction: ContestantPrediction): Promise<void> {
    const { questionId, uid } = prediction;
    if (!questionId || !uid) return;

    if (!this.cachedPredictions[questionId]) {
      this.cachedPredictions[questionId] = {};
    }
    this.cachedPredictions[questionId][uid] = prediction;
    this.saveLocalPredictions();
    this.notifyPredictionListeners();

    // Attach to user response if already created
    if (this.cachedResponses[questionId] && this.cachedResponses[questionId][uid]) {
      this.cachedResponses[questionId][uid].contestantPrediction = prediction;
      this.saveLocalResponses();
      this.notifyResponseListeners();
    }

    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage({
          type: 'CONTESTANT_PREDICTION',
          payload: prediction
        });
      } catch (err) {}
    }

    const offlineStorageEnabled = getOfflineModeEnabled();
    const isDisconnected = !this.db || !this.getIsFirebaseConnected() || (typeof navigator !== 'undefined' && !navigator.onLine);

    const queuePredictionLocally = (autoQueued: boolean) => {
      this.saveLocalPredictions();
      const predId = `pred_${questionId}_${uid}_${Date.now()}`;
      const predSavedAt = Date.now();
      enqueuePendingSyncItem({
        id: predId,
        type: 'prediction',
        questionId,
        uid,
        payload: prediction,
        savedAt: predSavedAt,
        autoQueued,
      });
      enqueueResponseForBackgroundSync({
        id: predId,
        dedupeKey: buildPendingDedupeKey('prediction', uid, questionId),
        payload: { questionId, uid, prediction },
        savedAt: predSavedAt,
      }).catch(() => {});
    };

    if (isDisconnected) {
      queuePredictionLocally(!offlineStorageEnabled);
    } else {
      if (offlineStorageEnabled) this.saveLocalPredictions();
      try {
        await this.withWriteTimeout(this.writePredictionToFirestore(prediction), 4500);
      } catch (err) {
        console.warn('Failed to save contestant prediction to Firestore:', err);
        const decision = decideFirestoreFallbackAction({
          error: err,
          offlineModeEnabled: offlineStorageEnabled,
        });
        const isTransient = isOfflineOrTransientNetworkError(err) || (typeof navigator !== 'undefined' && !navigator.onLine);
        if (decision.markDisconnected) {
          this.setFirebaseConnected(false);
        }
        if (decision.action === 'QUEUE_OFFLINE' || isTransient) {
          queuePredictionLocally(!offlineStorageEnabled);
        } else {
          throw err;
        }
      }
    }

    this.logActivity(
      'SYSTEM_EVENT',
      'Dự đoán Thí sinh',
      `${prediction.name || 'Khán giả'} (${prediction.mssv || prediction.uid.slice(0, 6)}) đã đặt niềm tin vào ${prediction.contestantName}.`,
      { questionId, uid, contestantId: prediction.contestantId }
    );
  }

  public getPredictionsForQuestion(questionId?: string): Record<string, ContestantPrediction> {
    const qId = questionId || this.cachedGameState.question_id;
    return this.cachedPredictions[qId] || {};
  }

  public getAllPredictions(): Record<string, Record<string, ContestantPrediction>> {
    return this.cachedPredictions;
  }

  public subscribeToPredictions(callback: (predictions: Record<string, Record<string, ContestantPrediction>>) => void): () => void {
    this.predictionListeners.add(callback);
    callback(this.cachedPredictions);
    return () => {
      this.predictionListeners.delete(callback);
    };
  }

  public async setStageWinningContestant(questionId: string, contestantIds: string[]): Promise<void> {
    const currentWinningMap = { ...(this.cachedGameState.stage_winning_contestants || {}) };
    currentWinningMap[questionId] = contestantIds;

    // Update won flag in cached predictions
    if (this.cachedPredictions[questionId]) {
      Object.values(this.cachedPredictions[questionId]).forEach(pred => {
        pred.won = contestantIds.includes(pred.contestantId);
      });
      this.saveLocalPredictions();
      this.notifyPredictionListeners();
    }

    await this.updateGameState({
      stage_winning_contestants: currentWinningMap
    });
  }

  // --- Champion Vote (Bình chọn Thí sinh Chiến thắng chung cuộc - Tách biệt hoàn toàn với Điểm Tín Nhiệm từng câu) ---
  public async submitChampionVote(vote: ChampionVote): Promise<boolean> {
    if (this.cachedGameState.champion_vote_open === false) {
      console.warn('Cổng bình chọn Thí sinh Chiến thắng đã khóa!');
      return false;
    }
    if (!vote || !vote.uid || !vote.contestantId) return false;

    this.cachedChampionVotes[vote.uid] = vote;
    this.notifyChampionVoteListeners();

    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage({
          type: 'CHAMPION_VOTE',
          payload: vote
        });
      } catch (err) {}
    }

    const offlineStorageEnabled = getOfflineModeEnabled();
    const isDisconnected = !this.db || !this.getIsFirebaseConnected() || (typeof navigator !== 'undefined' && !navigator.onLine);

    const queueVoteLocally = (autoQueued: boolean) => {
      this.saveLocalChampionVotes();
      const voteId = `vote_${vote.uid}_${Date.now()}`;
      const voteSavedAt = Date.now();
      enqueuePendingSyncItem({
        id: voteId,
        type: 'champion_vote',
        uid: vote.uid,
        payload: vote,
        savedAt: voteSavedAt,
        autoQueued,
      });
      enqueueResponseForBackgroundSync({
        id: voteId,
        dedupeKey: buildPendingDedupeKey('champion_vote', vote.uid),
        payload: { uid: vote.uid, vote },
        savedAt: voteSavedAt,
      }).catch(() => {});
    };

    if (isDisconnected) {
      queueVoteLocally(!offlineStorageEnabled);
    } else {
      if (offlineStorageEnabled) this.saveLocalChampionVotes();
      try {
        await this.withWriteTimeout(this.writeChampionVoteToFirestore(vote), 4500);
      } catch (err) {
        console.warn('Failed to save champion vote to Firestore:', err);
        const decision = decideFirestoreFallbackAction({
          error: err,
          offlineModeEnabled: offlineStorageEnabled,
        });
        const isTransient = isOfflineOrTransientNetworkError(err) || (typeof navigator !== 'undefined' && !navigator.onLine);
        if (decision.markDisconnected) {
          this.setFirebaseConnected(false);
        }
        if (decision.action === 'QUEUE_OFFLINE' || isTransient) {
          queueVoteLocally(!offlineStorageEnabled);
        } else {
          throw err;
        }
      }
    }

    this.logActivity(
      'SYSTEM_EVENT',
      'Bình chọn Quán quân',
      `${vote.name || 'Khán giả'} (${vote.mssv || vote.uid.slice(0, 6)}) đã bình chọn Thí sinh chiến thắng: ${vote.contestantName}.`,
      { uid: vote.uid, contestantId: vote.contestantId }
    );

    return true;
  }

  public getChampionVotes(): Record<string, ChampionVote> {
    return this.cachedChampionVotes;
  }

  public subscribeToChampionVotes(callback: (votes: Record<string, ChampionVote>) => void): () => void {
    this.championVoteListeners.add(callback);
    callback(this.cachedChampionVotes);
    return () => {
      this.championVoteListeners.delete(callback);
    };
  }

  public async toggleChampionVoteOpen(open: boolean): Promise<void> {
    const update: Partial<GameState> = {
      champion_vote_open: open,
    };
    if (!open) {
      update.champion_vote_locked_at = Date.now();
    }
    await this.updateGameState(update);
    this.logActivity(
      'ADMIN_CONTROL',
      open ? 'Mở Bình chọn Quán quân' : 'Khóa Bình chọn Quán quân',
      open ? 'Admin đã mở cổng bình chọn Thí sinh Chiến thắng.' : 'Admin đã khóa cổng bình chọn Thí sinh Chiến thắng (trước vòng Về Đích).'
    );
  }

  public async toggleConfidenceStakingOpen(open: boolean, notice?: string): Promise<void> {
    const update: Partial<GameState> = {
      confidence_staking_open: open,
      confidence_staking_cutoff_notice: notice || (open ? '' : 'Ban Tổ Chức đã chốt danh sách đặt điểm tín nhiệm cho câu hỏi này.')
    };
    if (!open) {
      update.confidence_staking_locked_at = Date.now();
    }
    await this.updateGameState(update);
    this.logActivity(
      'ADMIN_CONTROL',
      open ? 'Mở Đặt Tín Nhiệm' : 'Chốt Dự Đoán Tín Nhiệm',
      open ? 'Admin mở lại cổng đặt điểm tín nhiệm câu này.' : 'Admin đã phát thông báo chốt dự đoán tín nhiệm câu hỏi hiện tại.'
    );
  }

  public async setChampionContestant(contestantId: string): Promise<void> {
    await this.updateGameState({
      champion_contestant_id: contestantId
    });
    const cName = this.cachedGameState.teams?.find(t => t.id === contestantId)?.name || contestantId;
    this.logActivity(
      'ADMIN_CONTROL',
      'Xác nhận Thí sinh Quán quân',
      `Admin đã xác nhận ${cName} là Thí sinh Chiến thắng chung cuộc.`
    );
  }
}

export const syncService = new RealtimeSyncService();
