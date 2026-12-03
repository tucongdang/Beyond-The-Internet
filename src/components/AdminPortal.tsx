import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { FluentProvider } from './FluentTabs';
import {
  GameState,
  QuestionItem,
  UserResponse,
  RoundType,
  StageSnapshotRecord,
  QR_PALETTES,
  QrPaletteId,
  QrHistoryItem,
  AdminUser,
  SPSSRow,
  LeaderboardSummaryEntry,
  LeaderboardSummaryTeamScore,
} from '../types';

const fluentDarkTransparentTheme = {};

import { INITIAL_QUESTION_BANK } from '../data/questionBank';
import { syncService, DEFAULT_GAME_STATE } from '../services/syncService';
import { calculateTeamScoresFromData } from '../services/syncAnalyticsHelpers';
import { workerComputeService } from '../services/workerComputeService';
import { soundFx } from '../services/audioEffects';
import { exportToCSV, exportToJSON, exportLeaderboardToCSV } from '../utils/exportUtils';
import { getSecureRandomId, secureShuffle } from '../utils/cryptoUtils';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { useAdminSync } from '../hooks/useAdminSync';
import { getStoredAdminAuth, clearAdminSession } from '../utils/adminSession';
import type { PacingToastItem, HostPacingSettings } from './HostPacingToaster';
import { aiExplanationService } from '../services/aiExplanationService';
import { shortcutService } from '../services/shortcutService';
import { snapshotService } from '../services/snapshotService';
import type { QrDiagnosticData } from './QrDiagnosticOverlay';
import { AdminStatsTab } from './admin/AdminStatsTab';
import { AdminQrBroadcastModal } from './admin/AdminQrBroadcastModal';
import { AdminCustomQuestionModal } from './admin/AdminCustomQuestionModal';
import { AdminOverlayShell } from './admin/AdminOverlayShell';
import { AdminQuestionBankTab } from './admin/AdminQuestionBankTab';
import { AdminBroadcastHeader, AdminHeaderMenuType } from './admin/AdminBroadcastHeader';
import { AdminWorkspaceNav, AdminWorkspaceTabId } from './admin/AdminWorkspaceNav';
import { AdminLiveArenaView } from './admin/AdminLiveArenaView';
import { BroadcastCommandProvider } from '../contexts/BroadcastCommandContext';

// Lazy-loaded secondary tabs, heavy charts & on-demand content managers
const AdminDashboard = lazyWithRetry(() => import('./AdminDashboard').then(m => ({ default: m.AdminDashboard })), 'AdminDashboard');
const PollHistoryTab = lazyWithRetry(() => import('./PollHistoryTab').then(m => ({ default: m.PollHistoryTab })), 'PollHistoryTab');
const BroadcastSnapshotHistoryTab = lazyWithRetry(() => import('./BroadcastSnapshotHistoryTab').then(m => ({ default: m.BroadcastSnapshotHistoryTab })), 'BroadcastSnapshotHistoryTab');
const AdminActivityLog = lazyWithRetry(() => import('./AdminActivityLog').then(m => ({ default: m.AdminActivityLog })), 'AdminActivityLog');
const AdminGuide = lazyWithRetry(() => import('./AdminGuide').then(m => ({ default: m.AdminGuide })), 'AdminGuide');
const LuckyDrawAdmin = lazyWithRetry(() => import('./LuckyDrawAdmin').then(m => ({ default: m.LuckyDrawAdmin })), 'LuckyDrawAdmin');
const AdminQAManager = lazyWithRetry(() => import('./AdminQAManager').then(m => ({ default: m.AdminQAManager })), 'AdminQAManager');
const AdminChatManager = lazyWithRetry(() => import('./AdminChatManager').then(m => ({ default: m.AdminChatManager })), 'AdminChatManager');
const AdminPollManager = lazyWithRetry(() => import('./AdminPollManager').then(m => ({ default: m.AdminPollManager })), 'AdminPollManager');
const ProjectorWordCloud = lazyWithRetry(() => import('./ProjectorWordCloud').then(m => ({ default: m.ProjectorWordCloud })), 'ProjectorWordCloud');
const NetworkStabilityChart = lazyWithRetry(() => import('./NetworkStabilityChart').then(m => ({ default: m.NetworkStabilityChart })), 'NetworkStabilityChart');
const LivePollDashboard = lazyWithRetry(() => import('./LivePollDashboard').then(m => ({ default: m.LivePollDashboard })), 'LivePollDashboard');

type AdminTabId = AdminWorkspaceTabId;

import {
  KeyRound,
  Trophy,
  Sparkles,
  X,
  Volume2,
  VolumeX,
  Cloud,
} from 'lucide-react';
import {
  vibrateTap,
  vibrateSubmit,
  vibrateSelection,
  vibrateSuccess,
  vibrateWarning,
  vibrateError,
  vibrateImpact,
  vibrateCopy,
  vibrateShare,
  vibrateGrandCelebration
} from '../utils/hapticUtils';

interface AdminPortalProps {
  gameState?: GameState;
  activeCount?: number;
  currentResponses?: Record<string, UserResponse>;
  allResponses?: Record<string, Record<string, UserResponse>>;
  isFirebaseConnected?: boolean;
  onOpenFirebaseConfig: () => void;
  onViewChange?: (view: 'landing' | 'audience' | 'admin' | 'projector') => void;
  onLogout?: () => void;
  adminUser?: AdminUser | null;
}

const DEFAULT_ADMIN_PASSCODE = 'BTI2026Admin';

export const AdminPortal: React.FC<AdminPortalProps> = React.memo(({
  gameState: propGameState,
  activeCount: propActiveCount,
  currentResponses: propCurrentResponses,
  allResponses: propAllResponses,
  isFirebaseConnected: propIsFirebaseConnected,
  onOpenFirebaseConfig,
  onViewChange,
  onLogout,
  adminUser
}) => {
  const hasExternalSync =
    propGameState !== undefined &&
    propActiveCount !== undefined &&
    propCurrentResponses !== undefined &&
    propAllResponses !== undefined &&
    propIsFirebaseConnected !== undefined;

  const adminSync = useAdminSync({
    enabled: !hasExternalSync,
    role: 'ADMIN',
    initialGameState: propGameState
  });

  const gameState = propGameState ?? adminSync.gameState;
  const activeCount = propActiveCount ?? adminSync.activeCount;
  const allResponses = propAllResponses ?? adminSync.allResponses;
  const currentResponses = propCurrentResponses ?? (allResponses[gameState.question_id] || adminSync.currentResponses);
  const isFirebaseConnected = propIsFirebaseConnected ?? adminSync.isFirebaseConnected;
  // Admin sound FX obeys global sound settings

  const [toastMessage, setToastMessage] = useState<{ message: string; intent: 'success' | 'warning' | 'error' } | null>(null);

  const notify = useCallback((message: string, intent: 'success' | 'warning' | 'error' = 'success') => {
    setToastMessage({ message, intent });
    setTimeout(() => {
      setToastMessage((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  }, []);


  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => getStoredAdminAuth());
  const [passcode, setPasscode] = useState('');
  const [passcodeError, setPasscodeError] = useState('');

  const handleLogout = useCallback(() => {
    clearAdminSession();
    setIsAuthenticated(false);
    if (onLogout) {
      onLogout();
    }
  }, [onLogout]);

  // Technical Staff Approval Management
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState<boolean>(false);
  const [pendingApprovalCount, setPendingApprovalCount] = useState<number>(0);

  // Admin portal always defaults to Vietnamese
  useEffect(() => {
    try {
      localStorage.setItem('bti_lang', 'vi');
      window.dispatchEvent(new Event('storage'));
      window.dispatchEvent(new CustomEvent('languageChange', { detail: 'vi' }));
    } catch {}
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    const fetchPendingCount = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const token = sessionStorage.getItem('BTI2026_ADMIN_TOKEN') || '';
        const res = await fetch('/api/admin/users', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          const count = (data.users || []).filter((u: any) => u.status === 'PENDING').length;
          setPendingApprovalCount(count);
        }
      } catch {}
    };

    const handleVisibility = () => {
      if (!document.hidden) {
        fetchPendingCount();
      }
    };

    fetchPendingCount();
    const interval = setInterval(fetchPendingCount, 15000);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isAuthenticated]);

  // Question selection & editing state
  const [questionBank, setQuestionBank] = useState<QuestionItem[]>(() => {
    const saved = localStorage.getItem('BTI2026_CUSTOM_QUESTION_BANK');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return INITIAL_QUESTION_BANK;
  });

  // Custom question editor modal state (draft fields are isolated inside AdminCustomQuestionModal)
  const [isCreatingCustom, setIsCreatingCustom] = useState(false);
  const [editingQuestionDraft, setEditingQuestionDraft] = useState<QuestionItem | null>(null);
  const [customModalPrefill, setCustomModalPrefill] = useState<{ roundName?: string; roundType?: RoundType } | undefined>(undefined);

  // Focus Mode for live clutter-free operation
  const [isFocusMode, setIsFocusMode] = useState<boolean>(false);
  // Header dropdown popovers ('NONE' | 'STAGE' | 'SAFETY' | 'UTILS')
  const [activeHeaderMenu, setActiveHeaderMenu] = useState<AdminHeaderMenuType>('NONE');

  // Fluent UI Confirm Dialog State
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    content: string;
    confirmLabel: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    content: '',
    confirmLabel: 'Đồng ý',
    onConfirm: () => {}
  });

  const openConfirm = useCallback((title: string, content: string, onConfirm: () => void, confirmLabel = 'Đồng ý') => {
    setConfirmDialog({ isOpen: true, title, content, confirmLabel, onConfirm });
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmDialog(prev => ({ ...prev, isOpen: false }));
  }, []);

  // Question bank tab filters & sorting
  const [qbCategoryFilter, setQbCategoryFilter] = useState<string>('ALL');
  const [qbSearchTerm, setQbSearchTerm] = useState<string>('');
  const [qbSortBy, setQbSortBy] = useState<'DEFAULT' | 'MOST_LIKED'>('DEFAULT');

  // Round 3 Auto-elimination state
  const [autoEliminateEvery10s, setAutoEliminateEvery10s] = useState<boolean>(false);

  // Multilingual AI Translation Modal state
  const [isAiTranslateModalOpen, setIsAiTranslateModalOpen] = useState<boolean>(false);

  // QR Code data URL & Live Access State
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [audienceJoinUrl, setAudienceJoinUrl] = useState<string>('');
  const [isCopiedJoinUrl, setIsCopiedJoinUrl] = useState<boolean>(false);
  const [isLiveQrSectionCollapsed, setIsLiveQrSectionCollapsed] = useState<boolean>(true);
  const [adminQrSize, setAdminQrSize] = useState<number>(gameState.qr_code_size || 280);

  // Live QR Modal Auto-Close Timeout (Default 60 seconds of inactivity to protect live broadcast overlay)
  const [qrAutoCloseSeconds, setQrAutoCloseSeconds] = useState<number>(60);
  const [qrRemainingTime, setQrRemainingTime] = useState<number>(60);
  const [isQrTimeoutPaused, setIsQrTimeoutPaused] = useState<boolean>(false);

  // Live QR Custom Short Caption State
  const [adminQrCaption, setAdminQrCaption] = useState<string>(gameState.qr_custom_caption || '');

  // Live QR Code Modal Sub-Tabs ('active' | 'history' | 'trends')
  const [qrModalTab, setQrModalTab] = useState<'active' | 'history' | 'trends'>('active');
  const [showQrHistoryTab, setShowQrHistoryTab] = useState<boolean>(false);
  const [inspectHistoryItem, setInspectHistoryItem] = useState<QrHistoryItem | null>(null);
  
  const [showAdminQrDiagnostics, setShowAdminQrDiagnostics] = useState<boolean>(false);
  const [adminQrDiagnosticData, setAdminQrDiagnosticData] = useState<QrDiagnosticData>({
    status: 'idle',
    errorCode: 'ERR_NONE',
    errorMessage: null,
    targetUrl: '',
    generationLatencyMs: null,
    errorCorrectionLevel: 'H',
    resolutionPx: 560,
    paletteId: 'purple_gold',
    paletteDarkHex: '#1e1b4b',
    paletteLightHex: '#ffffff',
    isTransparent: false,
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    isFirebaseConnected: true,
    timestamp: Date.now(),
    urlByteLength: 0,
    qrVersionEstimate: 4
  });

  // Close active header dropdown menu when clicking outside or pressing Escape
  useEffect(() => {
    if (activeHeaderMenu === 'NONE') return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('#header-dropdown-menu') && !target.closest('.header-menu-btn')) {
        setActiveHeaderMenu('NONE');
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveHeaderMenu('NONE');
    };
    window.addEventListener('click', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('click', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeHeaderMenu]);

  // Synchronize local caption when external/remote QR caption updates
  useEffect(() => {
    if (gameState.qr_custom_caption !== undefined && gameState.qr_custom_caption !== adminQrCaption) {
      setAdminQrCaption(gameState.qr_custom_caption);
    }
  }, [gameState.qr_custom_caption]);

  // Synchronize local slider state when external/remote QR size updates
  useEffect(() => {
    if (gameState.qr_code_size && gameState.qr_code_size !== adminQrSize) {
      setAdminQrSize(gameState.qr_code_size);
    }
  }, [gameState.qr_code_size]);

  // Safe Reset State Variables
  const [isDataExported, setIsDataExported] = useState(false);
  const [showResetCountdown, setShowResetCountdown] = useState(false);
  const [resetTimer, setResetTimer] = useState(10);
  const [isResetReady, setIsResetReady] = useState(false);

  // Countdown timer for safe reset
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (showResetCountdown && resetTimer > 0) {
      interval = setInterval(() => {
        setResetTimer((prev) => {
          if (prev <= 1) {
            setIsResetReady(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [showResetCountdown, resetTimer]);

  const handleCancelReset = () => {
    vibrateTap();
    setShowResetCountdown(false);
    setResetTimer(10);
    setIsResetReady(false);
  };

  const handleInitiateReset = () => {
    vibrateWarning();
    soundFx.playClick();
    setResetTimer(10);
    setIsResetReady(false);
    setShowResetCountdown(true);
  };

  const handleExecuteReset = async () => {
    if (!isResetReady) return;
    vibrateError();
    soundFx.playClick();
    
    try {
      // 1. Clear responses database
      await syncService.clearResponses();
      
      // 2. Reset the GameState to Default & bring viewers/projectors to Standby/Landing
      await syncService.updateGameState({
        ...DEFAULT_GAME_STATE,
        status: 'STANDBY',
        force_route: 'client_landing',
        force_route_ts: Date.now(),
        last_updated: Date.now()
      });

      notify('⚡ RESET THÀNH CÔNG! Đã xóa sạch điểm số và đưa khán giả & màn chiếu về Màn Hình Chờ.');
    } catch (err) {
      console.error('Failed to reset match database:', err);
      notify('Có lỗi xảy ra khi thực hiện Reset. Vui lòng kiểm tra kết nối mạng hoặc cấu hình Firebase!');
    } finally {
      // Clean up local safety state
      setIsDataExported(false);
      setShowResetCountdown(false);
      setResetTimer(10);
      setIsResetReady(false);
    }
  };

  // Global Keyboard Shortcuts modal & Live HUD Notification Toast
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showEmergencyPollModal, setShowEmergencyPollModal] = useState(false);
  const [showAnnouncerModal, setShowAnnouncerModal] = useState(false);
  const [showMcCoPilotModal, setShowMcCoPilotModal] = useState(false);
  const [showLightShowModal, setShowLightShowModal] = useState(false);
  const [showSurveyModal, setShowSurveyModal] = useState(false);
  const [showEventScheduleModal, setShowEventScheduleModal] = useState(false);
  const [showContestantsModal, setShowContestantsModal] = useState(false);
  const [showAudioSettingsModal, setShowAudioSettingsModal] = useState(false);
  const [showMatchBreakModal, setShowMatchBreakModal] = useState(false);
  const [speechActive, setSpeechActive] = useState<boolean>(() => aiExplanationService.getActiveSpeechState().active);
  const [shortcutHudToast, setShortcutHudToast] = useState<{ text: string; key: string } | null>(null);

  useEffect(() => {
    return aiExplanationService.subscribeSpeechState((st) => setSpeechActive(st.active));
  }, []);

  // Fluent UI 2 Context Menu State
  const [contextMenuState, setContextMenuState] = useState<{
    isOpen: boolean;
    x: number;
    y: number;
  }>({
    isOpen: false,
    x: 0,
    y: 0
  });

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    // Don't intercept context menu inside text inputs or textareas where browser cut/copy/paste is needed
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
      return;
    }
    const fluentBox = target.closest('.fluent-box, .fluent-box-nested, #admin-portal-root');
    if (fluentBox) {
      e.preventDefault();
      vibrateTap();
      setContextMenuState({
        isOpen: true,
        x: e.clientX,
        y: e.clientY
      });
    }
  }, []);

  const handlePlaySoundEffect = useCallback((type: 'correct' | 'wrong' | 'start' | 'reveal' | 'pacing' | 'applause') => {
    if (type === 'correct' || type === 'reveal') {
      soundFx.playReveal(true);
    } else if (type === 'wrong') {
      soundFx.playError();
    } else if (type === 'start') {
      soundFx.playStartRound();
    } else if (type === 'pacing') {
      soundFx.playPacingChime('complete');
    } else if (type === 'applause') {
      soundFx.playCheerPop('CLAP');
    }
  }, []);

  const triggerHudToast = useCallback((keyLabel: string, actionDesc: string) => {
    setShortcutHudToast({ key: keyLabel, text: actionDesc });
  }, []);

  // Auto-dismiss HUD Toast after 2.2 seconds
  useEffect(() => {
    if (!shortcutHudToast) return;
    const timer = setTimeout(() => {
      setShortcutHudToast(null);
    }, 2200);
    return () => clearTimeout(timer);
  }, [shortcutHudToast]);

  // Reset countdown whenever Live QR Modal is opened
  useEffect(() => {
    if (gameState.show_qr) {
      setQrRemainingTime(qrAutoCloseSeconds);
      setIsQrTimeoutPaused(false);
    }
  }, [gameState.show_qr, qrAutoCloseSeconds]);

  // Inactivity countdown timer for Live QR Modal (Auto-closes modal after timeout to prevent broadcast overlay blockage)
  useEffect(() => {
    if (!gameState.show_qr || qrAutoCloseSeconds <= 0 || isQrTimeoutPaused) {
      return;
    }

    const timer = setInterval(() => {
      setQrRemainingTime((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          syncService.updateGameState({ show_qr: false });
          vibrateWarning();
          triggerHudToast(
            'TIMEOUT',
            `Đã tự động đóng Modal QR sau ${qrAutoCloseSeconds}s không hoạt động (bảo vệ sóng trực tiếp)!`
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameState.show_qr, qrAutoCloseSeconds, isQrTimeoutPaused, triggerHudToast]);

  // --- Auto Clear Responses on Question Switch ---
  const [autoClearResponses, setAutoClearResponses] = useState<boolean>(() => {
    const saved = localStorage.getItem('BTI2026_AUTO_CLEAR_RESPONSES_ON_SWITCH');
    if (saved !== null) {
      return saved === 'true';
    }
    return true; // Enabled by default so each question receives a clean voter board
  });

  const handleToggleAutoClearResponses = useCallback(() => {
    vibrateSelection();
    soundFx.playClick();
    setAutoClearResponses(prev => {
      const next = !prev;
      try {
        localStorage.setItem('BTI2026_AUTO_CLEAR_RESPONSES_ON_SWITCH', String(next));
      } catch {}
      triggerHudToast(
        'Shift + C',
        next ? 'Tự động xóa phản hồi khi đổi câu: ĐÃ BẬT' : 'Tự động xóa phản hồi khi đổi câu: ĐÃ TẮT'
      );
      return next;
    });
  }, [triggerHudToast]);

  // --- Host Pacing Alerts & Toast System ---
  const [pacingSettings, setPacingSettings] = useState<HostPacingSettings>(() => {
    const saved = localStorage.getItem('BTI2026_HOST_PACING_SETTINGS');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return {
      enabled: true,
      soundEnabled: true,
      minThreshold: 50,
      rushAlertEnabled: true
    };
  });

  const handleUpdatePacingSettings = useCallback((newSettings: Partial<HostPacingSettings>) => {
    setPacingSettings(prev => {
      const updated = { ...prev, ...newSettings };
      localStorage.setItem('BTI2026_HOST_PACING_SETTINGS', JSON.stringify(updated));
      return updated;
    });
  }, []);

  const [pacingToasts, setPacingToasts] = useState<PacingToastItem[]>([]);
  const [recentPacingHistory, setRecentPacingHistory] = useState<PacingToastItem[]>([]);
  const triggeredMilestonesRef = useRef<Set<string>>(new Set());
  const currentSessionKeyRef = useRef<string>('');

  const handleDismissPacingToast = useCallback((id: string) => {
    setPacingToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const triggerPacingToast = useCallback((toast: Omit<PacingToastItem, 'id' | 'timestamp' | 'durationMs'>) => {
    if (!pacingSettings.enabled) return;
    if (toast.percent > 0 && toast.percent < pacingSettings.minThreshold && toast.type !== 'rush' && toast.type !== 'volume') return;

    const newToast: PacingToastItem = {
      ...toast,
      id: getSecureRandomId('pacing_' + Date.now() + '_', 5),
      timestamp: syncService.getSynchronizedNow(),
      durationMs: toast.type === '100' ? 6500 : 5000
    };

    if (pacingSettings.soundEnabled) {
      soundFx.playPacingChime(toast.level);
    }

    setPacingToasts(prev => [newToast, ...prev.slice(0, 2)]); // Keep max 3 toasts
    setRecentPacingHistory(prev => [newToast, ...prev.slice(0, 24)]);
  }, [pacingSettings]);

  // Monitor audience response volume and trigger real-time Pacing Toasts for Host
  useEffect(() => {
    return syncService.subscribeToAdminAlerts((msg) => {
      notify(msg, 'warning'); // Display the spam warning toast to Admin
    });
  }, []);

  useEffect(() => {
    const qId = gameState.question_id || 'UNKNOWN';
    const sessionKey = `${qId}_${gameState.server_start_time || 0}`;

    // Reset milestones if a new question or timer cycle starts
    if (currentSessionKeyRef.current !== sessionKey) {
      currentSessionKeyRef.current = sessionKey;
      triggeredMilestonesRef.current.clear();
    }

    // Only monitor and trigger during ACTIVE status
    if (gameState.status !== 'ACTIVE') return;

    const submittedCount = Object.keys(currentResponses || {}).length;
    if (submittedCount === 0) return;

    const effectiveTotal = Math.max(activeCount, submittedCount, 1);
    const percent = Math.round((submittedCount / effectiveTotal) * 100);
    const triggered = triggeredMilestonesRef.current;

    // Check 100% milestone
    if (percent >= 100 && !triggered.has('100')) {
      triggered.add('100');
      triggerPacingToast({
        questionId: qId,
        type: '100',
        title: '🎯 100% Khán Giả Đã Hoàn Tất!',
        message: `Toàn bộ phòng thi (${submittedCount}/${effectiveTotal}) đã nộp bài. Host có thể Khóa Vote ngay!`,
        percent: 100,
        count: submittedCount,
        total: effectiveTotal,
        level: 'complete'
      });
      return;
    }

    // Check 90% milestone
    if (percent >= 90 && !triggered.has('90')) {
      triggered.add('90');
      triggerPacingToast({
        questionId: qId,
        type: '90',
        title: '🚀 90% Khán Giả Đã Gửi Đáp Án',
        message: `Đã có ${submittedCount}/${effectiveTotal} người tham gia nộp bài. Đa số đã xong, sẵn sàng chốt đáp án.`,
        percent,
        count: submittedCount,
        total: effectiveTotal,
        level: 'high'
      });
      return;
    }

    // Check 75% milestone
    if (percent >= 75 && !triggered.has('75')) {
      triggered.add('75');
      triggerPacingToast({
        questionId: qId,
        type: '75',
        title: '🔥 75% Khán Giả Đã Nộp Bài',
        message: `Tiến độ trả lời rất tốt (${submittedCount}/${effectiveTotal}). Sắp đủ 100% phản hồi.`,
        percent,
        count: submittedCount,
        total: effectiveTotal,
        level: 'medium'
      });
      return;
    }

    // Check 50% milestone
    if (percent >= 50 && !triggered.has('50')) {
      triggered.add('50');
      triggerPacingToast({
        questionId: qId,
        type: '50',
        title: '⚡ 50% Khán Giả Đã Hoàn Thành',
        message: `Đã vượt mốc một nửa (${submittedCount}/${effectiveTotal}). Tiếp tục duy trì nhịp độ chương trình.`,
        percent,
        count: submittedCount,
        total: effectiveTotal,
        level: 'low'
      });
      return;
    }

    // Check Rush Alert (e.g., within 7s of start, >= 60% submissions with at least 4 responses)
    if (pacingSettings.rushAlertEnabled && gameState.server_start_time > 0) {
      const elapsedSec = (syncService.getSynchronizedNow() - gameState.server_start_time) / 1000;
      if (elapsedSec <= 7 && percent >= 60 && submittedCount >= 4 && !triggered.has('rush')) {
        triggered.add('rush');
        triggerPacingToast({
          questionId: qId,
          type: 'rush',
          title: '⚡ TỐC ĐỘ NỘP CỰC NHANH (RUSH)!',
          message: `${submittedCount} khán giả nộp trong ${Math.round(elapsedSec)} giây đầu. Host có thể linh hoạt khóa vote sớm!`,
          percent,
          count: submittedCount,
          total: effectiveTotal,
          level: 'medium'
        });
      }
    }
  }, [
    currentResponses,
    activeCount,
    gameState.status,
    gameState.question_id,
    gameState.server_start_time,
    triggerPacingToast,
    pacingSettings.rushAlertEnabled
  ]);

  // Search in data logs table
  const [searchTerm, setSearchTerm] = useState('');

  const [activeAdminTab, setActiveAdminTab] = useState<AdminTabId>('DASHBOARD');
  const [statsSubTab, setStatsSubTab] = useState<'LEADERBOARD' | 'SPSS' | 'NETWORK' | 'QR_TRENDS'>('LEADERBOARD');
  const [relaunchDraft, setRelaunchDraft] = useState<any>(null);
  const [showQuickNetworkMonitor, setShowQuickNetworkMonitor] = useState(false);
  const [vcnvInputKeyword, setVcnvInputKeyword] = useState('DEEPFAKE');
  const [vcnvClueTexts, setVcnvClueTexts] = useState<string[]>(['', '', '', '']);
  const [vcnvCenterStatus, setVcnvCenterStatus] = useState<boolean>(false);
  const [vcnvCenterVisible, setVcnvCenterVisible] = useState<boolean>(false);
  const [vcnvCenterText, setVcnvCenterText] = useState<string>('');

  // Stage Snapshot & Broadcast Records
  const projectorCaptureRef = useRef<HTMLDivElement>(null);
  const [shouldMountVirtualStage, setShouldMountVirtualStage] = useState(false);
  const [isSnapping, setIsSnapping] = useState(false);
  const [snapshotFlash, setSnapshotFlash] = useState(false);
  const [snapshotCount, setSnapshotCount] = useState<number>(() => snapshotService.getSnapshots().length);

  // Idle-mount the offscreen virtual capture stage after initial Admin render to keep boot fast
  useEffect(() => {
    if (shouldMountVirtualStage) return;
    const win = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(() => setShouldMountVirtualStage(true), { timeout: 2500 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => setShouldMountVirtualStage(true), 1500);
    return () => window.clearTimeout(timer);
  }, [shouldMountVirtualStage]);

  const handleSnapAudienceInteraction = useCallback(async (customNote?: unknown, tag?: StageSnapshotRecord['broadcast_tag']) => {
    if (isSnapping) return null;
    const safeCustomNote = typeof customNote === 'string' && customNote.trim() ? customNote.trim() : undefined;
    const safeTag = typeof tag === 'string' ? tag : (gameState.round_type === 'VCNV' ? 'VCNV' : gameState.emergency_poll ? 'POLL' : 'GENERAL');
    setIsSnapping(true);
    setShouldMountVirtualStage(true);
    vibrateImpact();
    soundFx.playCameraShutter();
    setSnapshotFlash(true);
    setTimeout(() => setSnapshotFlash(false), 300);

    try {
      // Wait briefly if lazy virtual ProjectorView is still hydrating
      let stageEl = projectorCaptureRef.current;
      let attempts = 0;
      while ((!stageEl || !stageEl.firstElementChild) && attempts < 20) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        stageEl = projectorCaptureRef.current;
        attempts++;
      }
      if (stageEl && stageEl.firstElementChild) {
        const record = await snapshotService.captureAndSave(
          stageEl,
          gameState,
          currentResponses,
          activeCount,
          safeCustomNote,
          safeTag
        );
        if (record) {
          setSnapshotCount(snapshotService.getSnapshots().length);
          triggerHudToast('📸 SNAP', `Đã chụp khoảnh khắc [${record.question_id || 'STAGE'}] lưu vào Nhật ký phát sóng!`);
          return record;
        }
      }
    } catch (err) {
      console.error('Error snapping audience interaction:', err);
    } finally {
      setIsSnapping(false);
    }
    return null;
  }, [isSnapping, gameState, currentResponses, activeCount, triggerHudToast]);

  useEffect(() => {
    if (gameState.vcnv_clue_texts) setVcnvClueTexts(gameState.vcnv_clue_texts);
    if (typeof gameState.vcnv_center_status === 'boolean') setVcnvCenterStatus(gameState.vcnv_center_status);
    if (typeof gameState.vcnv_center_visible === 'boolean') setVcnvCenterVisible(gameState.vcnv_center_visible);
    if (gameState.vcnv_center_text) setVcnvCenterText(gameState.vcnv_center_text);
  }, [gameState.vcnv_clue_texts, gameState.vcnv_center_status, gameState.vcnv_center_visible, gameState.vcnv_center_text]);

  const handleUpdateClueText = (idx: number, val: string) => {
    const newTexts = [...vcnvClueTexts];
    newTexts[idx] = val;
    setVcnvClueTexts(newTexts);
    syncService.updateGameState({ vcnv_clue_texts: newTexts });
  };

  const handleToggleCenterBox = async () => {
    const newVal = !vcnvCenterVisible;
    soundFx.playClick();
    setVcnvCenterVisible(newVal);
    await syncService.updateGameState({ vcnv_center_visible: newVal });
  };

  const handleToggleCenterAnswer = async () => {
    const newVal = !vcnvCenterStatus;
    soundFx.playClick();
    setVcnvCenterStatus(newVal);
    await syncService.updateGameState({ vcnv_center_status: newVal });
  };

  // VCNV/Risk telemetry & filtering are isolated inside AdminLiveArenaView
  
  // --- VCNV (Audience Prediction Module & Risk Box) ---
  const handleToggleClue = async (idx: number) => {
    vibrateSelection();
    soundFx.playClick();
    const currentClues = gameState.vcnv_clues || [false, false, false, false];
    const newClues = [...currentClues];
    newClues[idx] = !newClues[idx];
    await syncService.updateGameState({ vcnv_clues: newClues });
  };
  
  // Step 1: Open submissions
  const handleVcnvOpen = async () => {
    vibrateImpact();
    soundFx.playClick();
    await syncService.updateGameState({
      vcnv_status: 'OPEN',
      vcnv_summary_active: false,
      vcnv_keyword: ''
    });
  };

  // Step 2: Lock submissions (pending/do not reveal answer yet)
  const handleVcnvLock = async () => {
    vibrateWarning();
    soundFx.playLock();
    await syncService.updateGameState({
      vcnv_status: 'LOCKED',
      vcnv_summary_active: false,
      vcnv_keyword: ''
    });
  };

  // Step 3: Reveal answer
  const handleVcnvReveal = async () => {
    if (!vcnvInputKeyword.trim()) {
      vibrateWarning();
      notify('Vui lòng nhập từ khóa Chướng Ngại Vật trước khi Công bố đáp án!');
      return;
    }
    vibrateSuccess();
    soundFx.playReveal();
    await syncService.updateGameState({
      vcnv_status: 'REVEALED',
      vcnv_summary_active: true,
      vcnv_keyword: vcnvInputKeyword.trim().toUpperCase()
    });
  };

  // Reset entire VCNV round
  const handleVcnvReset = async () => {
    openConfirm(
      'Xác nhận Reset VCNV',
      "⚠️ XÁC NHẬN RESET TOÀN BỘ VCNV:\n- Úp lại 4 hàng ngang và xóa nội dung đáp án hàng ngang\n- Tắt và xóa đáp án ô trung tâm\n- Reset trạng thái Ô Mạo Hiểm về ban đầu\n- Xóa câu trả lời dự đoán khán giả cho cả Ô Mạo Hiểm & Từ Khóa CNV (Giữ nguyên nhật ký Log)?",
      async () => {
        vibrateWarning();
        soundFx.playClick();
        setVcnvCenterVisible(false);
        setVcnvCenterStatus(false);
        setVcnvCenterText('');
        setVcnvInputKeyword('');
        setVcnvClueTexts(['', '', '', '']);

        await syncService.updateGameState({ 
          vcnv_status: 'IDLE',
          vcnv_summary_active: false, 
          vcnv_keyword: '',
          vcnv_clues: [false, false, false, false],
          vcnv_clue_texts: ['', '', '', ''],
          vcnv_center_visible: false,
          vcnv_center_status: false,
          vcnv_center_text: '',
          vcnv_risk_status: 'IDLE',
          vcnv_risk_branch: undefined,
          vcnv_risk_claimed_by: null,
          vcnv_risk_start_time: 0
        });
        await syncService.clearResponses(gameState.question_id || 'VCNV_01');
        await syncService.clearResponses('VCNV_RISK');
      },
      'Đồng ý Reset'
    );
  };

  // Risk Box (Ô Mạo Hiểm) Controls
  const [riskQuestionInput, setRiskQuestionInput] = useState(
    gameState.vcnv_risk_question || 'Gợi ý Ô Mạo Hiểm: Kỹ thuật sử dụng trí tuệ nhân tạo (AI / Deep Learning) để tổng hợp hoặc giả mạo hình ảnh, âm thanh, video khuôn mặt và giọng nói của người thật với độ chân thực cực cao.'
  );
  const [riskAnswerInput, setRiskAnswerInput] = useState(gameState.vcnv_risk_answer || 'DEEPFAKE');
  const [stageContestantName, setStageContestantName] = useState('Thí sinh số 1');

  // When a contestant presses the button (or Admin triggers contestant claim)
  const handleContestantPressRisk = async (customName?: unknown) => {
    const rawCandidate = typeof customName === 'string' ? customName.trim() : '';
    const rawFallback = typeof stageContestantName === 'string' ? stageContestantName.trim() : '';
    const claimantName = rawCandidate || rawFallback || 'Thí sinh trên sân khấu';
    vibrateImpact();
    soundFx.playReveal(true);
    await syncService.updateGameState({
      vcnv_status: 'IDLE',
      vcnv_risk_status: 'ACTIVE_ANSWER',
      vcnv_risk_start_time: syncService.getSynchronizedNow(),
      vcnv_risk_question: riskQuestionInput,
      vcnv_risk_answer: riskAnswerInput,
      vcnv_risk_claimed_by: {
        name: claimantName,
        mssv: 'SÂN KHẤU',
        uid: 'stage_contestant_' + Date.now(),
        timestamp: syncService.getSynchronizedNow()
      }
    });
  };

  
  const handleStart15sRiskBox = async () => {
    vibrateImpact();
    soundFx.playStartRound();
    await syncService.updateGameState({
      status: 'ACTIVE',
      server_start_time: syncService.getSynchronizedNow(),
      time_limit: 15,
      vcnv_clues: [false, false, false, false],
      vcnv_center_visible: false
    });
  };

  const handleRevealRiskBox = async () => {
    vibrateSuccess();
    soundFx.playReveal();
    await syncService.updateGameState({
      vcnv_risk_status: 'REVEALED',
      vcnv_risk_question: riskQuestionInput,
      vcnv_risk_answer: riskAnswerInput
    });
  };

  // Branch 1: Contestant answers Risk Box correctly AND predicts CNV right away (+120 pts for audience Risk Box)
  // Lật mở tất cả 4 hàng ngang (trừ ô trung tâm) & Công bố CNV
  const handleBranch1Win = async () => {
    const kw = (vcnvInputKeyword || gameState.vcnv_keyword || '').trim().toUpperCase();
    if (!kw) {
      vibrateWarning();
      notify('Vui lòng nhập từ khóa Chướng Ngại Vật trước khi thực hiện Nhánh 1!');
      return;
    }
    vibrateSuccess();
    soundFx.playReveal(true);
    await syncService.updateGameState({
      vcnv_risk_status: 'REVEALED',
      vcnv_risk_branch: 'BRANCH_1',
      vcnv_status: 'REVEALED',
      vcnv_summary_active: true,
      vcnv_clues: [true, true, true, true], // Lật mở tất cả 4 hàng ngang (trừ ô trung tâm)
      vcnv_keyword: kw,
      vcnv_risk_question: riskQuestionInput,
      vcnv_risk_answer: riskAnswerInput
    });
  };

  // Branch 2: Contestant failed Risk Box / didn't guess CNV -> Freeze Risk Box & continue round
  const handleBranch2Freeze = async () => {
    vibrateWarning();
    soundFx.playClick();
    await syncService.updateGameState({
      vcnv_risk_status: 'FROZEN',
      vcnv_risk_branch: 'BRANCH_2',
      vcnv_status: 'OPEN',
      vcnv_risk_question: riskQuestionInput,
      vcnv_risk_answer: riskAnswerInput
    });
  };

  const handleResetRiskBox = async () => {
    vibrateWarning();
    soundFx.playClick();
    await syncService.updateGameState({
      vcnv_risk_status: 'IDLE',
      vcnv_risk_claimed_by: null,
      vcnv_risk_start_time: 0
    });
    await syncService.clearResponses('VCNV_RISK');
  };

  
  useEffect(() => {
    if (gameState.status !== 'ACTIVE') return;
    if (!gameState.server_start_time) return; // Bảo vệ: Nếu chưa có thời gian bắt đầu thì không đếm
    const interval = setInterval(() => {
      const elapsed = (syncService.getSynchronizedNow() - gameState.server_start_time) / 1000;
      const remaining = Math.max(0, (gameState.time_limit || 20) - elapsed);
      if (remaining <= 0) {
        clearInterval(interval);
        handleLockVoting();
        triggerHudToast('TIME UP', 'Đã tự động khóa nhận đáp án');
      }
    }, 500);
    return () => clearInterval(interval);
  }, [gameState.status, gameState.server_start_time, gameState.time_limit]);

  // Generate QR code for mobile audience with diagnostic latency benchmarking
  const runAdminQrGenerationPass = useCallback(() => {
    if (typeof window === 'undefined') return;

    let audienceUrl = window.location.origin + window.location.pathname;
    if (audienceUrl.includes('ais-dev-')) {
      audienceUrl = audienceUrl.replace('ais-dev-', 'ais-pre-');
    }
    setAudienceJoinUrl(audienceUrl);
    const activePaletteId = (gameState.qr_color_palette as QrPaletteId) || 'purple_gold';
    const palette = QR_PALETTES[activePaletteId] || QR_PALETTES.purple_gold;
    const targetResolution = Math.max(360, (adminQrSize || 280) * 2);
    const isTransparent = Boolean(gameState.qr_transparent_bg);
    const qrTargetUrl = audienceUrl + (audienceUrl.includes('?') ? '&' : '?') + 'src=qr';
    const effectiveCaption = adminQrCaption || gameState.qr_custom_caption || '';
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const urlByteLen = new TextEncoder().encode(qrTargetUrl).length;

    let versionEst = 3;
    if (urlByteLen > 150) versionEst = 7;
    else if (urlByteLen > 100) versionEst = 5;
    else if (urlByteLen > 60) versionEst = 4;

    const startTime = performance.now();

    if (!qrTargetUrl || qrTargetUrl.trim() === '') {
      setAdminQrDiagnosticData({
        status: 'error',
        errorCode: 'ERR_PAYLOAD_EMPTY',
        errorMessage: 'Chuỗi địa chỉ URL đích rỗng hoặc không hợp lệ.',
        targetUrl: '',
        generationLatencyMs: 0,
        errorCorrectionLevel: 'H',
        resolutionPx: targetResolution,
        paletteId: activePaletteId,
        paletteDarkHex: palette.dark,
        paletteLightHex: isTransparent ? '#00000000' : palette.light,
        isTransparent,
        isOnline,
        isFirebaseConnected,
        timestamp: Date.now(),
        urlByteLength: 0,
        qrVersionEstimate: versionEst
      });
      return;
    }

    workerComputeService
      .generateQrDataUrl({
        text: qrTargetUrl,
        width: targetResolution,
        margin: 2,
        dark: palette.dark,
        light: isTransparent ? '#00000000' : palette.light,
        errorCorrectionLevel: 'H'
      })
      .then(url => {
        const renderTime = Math.round(performance.now() - startTime);
        setQrDataUrl(url);
        setAdminQrDiagnosticData({
          status: 'success',
          errorCode: 'ERR_NONE',
          errorMessage: null,
          targetUrl: qrTargetUrl,
          generationLatencyMs: renderTime,
          errorCorrectionLevel: 'H',
          resolutionPx: targetResolution,
          paletteId: activePaletteId,
          paletteDarkHex: palette.dark,
          paletteLightHex: isTransparent ? '#00000000' : palette.light,
          isTransparent,
          isOnline,
          isFirebaseConnected,
          timestamp: Date.now(),
          urlByteLength: urlByteLen,
          qrVersionEstimate: versionEst
        });

        // Automatically register into internal QR history (Last 5 generated QR codes with timestamps)
        const historyItem: QrHistoryItem = {
          id: getSecureRandomId(`qr_${Date.now()}_`, 7),
          timestamp: Date.now(),
          palette: activePaletteId,
          paletteName: palette.labelVi,
          size: adminQrSize || 280,
          transparentBg: isTransparent,
          caption: effectiveCaption,
          url: qrTargetUrl,
          dataUrl: url
        };
        syncService.pushQrHistory(historyItem);
      })
      .catch(err => {
        const renderTime = Math.round(performance.now() - startTime);
        console.error('QR code generation error:', err);
        const errCode = !isOnline ? 'ERR_NETWORK_OFFLINE' : 'ERR_QR_RENDER_FAILED';
        setAdminQrDiagnosticData({
          status: 'error',
          errorCode: errCode,
          errorMessage: err?.message || 'Lỗi render canvas mã QR.',
          targetUrl: qrTargetUrl,
          generationLatencyMs: renderTime,
          errorCorrectionLevel: 'H',
          resolutionPx: targetResolution,
          paletteId: activePaletteId,
          paletteDarkHex: palette.dark,
          paletteLightHex: isTransparent ? '#00000000' : palette.light,
          isTransparent,
          isOnline,
          isFirebaseConnected,
          timestamp: Date.now(),
          urlByteLength: urlByteLen,
          qrVersionEstimate: versionEst
        });
      });
  }, [gameState.qr_color_palette, gameState.qr_transparent_bg, adminQrSize, adminQrCaption, gameState.qr_custom_caption, isFirebaseConnected]);

  // Trigger QR generation whenever settings change
  useEffect(() => {
    runAdminQrGenerationPass();
  }, [runAdminQrGenerationPass]);

  // Handler to restore a previous QR code configuration version from history
  const handleRestoreQrVersion = useCallback(async (item: QrHistoryItem) => {
    vibrateSelection();
    soundFx.playReveal(true);
    setAdminQrSize(item.size);
    setAdminQrCaption(item.caption || '');
    await syncService.restoreQrHistoryVersion(item);
    triggerHudToast('QR RESTORED', `Đã khôi phục phiên bản QR (${item.paletteName || item.palette}, ${item.size}px)!`);
  }, [triggerHudToast]);

  // Handler to clear QR history
  const handleClearQrHistory = useCallback(async () => {
    vibrateWarning();
    soundFx.playClick();
    await syncService.clearQrHistory();
    triggerHudToast('QR HISTORY', 'Đã xóa toàn bộ lịch sử tạo mã QR!');
  }, [triggerHudToast]);

  // Handlers for Estimated Scans Engagement Counter
  const handleResetScanCounter = useCallback(async () => {
    vibrateWarning();
    soundFx.playClick();
    await syncService.resetQrScanCount();
    triggerHudToast('RESET SCANS', 'Đã đặt lại bộ đếm lượt quét QR về 0!');
  }, [triggerHudToast]);

  const handleAdjustScanCounter = useCallback(async (delta: number) => {
    vibrateTap();
    soundFx.playClick();
    await syncService.adjustQrScanCount(delta);
    const newCount = Math.max(0, (Number(gameState.qr_scan_count) || 0) + delta);
    triggerHudToast('SCAN COUNTER', `${delta > 0 ? '+' : ''}${delta} lượt quét (Hiện có: ${newCount})`);
  }, [gameState.qr_scan_count, triggerHudToast]);

  // Handler to adjust QR size dynamically and persist to Firebase state
  const handleQrSizeChange = useCallback((newSize: number) => {
    setAdminQrSize(newSize);
    syncService.updateGameState({ qr_code_size: newSize });
  }, []);

  // Handler to toggle Transparent vs Solid Background for QR code
  const handleToggleQrTransparentBg = useCallback((forcedState?: boolean) => {
    vibrateSelection();
    soundFx.playClick();
    const nextState = forcedState !== undefined ? forcedState : !gameState.qr_transparent_bg;
    syncService.updateGameState({ qr_transparent_bg: nextState });
    triggerHudToast(
      'TRANSPARENCY',
      nextState 
        ? 'Đã BẬT Nền Trong Suốt (Alpha PNG) - Sẵn sàng cho OBS Overlay!' 
        : 'Đã đổi về Nền Đặc (Solid Background)!'
    );
  }, [gameState.qr_transparent_bg, triggerHudToast]);

  // Handler to dynamically toggle and persist QR color palette
  const handleSetQrPalette = useCallback((paletteId: QrPaletteId) => {
    vibrateSelection();
    soundFx.playClick();
    syncService.updateGameState({ qr_color_palette: paletteId });
    const pal = QR_PALETTES[paletteId] || QR_PALETTES.purple_gold;
    triggerHudToast('PALETTE', `Đã đổi bảng màu QR: ${pal.labelVi}`);
  }, [triggerHudToast]);

  // Reset inactivity countdown when user interacts with the QR modal
  const handleQrUserActivity = useCallback(() => {
    if (!isQrTimeoutPaused && qrAutoCloseSeconds > 0) {
      setQrRemainingTime(qrAutoCloseSeconds);
    }
  }, [isQrTimeoutPaused, qrAutoCloseSeconds]);

  // Handler to configure auto-close inactivity timeout (0, 30s, 60s, 120s)
  const handleSetQrTimeout = useCallback((seconds: number) => {
    vibrateSelection();
    soundFx.playClick();
    setQrAutoCloseSeconds(seconds);
    setQrRemainingTime(seconds);
    setIsQrTimeoutPaused(false);
    triggerHudToast(
      'TIMEOUT',
      seconds > 0
        ? `Đã đặt tự đóng QR sau ${seconds}s không hoạt động (bảo vệ màn hình live)`
        : 'Đã TẮT tự động đóng Modal QR (Hiển thị vô hạn)'
    );
  }, [triggerHudToast]);

  // Handler to toggle pause/resume on the inactivity countdown
  const handleToggleQrTimeoutPause = useCallback(() => {
    vibrateTap();
    soundFx.playClick();
    setIsQrTimeoutPaused((prev) => {
      const next = !prev;
      triggerHudToast('TIMEOUT', next ? 'Đã TẠM DỪNG đếm ngược tự đóng QR' : 'Đã TIẾP TỤC đếm ngược tự đóng QR');
      return next;
    });
  }, [triggerHudToast]);

  // Handler to update custom short caption for QR code
  const handleUpdateQrCaption = useCallback((newCaption: string) => {
    const trimmed = newCaption.slice(0, 60);
    setAdminQrCaption(trimmed);
    syncService.updateGameState({ qr_custom_caption: trimmed });
  }, []);

  // Handler to reset all QR code display settings to default production values
  const handleResetQrSettings = useCallback(() => {
    vibrateSelection();
    soundFx.playClick();
    const defaultSize = 280;
    const defaultPalette: QrPaletteId = 'purple_gold';
    const defaultTransparent = false;
    const defaultTimeout = 60;
    const defaultCaption = '';

    setAdminQrSize(defaultSize);
    setAdminQrCaption(defaultCaption);
    setQrAutoCloseSeconds(defaultTimeout);
    setQrRemainingTime(defaultTimeout);
    setIsQrTimeoutPaused(false);

    syncService.updateGameState({
      qr_code_size: defaultSize,
      qr_color_palette: defaultPalette,
      qr_transparent_bg: defaultTransparent,
      qr_custom_caption: defaultCaption,
    });
    triggerHudToast(
      'RESET',
      'Đã khôi phục cài đặt QR về mặc định (280px, Tím Hoàng Gia, Nền Đặc, Tự Đóng 60s, Xóa Caption)!'
    );
  }, [triggerHudToast]);

  // Handler to toggle Live Access QR Modal across all devices
  const handleToggleLiveQrModal = useCallback((forcedState?: boolean) => {
    vibrateSelection();
    soundFx.playClick();
    const nextState = forcedState !== undefined ? forcedState : !gameState.show_qr;
    syncService.updateGameState({ show_qr: nextState });
    triggerHudToast('Q', nextState ? 'Đã BẬT Modal QR toàn hệ thống' : 'Đã TẮT Modal QR toàn hệ thống');
  }, [gameState.show_qr, triggerHudToast]);

  // Handler to copy audience direct entry link
  const handleCopyAudienceLink = useCallback(() => {
    vibrateCopy();
    soundFx.playClick();
    if (audienceJoinUrl) {
      navigator.clipboard.writeText(audienceJoinUrl).then(() => {
        setIsCopiedJoinUrl(true);
        triggerHudToast('COPY', 'Đã sao chép link phòng thi khán giả!');
        setTimeout(() => setIsCopiedJoinUrl(false), 2000);
      }).catch(() => {
        setIsCopiedJoinUrl(true);
        setTimeout(() => setIsCopiedJoinUrl(false), 2000);
      });
    }
  }, [audienceJoinUrl, triggerHudToast]);

  // Handler to share audience link via native system sheet
  const handleNativeShareAudienceLink = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.share) return;
    vibrateShare();
    soundFx.playClick();
    try {
      await navigator.share({
        title: 'BTI 2027 - Đấu Trường Trực Tiếp',
        text: 'Tham gia đấu trường trực tiếp BEYOND THE INTERNET 2027 ngay bây giờ!',
        url: audienceJoinUrl || 'https://bti2027.app'
      });
      triggerHudToast('SHARE', 'Đã mở cửa sổ chia sẻ hệ thống');
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.error('Lỗi khi chia sẻ:', err);
      }
    }
  }, [audienceJoinUrl, triggerHudToast]);

  // Handler to download QR Code PNG
  const handleDownloadQrPng = useCallback(() => {
    if (!qrDataUrl) return;
    vibrateSubmit();
    soundFx.playClick();
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `BTI2027_LiveAccess_QR_${new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-')}.png`;
    link.click();
    triggerHudToast('QR', 'Đã tải ảnh mã QR xuống thiết bị!');
  }, [qrDataUrl, triggerHudToast]);

  // Handler to print Standee / Poster QR Code for event hall
  const handlePrintStandee = useCallback(() => {
    if (!qrDataUrl) {
      triggerHudToast('QR', 'Đang tạo mã QR, vui lòng thử lại sau giây lát');
      return;
    }
    vibrateTap();
    soundFx.playClick();
    const printWindow = window.open('', '_blank', 'width=800,height=900');
    if (!printWindow) {
      triggerHudToast('PRINT', 'Trình duyệt chặn popup, hãy mở khóa để in');
      return;
    }
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>BTI 2027 - Standee QR Đấu Trường</title>
        <meta charset="utf-8">
        <style>
          @page { size: A4 portrait; margin: 12mm; }
          body { font-family: system-ui, -apple-system, sans-serif; text-align: center; background: #fff; color: #0f172a; margin: 0; padding: 20px; }
          .card { border: 4px solid #0284c7; border-radius: 16px; padding: 36px 20px; max-width: 580px; margin: 0 auto; box-shadow: 0 10px 25px rgba(0,0,0,0.06); }
          .badge { display: inline-block; background: #e0f2fe; color: #0369a1; padding: 4px 14px; border-radius: 20px; font-weight: 700; font-size: 13px; margin-bottom: 12px; }
          .title { font-size: 26px; font-weight: 900; color: #0369a1; text-transform: uppercase; margin: 0 0 6px 0; letter-spacing: 0.5px; }
          .subtitle { font-size: 15px; font-weight: 600; color: #64748b; margin-bottom: 24px; }
          .qr-box { display: inline-block; padding: 14px; background: #fff; border: 3px solid #0f172a; border-radius: 12px; margin-bottom: 18px; }
          .qr-box img { width: 260px; height: 260px; display: block; }
          .url-box { background: #f8fafc; border: 2px dashed #0284c7; border-radius: 8px; padding: 10px 18px; display: inline-block; font-family: monospace; font-size: 18px; font-weight: 800; color: #0369a1; margin-bottom: 22px; }
          .steps { text-align: left; max-width: 440px; margin: 0 auto; background: #f1f5f9; border-radius: 10px; padding: 16px 20px; border-left: 5px solid #0284c7; }
          .step { font-size: 14px; font-weight: 600; color: #334155; margin-bottom: 8px; line-height: 1.4; }
          .step:last-child { margin-bottom: 0; }
          .footer { margin-top: 24px; font-size: 12px; color: #94a3b8; font-weight: 600; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="badge">LIVE GAMESHOW 2027</div>
          <h1 class="title">BEYOND THE INTERNET</h1>
          <div class="subtitle">ĐẤU TRƯỜNG TƯƠNG TÁC TRỰC TIẾP KHÁN GIẢ</div>
          <div class="qr-box">
            <img src="${qrDataUrl}" alt="BTI 2027 QR" />
          </div>
          <div>
            <div class="url-box">${audienceJoinUrl || 'https://bti2027.app'}</div>
          </div>
          <div class="steps">
            <div class="step">📱 <strong>Bước 1:</strong> Mở camera điện thoại quét mã QR hoặc nhập link trên.</div>
            <div class="step">✍️ <strong>Bước 2:</strong> Nhập Họ tên và MSSV để đăng ký tham gia.</div>
            <div class="step">🏆 <strong>Bước 3:</strong> Trả lời trực tiếp trên điện thoại & giành giải thưởng!</div>
          </div>
          <div class="footer">Ban Tổ Chức Beyond The Internet 2027 • Chúc bạn thi đấu thành công!</div>
        </div>
        <script>
          window.onload = function() {
            setTimeout(function() { window.print(); }, 400);
          };
        </script>
      </body>
      </html>
    `;
    printWindow.document.write(html);
    printWindow.document.close();
    triggerHudToast('PRINT', 'Đã mở trang in Standee Poster A4/A3!');
  }, [qrDataUrl, audienceJoinUrl, triggerHudToast]);


  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (passcode === DEFAULT_ADMIN_PASSCODE || passcode === 'admin123') {
       vibrateSuccess();
       soundFx.playClick();
       setIsAuthenticated(true);
       sessionStorage.setItem('BTI2026_ADMIN_AUTH', 'true');
       if (localStorage.getItem('BTI2026_KEEP_LOGGED_IN') !== 'false') {
         localStorage.setItem('BTI2026_ADMIN_AUTH', 'true');
         localStorage.setItem('BTI2026_KEEP_LOGGED_IN', 'true');
       }
       setPasscodeError('');
    } else {
       vibrateError();
       setPasscodeError('Mật mã quản trị không chính xác');
    }
  };

  // Load question from Bank into Master Console
  const handleLoadQuestion = useCallback((qId: string, options?: { forceClear?: boolean }) => {
    const item = questionBank.find(q => q.id === qId);
    if (!item) return;

    vibrateTap();
    soundFx.playClick();

    // Auto-clear audience responses for this question if enabled or forced
    if (autoClearResponses || options?.forceClear) {
      syncService.clearResponses(item.id);
    }

    syncService.updateGameState({
      round_name: item.round_name,
      round_type: item.round_type,
      question_id: item.id,
      question_text: item.question_text,
      category: item.category,
      options: item.options,
      eliminated_options: [],
      time_limit: item.time_limit,
      status: 'STANDBY',
      correct_key: '', // Protected during active
      explanation: item.explanation,
      media_url: item.media_url || "",
      media_type: item.media_type || "NONE",
      media_autoplay: item.media_autoplay || false,
      translations: item.translations || {},
      server_start_time: 0,
      show_summary: false,
      show_word_cloud: false,
      show_qr: false,
      projector_view_mode: 'DEFAULT',
      active_module: 'GAME',
      lucky_draw: { status: 'IDLE', winner: null },
      grand_finale: null
    }, {
      actionKey: 'LOAD_QUESTION',
      actionLabel: `Nạp câu ${item.id}`
    });
    setActiveAdminTab(prev => (prev === 'LUCKY_DRAW' || prev === 'WORD_CLOUD') ? 'DASHBOARD' : prev);

    syncService.logActivity(
      'ADMIN_QUESTION_CHANGE',
      `Nạp câu hỏi: [${item.id}] ${item.round_name}`,
      `Ban Tổ Chức đã nạp câu hỏi ID "${item.id}" (${item.round_name}) với giới hạn ${item.time_limit}s.`,
      {
        category: 'ADMIN_CONTROL',
        question_id: item.id,
        round_id: item.round_name,
        time_limit: item.time_limit,
        round_type: item.round_type
      }
    );
  }, [questionBank, autoClearResponses]);

  // Master Step 1: Start Question
  const handleStartQuestion = useCallback(() => {
    vibrateImpact();
    soundFx.playStartRound();
    const item = questionBank.find(q => q.id === gameState.question_id);
    const startTs = syncService.getSynchronizedNow();

    syncService.updateGameState({
      status: 'ACTIVE',
      confidence_staking_open: true,
      confidence_staking_cutoff_notice: '',
      server_start_time: startTs,
      next_question_wait_limit: 0,
      next_question_wait_start: 0,
      correct_key: '', // Keep answer key secret
      explanation: item?.explanation || gameState.explanation,
      show_summary: false,
      show_word_cloud: false,
      show_qr: false,
      projector_view_mode: 'DEFAULT',
      active_module: 'GAME',
      lucky_draw: { status: 'IDLE', winner: null },
      grand_finale: null
    }, {
      actionKey: 'START_QUESTION',
      actionLabel: `Bắt đầu câu ${gameState.question_id}`
    });
    setActiveAdminTab(prev => prev === 'LUCKY_DRAW' ? 'DASHBOARD' : prev);

    syncService.logActivity(
      'ADMIN_STATUS_CHANGE',
      `Mở đếm ngược nhận bài: [${gameState.question_id}]`,
      `Ban Tổ Chức đã kích hoạt trạng thái ACTIVE (Đếm ngược ${gameState.time_limit}s) cho câu hỏi ${gameState.question_id}.`,
      {
        category: 'ADMIN_CONTROL',
        question_id: gameState.question_id,
        round_id: gameState.round_name,
        new_status: 'ACTIVE',
        time_limit: gameState.time_limit,
        server_start_time: startTs
      }
    );
  }, [questionBank, gameState.question_id, gameState.round_name, gameState.time_limit, gameState.explanation]);

  // Master Step 2: Lock Voting
  const handleLockVoting = useCallback(() => {
    const item = questionBank.find(q => q.id === gameState.question_id);
    const correctKey = item?.correct_key || 'A';
    vibrateWarning();
    soundFx.playLock();
    syncService.updateGameState({
      status: 'LOCKED',
      correct_key: correctKey,
      active_module: 'GAME'
    }, {
      actionKey: 'LOCK_VOTING',
      actionLabel: `Khóa bình chọn ${gameState.question_id}`
    });

    syncService.logActivity(
      'ADMIN_STATUS_CHANGE',
      `Khóa nhận bài: [${gameState.question_id}]`,
      `Ban Tổ Chức đã chốt khóa bài thi (LOCKED) cho câu hỏi ${gameState.question_id}.`,
      {
        category: 'ADMIN_CONTROL',
        question_id: gameState.question_id,
        round_id: gameState.round_name,
        new_status: 'LOCKED',
        correct_key: correctKey
      }
    );
  }, [questionBank, gameState.question_id, gameState.round_name]);

  // Master Step 3: Reveal Results
  const handleRevealResults = useCallback(() => {
    const item = questionBank.find(q => q.id === gameState.question_id);
    const correctKey = item?.correct_key || 'A';

    vibrateSuccess();
    soundFx.playReveal(true);
    syncService.updateGameState({
      status: 'REVEAL',
      correct_key: correctKey,
      explanation: item?.explanation || gameState.explanation,
      active_module: 'GAME'
    }, {
      actionKey: 'REVEAL_RESULTS',
      actionLabel: `Công bố đáp án ${gameState.question_id}`
    });

    syncService.logActivity(
      'ADMIN_STATUS_CHANGE',
      `Công bố đáp án chính xác: [${gameState.question_id}] -> ${correctKey}`,
      `Ban Tổ Chức đã công bố đáp án chính xác là "${correctKey}" cho câu hỏi ${gameState.question_id} và tiến hành tính điểm.`,
      {
        category: 'ADMIN_CONTROL',
        question_id: gameState.question_id,
        round_id: gameState.round_name,
        new_status: 'REVEAL',
        correct_key: correctKey
      }
    );
  }, [questionBank, gameState.question_id, gameState.round_name, gameState.explanation]);

  // Master Step 4: Standby
  const handleReturnToStandby = useCallback(() => {
    vibrateTap();
    soundFx.playClick();
    syncService.updateGameState({
      status: 'STANDBY',
      correct_key: '',
      server_start_time: 0,
      active_module: 'GAME',
      lucky_draw: { status: 'IDLE', winner: null }
    }, {
      actionKey: 'RETURN_STANDBY',
      actionLabel: 'Đưa về chế độ chờ'
    });

    syncService.logActivity(
      'ADMIN_STATUS_CHANGE',
      `Chuyển sang Chờ (STANDBY): [${gameState.question_id}]`,
      `Ban Tổ Chức đã đưa phòng thi về trạng thái chuẩn bị (STANDBY).`,
      {
        category: 'ADMIN_CONTROL',
        question_id: gameState.question_id,
        round_id: gameState.round_name,
        new_status: 'STANDBY'
      }
    );
  }, [gameState.question_id, gameState.round_name]);

  // Question Navigation (Next & Previous Question via Keyboard or Buttons)
  const handleNavigateNextQuestion = useCallback(() => {
    if (!questionBank || questionBank.length === 0) return;
    const currentIndex = questionBank.findIndex(q => q.id === gameState.question_id);
    let nextIndex = 0;
    if (currentIndex !== -1 && currentIndex < questionBank.length - 1) {
      nextIndex = currentIndex + 1;
    }
    const nextQ = questionBank[nextIndex];
    if (nextQ) {
      handleLoadQuestion(nextQ.id);
      triggerHudToast(
        '→ / N',
        `Nạp câu: [${nextQ.id}] ${nextQ.round_name}${autoClearResponses ? ' (Đã tự động xóa phản hồi)' : ''}`
      );
    }
  }, [questionBank, gameState.question_id, handleLoadQuestion, autoClearResponses, triggerHudToast]);

  const handleNavigatePrevQuestion = useCallback(() => {
    if (!questionBank || questionBank.length === 0) return;
    const currentIndex = questionBank.findIndex(q => q.id === gameState.question_id);
    let prevIndex = questionBank.length - 1;
    if (currentIndex > 0) {
      prevIndex = currentIndex - 1;
    }
    const prevQ = questionBank[prevIndex];
    if (prevQ) {
      handleLoadQuestion(prevQ.id);
      triggerHudToast(
        '← / P',
        `Nạp câu: [${prevQ.id}] ${prevQ.round_name}${autoClearResponses ? ' (Đã tự động xóa phản hồi)' : ''}`
      );
    }
  }, [questionBank, gameState.question_id, handleLoadQuestion, autoClearResponses, triggerHudToast]);

  // Master Spacebar Flow Cycle: Standby -> Active -> Locked -> Reveal -> Standby
  const handleCycleMasterState = useCallback(() => {
    if (gameState.status === 'STANDBY') {
      handleStartQuestion();
      triggerHudToast('SPACE', 'Bắt đầu câu hỏi (Active & Đếm ngược)');
    } else if (gameState.status === 'ACTIVE') {
      handleLockVoting();
      triggerHudToast('SPACE', 'Khóa nhận đáp án (Locked)');
    } else if (gameState.status === 'LOCKED') {
      handleRevealResults();
      triggerHudToast('SPACE', 'Công bố đáp án chính xác (Reveal)');
    } else if (gameState.status === 'REVEAL') {
      handleReturnToStandby();
      triggerHudToast('SPACE', 'Chuyển về Chế độ Chờ (Standby)');
    }
  }, [gameState.status, handleStartQuestion, handleLockVoting, handleRevealResults, handleReturnToStandby, triggerHudToast]);

  // Action: Toggle Pause / Resume Game Timer
  const handleTogglePauseTimer = useCallback(async () => {
    vibrateTap();
    if (gameState.is_timer_paused) {
      // Resume timer
      soundFx.playStartRound();
      const remainingToRestore = typeof gameState.paused_remaining_seconds === 'number' && gameState.paused_remaining_seconds > 0
        ? gameState.paused_remaining_seconds 
        : (gameState.time_limit || 20);
      
      const newServerStartTime = syncService.getSynchronizedNow() - (((gameState.time_limit || 20) - remainingToRestore) * 1000);
      
      await syncService.updateGameState({
        is_timer_paused: false,
        paused_remaining_seconds: 0,
        server_start_time: newServerStartTime,
        status: 'ACTIVE'
      });
      
      triggerHudToast('RESUME (2 / Space)', `Tiếp tục đếm ngược ở ${Math.ceil(remainingToRestore)}s`);
    } else if (gameState.status === 'ACTIVE') {
      // Pause running timer
      soundFx.playLock();
      const now = syncService.getSynchronizedNow();
      const elapsed = gameState.server_start_time ? Math.max(0, (now - gameState.server_start_time) / 1000) : 0;
      const remaining = Math.max(1, Math.ceil((gameState.time_limit || 20) - elapsed));

      await syncService.updateGameState({
        is_timer_paused: true,
        paused_remaining_seconds: remaining
      });

      triggerHudToast('PAUSE (2 / Space)', `Đã đóng băng đồng hồ ở ${remaining}s`);
    } else if (gameState.status === 'STANDBY') {
      // Start active if in standby
      handleStartQuestion();
      triggerHudToast('START (1 / Space)', 'Bắt đầu câu hỏi (Active)');
    }
  }, [gameState.is_timer_paused, gameState.paused_remaining_seconds, gameState.server_start_time, gameState.status, gameState.time_limit, handleStartQuestion, triggerHudToast]);

  // Action: Toggle Lobby Lock (Khóa / Mở Cổng Khán Giả)
  const handleToggleLobbyLock = useCallback(async () => {
    const nextState = !gameState.lobby_locked;
    if (nextState) {
      soundFx.playLock();
      vibrateImpact();
    } else {
      soundFx.playClick();
      vibrateTap();
    }
    await syncService.updateGameState({ lobby_locked: nextState }, {
      actionKey: 'LOBBY_LOCK',
      actionLabel: nextState ? 'Khóa sảnh chờ khán giả' : 'Mở sảnh chờ khán giả'
    });
    triggerHudToast(
      nextState ? 'LOBBY LOCKED (6)' : 'LOBBY OPEN (6)',
      nextState ? 'Đã khóa cổng tham gia khán giả!' : 'Đã mở cổng cho khán giả vào!'
    );
  }, [gameState.lobby_locked, triggerHudToast]);

  // Round 3 Dynamic Elimination toggler
  const handleToggleEliminateOption = (optKey: string) => {
    vibrateTap();
    soundFx.playClick();
    const currentList = gameState.eliminated_options || [];
    let updated: string[];
    if (currentList.includes(optKey)) {
      updated = currentList.filter(k => k !== optKey);
    } else {
      updated = [...currentList, optKey];
    }
    syncService.updateGameState({
      eliminated_options: updated
    });
  };

  // Round 3: Eliminate random 2 incorrect options
  const handleEliminateRandom2Options = useCallback(() => {
    const optionsObj = gameState.options || {};
    const allKeys = Object.keys(optionsObj);
    if (allKeys.length <= 2) return;

    const currentItem = questionBank.find(q => q.id === gameState.question_id);
    const correctKey = (currentItem?.correct_key || gameState.correct_key || '').toUpperCase();
    const currentEliminated = gameState.eliminated_options || [];

    // Candidates to eliminate: un-eliminated options that are NOT the correct key
    const candidates = allKeys.filter(k => k.toUpperCase() !== correctKey && !currentEliminated.includes(k));
    if (candidates.length === 0) return;

    // Pick up to 2 random candidates
    const shuffled = secureShuffle(candidates);
    const toEliminate = shuffled.slice(0, 2);

    const updated = [...currentEliminated, ...toEliminate];
    vibrateImpact();
    soundFx.playLock();
    syncService.updateGameState({
      eliminated_options: updated
    });
  }, [gameState.options, gameState.question_id, gameState.correct_key, gameState.eliminated_options, questionBank]);

  // Clear current question responses
  const handleClearCurrentResponses = useCallback(() => {
    openConfirm(
      'Xác nhận Xóa Phản Hồi',
      `Bạn có chắc chắn muốn xóa toàn bộ phản hồi của câu ${gameState.question_id}?`,
      () => {
        soundFx.playClick();
        syncService.clearResponses(gameState.question_id);
        triggerHudToast('RESET', `Đã xóa sạch phản hồi của câu [${gameState.question_id}]!`);
      },
      'Đồng ý Xóa'
    );
  }, [gameState.question_id, triggerHudToast]);

  // Reset entire response database
  const handleClearAllResponses = useCallback(() => {
    openConfirm(
      'Cảnh báo Xóa Toàn Bộ',
      'CẢNH BÁO: Bạn có chắc chắn muốn xóa sạch TOÀN BỘ dữ liệu phản hồi của mọi câu hỏi?',
      () => {
        soundFx.playClick();
        syncService.clearResponses();
        triggerHudToast('RESET ALL', 'Đã xóa toàn bộ dữ liệu phản hồi trong hệ thống!');
      },
      'Xóa Tất Cả'
    );
  }, [triggerHudToast]);

  // Action: Master Modal Dismissal (Close any open dialogs / overlays / forms instantly)
  const handleCloseAllModals = useCallback(() => {
    let closedAny = false;

    if (confirmDialog.isOpen) {
      setConfirmDialog(prev => ({ ...prev, isOpen: false }));
      closedAny = true;
    }
    if (isCreatingCustom) {
      setIsCreatingCustom(false);
      closedAny = true;
    }
    if (showShortcutsModal) {
      setShowShortcutsModal(false);
      closedAny = true;
    }
    if (showEmergencyPollModal) {
      setShowEmergencyPollModal(false);
      closedAny = true;
    }
    if (showAnnouncerModal) {
      setShowAnnouncerModal(false);
      closedAny = true;
    }
    if (showAdminQrDiagnostics) {
      setShowAdminQrDiagnostics(false);
      closedAny = true;
    }
    if (gameState.show_qr) {
      syncService.updateGameState({ show_qr: false });
      closedAny = true;
    }
    if (showResetCountdown) {
      setShowResetCountdown(false);
      closedAny = true;
    }
    if (showQuickNetworkMonitor) {
      setShowQuickNetworkMonitor(false);
      closedAny = true;
    }

    // Release focus from active input
    if (document.activeElement && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    if (closedAny) {
      vibrateTap();
      soundFx.playClick();
      triggerHudToast('ESC', 'Đã đóng hộp thoại & quay lại màn hình điều khiển chính');
    }

    return closedAny;
  }, [
    confirmDialog.isOpen,
    isCreatingCustom,
    showShortcutsModal,
    showEmergencyPollModal,
    showAnnouncerModal,
    showAdminQrDiagnostics,
    gameState.show_qr,
    showResetCountdown,
    showQuickNetworkMonitor,
    triggerHudToast
  ]);

  // Master Global Keyboard Shortcuts Listener
  useEffect(() => {
    if (!isAuthenticated) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Check if active element is an input / textarea / select / contentEditable
      const activeEl = document.activeElement;
      const isInputActive = Boolean(
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          (activeEl as HTMLElement).isContentEditable)
      );

      // Route through shortcut mapping service
      shortcutService.handleGlobalKeyDown(
        e,
        {
          togglePlayPauseTimer: handleTogglePauseTimer,
          cycleMasterState: handleCycleMasterState,
          startQuestion: handleStartQuestion,
          pauseResumeTimer: handleTogglePauseTimer,
          lockVoting: handleLockVoting,
          revealResults: handleRevealResults,
          returnToStandby: handleReturnToStandby,
          toggleLobbyLock: handleToggleLobbyLock,

          navigateNextQuestion: handleNavigateNextQuestion,
          navigatePrevQuestion: handleNavigatePrevQuestion,
          toggleLeaderboard: () => {
            const nextSummaryState = !gameState.show_summary;
            syncService.updateGameState({ show_summary: nextSummaryState });
            setActiveAdminTab('STATS');
            setStatsSubTab('LEADERBOARD');
            triggerHudToast('B', nextSummaryState ? 'Mở Bảng Tổng Kết (Leaderboard)' : 'Đóng Bảng Tổng Kết');
          },
          clearCurrentResponses: handleClearCurrentResponses,
          clearAllResponses: handleClearAllResponses,
          toggleAutoClearResponses: handleToggleAutoClearResponses,

          toggleQr: () => {
            syncService.updateGameState({ show_qr: !gameState.show_qr });
            triggerHudToast('Q', 'Mã QR Khán Giả');
          },
          toggleQrDiagnostics: () => {
            if (gameState.show_qr) {
              vibrateTap();
              soundFx.playClick();
              setShowAdminQrDiagnostics(prev => {
                const next = !prev;
                triggerHudToast('D', next ? 'Mở Chẩn Đoán QR' : 'Đóng Chẩn Đoán QR');
                return next;
              });
            }
          },
          openEmergencyPoll: () => {
            setShowEmergencyPollModal(prev => !prev);
            triggerHudToast('K', 'Khảo sát khẩn cấp (Emergency Poll)');
          },
          openAnnouncerModal: () => {
            setShowAnnouncerModal(prev => !prev);
            triggerHudToast('O / Shift+A', 'Phát thông báo chữ chạy (Announcer Overlay)');
          },
          openUrgentBroadcastModal: () => {
            triggerHudToast('M', 'Trung tâm phát thông báo khẩn');
          },
          toggleWordCloud: () => {
            const nextCloud = !gameState.show_word_cloud;
            syncService.updateGameState({ show_word_cloud: nextCloud });
            triggerHudToast('W', nextCloud ? 'Bật Đám Mây Từ Khóa Màn Chiếu' : 'Tắt Đám Mây Từ Khóa');
          },
          eliminateRandom2Options: () => {
            if (gameState.round_type === 'ELIMINATION_6' || activeAdminTab === 'TT') {
              handleEliminateRandom2Options();
              triggerHudToast('E', 'Loại trừ 2 phương án ngẫu nhiên');
            }
          },
          toggleTurboTimer: () => {
            if (
              gameState.round_type === 'ELIMINATION_6' ||
              gameState.round_type === 'SEQUENCING' ||
              activeAdminTab === 'TT' ||
              gameState.round_name?.includes('Tăng tốc') ||
              gameState.question_id?.startsWith('TT')
            ) {
              if (gameState.status === 'STANDBY') {
                handleStartQuestion();
                triggerHudToast('T', 'Bắt đầu đếm ngược Tăng Tốc');
              } else if (gameState.status === 'ACTIVE') {
                handleLockVoting();
                triggerHudToast('T', 'Khóa kết quả Tăng Tốc');
              }
            }
          },
          openShortcutsModal: () => {
            setShowShortcutsModal(prev => !prev);
          },
          closeModals: () => {
            handleCloseAllModals();
          },
          switchTab: (tabKey) => {
            setActiveAdminTab(tabKey as any);
            if (tabKey === 'VCNV') {
              const vcnvQ = questionBank.find(q => q.round_name.includes('Vượt Chướng Ngại Vật') || q.id.startsWith('VCNV'));
              if (vcnvQ && gameState.question_id !== vcnvQ.id) {
                handleLoadQuestion(vcnvQ.id);
              }
            } else if (tabKey === 'LUCKY_DRAW') {
              soundFx.primeLuckyDrawAudio(Boolean(gameState.lucky_draw_music_muted));
              syncService.updateGameState({ active_module: 'LUCKY_DRAW' });
            }
          }
        },
        {
          triggerHudToast,
          isInputActive
        }
      );
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isAuthenticated,
    handleCloseAllModals,
    gameState.show_qr,
    gameState.show_summary,
    gameState.show_word_cloud,
    gameState.status,
    gameState.round_name,
    gameState.round_type,
    gameState.question_id,
    handleTogglePauseTimer,
    handleCycleMasterState,
    handleNavigateNextQuestion,
    handleNavigatePrevQuestion,
    handleStartQuestion,
    handleLockVoting,
    handleRevealResults,
    handleReturnToStandby,
    handleToggleLobbyLock,
    handleEliminateRandom2Options,
    handleLoadQuestion,
    handleToggleAutoClearResponses,
    handleClearCurrentResponses,
    handleClearAllResponses,
    questionBank,
    activeAdminTab,
    triggerHudToast,
    setStatsSubTab
  ]);

  // Helper to auto generate question code/ID based on round classification
  const generateNextQuestionId = useCallback((roundNameStr: string, bank: QuestionItem[]) => {
    let prefix = 'KD';
    const nameLower = roundNameStr.toLowerCase();

    if (nameLower.includes('khởi động chung') || nameLower.includes('kdc') || nameLower.includes('khởi động')) {
      prefix = 'KDC';
    } else if (nameLower.includes('chướng ngại vật') || nameLower.includes('vcnv')) {
      prefix = 'VCNV';
    } else if (nameLower.includes('tăng tốc') || nameLower.includes('tt')) {
      prefix = 'TT';
    } else if (nameLower.includes('về đích') || nameLower.includes('vd')) {
      prefix = 'VD';
    } else if (nameLower.includes('khảo sát') || nameLower.includes('phụ') || nameLower.includes('ks')) {
      prefix = 'KS';
    } else {
      const words = roundNameStr.trim().split(/\s+/).filter(Boolean);
      if (words.length >= 2) {
        prefix = words.map(w => w[0]).join('').toUpperCase().slice(0, 5);
      } else if (words.length === 1 && words[0].length >= 2) {
        prefix = words[0].slice(0, 4).toUpperCase();
      } else {
        prefix = 'Q';
      }
    }

    const existing = bank.filter(q => q.id.toUpperCase().startsWith(prefix.toUpperCase()));
    let maxNum = 0;
    existing.forEach(q => {
      const match = q.id.match(/[_ -]?(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      } else {
        if (existing.length > maxNum) maxNum = existing.length;
      }
    });

    const nextNum = maxNum + 1;
    const numStr = nextNum < 10 ? `0${nextNum}` : `${nextNum}`;
    return `${prefix}_${numStr}`;
  }, []);

  // Open Create Question Modal
  const handleOpenCreateQuestion = useCallback((prefillRound: string | any = 'Vòng 1: Khởi động chung', prefillType: RoundType = 'MULTIPLE_CHOICE') => {
    const roundName = typeof prefillRound === 'string' ? prefillRound : 'Vòng 1: Khởi động chung';
    const roundType = typeof prefillType === 'string' ? prefillType : 'MULTIPLE_CHOICE';
    setEditingQuestionDraft(null);
    setCustomModalPrefill({ roundName, roundType });
    setIsCreatingCustom(true);
  }, []);

  // Open Edit Question Modal
  const handleOpenEditQuestion = useCallback((q: QuestionItem) => {
    setEditingQuestionDraft(q);
    setCustomModalPrefill(undefined);
    setIsCreatingCustom(true);
  }, []);

  // Duplicate Question
  const handleDuplicateQuestion = (q: QuestionItem) => {
    const cloneId = `${q.id}_COPY_${Date.now().toString().slice(-3)}`;
    const cloned: QuestionItem = {
      ...q,
      id: cloneId,
      question_text: `[Bản sao] ${q.question_text}`
    };
    const updated = [...questionBank, cloned];
    setQuestionBank(updated);
    localStorage.setItem('BTI2026_CUSTOM_QUESTION_BANK', JSON.stringify(updated));
    soundFx.playClick();
  };

  // Delete Question
  const handleDeleteQuestion = (id: string) => {
    openConfirm(
      'Xác nhận Xóa Câu Hỏi',
      `Bạn có chắc chắn muốn xóa câu hỏi [${id}] khỏi ngân hàng?`,
      () => {
        const updated = questionBank.filter(q => q.id !== id);
        setQuestionBank(updated);
        localStorage.setItem('BTI2026_CUSTOM_QUESTION_BANK', JSON.stringify(updated));
        soundFx.playClick();
      },
      'Đồng ý Xóa'
    );
  };

  // Export Question Bank to JSON file
  const handleExportQuestionBankJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(questionBank, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `BTI2026_QuestionBank_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    soundFx.playClick();
  };

  // Import Question Bank from JSON file
  const handleImportQuestionBankJSON = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const parsed = JSON.parse(content);
        if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].id && parsed[0].question_text) {
          openConfirm(
            'Xác nhận Nạp Ngân Hàng',
            `Tìm thấy ${parsed.length} câu hỏi hợp lệ. Bạn muốn GHI ĐÈ toàn bộ ngân hàng câu hỏi hiện tại?`,
            () => {
              setQuestionBank(parsed);
              localStorage.setItem('BTI2026_CUSTOM_QUESTION_BANK', JSON.stringify(parsed));
              notify(`Đã nạp thành công ${parsed.length} câu hỏi vào ngân hàng!`);
              soundFx.playReveal();
            },
            'Ghi Đè Ngân Hàng'
          );
        } else {
          notify('Tệp JSON không đúng định dạng QuestionItem[] của chương trình!');
        }
      } catch (err) {
        notify('Lỗi đọc tệp JSON: ' + (err as Error).message);
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  // VCNV Package Handlers for Question Bank Tab
  const handleSyncVcnvStateToLive = async () => {
    soundFx.playClick();
    await syncService.updateGameState({
      vcnv_keyword: vcnvInputKeyword.trim().toUpperCase(),
      vcnv_clue_texts: vcnvClueTexts,
      vcnv_center_text: vcnvCenterText,
      vcnv_risk_question: riskQuestionInput,
      vcnv_risk_answer: riskAnswerInput.trim().toUpperCase()
    });
    notify('⚡ Đã đồng bộ gói VCNV lên Màn Chiếu & Trận Đấu thành công!');
  };

  const handleSaveVcnvToBank = () => {
    const kw = (vcnvInputKeyword || 'DEEPFAKE').trim().toUpperCase();
    const vcnvQuestionItem: QuestionItem = {
      id: 'VCNV_01',
      round_name: 'Vòng 2: Vượt Chướng Ngại Vật',
      round_type: 'VCNV',
      category: 'Quan sát & Giải mã từ khóa CNV',
      question_text: `Từ khóa Chướng Ngại Vật: ${kw}. Ô Mạo Hiểm: ${riskQuestionInput || ''}`,
      options: {
        clue1: vcnvClueTexts[0] || '',
        clue2: vcnvClueTexts[1] || '',
        clue3: vcnvClueTexts[2] || '',
        clue4: vcnvClueTexts[3] || '',
        centerText: vcnvCenterText || '',
        riskQuestion: riskQuestionInput || '',
        riskAnswer: (riskAnswerInput || kw).trim().toUpperCase()
      },
      correct_key: kw,
      explanation: `Từ khóa CNV chính thức: ${kw}. Đáp án Ô Mạo Hiểm: ${riskAnswerInput}`,
      time_limit: 60
    };

    const existingIdx = questionBank.findIndex(q => q.id === 'VCNV_01' || q.round_type === 'VCNV');
    let updatedBank: QuestionItem[];
    if (existingIdx >= 0) {
      updatedBank = questionBank.map((q, idx) => idx === existingIdx ? vcnvQuestionItem : q);
    } else {
      updatedBank = [vcnvQuestionItem, ...questionBank];
    }
    setQuestionBank(updatedBank);
    localStorage.setItem('BTI2026_CUSTOM_QUESTION_BANK', JSON.stringify(updatedBank));
    soundFx.playClick();
    notify('💾 Đã lưu thành công gói VCNV vào Ngân hàng câu hỏi (VCNV_01)!');
  };

  const handleApplyVcnvItemToLive = (q: QuestionItem) => {
    const kw = (q.correct_key || q.options?.riskAnswer || 'DEEPFAKE').trim().toUpperCase();
    const clues = [
      q.options?.clue1 || '',
      q.options?.clue2 || '',
      q.options?.clue3 || '',
      q.options?.clue4 || ''
    ];
    const center = q.options?.centerText || '';
    const rQ = q.options?.riskQuestion || q.question_text || '';
    const rA = (q.options?.riskAnswer || kw).trim().toUpperCase();

    setVcnvInputKeyword(kw);
    setVcnvClueTexts(clues);
    setVcnvCenterText(center);
    setRiskQuestionInput(rQ);
    setRiskAnswerInput(rA);

    syncService.updateGameState({
      question_id: q.id,
      vcnv_keyword: kw,
      vcnv_clue_texts: clues,
      vcnv_center_text: center,
      vcnv_risk_question: rQ,
      vcnv_risk_answer: rA
    });
    soundFx.playClick();
    notify(`⚡ Đã nạp thành công gói VCNV [${q.id}] lên Trận đấu!`);
  };

  // Reset to default standard question bank (45 KD + 4 TT + VD)
  const handleResetDefaultQuestionBank = () => {
    openConfirm(
      'Khôi Phục Mặc Định',
      'Khôi phục lại Bộ câu hỏi chuẩn Ban Tổ Chức (Gồm đầy đủ 45 câu Khởi động, 4 câu Tăng tốc và phần Về đích)? Các câu tùy biến thêm vào sẽ bị xóa.',
      () => {
        setQuestionBank(INITIAL_QUESTION_BANK);
        localStorage.setItem('BTI2026_CUSTOM_QUESTION_BANK', JSON.stringify(INITIAL_QUESTION_BANK));
        soundFx.playStartRound();
        notify('Đã khôi phục thành công Bộ câu hỏi chuẩn BTI 2027!');
      },
      'Đồng ý Khôi phục'
    );
  };

  // Save custom question (Create / Update) from AdminCustomQuestionModal
  const handleSaveCustomQuestion = useCallback((newQ: QuestionItem, isEdit: boolean) => {
    const updatedBank = isEdit
      ? questionBank.map((q) => (q.id === newQ.id ? newQ : q))
      : [...questionBank, newQ];

    setQuestionBank(updatedBank);
    localStorage.setItem('BTI2026_CUSTOM_QUESTION_BANK', JSON.stringify(updatedBank));
    setIsCreatingCustom(false);
    setEditingQuestionDraft(null);
    soundFx.playClick();
    handleLoadQuestion(newQ.id);
    notify(isEdit ? `Đã cập nhật câu hỏi [${newQ.id}]` : `Đã thêm câu hỏi [${newQ.id}] vào ngân hàng!`);
  }, [questionBank, handleLoadQuestion, notify]);

  // SPSS tabular rows computed off the main thread ONLY when viewing STATS tab
  const [spssRows, setSpssRows] = useState<SPSSRow[]>([]);

  useEffect(() => {
    if (activeAdminTab !== 'STATS') return;
    if (!allResponses || Object.keys(allResponses).length === 0) {
      setSpssRows([]);
      return;
    }

    let cancelled = false;
    workerComputeService
      .computeSpssDataAsync({
        allResponses,
        questionBank,
        gameState
      })
      .then(result => {
        if (!cancelled) {
          setSpssRows(result.rows);
        }
      })
      .catch(err => {
        console.warn('AdminPortal SPSS worker error:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [activeAdminTab, allResponses, questionBank, gameState]);

  // Pre-aggregated 1-doc leaderboard_summary publisher (debounced 700ms for 500+ concurrent audience scale)
  useEffect(() => {
    if (!isAuthenticated) return;
    if (!allResponses || Object.keys(allResponses).length === 0) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const bundle = await workerComputeService.computeLeaderboardBundleAsync({
          allResponses,
          customQuestionBank: questionBank,
          gameState,
          filterRound: 'ALL',
          includeRankChanges: true,
          includeTrends: true,
          includeSurvivalStats: true,
        });
        if (cancelled) return;

        const entries: LeaderboardSummaryEntry[] = bundle.leaderboard.slice(0, 150).map((item) => {
          const rc = bundle.rankChangesMap.get(item.uid);
          const tr = bundle.trendsMap.get(item.uid);
          return {
            uid: item.uid,
            anonymizedUid: item.anonymizedUid,
            name: item.name,
            mssv: item.mssv,
            teamId: item.teamId,
            totalScore: item.totalScore,
            correctAnswersCount: item.correctAnswersCount,
            totalAnswered: item.totalAnswered,
            accuracyRate: item.accuracyRate,
            avgLatency: item.avgLatency,
            roundScores: item.roundScores,
            rank: item.rank,
            rankDelta: rc?.delta ?? null,
            prevRank: rc?.prevRank ?? null,
            trend: tr?.trend,
            streakCount: tr?.streakCount,
          };
        });

        const rawTeams = calculateTeamScoresFromData(allResponses, gameState);
        const teamScores: LeaderboardSummaryTeamScore[] = (gameState.teams || [])
          .map((t) => {
            const st = rawTeams[t.id] || { total: 0, count: 0, average: 0 };
            return {
              teamId: t.id,
              name: t.name,
              color: t.color,
              totalScore: st.total,
              count: st.count,
              average: st.average,
              rank: 0,
            };
          })
          .sort((a, b) => b.average - a.average || b.totalScore - a.totalScore)
          .map((t, idx) => ({ ...t, rank: idx + 1 }));

        const totalSubmissions = Object.values(allResponses).reduce(
          (sum, qMap) => sum + (qMap ? Object.keys(qMap).length : 0),
          0
        );

        await syncService.publishLeaderboardSummary({
          questionId: gameState.question_id || 'ALL',
          roundFilter: 'ALL',
          totalPlayers: bundle.leaderboard.length,
          totalSubmissions,
          survivorsCount: bundle.survivalStats?.survivorsCount,
          survivalRate: bundle.survivalStats?.survivalRate,
          updatedAt: Date.now(),
          entries,
          teamScores,
        });
      } catch (err) {
        console.warn('publishLeaderboardSummary skipped:', err);
      }
    }, 700);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    isAuthenticated,
    allResponses,
    questionBank,
    gameState.question_id,
    gameState.status,
    gameState.show_summary,
    gameState.event_schedule?.status,
    gameState.teams,
    gameState.vcnv_status,
    gameState.vcnv_risk_status,
    gameState.vcnv_keyword,
    gameState.vcnv_risk_answer,
  ]);

  const filteredSpssRows = useMemo(() => {
    if (!searchTerm.trim()) return spssRows;
    const term = searchTerm.toLowerCase();
    return spssRows.filter(
      r =>
        r.FullName.toLowerCase().includes(term) ||
        r.MSSV.toLowerCase().includes(term) ||
        r.UID.toLowerCase().includes(term) ||
        r.Question_ID.toLowerCase().includes(term) ||
        (r.Question_Text && r.Question_Text.toLowerCase().includes(term))
    );
  }, [spssRows, searchTerm]);

  const ensureSpssRowsOnDemand = useCallback(async (): Promise<SPSSRow[]> => {
    if (activeAdminTab === 'STATS' && spssRows.length > 0) {
      return spssRows;
    }
    if (!allResponses || Object.keys(allResponses).length === 0) {
      return [];
    }
    const result = await workerComputeService.computeSpssDataAsync({
      allResponses,
      questionBank,
      gameState
    });
    return result.rows;
  }, [activeAdminTab, spssRows, allResponses, questionBank, gameState]);

  // Export current game session all responses to CSV (SPSS / Excel format)
  const handleExportSessionCSV = useCallback(async () => {
    vibrateCopy();
    soundFx.playClick();
    const rowsToExport = await ensureSpssRowsOnDemand();
    if (rowsToExport.length === 0) {
      notify('Chưa có dữ liệu phản hồi nào được ghi nhận trong phiên đấu này để xuất CSV!');
      return;
    }
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `BTI2026_GameSession_Responses_${timestamp}.csv`;
    exportToCSV(rowsToExport, filename);
    setIsDataExported(true);
    triggerHudToast('CSV', `Đã xuất ${rowsToExport.length} dòng dữ liệu phản hồi CSV thành công!`);
  }, [ensureSpssRowsOnDemand, notify, triggerHudToast]);

  // Export aggregated audience leaderboard summary to CSV
  const handleExportLeaderboardCSV = useCallback(async () => {
    vibrateCopy();
    soundFx.playClick();
    const { leaderboard: ranked } = await workerComputeService.computeLeaderboardBundleAsync({
      allResponses,
      customQuestionBank: questionBank,
      gameState,
      filterRound: 'ALL'
    });
    if (ranked.length === 0) {
      notify('Chưa có dữ liệu thí sinh nào để xuất bảng xếp hạng CSV!');
      return;
    }
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `BTI2026_Leaderboard_Summary_${timestamp}.csv`;
    exportLeaderboardToCSV(ranked, filename);
    triggerHudToast('CSV', `Đã xuất bảng xếp hạng ${ranked.length} khán giả thành công!`);
  }, [allResponses, questionBank, gameState, notify, triggerHudToast]);

  // Export current question responses to CSV
  const handleExportCurrentQuestionCSV = useCallback(async () => {
    vibrateCopy();
    soundFx.playClick();
    const rowsToFilter = await ensureSpssRowsOnDemand();
    const currentQRows = rowsToFilter.filter(r => r.Question_ID === gameState.question_id);
    if (currentQRows.length === 0) {
      notify(`Chưa có phản hồi nào cho câu hỏi hiện tại [${gameState.question_id || 'N/A'}] để xuất CSV.`);
      return;
    }
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `BTI2026_${gameState.question_id || 'Question'}_Responses_${timestamp}.csv`;
    exportToCSV(currentQRows, filename);
    triggerHudToast('CSV', `Đã xuất ${currentQRows.length} phản hồi câu [${gameState.question_id}]!`);
  }, [ensureSpssRowsOnDemand, gameState.question_id, notify, triggerHudToast]);

  // Export full database JSON dump
  const handleExportFullJSONDump = useCallback(async () => {
    vibrateCopy();
    soundFx.playClick();
    const rowsToCount = await ensureSpssRowsOnDemand();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `BTI2026_Full_Database_Dump_${timestamp}.json`;
    exportToJSON({
      gameState,
      allResponses,
      questionBank,
      exportedAt: new Date().toISOString(),
      totalResponses: rowsToCount.length
    }, filename);
    setIsDataExported(true);
    triggerHudToast('JSON', `Đã xuất bản sao lưu JSON toàn bộ cơ sở dữ liệu!`);
  }, [ensureSpssRowsOnDemand, gameState, allResponses, questionBank, triggerHudToast]);

  // Question Bank Stats & Filtering
  const qbStats = useMemo(() => {
    const total = questionBank.length;
    const kd = questionBank.filter(q => q.round_name.includes('Khởi động') || q.id.startsWith('KD') || q.id.startsWith('KDC')).length;
    const vcnv = questionBank.filter(q => q.round_name.includes('Chướng ngại vật') || q.id.startsWith('VCNV') || q.round_type === 'VCNV').length;
    const tt = questionBank.filter(q => q.round_name.includes('Tăng tốc') || q.id.startsWith('TT')).length;
    const vd = questionBank.filter(q => q.round_name.includes('Về đích') || q.id.startsWith('VD')).length;
    const tf4 = questionBank.filter(q => q.round_type === 'TRUE_FALSE_4').length;
    const elim6 = questionBank.filter(q => q.round_type === 'ELIMINATION_6').length;
    const short = questionBank.filter(q => q.round_type === 'SHORT_ANSWER').length;
    const seq = questionBank.filter(q => q.round_type === 'SEQUENCING').length;
    const totalLikes = Object.values(gameState.question_likes || {}).reduce((sum: number, n: unknown) => sum + (Number(n) || 0), 0);
    return { total, kd, vcnv, tt, vd, tf4, elim6, short, seq, totalLikes };
  }, [questionBank, gameState.question_likes]);

  const filteredQbQuestions = useMemo(() => {
    let list = questionBank.filter(q => {
      if (qbCategoryFilter === 'KD') {
        if (!q.round_name.includes('Khởi động') && !q.id.startsWith('KD') && !q.id.startsWith('KDC')) return false;
      } else if (qbCategoryFilter === 'VCNV') {
        if (!q.round_name.includes('Chướng ngại vật') && !q.id.startsWith('VCNV') && q.round_type !== 'VCNV') return false;
      } else if (qbCategoryFilter === 'TT') {
        if (!q.round_name.includes('Tăng tốc') && !q.id.startsWith('TT')) return false;
      } else if (qbCategoryFilter === 'VD') {
        if (!q.round_name.includes('Về đích') && !q.id.startsWith('VD')) return false;
      } else if (qbCategoryFilter === 'TRUE_FALSE_4') {
        if (q.round_type !== 'TRUE_FALSE_4') return false;
      } else if (qbCategoryFilter === 'ELIMINATION_6') {
        if (q.round_type !== 'ELIMINATION_6') return false;
      } else if (qbCategoryFilter === 'SHORT_ANSWER') {
        if (q.round_type !== 'SHORT_ANSWER') return false;
      } else if (qbCategoryFilter === 'SEQUENCING') {
        if (q.round_type !== 'SEQUENCING') return false;
      }

      if (qbSearchTerm.trim()) {
        const term = qbSearchTerm.toLowerCase().trim();
        const inId = q.id.toLowerCase().includes(term);
        const inText = q.question_text.toLowerCase().includes(term);
        const inCat = q.category.toLowerCase().includes(term);
        const inKey = q.correct_key.toLowerCase().includes(term);
        const inExp = (q.explanation || '').toLowerCase().includes(term);
        const inOpts = Object.values(q.options || {}).some(v => String(v || '').toLowerCase().includes(term));
        if (!inId && !inText && !inCat && !inKey && !inExp && !inOpts) return false;
      }

      return true;
    });

    if (qbSortBy === 'MOST_LIKED') {
      list = [...list].sort((a, b) => {
        const likesA = gameState.question_likes?.[a.id] || 0;
        const likesB = gameState.question_likes?.[b.id] || 0;
        if (likesB !== likesA) return likesB - likesA;
        return a.id.localeCompare(b.id);
      });
    }

    return list;
  }, [questionBank, qbCategoryFilter, qbSearchTerm, qbSortBy, gameState.question_likes]);

  const totalCurrentVotes = useMemo(() => Object.keys(currentResponses).length, [currentResponses]);
  const totalAudienceForTimer = useMemo(
    () => Math.max(activeCount, totalCurrentVotes, 1),
    [activeCount, totalCurrentVotes]
  );

  const handleOpenShortcutsModal = useCallback(() => setShowShortcutsModal(true), []);
  const handleOpenAnnouncerModal = useCallback(() => setShowAnnouncerModal(true), []);
  const handleOpenMcCoPilotModal = useCallback(() => setShowMcCoPilotModal(true), []);
  const handleOpenAudioSettingsModal = useCallback(() => setShowAudioSettingsModal(true), []);
  const handleOpenLightShowModal = useCallback(() => setShowLightShowModal(true), []);
  const handleOpenEmergencyPollModal = useCallback(() => setShowEmergencyPollModal(true), []);
  const handleOpenMatchBreakModal = useCallback(() => setShowMatchBreakModal(true), []);
  const handleOpenApprovalModal = useCallback(() => setIsApprovalModalOpen(true), []);
  const handleOpenSurveyModal = useCallback(() => setShowSurveyModal(true), []);
  const handleOpenContestantsModal = useCallback(() => setShowContestantsModal(true), []);
  const handleOpenEventScheduleModal = useCallback(() => setShowEventScheduleModal(true), []);
  const handleOpenAiTranslateModal = useCallback(() => setIsAiTranslateModalOpen(true), []);
  const handleSwitchToLuckyDraw = useCallback(() => setActiveAdminTab('LUCKY_DRAW'), []);
  const handleToggleAutoEliminate = useCallback(() => setAutoEliminateEvery10s(prev => !prev), []);
  const contextMenuPosition = useMemo(
    () => ({ x: contextMenuState.x, y: contextMenuState.y }),
    [contextMenuState.x, contextMenuState.y]
  );
  const handleCloseContextMenu = useCallback(
    () => setContextMenuState(prev => ({ ...prev, isOpen: false })),
    []
  );
  const handleContextToggleLiveQr = useCallback(() => handleToggleLiveQrModal(), [handleToggleLiveQrModal]);
  const handleContextOpenAnnouncer = useCallback(() => setShowAnnouncerModal(true), []);
  const handleContextOpenEmergencyPoll = useCallback(() => setShowEmergencyPollModal(true), []);
  const handleContextSnapSnapshot = useCallback(
    () => handleSnapAudienceInteraction(),
    [handleSnapAudienceInteraction]
  );
  const handleContextSwitchTab = useCallback(
    (tab: typeof activeAdminTab) => {
      if (tab === 'LUCKY_DRAW') {
        soundFx.primeLuckyDrawAudio(Boolean(gameState.lucky_draw_music_muted));
        syncService.updateGameState({ active_module: 'LUCKY_DRAW' });
      } else if (gameState.active_module === 'LUCKY_DRAW') {
        syncService.updateGameState({ active_module: 'GAME' });
      }
      setActiveAdminTab(tab);
      if (tab === 'VCNV') {
        const vcnvQ = questionBank.find(
          q => q.round_name.includes('Vượt Chướng Ngại Vật') || q.id.startsWith('VCNV')
        );
        if (vcnvQ && gameState.question_id !== vcnvQ.id) {
          handleLoadQuestion(vcnvQ.id);
        }
      }
      triggerHudToast('TAB', `Đã chuyển sang tab: ${tab}`);
    },
    [gameState.lucky_draw_music_muted, gameState.active_module, gameState.question_id, questionBank, handleLoadQuestion, triggerHudToast]
  );
  const handleContextCopyQuestionText = useCallback(() => {
    if (gameState.question_text) {
      navigator.clipboard.writeText(gameState.question_text).then(() => {
        triggerHudToast('COPY', 'Đã sao chép nội dung câu hỏi!');
      }).catch(() => {});
    }
  }, [gameState.question_text, triggerHudToast]);
  const handleContextForceResync = useCallback(() => {
    syncService.updateGameState({ last_updated: Date.now() });
    triggerHudToast('SYNC', 'Đã gửi tín hiệu đồng bộ toàn hệ thống!');
  }, [triggerHudToast]);
  const handleContextExportCsv = useCallback(async () => {
    const { rows: spssData } = await workerComputeService.computeSpssDataAsync({
      allResponses,
      questionBank,
      gameState
    });
    exportToCSV(spssData, `BTI2026_SPSS_Data_${new Date().toISOString().slice(0, 10)}`);
    triggerHudToast('EXPORT', 'Đã xuất file dữ liệu SPSS CSV!');
  }, [allResponses, questionBank, gameState, triggerHudToast]);

  // Unauthenticated Lock Screen
  if (!isAuthenticated) {
    return (
      <FluentProvider theme={fluentDarkTransparentTheme} style={{ backgroundColor: 'transparent', background: 'transparent' }} className="h-full bg-transparent block min-w-0">
        <div
          id="admin-login-screen"
          className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 bg-transparent"
        >
          <div className="max-w-md w-full fluent-box rounded-[2px] p-8 text-[#F5EFF9] shadow-2xl text-center">
            <div className="w-16 h-16 rounded-[2px] bg-[#F7CAC9]/20 backdrop-blur-md text-[#F7CAC9] flex items-center justify-center mx-auto mb-4 border border-[#F7CAC9]/30">
              <KeyRound className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold mb-1 tracking-tight text-white">OPERATIONAL CONTROL NODE</h2>
            <p className="text-[#B6A6D8] text-[10px] uppercase tracking-[0.2em] font-mono mb-6">
              Beyond The Internet 2027 • Authenticate
            </p>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <input
                  type="password"
                  placeholder="NHẬP MẬT MÃ QUẢN TRỊ..."
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  className="w-full fluent-box-nested border border-white/10 focus:border-[#F7CAC9] text-center font-mono text-base text-white px-4 py-3 rounded-[2px] outline-none tracking-widest transition"
                />
                {passcodeError && (
                  <p className="text-xs text-rose-400 mt-2 font-medium">{passcodeError}</p>
                )}
              </div>
              <button
                id="btn-admin-login-submit"
                type="submit"
                className="w-full bg-[#F7CAC9] hover:bg-[#FCEEEC] text-[#190839] font-black py-3.5 px-6 rounded-[2px] uppercase text-xs tracking-wider transition shadow-lg shadow-[#0D0420]/30"
              >
                Mở Khóa Bảng Điều Khiển
              </button>
              
            </form>
          </div>
        </div>
      </FluentProvider>
    );
  }

  // ==========================================
  // AUTHENTICATED OPERATOR CONTROL CENTER (BENTO GRID)
  // ==========================================
  return (
    <FluentProvider theme={fluentDarkTransparentTheme} style={{ backgroundColor: 'transparent', background: 'transparent' }} className="h-full bg-transparent block min-w-0">
      <div
        id="admin-portal-root"
        onContextMenu={handleContextMenu}
        className="w-full max-w-[1400px] mx-auto p-2 sm:p-4 md:p-6 text-[#e5e5e5] space-y-3 sm:space-y-4 md:space-y-5 overflow-x-hidden min-w-0 bg-transparent"
      >
      {/* ================= STREAMLINED BROADCAST HEADER ================= */}
      <AdminBroadcastHeader
        gameState={gameState}
        activeCount={activeCount}
        isFocusMode={isFocusMode}
        setIsFocusMode={setIsFocusMode}
        activeHeaderMenu={activeHeaderMenu}
        setActiveHeaderMenu={setActiveHeaderMenu}
        isCopiedJoinUrl={isCopiedJoinUrl}
        speechActive={speechActive}
        snapshotCount={snapshotCount}
        pendingApprovalCount={pendingApprovalCount}
        showQuickNetworkMonitor={showQuickNetworkMonitor}
        setShowQuickNetworkMonitor={setShowQuickNetworkMonitor}
        spssRowsCount={spssRows.length}
        onToggleLiveQrModal={handleToggleLiveQrModal}
        onCopyAudienceLink={handleCopyAudienceLink}
        onTriggerHudToast={triggerHudToast}
        onOpenAnnouncerModal={handleOpenAnnouncerModal}
        onOpenMcCoPilotModal={handleOpenMcCoPilotModal}
        onOpenAudioSettingsModal={handleOpenAudioSettingsModal}
        onSnapAudienceInteraction={handleSnapAudienceInteraction}
        onViewChange={onViewChange}
        onOpenLightShowModal={handleOpenLightShowModal}
        onOpenEmergencyPollModal={handleOpenEmergencyPollModal}
        onOpenMatchBreakModal={handleOpenMatchBreakModal}
        onToggleLobbyLock={handleToggleLobbyLock}
        onOpenApprovalModal={handleOpenApprovalModal}
        onOpenConfirm={openConfirm}
        onClearAllResponses={handleClearAllResponses}
        onPrintStandee={handlePrintStandee}
        onDownloadQrPng={handleDownloadQrPng}
        onOpenSurveyModal={handleOpenSurveyModal}
        onOpenContestantsModal={handleOpenContestantsModal}
        onOpenEventScheduleModal={handleOpenEventScheduleModal}
        onOpenAiTranslateModal={handleOpenAiTranslateModal}
        onOpenShortcutsModal={handleOpenShortcutsModal}
        onExportSessionCSV={handleExportSessionCSV}
      />

      {/* Quick Collapsible Network Latency Visualizer */}
      {showQuickNetworkMonitor && (
        <div className="animate-fadeIn">
          <React.Suspense fallback={null}>
            <NetworkStabilityChart compact className="border-emerald-500/30 shadow-2xl shadow-emerald-950/30" />
          </React.Suspense>
        </div>
      )}

      {/* Grand Finale Active Stage Control Banner */}
      {gameState.grand_finale?.active && (
        <div 
          id="admin-grand-finale-live-banner"
          className="fluent-box p-3 bg-gradient-to-r from-amber-950/90 via-yellow-950/70 to-purple-950/90 border-2 border-amber-400/60 rounded-[2px] shadow-2xl flex flex-wrap items-center justify-between gap-3 animate-fadeIn mb-2"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[2px] bg-amber-400 text-slate-950 flex items-center justify-center font-bold shadow-md shrink-0 animate-bounce">
              <Trophy className="w-5 h-5 fill-current" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-widest text-amber-300 font-bold">
                  SÂN KHẤU MÀN CHIẾU ĐANG PHÁT LỄ ĐĂNG QUANG
                </span>
                <span className="w-2 h-2 rounded-[2px] bg-amber-400 animate-ping" />
              </div>
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <span>Quán Quân:</span>
                <span className="text-amber-300 font-mono text-base font-black">
                  {gameState.grand_finale.winner?.name || 'Vô địch'}
                </span>
                {gameState.grand_finale.winner?.mssv && (
                  <span className="text-xs text-white/50 font-mono">
                    ({gameState.grand_finale.winner.mssv})
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              id="btn-admin-shoot-grand-finale-fireworks"
              onClick={() => {
                vibrateSuccess();
                soundFx.playReveal(true);
                const effectTimestamp = Date.now();
                syncService.updateGameState({
                  projector_effect: {
                    type: 'CONFETTI',
                    timestamp: effectTimestamp
                  },
                  grand_finale: {
                    ...gameState.grand_finale!,
                    timestamp: effectTimestamp
                  }
                });
              }}
              className="fluent-btn px-4 py-2 rounded-[2px] bg-gradient-to-r from-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 text-slate-950 font-mono text-xs font-black shadow-lg flex items-center gap-2 cursor-pointer transition hover:scale-105 active:scale-95"
              title="Bắn pháo hoa ăn mừng lên màn chiếu ngay lập tức"
            >
              <Sparkles className="w-4 h-4 fill-current" />
              <span>Thả Pháo Hoa Màn Chiếu</span>
            </button>

            <button
              type="button"
              id="btn-admin-stop-grand-finale"
              onClick={() => {
                vibrateTap();
                soundFx.playLock();
                syncService.updateGameState({
                  grand_finale: null
                });
              }}
              className="fluent-btn px-3 py-2 rounded-[2px] bg-rose-600/80 hover:bg-rose-500 text-white font-mono text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md"
              title="Dừng Lễ Đăng Quang trên màn chiếu"
            >
              <X className="w-4 h-4" />
              <span>Dừng Đăng Quang</span>
            </button>
          </div>
        </div>
      )}

      {/* Lucky Draw Active Stage Control Banner */}
      {gameState.active_module === 'LUCKY_DRAW' && (
        <div 
          id="admin-lucky-draw-live-banner"
          className="p-3.5 bg-[#160832] border border-white/15 border-t-2 border-t-[#F7CAC9] rounded-[2px] flex flex-wrap items-center justify-between gap-3 animate-fadeIn mb-2"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[2px] bg-[#F7CAC9] text-[#190839] flex items-center justify-center font-bold shrink-0">
              <Sparkles className="w-5 h-5 fill-current" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#F7CAC9] font-bold">
                  SÂN KHẤU MÀN CHIẾU ĐANG PHÁT QUAY SỐ MAY MẮN
                </span>
              </div>
              <div className="text-xs text-white/80 font-mono">
                {gameState.lucky_draw?.status === 'SPINNING' ? (
                  <span className="text-amber-300 font-bold">Đang quay số ngẫu nhiên...</span>
                ) : gameState.lucky_draw?.status === 'REVEALED' && gameState.lucky_draw.winner ? (
                  <span className="text-emerald-300 font-bold">Đã trúng giải: {gameState.lucky_draw.winner.name} ({gameState.lucky_draw.winner.mssv})</span>
                ) : (
                  <span>Sẵn sàng quay số may mắn cho khán giả</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              id="btn-admin-banner-lucky-draw-music-mute"
              onClick={() => {
                vibrateTap();
                const nextMuted = !Boolean(gameState.lucky_draw_music_muted);
                syncService.updateGameState({ lucky_draw_music_muted: nextMuted });
                triggerHudToast(
                  'STAGE',
                  nextMuted
                    ? '🔇 Đã tắt nhạc Quay Số trên Màn Chiếu & Khán Giả'
                    : '🔊 Đã bật lại nhạc Quay Số trên Màn Chiếu & Khán Giả'
                );
              }}
              aria-pressed={Boolean(gameState.lucky_draw_music_muted)}
              className={`fluent-btn px-3 py-2 rounded-[2px] font-mono text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md border ${
                gameState.lucky_draw_music_muted
                  ? 'bg-rose-950/80 hover:bg-rose-900/90 text-rose-200 border-rose-400/60'
                  : 'bg-emerald-950/80 hover:bg-emerald-900/90 text-emerald-200 border-emerald-400/60'
              }`}
              title="Bật hoặc Mute nhanh nhạc Quay Số trên Màn Chiếu & Khán Giả"
            >
              {gameState.lucky_draw_music_muted ? (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-rose-300" />
                  <span>Nhạc Quay Số: MUTE</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Mute Nhạc Quay Số</span>
                </>
              )}
            </button>

            {activeAdminTab !== 'LUCKY_DRAW' && (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  soundFx.primeLuckyDrawAudio(Boolean(gameState.lucky_draw_music_muted));
                  setActiveAdminTab('LUCKY_DRAW');
                }}
                className="fluent-btn px-3 py-2 rounded-[2px] bg-white/10 hover:bg-white/20 text-white font-mono text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <Sparkles className="w-3.5 h-3.5 text-pink-300" />
                <span>Mở Bảng Quay Số</span>
              </button>
            )}

            <button
              type="button"
              id="btn-admin-stop-lucky-draw"
              onClick={() => {
                vibrateTap();
                soundFx.playClick();
                syncService.updateGameState({
                  active_module: 'GAME',
                  lucky_draw: { status: 'IDLE', winner: null }
                });
                triggerHudToast('STAGE', 'Đã đóng quay số, trả màn chiếu về chế độ câu hỏi');
              }}
              className="fluent-btn px-3.5 py-2 rounded-[2px] bg-rose-600 hover:bg-rose-500 text-white font-mono text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-lg active:scale-95"
              title="Đóng chế độ quay số và khôi phục màn chiếu hiển thị câu hỏi"
            >
              <X className="w-4 h-4" />
              <span>Thoát Quay Số</span>
            </button>
          </div>
        </div>
      )}

      {/* ================= 5 BROADCAST WORKSPACES NAVIGATION ================= */}
      {!isFocusMode && (
        <AdminWorkspaceNav
          activeAdminTab={activeAdminTab}
          setActiveAdminTab={setActiveAdminTab}
          gameState={gameState}
          questionBank={questionBank}
          onLoadQuestion={handleLoadQuestion}
          onTriggerHudToast={triggerHudToast}
        />
      )}

      {/* Live Poll Results Dashboard Overlay */}
      {gameState.emergency_poll && gameState.emergency_poll.status !== 'DISMISSED' && (
        <React.Suspense fallback={null}>
          <LivePollDashboard 
            gameState={gameState} 
            allResponses={allResponses} 
            activeAudienceCount={activeCount} 
          />
        </React.Suspense>
      )}



{/* Main Content Area with Fluent UI v2 Transition */}
      <div key={activeAdminTab} className="fluent-tab-panel">
        {activeAdminTab === 'DASHBOARD' ? (
          <React.Suspense fallback={<div className="p-8 text-center text-white/50 font-mono text-xs">Đang tải Trung tâm Chỉ huy...</div>}>
            <AdminDashboard 
              onNavigate={setActiveAdminTab} 
              gameState={gameState} 
              snapshotCount={snapshotCount} 
              activeCount={activeCount} 
              onOpenContestantsModal={() => {
                vibrateTap();
                soundFx.playClick();
                setShowContestantsModal(true);
              }}
              onOpenEventSchedule={() => {
                vibrateTap();
                soundFx.playClick();
                setShowEventScheduleModal(true);
              }}
              onStartEvent={() => {
                vibrateTap();
                soundFx.playClick();
                openConfirm(
                  'Bắt Đầu Sự Kiện BTI 2027?',
                  'Hành động này sẽ mở khóa toàn bộ khán giả trong Phòng Chờ Khai Mạc và đưa vào sàn đấu trực tiếp ngay lập tức! Bạn có chắc chắn?',
                  async () => {
                    const updatedSchedule = {
                      ...(gameState.event_schedule || {}),
                      enabled: true,
                      status: 'IN_PROGRESS' as const,
                      scheduled_start_time: gameState.event_schedule?.scheduled_start_time || Date.now(),
                      started_at: Date.now()
                    };
                    await syncService.updateGameState({
                      event_schedule: updatedSchedule,
                      status: gameState.status === 'STANDBY' ? 'STANDBY' : gameState.status
                    });
                    triggerHudToast('EVENT', '🚀 ĐÃ BẮT ĐẦU SỰ KIỆN! Khán giả đã vào sàn đấu.');
                  },
                  'Bắt Đầu Ngay'
                );
              }}
              onEndEvent={() => {
                vibrateTap();
                soundFx.playClick();
                openConfirm(
                  'Kết Thúc Sự Kiện BTI 2027?',
                  'Hành động này sẽ bế mạc sự kiện, đóng lượt thi và chuyển toàn bộ khán giả sang màn hình Bế Mạc & Tổng Kết thành tích chung cuộc! Bạn có chắc chắn?',
                  async () => {
                    const updatedSchedule = {
                      ...(gameState.event_schedule || {}),
                      enabled: true,
                      status: 'CONCLUDED' as const,
                      scheduled_start_time: gameState.event_schedule?.scheduled_start_time || Date.now(),
                      ended_at: Date.now()
                    };
                    await syncService.updateGameState({
                      event_schedule: updatedSchedule,
                      show_qr: false
                    });
                    triggerHudToast('EVENT', '🏁 ĐÃ KẾT THÚC SỰ KIỆN! Khán giả đã chuyển sang màn hình Bế Mạc.');
                  },
                  'Đồng Ý Kết Thúc'
                );
              }}
              triggerToast={(msg) => triggerHudToast('EVENT', msg)}
              questionBank={questionBank}
              currentResponses={currentResponses}
              totalCurrentVotes={totalCurrentVotes}
              onStartQuestion={handleStartQuestion}
              onLockVoting={handleLockVoting}
              onRevealResults={handleRevealResults}
              onReturnToStandby={handleReturnToStandby}
              onNavigateNextQuestion={handleNavigateNextQuestion}
              onNavigatePrevQuestion={handleNavigatePrevQuestion}
              onEliminateRandom2Options={handleEliminateRandom2Options}
              onOpenAiTranslateModal={handleOpenAiTranslateModal}
              onOpenShortcutsModal={handleOpenShortcutsModal}
              onToggleLiveQrModal={handleToggleLiveQrModal}
              onLoadQuestion={handleLoadQuestion}
            />
          </React.Suspense>
        ) : activeAdminTab === 'QUESTIONS' ? (
        <AdminQuestionBankTab
          gameState={gameState}
          questionBank={questionBank}
          filteredQbQuestions={filteredQbQuestions}
          qbStats={qbStats}
          qbCategoryFilter={qbCategoryFilter}
          setQbCategoryFilter={setQbCategoryFilter}
          qbSortBy={qbSortBy}
          setQbSortBy={setQbSortBy}
          qbSearchTerm={qbSearchTerm}
          setQbSearchTerm={setQbSearchTerm}
          vcnvInputKeyword={vcnvInputKeyword}
          setVcnvInputKeyword={setVcnvInputKeyword}
          vcnvClueTexts={vcnvClueTexts}
          setVcnvClueTexts={setVcnvClueTexts}
          vcnvCenterText={vcnvCenterText}
          setVcnvCenterText={setVcnvCenterText}
          riskQuestionInput={riskQuestionInput}
          setRiskQuestionInput={setRiskQuestionInput}
          riskAnswerInput={riskAnswerInput}
          setRiskAnswerInput={setRiskAnswerInput}
          onOpenCreateQuestion={() => handleOpenCreateQuestion()}
          onExportQuestionBankJSON={handleExportQuestionBankJSON}
          onImportQuestionBankJSON={handleImportQuestionBankJSON}
          onResetDefaultQuestionBank={handleResetDefaultQuestionBank}
          onSyncVcnvStateToLive={handleSyncVcnvStateToLive}
          onSaveVcnvToBank={handleSaveVcnvToBank}
          onApplyVcnvItemToLive={handleApplyVcnvItemToLive}
          onLoadQuestion={(qId) => handleLoadQuestion(qId)}
          onOpenEditQuestion={handleOpenEditQuestion}
          onDuplicateQuestion={handleDuplicateQuestion}
          onDeleteQuestion={handleDeleteQuestion}
        />
      ) : activeAdminTab === 'STATS' ? (
        <AdminStatsTab
          statsSubTab={statsSubTab}
          setStatsSubTab={setStatsSubTab}
          allResponses={allResponses}
          gameState={gameState}
          questionBank={questionBank}
          activeCount={activeCount}
          spssRows={spssRows}
          filteredSpssRows={filteredSpssRows}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          isDataExported={isDataExported}
          onExportSessionCSV={handleExportSessionCSV}
          onExportLeaderboardCSV={handleExportLeaderboardCSV}
          onExportCurrentQuestionCSV={handleExportCurrentQuestionCSV}
          onExportFullJSONDump={handleExportFullJSONDump}
          onInitiateReset={handleInitiateReset}
        />
      ) : activeAdminTab === 'POLL_MANAGER' ? (
        <div className="space-y-6">
          <React.Suspense fallback={<div className="p-6 text-center text-white/50 font-mono text-xs">Đang tải Khảo sát Live...</div>}>
            <AdminPollManager
              gameState={gameState}
              allResponses={allResponses}
              activeAudienceCount={activeCount}
              onOpenHistoryTab={() => setActiveAdminTab('POLL_HISTORY')}
              onViewChange={onViewChange}
              onOpenAudienceSurvey={() => setShowSurveyModal(true)}
            />
          </React.Suspense>
        </div>
      ) : activeAdminTab === 'LUCKY_DRAW' ? (
        <div className="space-y-6">
          <React.Suspense fallback={<div className="p-6 text-center text-white/50 font-mono text-xs">Đang tải Quay số May mắn...</div>}>
            <LuckyDrawAdmin
              gameState={gameState}
              allResponses={allResponses}
              onExit={() => {
                setActiveAdminTab('DASHBOARD');
                triggerHudToast('STAGE', 'Đã thoát quay số, trở về Đấu Trường câu hỏi');
              }}
            />
          </React.Suspense>
        </div>
      ) : activeAdminTab === 'POLL_HISTORY' ? (
        /* ================= TAB 9: LỊCH SỬ KHẢO SÁT KHẨN CẤP (EMERGENCY POLL HISTORY) ================= */
        <div className="space-y-6">
          <React.Suspense fallback={<div className="p-6 text-center text-white/50 font-mono text-xs">Đang tải Lịch sử Khảo sát...</div>}>
            <PollHistoryTab
              gameState={gameState}
              allResponses={allResponses}
              activeCount={activeCount}
              onRelaunchPoll={(pollData) => {
                setRelaunchDraft({
                  id: `RELAUNCH_${Date.now()}`,
                  question: pollData.question,
                  type: pollData.type,
                  options: pollData.options,
                  time_limit: pollData.time_limit,
                  source_type: pollData.source_type || 'HOST',
                  source_name: pollData.source_name || '',
                  context_note: pollData.context_note || '',
                  created_at: Date.now()
                });
                setShowEmergencyPollModal(true);
              }}
            />
          </React.Suspense>
        </div>

      ) : activeAdminTab === 'QA_MANAGER' ? (
        <div className="space-y-6">
          <React.Suspense fallback={<div className="p-6 text-center text-white/50 font-mono text-xs">Đang tải Hỏi Đáp Q&A...</div>}>
            <AdminQAManager gameState={gameState} />
          </React.Suspense>
        </div>
      ) : activeAdminTab === 'CHAT_MANAGER' ? (
        <div className="space-y-6">
          <React.Suspense fallback={<div className="p-6 text-center text-white/50 font-mono text-xs">Đang tải Chat Khán Giả...</div>}>
            <AdminChatManager gameState={gameState} />
          </React.Suspense>
        </div>
      ) : activeAdminTab === 'WORD_CLOUD' ? (
        <div className="space-y-4">
          <div className="p-4 sm:p-5 bg-[#160832] border border-white/10 rounded-[2px] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[2px] bg-[#100526] text-[#F7CAC9] border border-white/10 flex items-center justify-center shrink-0">
                <Cloud className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  Tổng Hợp Đám Mây Từ Khóa Trực Tiếp (Word Cloud Aggregator)
                </h3>
                <p className="text-xs text-white/60">
                  Tự động trích xuất và chấm điểm từ khóa nổi bật từ Q&A Khán Giả, Thăm Dò Khẩn Cấp và Câu Trả Lời Ngắn
                </p>
              </div>
            </div>
            <div className="text-xs font-mono text-white/60 flex items-center gap-1.5">
              <span>Phím tắt trên Màn Chiếu:</span>
              <kbd className="px-2 py-0.5 bg-[#100526] border border-white/15 text-[#F7CAC9] rounded-[2px] font-bold">W</kbd>
            </div>
          </div>
          <React.Suspense fallback={<div className="p-6 text-center text-white/50 font-mono text-xs">Đang tải Đám mây Từ khóa...</div>}>
            <ProjectorWordCloud
              gameState={gameState}
              responses={currentResponses}
              allResponses={allResponses}
            />
          </React.Suspense>
        </div>
      ) : activeAdminTab === 'ACTIVITY_LOG' ? (
        <div className="space-y-6">
          <React.Suspense fallback={<div className="p-6 text-center text-white/50 font-mono text-xs">Đang tải Nhật ký Điều hành...</div>}>
            <AdminActivityLog />
          </React.Suspense>
        </div>
      ) : activeAdminTab === 'SNAPSHOTS' ? (
        <div className="space-y-6">
          <React.Suspense fallback={<div className="p-6 text-center text-white/50 font-mono text-xs">Đang tải Khoảnh khắc Phát sóng...</div>}>
            <BroadcastSnapshotHistoryTab
              gameState={gameState}
              responses={currentResponses}
              allResponses={allResponses}
              activeCount={activeCount}
              onTriggerSnap={handleSnapAudienceInteraction}
              isSnapping={isSnapping}
            />
          </React.Suspense>
        </div>
      ) : activeAdminTab === 'GUIDE' ? (
        <div className="space-y-6">
          <React.Suspense fallback={<div className="p-6 text-center text-white/50 font-mono text-xs">Đang tải Hướng dẫn Vận hành...</div>}>
            <AdminGuide />
          </React.Suspense>
        </div>
      ) : (
        <BroadcastCommandProvider
          gameState={gameState}
          activeCount={activeCount}
          currentResponses={currentResponses}
          allResponses={allResponses}
          notify={notify}
          onStartQuestion={handleStartQuestion}
          onLockVoting={handleLockVoting}
          onRevealResults={handleRevealResults}
          onReturnToStandby={handleReturnToStandby}
          onNavigateNextQuestion={handleNavigateNextQuestion}
          onNavigatePrevQuestion={handleNavigatePrevQuestion}
          onCycleMasterState={handleCycleMasterState}
          onClearCurrentResponses={handleClearCurrentResponses}
        >
          <AdminLiveArenaView
            activeAdminTab={(activeAdminTab === 'VCNV' || activeAdminTab === 'TT' || activeAdminTab === 'VD') ? activeAdminTab : 'KDC'}
            gameState={gameState}
            questionBank={questionBank}
            currentResponses={currentResponses}
            allResponses={allResponses}
            activeCount={activeCount}
            totalCurrentVotes={totalCurrentVotes}
            totalAudienceForTimer={totalAudienceForTimer}
            autoClearResponses={autoClearResponses}
            autoEliminateEvery10s={autoEliminateEvery10s}
            vcnvInputKeyword={vcnvInputKeyword}
            setVcnvInputKeyword={setVcnvInputKeyword}
            vcnvClueTexts={vcnvClueTexts}
            setVcnvClueTexts={setVcnvClueTexts}
            vcnvCenterStatus={vcnvCenterStatus}
            vcnvCenterVisible={vcnvCenterVisible}
            vcnvCenterText={vcnvCenterText}
            setVcnvCenterText={setVcnvCenterText}
            riskQuestionInput={riskQuestionInput}
            setRiskQuestionInput={setRiskQuestionInput}
            riskAnswerInput={riskAnswerInput}
            setRiskAnswerInput={setRiskAnswerInput}
            stageContestantName={stageContestantName}
            setStageContestantName={setStageContestantName}
            onLoadQuestion={handleLoadQuestion}
            onStartQuestion={handleStartQuestion}
            onLockVoting={handleLockVoting}
            onRevealResults={handleRevealResults}
            onReturnToStandby={handleReturnToStandby}
            onNavigateNextQuestion={handleNavigateNextQuestion}
            onNavigatePrevQuestion={handleNavigatePrevQuestion}
            onCycleMasterState={handleCycleMasterState}
            onOpenShortcutsModal={handleOpenShortcutsModal}
            onEliminateRandom2Options={handleEliminateRandom2Options}
            onToggleEliminateOption={handleToggleEliminateOption}
            onToggleAutoEliminate={handleToggleAutoEliminate}
            onToggleAutoClearResponses={handleToggleAutoClearResponses}
            onClearCurrentResponses={handleClearCurrentResponses}
            onTriggerHudToast={triggerHudToast}
            onOpenAiTranslateModal={handleOpenAiTranslateModal}
            onSwitchToLuckyDraw={handleSwitchToLuckyDraw}
            onStart15sRiskBox={handleStart15sRiskBox}
            onVcnvReset={handleVcnvReset}
            onVcnvOpen={handleVcnvOpen}
            onVcnvLock={handleVcnvLock}
            onVcnvReveal={handleVcnvReveal}
            onToggleCenterBox={handleToggleCenterBox}
            onToggleCenterAnswer={handleToggleCenterAnswer}
            onToggleClue={handleToggleClue}
            onUpdateClueText={handleUpdateClueText}
            onContestantPressRisk={() => handleContestantPressRisk()}
            onRevealRiskBox={handleRevealRiskBox}
            onBranch1Win={handleBranch1Win}
            onBranch2Freeze={handleBranch2Freeze}
            onResetRiskBox={handleResetRiskBox}
          />
        </BroadcastCommandProvider>
      )}
      </div>

      {/* Broadcast Studio Footer */}
      <footer className="pt-4 flex flex-wrap justify-between items-center text-[10px] text-white/40 font-mono border-t border-white/5">
        <span>Beyond The Internet 2027 · Bàn Điều Phối Sân Khấu</span>
        <span>Hệ Thống Đấu Trường Học Thuật Trực Tiếp</span>
      </footer>

      {/* Modals are kept below as they are absolute */}
      <AdminQrBroadcastModal
        gameState={gameState}
        activeCount={activeCount}
        isFirebaseConnected={isFirebaseConnected}
        qrDataUrl={qrDataUrl}
        audienceJoinUrl={audienceJoinUrl}
        isCopiedJoinUrl={isCopiedJoinUrl}
        adminQrSize={adminQrSize}
        adminQrCaption={adminQrCaption}
        qrAutoCloseSeconds={qrAutoCloseSeconds}
        qrRemainingTime={qrRemainingTime}
        isQrTimeoutPaused={isQrTimeoutPaused}
        qrModalTab={qrModalTab}
        setQrModalTab={setQrModalTab}
        showQrHistoryTab={showQrHistoryTab}
        setShowQrHistoryTab={setShowQrHistoryTab}
        inspectHistoryItem={inspectHistoryItem}
        setInspectHistoryItem={setInspectHistoryItem}
        showAdminQrDiagnostics={showAdminQrDiagnostics}
        setShowAdminQrDiagnostics={setShowAdminQrDiagnostics}
        adminQrDiagnosticData={adminQrDiagnosticData}
        onRetestQrGeneration={runAdminQrGenerationPass}
        onToggleLiveQrModal={handleToggleLiveQrModal}
        onQrUserActivity={handleQrUserActivity}
        onClearQrHistory={handleClearQrHistory}
        onRestoreQrVersion={handleRestoreQrVersion}
        onCopyAudienceLink={handleCopyAudienceLink}
        onNativeShareAudienceLink={handleNativeShareAudienceLink}
        onPrintStandee={handlePrintStandee}
        onDownloadQrPng={handleDownloadQrPng}
        onAdjustScanCounter={handleAdjustScanCounter}
        onResetScanCounter={handleResetScanCounter}
        onUpdateQrCaption={handleUpdateQrCaption}
        onToggleQrTimeoutPause={handleToggleQrTimeoutPause}
        onSetQrTimeout={handleSetQrTimeout}
        onToggleQrTransparentBg={handleToggleQrTransparentBg}
        onQrSizeChange={handleQrSizeChange}
        onSetQrPalette={handleSetQrPalette}
        onTriggerHudToast={triggerHudToast}
      />

      <AdminCustomQuestionModal
        isOpen={isCreatingCustom}
        onClose={() => {
          setIsCreatingCustom(false);
          setEditingQuestionDraft(null);
        }}
        editingQuestion={editingQuestionDraft}
        prefill={customModalPrefill}
        questionBank={questionBank}
        generateNextQuestionId={generateNextQuestionId}
        onSaveQuestion={handleSaveCustomQuestion}
        onNotify={notify}
      />

      <AdminOverlayShell
        gameState={gameState}
        activeCount={activeCount}
        currentResponses={currentResponses}
        allResponses={allResponses}
        adminUser={adminUser}
        activeAdminTab={activeAdminTab}
        onViewChange={onViewChange}
        showShortcutsModal={showShortcutsModal}
        setShowShortcutsModal={setShowShortcutsModal}
        shortcutHudToast={shortcutHudToast}
        triggerHudToast={triggerHudToast}
        showResetCountdown={showResetCountdown}
        resetTimer={resetTimer}
        isResetReady={isResetReady}
        onCancelReset={handleCancelReset}
        onExecuteReset={handleExecuteReset}
        showEmergencyPollModal={showEmergencyPollModal}
        setShowEmergencyPollModal={setShowEmergencyPollModal}
        relaunchDraft={relaunchDraft}
        onClearRelaunchDraft={() => setRelaunchDraft(null)}
        onOpenPollHistoryTab={() => setActiveAdminTab('POLL_HISTORY')}
        showAudioSettingsModal={showAudioSettingsModal}
        setShowAudioSettingsModal={setShowAudioSettingsModal}
        showAnnouncerModal={showAnnouncerModal}
        setShowAnnouncerModal={setShowAnnouncerModal}
        showLightShowModal={showLightShowModal}
        setShowLightShowModal={setShowLightShowModal}
        showSurveyModal={showSurveyModal}
        setShowSurveyModal={setShowSurveyModal}
        showEventScheduleModal={showEventScheduleModal}
        setShowEventScheduleModal={setShowEventScheduleModal}
        showContestantsModal={showContestantsModal}
        setShowContestantsModal={setShowContestantsModal}
        showMatchBreakModal={showMatchBreakModal}
        setShowMatchBreakModal={setShowMatchBreakModal}
        openConfirm={openConfirm}
        showMcCoPilotModal={showMcCoPilotModal}
        setShowMcCoPilotModal={setShowMcCoPilotModal}
        pacingToasts={pacingToasts}
        onDismissPacingToast={handleDismissPacingToast}
        onLockVoting={handleLockVoting}
        snapshotFlash={snapshotFlash}
        confirmDialog={confirmDialog}
        closeConfirm={closeConfirm}
        projectorCaptureRef={projectorCaptureRef}
        shouldMountVirtualStage={shouldMountVirtualStage}
        contextMenuState={contextMenuState}
        contextMenuPosition={contextMenuPosition}
        onCloseContextMenu={handleCloseContextMenu}
        onStartQuestion={handleStartQuestion}
        onRevealResults={handleRevealResults}
        onReturnToStandby={handleReturnToStandby}
        onNavigateNext={handleNavigateNextQuestion}
        onNavigatePrev={handleNavigatePrevQuestion}
        onContextToggleLiveQr={handleContextToggleLiveQr}
        onContextOpenAnnouncer={handleContextOpenAnnouncer}
        onContextOpenEmergencyPoll={handleContextOpenEmergencyPoll}
        onOpenShortcutsModal={handleOpenShortcutsModal}
        onContextSnapSnapshot={handleContextSnapSnapshot}
        onContextSwitchTab={handleContextSwitchTab}
        onContextCopyQuestionText={handleContextCopyQuestionText}
        onCopyAudienceLink={handleCopyAudienceLink}
        onContextForceResync={handleContextForceResync}
        onContextExportCsv={handleContextExportCsv}
        onPlaySoundEffect={handlePlaySoundEffect}
        toastMessage={toastMessage}
        setToastMessage={setToastMessage}
        isAiTranslateModalOpen={isAiTranslateModalOpen}
        setIsAiTranslateModalOpen={setIsAiTranslateModalOpen}
        isApprovalModalOpen={isApprovalModalOpen}
        setIsApprovalModalOpen={setIsApprovalModalOpen}
      />

      </div>
    </FluentProvider>
  );
});

