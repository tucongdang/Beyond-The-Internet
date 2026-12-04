import React, { useState, useEffect, useMemo, useRef } from 'react';
import confetti from '../utils/confetti';
import { GameState, UserResponse, QR_PALETTES, QrPaletteId, SurvivalStats } from '../types';
import type { UserScoreSummary } from '../utils/leaderboardUtils';
import { normalizeVcnvAnswer } from '../utils/exportUtils';
import { getProjectorTheme } from '../utils/themeUtils';
import { AnnouncerOverlay } from './AnnouncerOverlay';
import { NextQuestionCountdown } from './NextQuestionCountdown';
import { ProjectorCheerMeter } from './ProjectorCheerMeter';
import { CrossFadeQrCode } from './CrossFadeQrCode';
import { AudienceShoutMarquee } from './AudienceShoutMarquee';
import { syncService } from '../services/syncService';
import { snapshotService } from '../services/snapshotService';
import { workerComputeService } from '../services/workerComputeService';
import { soundFx } from '../services/audioEffects';
import { vibrateCopy, vibrateShare, vibrateTap, vibrateGrandCelebration } from '../utils/hapticUtils';
import { useAdaptiveFontSize } from '../hooks/useAdaptiveFontSize';
import { useAdminSync } from '../hooks/useAdminSync';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { ProjectorBroadcastHeader } from './projector/ProjectorBroadcastHeader';
import { ProjectorConnectionBadge } from './projector/ProjectorConnectionBadge';
import { ProjectorQuestionStage } from './projector/ProjectorQuestionStage';
import { ProjectorVcnvStage } from './projector/ProjectorVcnvStage';
import { ProjectorRevealStage } from './projector/ProjectorRevealStage';
import {
  ProjectorOperatorToolbar,
  ProjectorLayoutMode,
  PROJECTOR_LAYOUT_MODE_META,
} from './projector/ProjectorOperatorToolbar';
import { Radio, Clock, Award, CheckCircle2, BarChart3, BarChart2, Users, Sparkles, Shield, LayoutGrid, Trophy, XCircle, Flame, Zap, BatteryCharging, Timer, QrCode, ListFilter, Heart, MessageSquare, Megaphone, Cloud, CloudUpload, Camera, Copy, Check, Share2, SlidersHorizontal } from 'lucide-react';

const Leaderboard = lazyWithRetry(() => import('./Leaderboard').then(m => ({ default: m.Leaderboard })), 'Leaderboard');
const LuckyDrawProjector = lazyWithRetry(() => import('./LuckyDrawProjector').then(m => ({ default: m.LuckyDrawProjector })), 'LuckyDrawProjector');
const GrandFinaleProjectorOverlay = lazyWithRetry(() => import('./GrandFinaleProjectorOverlay').then(m => ({ default: m.GrandFinaleProjectorOverlay })), 'GrandFinaleProjectorOverlay');
const MatchBreakProjectorOverlay = lazyWithRetry(() => import('./MatchBreakProjectorOverlay').then(m => ({ default: m.MatchBreakProjectorOverlay })), 'MatchBreakProjectorOverlay');
const EmergencyPollProjector = lazyWithRetry(() => import('./EmergencyPollProjector').then(m => ({ default: m.EmergencyPollProjector })), 'EmergencyPollProjector');
const ProjectorResponseList = lazyWithRetry(() => import('./ProjectorResponseList').then(m => ({ default: m.ProjectorResponseList })), 'ProjectorResponseList');
const ProjectorWordCloud = lazyWithRetry(() => import('./ProjectorWordCloud').then(m => ({ default: m.ProjectorWordCloud })), 'ProjectorWordCloud');
const ProjectorQAOverlay = lazyWithRetry(() => import('./ProjectorQAOverlay').then(m => ({ default: m.ProjectorQAOverlay })), 'ProjectorQAOverlay');
const ProjectorResponseBarChart = lazyWithRetry(() => import('./ProjectorResponseBarChart').then(m => ({ default: m.ProjectorResponseBarChart })), 'ProjectorResponseBarChart');
const ProjectorWaitingRoom = lazyWithRetry(() => import('./ProjectorWaitingRoom').then(m => ({ default: m.ProjectorWaitingRoom })), 'ProjectorWaitingRoom');
const Top3Podium = lazyWithRetry(() => import('./projector/Top3Podium').then(m => ({ default: m.Top3Podium })), 'Top3Podium');

interface ProjectorViewProps {
  gameState?: GameState;
  responses?: Record<string, UserResponse>;
  allResponses?: Record<string, Record<string, UserResponse>>;
  activeCount?: number;
  isVirtual?: boolean;
}

interface ProjectorCountdownProps {
  status: GameState['status'];
  serverStartTime?: number;
  timeLimit?: number;
  isTimerPaused?: boolean;
  pausedRemainingSeconds?: number;
  isTTRound: boolean;
  roundType?: GameState['round_type'];
}

function computeProjectorRemainingSeconds(
  status: GameState['status'],
  serverStartTime: number | undefined,
  timeLimit: number,
  isTimerPaused: boolean | undefined,
  pausedRemainingSeconds: number | undefined
): number {
  if (status !== 'ACTIVE') return timeLimit;
  if (isTimerPaused) {
    return typeof pausedRemainingSeconds === 'number'
      ? Math.max(0, pausedRemainingSeconds)
      : timeLimit;
  }
  if (!serverStartTime) return timeLimit;
  const now = syncService.getSynchronizedNow();
  const elapsed = Math.floor((now - serverStartTime) / 1000);
  return Math.max(0, timeLimit - elapsed);
}

function useProjectorCountdownSeconds(
  status: GameState['status'],
  serverStartTime: number | undefined,
  timeLimit: number,
  isTimerPaused: boolean | undefined,
  pausedRemainingSeconds: number | undefined
): number {
  const [timeLeft, setTimeLeft] = useState<number>(() =>
    computeProjectorRemainingSeconds(status, serverStartTime, timeLimit, isTimerPaused, pausedRemainingSeconds)
  );

  useEffect(() => {
    if (status !== 'ACTIVE') {
      setTimeLeft(timeLimit);
      return;
    }

    const compute = () =>
      computeProjectorRemainingSeconds(status, serverStartTime, timeLimit, isTimerPaused, pausedRemainingSeconds);

    setTimeLeft(compute());
    if (isTimerPaused) return;

    const interval = setInterval(() => {
      const next = compute();
      setTimeLeft((prev) => (prev === next ? prev : next));
    }, 200);

    return () => clearInterval(interval);
  }, [status, serverStartTime, timeLimit, isTimerPaused, pausedRemainingSeconds]);

  return timeLeft;
}

const ProjectorStageTimerControls: React.FC<ProjectorCountdownProps> = React.memo(({
  status,
  serverStartTime,
  timeLimit = 20,
  isTimerPaused,
  pausedRemainingSeconds,
  isTTRound,
  roundType
}) => {
  const timeLeft = useProjectorCountdownSeconds(
    status,
    serverStartTime,
    timeLimit,
    isTimerPaused,
    pausedRemainingSeconds
  );

  if (status !== 'ACTIVE') return null;

  const totalTimeLimit = timeLimit || 20;
  const elapsedSec = Math.max(0, totalTimeLimit - timeLeft);
  const ttPhase = elapsedSec < 10 ? 1 : elapsedSec < 20 ? 2 : 3;

  return (
    <div className="flex items-center gap-3">
      {isTTRound && roundType === 'ELIMINATION_6' && (
        <div className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-[2px] fluent-box-nested border border-amber-500/30 text-xs font-mono">
          <span className="text-white/50 uppercase">Giai đoạn:</span>
          <span className="font-bold text-amber-300">
            {ttPhase === 1 ? '1 (6 Phương Án)' : ttPhase === 2 ? '2 (Loại 2 còn 4)' : '3 (Loại tiếp còn 2)'}
          </span>
        </div>
      )}

      <div
        className={`flex items-center gap-2.5 px-5 py-2 rounded-[3px] font-mono text-2xl lg:text-3xl font-black tabular-nums border transition-colors ${
          timeLeft <= 3
            ? 'bg-rose-950/80 border-rose-500 text-rose-300 ring-2 ring-rose-400/50'
            : timeLeft <= 5
            ? 'bg-amber-950/70 border-amber-500 text-amber-300 ring-1 ring-amber-400/40'
            : isTTRound
            ? 'bg-[#241148]/85 border-amber-500/40 text-amber-300'
            : 'bg-[#241148]/80 border-[#3E1D74] text-[#F5EFF9]'
        }`}
      >
        {isTTRound ? (
          <Flame className={`w-6 h-6 ${timeLeft <= 5 ? 'text-rose-400 fill-current' : 'text-amber-400 fill-current'}`} />
        ) : (
          <Clock className="w-5 h-5 text-[#F7CAC9]" />
        )}
        <span>{timeLeft}s</span>
      </div>
    </div>
  );
});
ProjectorStageTimerControls.displayName = 'ProjectorStageTimerControls';

const ProjectorSpeedTrackBar: React.FC<Omit<ProjectorCountdownProps, 'roundType'>> = React.memo(({
  status,
  serverStartTime,
  timeLimit = 20,
  isTimerPaused,
  pausedRemainingSeconds,
  isTTRound
}) => {
  const timeLeft = useProjectorCountdownSeconds(
    status,
    serverStartTime,
    timeLimit,
    isTimerPaused,
    pausedRemainingSeconds
  );

  if (!isTTRound || status !== 'ACTIVE') return null;

  const totalTimeLimit = timeLimit || 20;

  return (
    <div className="w-full h-2.5 fluent-box-nested rounded-[2px] overflow-hidden p-0.5 border border-[#F7CAC9]/30 shadow-inner shrink-0">
      <div
        className={`h-full rounded-[2px] ${
          timeLeft <= 3
            ? 'bg-rose-600 shadow-lg shadow-rose-600/50'
            : timeLeft <= 5
            ? 'bg-rose-400 shadow-md shadow-rose-400/50'
            : 'bg-[#F7CAC9] shadow-md shadow-[#F7CAC9]/40'
        }`}
        style={{
          width: `${Math.max(0, Math.min(100, (timeLeft / totalTimeLimit) * 100))}%`,
          transition: 'width 1s linear, background-color 0.3s ease'
        }}
      />
    </div>
  );
});
ProjectorSpeedTrackBar.displayName = 'ProjectorSpeedTrackBar';

export const ProjectorView: React.FC<ProjectorViewProps> = React.memo(({
  gameState: propGameState,
  responses: propResponses,
  allResponses: propAllResponses,
  activeCount: propActiveCount,
  isVirtual = false
}) => {
  const hasExternalSync =
    propGameState !== undefined &&
    propResponses !== undefined &&
    propActiveCount !== undefined;

  const stageSync = useAdminSync({
    enabled: !isVirtual && !hasExternalSync,
    role: 'PROJECTOR',
    initialGameState: propGameState
  });

  const gameState = propGameState ?? stageSync.gameState;
  const allResponses = propAllResponses ?? stageSync.allResponses;
  const responses = propResponses ?? (allResponses[gameState.question_id] || stageSync.currentResponses);
  const activeCount = propActiveCount ?? stageSync.activeCount;
  const [isOnline, setIsOnline] = useState<boolean>(() => stageSync.isFirebaseConnected);
  const [pingInfo, setPingInfo] = useState<any>(null);

  useEffect(() => {
    setIsOnline(stageSync.isFirebaseConnected);
  }, [stageSync.isFirebaseConnected]);

  useEffect(() => {
    const unsubPing = syncService.subscribeToPing((info) => {
      setPingInfo(info);
    });
    const unsubConn = syncService.subscribeToConnection((connected) => {
      setIsOnline(connected);
    });
    return () => {
      unsubPing();
      unsubConn();
    };
  }, []);

  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [showResponseList, setShowResponseList] = useState<boolean>(false);
  const [showWordCloud, setShowWordCloud] = useState<boolean>(false);
  const [showBarChart, setShowBarChart] = useState<boolean>(false);
  const [isControlsVisible, setIsControlsVisible] = useState<boolean>(false);
  const [optionsDisplayMode, setOptionsDisplayMode] = useState<'CARDS' | 'CHART'>('CARDS');
  const [showCheerMeter, setShowCheerMeter] = useState<boolean>(true);
  const [showShoutMarquee, setShowShoutMarquee] = useState<boolean>(true);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [audienceJoinUrl, setAudienceJoinUrl] = useState<string>('');
  const [isCopiedUrl, setIsCopiedUrl] = useState<boolean>(false);
  const isLongQuestion = (gameState?.question_text || '').length > 180;
  const hasLongOptions = useMemo(() => {
    const opts = Object.values(gameState?.options || {});
    return opts.some(opt => String(opt || '').length > 40);
  }, [gameState?.options]);

  // Projector Flexible Layout & Manual Scale Engine State
  const viewportRootRef = useRef<HTMLDivElement | null>(null);

  const [localScale, setLocalScale] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('bti_projector_scale');
      if (saved) {
        const parsed = parseFloat(saved);
        if (!isNaN(parsed) && parsed >= 0.7 && parsed <= 1.35) return parsed;
      }
    }
    return gameState.projector_scale || 1.0;
  });

  const [layoutMode, setLayoutMode] = useState<ProjectorLayoutMode>(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('bti_projector_autofit');
        const saved = localStorage.getItem('bti_projector_layout_mode');
        if (saved === 'FLUID' || saved === 'WIDESCREEN' || saved === 'COMPACT') {
          return saved;
        }
      } catch (_) {}
    }
    return gameState.projector_layout_mode || 'FLUID';
  });

  const [overscanMargin, setOverscanMargin] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('bti_projector_overscan');
      if (saved !== null) {
        const val = parseInt(saved, 10);
        if ([0, 2, 4].includes(val)) return val;
      }
    }
    return gameState.projector_safe_margin || 0;
  });

  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => {
    if (typeof document !== 'undefined') {
      return Boolean(document.fullscreenElement);
    }
    return false;
  });

  const computeAspectLabel = (w: number, h: number) => {
    const ratio = w / (h || 1);
    return Math.abs(ratio - 16 / 9) < 0.05
      ? '16:9'
      : Math.abs(ratio - 16 / 10) < 0.05
      ? '16:10'
      : Math.abs(ratio - 4 / 3) < 0.05
      ? '4:3'
      : Math.abs(ratio - 21 / 9) < 0.08
      ? '21:9'
      : ratio.toFixed(2) + ':1';
  };

  const [viewportDim, setViewportDim] = useState<{ width: number; height: number; aspect: string }>(() => {
    if (typeof window !== 'undefined') {
      const w = window.innerWidth;
      const h = window.innerHeight;
      return { width: w, height: h, aspect: computeAspectLabel(w, h) };
    }
    return { width: 1920, height: 1080, aspect: '16:9' };
  });

  const [isControlsPinned, setIsControlsPinned] = useState<boolean>(false);
  const [isMouseActive, setIsMouseActive] = useState<boolean>(false);
  const mouseTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [scaleToast, setScaleToast] = useState<{ text: string; id: number } | null>(null);
  const scaleToastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Synchronize remote changes from Admin
  useEffect(() => {
    if (typeof gameState.projector_scale === 'number') {
      setLocalScale(gameState.projector_scale);
    }
  }, [gameState.projector_scale]);

  useEffect(() => {
    if (
      gameState.projector_layout_mode === 'FLUID' ||
      gameState.projector_layout_mode === 'WIDESCREEN' ||
      gameState.projector_layout_mode === 'COMPACT'
    ) {
      setLayoutMode(gameState.projector_layout_mode);
    }
  }, [gameState.projector_layout_mode]);

  useEffect(() => {
    if (typeof gameState.projector_safe_margin === 'number') {
      setOverscanMargin(gameState.projector_safe_margin);
    }
  }, [gameState.projector_safe_margin]);

  // Debounced ResizeObserver + fullscreen change listeners
  useEffect(() => {
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;

    const updateDimensions = (w: number, h: number) => {
      if (w <= 0 || h <= 0) return;
      const roundedW = Math.round(w);
      const roundedH = Math.round(h);
      const aspect = computeAspectLabel(roundedW, roundedH);
      setViewportDim(prev =>
        prev.width === roundedW && prev.height === roundedH ? prev : { width: roundedW, height: roundedH, aspect }
      );
    };

    const targetEl = viewportRootRef.current;
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && targetEl) {
      observer = new ResizeObserver((entries) => {
        const latest = entries[entries.length - 1];
        if (!latest) return;
        const { width, height } = latest.contentRect;
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => updateDimensions(width, height), 90);
      });
      observer.observe(targetEl);
    }

    const handleWindowResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        updateDimensions(window.innerWidth, window.innerHeight);
      }, 90);
    };

    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    if (!observer) {
      window.addEventListener('resize', handleWindowResize, { passive: true });
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener('resize', handleWindowResize);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      if (resizeTimer) clearTimeout(resizeTimer);
      if (mouseTimerRef.current) clearTimeout(mouseTimerRef.current);
      if (scaleToastTimeoutRef.current) clearTimeout(scaleToastTimeoutRef.current);
    };
  }, []);

  // Flexible Stage Layout metrics (replaces rigid Auto-Fit transform scaling)
  const stageWidthClass = useMemo(() => {
    switch (layoutMode) {
      case 'WIDESCREEN':
        return 'max-w-[98vw]';
      case 'COMPACT':
        return 'max-w-[88vw]';
      case 'FLUID':
      default:
        return 'max-w-[95vw]';
    }
  }, [layoutMode]);

  const stageGridGapClass = useMemo(() => {
    switch (layoutMode) {
      case 'WIDESCREEN':
        return 'gap-6 lg:gap-8 xl:gap-10';
      case 'COMPACT':
        return 'gap-3.5 lg:gap-5 xl:gap-6';
      case 'FLUID':
      default:
        return 'gap-5 lg:gap-7 xl:gap-9';
    }
  }, [layoutMode]);

  const manualScale = useMemo(() => {
    if (isVirtual) return 1;
    return Math.max(0.7, Math.min(Number(localScale.toFixed(3)), 1.35));
  }, [localScale, isVirtual]);

  const isManualZoomActive = Math.abs(manualScale - 1) > 0.005;

  const stageViewportStyle = useMemo<React.CSSProperties>(() => {
    const padStyle = overscanMargin > 0 ? `${overscanMargin * 0.5}vh ${overscanMargin * 0.5}vw` : undefined;
    if (!isManualZoomActive) {
      return {
        width: '100%',
        height: '100%',
        padding: padStyle,
        transition: 'padding 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
      };
    }
    return {
      transform: `scale(${manualScale})`,
      transformOrigin: 'center center',
      width: `${(100 / manualScale).toFixed(3)}%`,
      height: `${(100 / manualScale).toFixed(3)}%`,
      padding: padStyle,
      willChange: 'transform',
      transition: 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
    };
  }, [isManualZoomActive, manualScale, overscanMargin]);

  const showToastNotification = (msg: string) => {
    if (scaleToastTimeoutRef.current) clearTimeout(scaleToastTimeoutRef.current);
    setScaleToast({ text: msg, id: Date.now() });
    scaleToastTimeoutRef.current = setTimeout(() => {
      setScaleToast(null);
    }, 2200);
  };

  const handleSetScale = (newScale: number) => {
    const clamped = Math.max(0.7, Math.min(1.35, Number(newScale.toFixed(2))));
    setLocalScale(clamped);
    try {
      localStorage.setItem('bti_projector_scale', clamped.toString());
    } catch (_) {}
    vibrateTap();
    soundFx.playClick();
    showToastNotification('Thu phóng: ' + Math.round(clamped * 100) + '%');
  };

  const handleZoomIn = () => {
    handleSetScale(localScale + 0.05);
  };

  const handleZoomOut = () => {
    handleSetScale(localScale - 0.05);
  };

  const handleResetZoom = () => {
    handleSetScale(1.0);
    setLayoutMode('FLUID');
    try {
      localStorage.setItem('bti_projector_layout_mode', 'FLUID');
    } catch (_) {}
    showToastNotification('Mặc định: Linh hoạt (100%)');
  };

  const handleSetLayoutMode = (mode: ProjectorLayoutMode) => {
    setLayoutMode(mode);
    try {
      localStorage.setItem('bti_projector_layout_mode', mode);
    } catch (_) {}
    vibrateTap();
    soundFx.playClick();
    showToastNotification('Bố cục: ' + PROJECTOR_LAYOUT_MODE_META[mode].label);
  };

  const handleCycleLayoutMode = () => {
    const order: ProjectorLayoutMode[] = ['FLUID', 'WIDESCREEN', 'COMPACT'];
    const next = order[(order.indexOf(layoutMode) + 1) % order.length];
    handleSetLayoutMode(next);
  };

  const handleCycleOverscan = () => {
    const next = overscanMargin === 0 ? 2 : overscanMargin === 2 ? 4 : 0;
    setOverscanMargin(next);
    try {
      localStorage.setItem('bti_projector_overscan', next.toString());
    } catch (_) {}
    vibrateTap();
    soundFx.playClick();
    showToastNotification('Viền an toàn (Safe Margin): ' + next + '%');
  };

  const handleToggleFullscreen = async () => {
    vibrateTap();
    soundFx.playClick();
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        showToastNotification('Toàn màn hình: BẬT');
      } else {
        await document.exitFullscreen();
        showToastNotification('Toàn màn hình: TẮT');
      }
    } catch (err) {
      console.warn('Fullscreen toggle failed:', err);
    }
  };

  const handleSyncScaleToCloud = async () => {
    vibrateTap();
    soundFx.playClick();
    try {
      await syncService.updateGameState({
        projector_scale: localScale,
        projector_layout_mode: layoutMode,
        projector_safe_margin: overscanMargin
      });
      showToastNotification('Đã đồng bộ bố cục & tỉ lệ lên hệ thống!');
    } catch (err) {
      console.error('Failed to sync projector scale:', err);
      showToastNotification('Đồng bộ thất bại!');
    }
  };

  const handleUserActivity = () => {
    setIsMouseActive(true);
    if (mouseTimerRef.current) clearTimeout(mouseTimerRef.current);
    mouseTimerRef.current = setTimeout(() => {
      setIsMouseActive(false);
    }, 4000);
  };
  const {
    containerRef: questionContainerRef,
    textRef: questionTextRef,
    style: optimalQuestionStyle
  } = useAdaptiveFontSize(gameState?.question_text || '', {
    minFontSize: 20,
    maxFontSize: 52,
    checkHeight: true,
    lineHeight: 1.28
  });
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const [isCapturingSnapshot, setIsCapturingSnapshot] = useState<boolean>(false);
  const [snapshotFlash, setSnapshotFlash] = useState<boolean>(false);

  const activeProjectorMode = gameState.projector_view_mode === 'DEFAULT' ? 'DEFAULT' : (
    gameState.projector_view_mode || (
      gameState.show_summary ? 'LEADERBOARD' :
      gameState.show_word_cloud ? 'WORD_CLOUD' :
      showBarChart ? 'BAR_CHART' :
      showWordCloud ? 'WORD_CLOUD' :
      showResponseList ? 'RESPONSE_LIST' :
      showHeatmap ? 'HEATMAP' :
      'DEFAULT'
    )
  );
  const isLeaderboardVisible = activeProjectorMode === 'LEADERBOARD';

  // Automatically reset local overlay states when question changes or goes active
  useEffect(() => {
    setShowBarChart(false);
    setShowHeatmap(false);
    setShowResponseList(false);
    setShowWordCloud(false);
  }, [gameState.question_id, gameState.status]);

  const handleCopyAudienceUrl = () => {
    if (!audienceJoinUrl) return;
    soundFx.playClick();
    vibrateCopy();
    navigator.clipboard.writeText(audienceJoinUrl).then(() => {
      setIsCopiedUrl(true);
      setTimeout(() => setIsCopiedUrl(false), 2000);
    }).catch(err => {
      console.error('Failed to copy URL:', err);
    });
  };

  const handleNativeShareAudienceUrl = async () => {
    if (typeof navigator === 'undefined' || !navigator.share) return;
    soundFx.playClick();
    vibrateShare();
    try {
      await navigator.share({
        title: 'BEYOND THE INTERNET 2027',
        text: 'Tham gia trực tiếp đấu trường tương tác BTI 2027 ngay bây giờ!',
        url: audienceJoinUrl || window.location.href
      });
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.error('Failed to share:', err);
      }
    }
  };

  const handleCaptureProjectorSnapshot = async () => {
    if (isCapturingSnapshot) return;
    setIsCapturingSnapshot(true);
    soundFx.playCameraShutter();
    setSnapshotFlash(true);
    setTimeout(() => setSnapshotFlash(false), 300);

    try {
      const stageEl = document.getElementById('projector-view-stage');
      if (stageEl) {
        await snapshotService.captureAndSave(
          stageEl,
          gameState,
          responses,
          activeCount,
          undefined,
          gameState.round_type === 'VCNV' ? 'VCNV' : gameState.emergency_poll ? 'POLL' : 'GENERAL'
        );
      }
    } catch (err) {
      console.error('Failed to capture snapshot from stage:', err);
    } finally {
      setIsCapturingSnapshot(false);
    }
  };

  useEffect(() => {
    if (gameState.status === 'ACTIVE' && gameState.media_autoplay && mediaRef.current) {
      mediaRef.current.play().catch(err => {
        console.warn('Autoplay prevented by browser:', err);
      });
    }
  }, [gameState.status, gameState.question_id, gameState.media_autoplay, gameState.server_start_time]);

  // Projector Visual/Audio Effects (Confetti, Fireworks, Soundboard Cues)
  const prevEffectRef = useRef<number>(Date.now() - 2000);
  useEffect(() => {
    if (gameState.projector_effect) {
      const effect = gameState.projector_effect;
      if (effect.timestamp > prevEffectRef.current) {
        prevEffectRef.current = effect.timestamp;

        if (effect.type === 'APPLAUSE') {
          soundFx.playApplause();
          return;
        }
        if (effect.type === 'SUSPENSE') {
          soundFx.playSuspenseDrone();
          return;
        }
        if (effect.type === 'TING') {
          soundFx.playDirectorPad('TING');
          return;
        }
        if (effect.type === 'BUZZER' || effect.type === 'ALARM') {
          soundFx.playDirectorPad('BUZZER');
          return;
        }

        if (effect.type === 'CONFETTI' || effect.type === 'FIREWORKS' || effect.type === 'VICTORY') {
          soundFx.playVictoryFanfare();
          vibrateGrandCelebration();

          // Big central celebratory burst
          confetti({
            particleCount: 120,
            spread: 90,
            origin: { x: 0.5, y: 0.55 },
            colors: ['#F59E0B', '#FBBF24', '#E2E8F0', '#F7CAC9', '#10B981', '#FFFFFF']
          });

          // Continuous dual-side cannons for 4 seconds
          const duration = 4 * 1000;
          const end = Date.now() + duration;
          const frame = () => {
            confetti({
              particleCount: 6,
              angle: 60,
              spread: 60,
              origin: { x: 0, y: 0.75 },
              colors: ['#F59E0B', '#FBBF24', '#E2E8F0', '#F7CAC9', '#FFFFFF']
            });
            confetti({
              particleCount: 6,
              angle: 120,
              spread: 60,
              origin: { x: 1, y: 0.75 },
              colors: ['#F59E0B', '#FBBF24', '#E2E8F0', '#F7CAC9', '#FFFFFF']
            });
            if (Date.now() < end) {
              requestAnimationFrame(frame);
            }
          };
          frame();
        }
      }
    }
  }, [gameState.projector_effect]);

  const shouldGenerateQr = !isVirtual && Boolean(
    gameState.show_qr ||
    gameState.match_break?.active ||
    (gameState.event_schedule?.enabled && (
      gameState.event_schedule.status === 'SCHEDULED' ||
      gameState.event_schedule.status === 'CONCLUDED'
    )) ||
    gameState.force_route === 'client_landing' ||
    gameState.panic_mode
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let audienceUrl = window.location.origin + window.location.pathname;
    if (audienceUrl.includes('ais-dev-')) {
      audienceUrl = audienceUrl.replace('ais-dev-', 'ais-pre-');
    }
    setAudienceJoinUrl(audienceUrl);

    if (!shouldGenerateQr) return;

    let cancelled = false;
    const activePaletteId = (gameState.qr_color_palette as QrPaletteId) || 'purple_gold';
    const palette = QR_PALETTES[activePaletteId] || QR_PALETTES.purple_gold;
    const isTransparent = Boolean(gameState.qr_transparent_bg);
    const targetQrUrl = audienceUrl + (audienceUrl.includes('?') ? '&' : '?') + 'src=qr';

    workerComputeService
      .generateQrDataUrl({
        text: targetQrUrl,
        width: 400,
        margin: 2,
        dark: palette.dark,
        light: isTransparent ? '#00000000' : palette.light,
        errorCorrectionLevel: 'H'
      })
      .then(url => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(err => console.error('QR code generation error:', err));

    return () => {
      cancelled = true;
    };
  }, [shouldGenerateQr, gameState.qr_color_palette, gameState.qr_transparent_bg]);

  const riskSubmissionsCount = useMemo(() => {
    return Object.keys(allResponses?.['VCNV_RISK'] || {}).length;
  }, [allResponses]);

  const [survivalStats, setSurvivalStats] = useState<SurvivalStats>({
    survivorsCount: 0,
    totalContestants: 0,
    isUserAlive: true,
    survivalRate: 100
  });

  const scoringGameState = useMemo(() => ({
    ...gameState,
  }), [
    gameState.question_id,
    gameState.status,
    gameState.correct_key,
    gameState.vcnv_risk_status,
    gameState.vcnv_status,
    gameState.vcnv_risk_branch,
    gameState.vcnv_keyword,
    gameState.vcnv_risk_answer,
  ]);

  useEffect(() => {
    if (!allResponses || Object.keys(allResponses).length === 0) {
      setSurvivalStats({
        survivorsCount: 0,
        totalContestants: 0,
        isUserAlive: true,
        survivalRate: 100
      });
      return;
    }

    let cancelled = false;
    workerComputeService
      .computeLeaderboardBundleAsync({
        allResponses,
        gameState: scoringGameState,
        includeSurvivalStats: true
      })
      .then(result => {
        if (!cancelled && result.survivalStats) {
          setSurvivalStats(result.survivalStats);
        }
      })
      .catch(err => {
        console.warn('ProjectorView survivalStats worker error:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [allResponses, scoringGameState]);

  const [topScorers, setTopScorers] = useState<UserScoreSummary[]>([]);

  useEffect(() => {
    if (!allResponses || Object.keys(allResponses).length === 0) {
      setTopScorers([]);
      return;
    }
    let cancelled = false;
    workerComputeService
      .computeLeaderboardBundleAsync({
        allResponses,
        gameState: scoringGameState,
        includeSurvivalStats: false
      })
      .then(res => {
        if (!cancelled && res.leaderboard) {
          setTopScorers(res.leaderboard.slice(0, 3));
        }
      })
      .catch(err => {
        console.warn('ProjectorView topScorers compute error:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [allResponses, scoringGameState]);

  const keydownLatestRef = useRef({
    gameState,
    handleCaptureProjectorSnapshot,
    handleZoomIn,
    handleZoomOut,
    handleResetZoom,
    handleCycleLayoutMode,
    handleToggleFullscreen
  });
  keydownLatestRef.current = {
    gameState,
    handleCaptureProjectorSnapshot,
    handleZoomIn,
    handleZoomOut,
    handleResetZoom,
    handleCycleLayoutMode,
    handleToggleFullscreen
  };

  // Keyboard shortcut: 'L' for Leaderboard, 'B' for Bar Chart, 'H' for Heatmap, 'R'/'S' for Response List, 'W' for Word Cloud
  useEffect(() => {
    if (isVirtual) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      const {
        gameState: latestState,
        handleCaptureProjectorSnapshot: captureSnapshot,
        handleZoomIn: zoomIn,
        handleZoomOut: zoomOut,
        handleResetZoom: resetZoom,
        handleCycleLayoutMode: cycleLayoutMode,
        handleToggleFullscreen: toggleFullscreen
      } = keydownLatestRef.current;

      if ((e.key === 'Escape' || e.key === 'x' || e.key === 'X') && latestState.active_module === 'LUCKY_DRAW') {
        e.preventDefault();
        syncService.updateGameState({
          active_module: 'GAME',
          lucky_draw: { status: 'IDLE', winner: null }
        });
        return;
      }
      if ((e.key === 'b' || e.key === 'B') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShowBarChart(prev => {
          const next = !prev;
          if (next) {
            setShowHeatmap(false);
            setShowResponseList(false);
            setShowWordCloud(false);
          }
          return next;
        });
      }
      if ((e.key === 'l' || e.key === 'L') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        syncService.updateGameState({ show_summary: !latestState.show_summary });
      }
      if ((e.key === 'h' || e.key === 'H') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShowHeatmap(prev => {
          const next = !prev;
          if (next) {
            setShowBarChart(false);
            setShowResponseList(false);
            setShowWordCloud(false);
          }
          return next;
        });
      }
      if ((e.key === 'r' || e.key === 'R' || e.key === 's' || e.key === 'S') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShowResponseList(prev => {
          const next = !prev;
          if (next) {
            setShowBarChart(false);
            setShowHeatmap(false);
            setShowWordCloud(false);
          }
          return next;
        });
      }
      if ((e.key === 'w' || e.key === 'W') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShowWordCloud(prev => {
          const next = !prev;
          if (next) {
            setShowBarChart(false);
            setShowHeatmap(false);
            setShowResponseList(false);
          }
          return next;
        });
      }
      if ((e.key === 'c' || e.key === 'C') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShowCheerMeter(prev => !prev);
      }
      if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShowShoutMarquee(prev => !prev);
      }
      if ((e.key === 'q' || e.key === 'Q') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (latestState.featured_qa_question) {
          e.preventDefault();
          syncService.updateGameState({ featured_qa_question: null });
        }
      }
      if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        captureSnapshot();
      }
      if ((e.key === '+' || e.key === '=') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        zoomIn();
        return;
      }
      if ((e.key === '-' || e.key === '_') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        zoomOut();
        return;
      }
      if (e.key === '0' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        resetZoom();
        return;
      }
      if ((e.key === 'd' || e.key === 'D') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        cycleLayoutMode();
        return;
      }
      if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if ((e.key === 't' || e.key === 'T') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setIsControlsVisible(prev => !prev);
        setIsControlsPinned(prev => !prev);
        return;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isVirtual]);


  // Vote statistics
  const voteStats = useMemo(() => {
    const total = Object.keys(responses).length;
    const counts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
    (Object.values(responses) as UserResponse[]).forEach(r => {
      const c = r.choice.toUpperCase();
      counts[c] = (counts[c] || 0) + 1;
    });
    return { total, counts };
  }, [responses]);

  // Compute colors relative to percentage/count
  const getHeatColor = (percentage: number) => {
    if (percentage === 0) return {
      bg: 'bg-slate-950/40 border-slate-800/40 text-slate-500',
      glow: 'shadow-none',
      badge: 'bg-slate-900/50 backdrop-blur-[24px] saturate-150 text-slate-500 border border-slate-800'
    };
    if (percentage <= 15) return {
      bg: 'bg-blue-950/35 border-blue-500/40 text-blue-300',
      glow: 'shadow-[0_0_15px_rgba(59,130,246,0.15)]',
      badge: 'bg-blue-950 text-blue-300 border border-blue-500/30'
    };
    if (percentage <= 40) return {
      bg: 'bg-emerald-950/35 border-emerald-500/40 text-emerald-300',
      glow: 'shadow-[0_0_15px_rgba(16,185,129,0.2)]',
      badge: 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
    };
    if (percentage <= 70) return {
      bg: 'bg-amber-950/45 backdrop-blur-[24px] saturate-150 border-amber-500/50 text-amber-300',
      glow: 'shadow-[0_0_20px_rgba(245,158,11,0.25)]',
      badge: 'bg-amber-950 text-amber-200 border border-amber-500/40'
    };
    return {
      bg: 'fluent-box-nested border-rose-500/60 text-rose-300 font-bold animate-pulse',
      glow: 'shadow-[0_0_25px_rgba(244,63,94,0.35)]',
      badge: 'bg-rose-950 text-rose-200 border border-rose-500/50'
    };
  };

  // TRUE_FALSE_4 parsing
  const tfStats = useMemo(() => {
    if (gameState.round_type !== 'TRUE_FALSE_4') return null;
    const counts: Record<string, { D: number; S: number; total: number }> = {};
    Object.keys(gameState.options || {}).forEach(k => {
      counts[k] = { D: 0, S: 0, total: 0 };
    });

    (Object.values(responses || {}) as UserResponse[]).forEach(r => {
      if (!r.choice) return;
      const parts = r.choice.split(',');
      parts.forEach(part => {
        const [k, v] = part.split(':');
        if (k && counts[k]) {
          const val = v ? v.trim().toUpperCase() : '';
          if (val === 'Đ' || val === 'T') {
            counts[k].D += 1;
            counts[k].total += 1;
          } else if (val === 'S' || val === 'F') {
            counts[k].S += 1;
            counts[k].total += 1;
          }
        }
      });
    });
    return counts;
  }, [gameState.round_type, responses, gameState.options]);

  // SHORT_ANSWER/FILL_IN_BLANK/VCNV word-cloud parsing
  const shortStats = useMemo(() => {
    const isShort = gameState.round_type === 'SHORT_ANSWER' || gameState.round_type === 'FILL_IN_BLANK';
    const isVcnv = gameState.round_type === 'VCNV' || gameState.question_id?.startsWith('VCNV');
    if (!isShort && !isVcnv) return null;
    const groups: Record<string, { count: number; raw: string }> = {};
    let totalValid = 0;

    (Object.values(responses || {}) as UserResponse[]).forEach(r => {
      if (!r.choice) return;
      const val = r.choice.trim();
      if (!val) return;
      const norm = normalizeVcnvAnswer(val);
      if (!norm) return;
      totalValid++;
      if (groups[norm]) {
        groups[norm].count += 1;
      } else {
        groups[norm] = { count: 1, raw: val.toUpperCase() };
      }
    });

    return {
      total: totalValid,
      list: Object.values(groups).sort((a, b) => b.count - a.count).slice(0, 12)
    };
  }, [gameState.round_type, gameState.question_id, responses]);

  // Top 5 VCNV correct audience predictions
  const top5Vcnv = useMemo(() => {
    if (!gameState.vcnv_summary_active || !gameState.vcnv_keyword) return [];
    const correctTarget = normalizeVcnvAnswer(gameState.vcnv_keyword);
    const correctResps = Object.values(responses || {}).filter((r: UserResponse) => {
      return normalizeVcnvAnswer(r.choice) === correctTarget;
    });
    correctResps.sort((a: UserResponse, b: UserResponse) => {
      const latA = a.latency_sec ?? 999;
      const latB = b.latency_sec ?? 999;
      if (latA !== latB) return latA - latB;
      return a.timestamp - b.timestamp;
    });
    return correctResps.slice(0, 5);
  }, [responses, gameState.vcnv_summary_active, gameState.vcnv_keyword]);

  // Top 5 Risk Box correct audience predictions
  const top5Risk = useMemo(() => {
    if (gameState.vcnv_risk_status !== 'REVEALED' || !gameState.vcnv_risk_answer) return [];
    const correctTarget = normalizeVcnvAnswer(gameState.vcnv_risk_answer);
    const riskResps = Object.values(allResponses?.['VCNV_RISK'] || {});
    const correctResps = riskResps.filter((r: UserResponse) => {
      return normalizeVcnvAnswer(r.choice) === correctTarget;
    });
    correctResps.sort((a: UserResponse, b: UserResponse) => {
      const latA = a.latency_sec ?? 999;
      const latB = b.latency_sec ?? 999;
      if (latA !== latB) return latA - latB;
      return a.timestamp - b.timestamp;
    });
    return correctResps.slice(0, 5);
  }, [allResponses, gameState.vcnv_risk_status, gameState.vcnv_risk_answer]);

  const isRiskActive = gameState.vcnv_risk_status === 'ACTIVE_ANSWER' || gameState.vcnv_risk_status === 'COUNTDOWN_10S';
  const isBranch1 = gameState.vcnv_risk_branch === 'BRANCH_1';
  const isBranch2 = gameState.vcnv_risk_branch === 'BRANCH_2' || gameState.vcnv_risk_status === 'FROZEN';
  const isRiskRevealed = gameState.vcnv_risk_status === 'REVEALED';
  const isVcnvSummary = Boolean(gameState.vcnv_summary_active);

  const isVcnvRound =
    gameState.round_type === 'VCNV' ||
    gameState.round_type === 'LOCKED' ||
    gameState.round_name?.includes('Vượt Chướng Ngại Vật') ||
    gameState.question_id?.startsWith('VCNV');

  const isVcnvOpened = isRiskActive || isBranch1 || isBranch2 || isRiskRevealed || isVcnvSummary || gameState.vcnv_status === 'OPEN' || gameState.vcnv_status === 'LOCKED' || gameState.vcnv_status === 'REVEALED';

  const isTTRound =
    gameState.round_type === 'ELIMINATION_6' ||
    gameState.round_type === 'SEQUENCING' ||
    gameState.round_name?.includes('Tăng tốc') ||
    gameState.question_id?.startsWith('TT');

  const totalTimeLimit = gameState.time_limit || 20;

  const theme = useMemo(() => getProjectorTheme(gameState.projectorTheme), [gameState.projectorTheme]);
  const hasAnnouncer = Boolean(gameState.announcer_overlay?.active && gameState.announcer_overlay?.text?.trim());

  // Check if Event is in Scheduled Waiting Room or Panic/Standby Stage
  const isScheduledStage = Boolean(
    gameState.event_schedule?.enabled && gameState.event_schedule.status === 'SCHEDULED'
  );
  const isConcludedStage = Boolean(
    gameState.event_schedule?.enabled && gameState.event_schedule.status === 'CONCLUDED'
  );
  const isStandbyStage = Boolean(
    gameState.force_route === 'client_landing' || gameState.panic_mode
  );

  if ((isScheduledStage || isConcludedStage || isStandbyStage) && !gameState.show_summary && !gameState.grand_finale?.active && !isVirtual) {
    return (
      <div 
        ref={viewportRootRef}
        id="projector-viewport-root"
        className="fixed inset-0 w-screen h-[100dvh] max-h-[100dvh] overflow-hidden bg-[#0D0420] flex items-center justify-center select-none"
        onMouseMove={handleUserActivity}
        onClick={handleUserActivity}
      >
        {/* --- EXACT AUDIENCE BACKGROUND (Sync with AudienceView & App.tsx) --- */}
        <div className="fixed inset-0 z-0 bg-[#190839]/50 backdrop-blur-[24px] pointer-events-none">
          <div className="absolute top-1/4 -left-1/4 w-[50vw] h-[50vw] bg-[#F7CAC9]/10 rounded-full blur-[120px] pointer-events-none" />
          <div className="absolute bottom-1/4 -right-1/4 w-[50vw] h-[50vw] bg-[#3E1D74]/30 rounded-full blur-[120px] pointer-events-none" />
        </div>
        <div className="fixed inset-0 z-0 fluent-noise-overlay opacity-20 mix-blend-overlay pointer-events-none" />
        <div
          id="projector-view-stage"
          style={stageViewportStyle}
          className="h-full w-full relative overflow-hidden flex flex-col justify-center items-center p-4 sm:p-6"
        >
          <React.Suspense fallback={null}>
            {isConcludedStage ? (
              <div className="w-full max-w-6xl mx-auto space-y-4 flex flex-col items-center justify-center animate-fadeIn">
                <Top3Podium topScorers={topScorers} localLanguage="vi" />
              </div>
            ) : (
              <ProjectorWaitingRoom
                gameState={gameState}
                activeCount={activeCount}
                qrDataUrl={qrDataUrl}
                audienceJoinUrl={audienceJoinUrl}
                isPanic={Boolean(gameState.panic_mode)}
              />
            )}
          </React.Suspense>
        </div>

      {/* Toast Notification for Scale / Stage Changes */}
      {scaleToast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[9999] pointer-events-none animate-fadeIn">
          <div className="px-4 py-2 rounded-[3px] bg-[#140628]/90 border border-purple-500/50 shadow-2xl backdrop-blur-[24px] saturate-150 text-white font-mono text-xs sm:text-sm font-bold flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-purple-300" />
            <span>{scaleToast.text}</span>
          </div>
        </div>
      )}

      {/* Floating Operator Toolbar */}
      {!isVirtual && (
        <ProjectorOperatorToolbar
          isVisible={isControlsVisible}
          isPinned={isControlsPinned}
          isMouseActive={isMouseActive}
          viewportDim={viewportDim}
          localScale={localScale}
          layoutMode={layoutMode}
          overscanMargin={overscanMargin}
          isFullscreen={isFullscreen}
          onTogglePin={() => setIsControlsPinned(prev => !prev)}
          onHide={() => {
            setIsControlsVisible(false);
            setIsControlsPinned(false);
          }}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onSetScale={handleSetScale}
          onResetZoom={handleResetZoom}
          onSetLayoutMode={handleSetLayoutMode}
          onCycleOverscan={handleCycleOverscan}
          onToggleFullscreen={handleToggleFullscreen}
          onSyncToCloud={handleSyncScaleToCloud}
        />
      )}
      </div>
    );
  }

  return (
    <div 
      ref={viewportRootRef}
      id="projector-viewport-root"
      className="fixed inset-0 w-screen h-[100dvh] max-h-[100dvh] overflow-hidden bg-[#0D0420] flex items-center justify-center select-none"
      onMouseMove={handleUserActivity}
      onClick={handleUserActivity}
    >
      {/* --- EXACT AUDIENCE BACKGROUND (Sync with AudienceView & App.tsx) --- */}
      <div className="fixed inset-0 z-0 bg-[#190839]/50 backdrop-blur-[24px] pointer-events-none">
        <div className="absolute top-1/4 -left-1/4 w-[50vw] h-[50vw] bg-[#F7CAC9]/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-1/4 -right-1/4 w-[50vw] h-[50vw] bg-[#3E1D74]/30 rounded-full blur-[120px] pointer-events-none" />
      </div>
      <div className="fixed inset-0 z-0 fluent-noise-overlay opacity-20 mix-blend-overlay pointer-events-none" />
      <div 
        id="projector-view-stage"
        style={stageViewportStyle}
        className={`h-full w-full ${theme.bgGradient} text-[#F5EFF9] p-2.5 sm:p-3 md:p-3.5 lg:p-4.5 ${hasAnnouncer ? 'pb-16 sm:pb-20' : ''} flex flex-col justify-between relative overflow-hidden transition-colors duration-700`}>
      {/* Screen flash on capture */}
      {snapshotFlash && !isVirtual && (
        <div className="fixed inset-0 z-[100] bg-white/70 pointer-events-none transition-opacity duration-300 animate-fadeOut" />
      )}

      {/* Grand Finale Full-Screen Stage Honors Ceremony */}
      {gameState.grand_finale?.active && !isVirtual && (
        <React.Suspense fallback={null}>
          <GrandFinaleProjectorOverlay
            grandFinale={gameState.grand_finale}
            projectorEffect={gameState.projector_effect}
            onClose={() => syncService.updateGameState({ grand_finale: null })}
          />
        </React.Suspense>
      )}

      {/* Mid-Game Match Break & Timeout Stage Intermission Overlay */}
      {gameState.match_break?.active && !isVirtual && (
        <React.Suspense fallback={null}>
          <MatchBreakProjectorOverlay
            gameState={gameState}
            activeCount={activeCount}
            qrDataUrl={qrDataUrl}
            audienceJoinUrl={audienceJoinUrl}
          />
        </React.Suspense>
      )}

      {/* Stage Broadcast Header */}
      <ProjectorBroadcastHeader
        gameState={gameState}
        activeCount={activeCount}
        totalVotes={voteStats.total}
        themeName={theme.name}
        themeBadges={{
          activeBadge: theme.activeBadge,
          lockedBadge: theme.lockedBadge,
          revealBadge: theme.revealBadge,
        }}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        isOnline={isOnline}
        pingInfo={pingInfo}
        onRetryConnection={() => syncService.initializeFirebase()}
        stageWidthClass={stageWidthClass}
      />

      {/* Audience Light Show Stage Indicator (Fluent UI Non-Overlapping Bar) */}
      {gameState.audience_light_show?.active && !isVirtual && (
        <div className={`relative z-10 w-full ${stageWidthClass} mx-auto my-1 px-4 py-2 rounded-[3px] bg-[#1a0828]/88 backdrop-blur-[24px] saturate-150 border border-amber-400/50 text-amber-300 font-mono text-xs flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="font-bold uppercase tracking-wider text-amber-200">
              BIỂN ÁNH SÁNG KHÁN PHÒNG: {gameState.audience_light_show.message || 'HÒA NHỊP CÙNG SÂN KHẤU'}
            </span>
          </div>
          <div className="text-[10px] font-mono text-amber-300/70 hidden sm:inline">
            Khán giả đang đồng bộ ánh sáng theo màn chiếu
          </div>
        </div>
      )}

      {/* Next Question Wait Countdown Banner (if active) */}
      <NextQuestionCountdown gameState={gameState} className="relative z-10 my-2" />

      {/* Stage Main Body */}
      <main className={`relative z-10 flex-1 min-h-0 w-full ${stageWidthClass} mx-auto flex flex-col justify-center items-center my-auto py-2 sm:py-3.5 lg:py-5 overflow-hidden transition-all duration-300`}>
        {gameState.active_module === 'LUCKY_DRAW' ? (
          <div className="relative w-full h-full flex flex-col items-center justify-center">
            {/* Quick Exit Floating Button for Projector Operator */}
            <div className="absolute top-2 right-4 z-50">
              <button
                type="button"
                onClick={() => {
                  syncService.updateGameState({
                    active_module: 'GAME',
                    lucky_draw: { status: 'IDLE', winner: null }
                  });
                }}
                className="opacity-0 hover:opacity-90 transition px-2.5 py-1 bg-black/70 hover:bg-rose-600 text-white rounded-[2px] text-xs font-mono font-bold flex items-center gap-1 border border-white/20 cursor-pointer shadow-lg"
                title="Thoát quay số và trở về màn hình câu hỏi (Phím tắt: ESC)"
              >
                <span>✕ Thoát Quay Số</span>
              </button>
            </div>
            <React.Suspense fallback={null}>
              <LuckyDrawProjector gameState={gameState} isVirtual={isVirtual} />
            </React.Suspense>
          </div>
        ) : gameState.emergency_poll && gameState.emergency_poll.status !== 'DISMISSED' ? (
          <React.Suspense fallback={null}>
            <EmergencyPollProjector
              gameState={gameState}
              allResponses={allResponses}
              activeCount={activeCount}
            />
          </React.Suspense>
        ) : activeProjectorMode === 'BAR_CHART' ? (
          <div className="w-full mx-auto space-y-3 animate-fadeIn flex-1 min-h-0 flex flex-col justify-center h-full">
            <React.Suspense fallback={null}>
              <ProjectorResponseBarChart
                gameState={gameState}
                responses={responses}
                activeCount={activeCount}
              />
            </React.Suspense>
          </div>
        ) : activeProjectorMode === 'WORD_CLOUD' ? (
          <div className="w-full mx-auto space-y-3 animate-fadeIn flex-1 min-h-0 flex flex-col justify-center h-full">
            <React.Suspense fallback={null}>
              <ProjectorWordCloud
                gameState={gameState}
                responses={responses}
                allResponses={allResponses}
              />
            </React.Suspense>
          </div>
        ) : activeProjectorMode === 'RESPONSE_LIST' ? (
          <div className="w-full mx-auto space-y-3 animate-fadeIn flex-1 min-h-0 flex flex-col justify-center h-full">
            <React.Suspense fallback={null}>
              <ProjectorResponseList
                responses={responses}
                gameState={gameState}
                activeCount={activeCount}
              />
            </React.Suspense>
          </div>
        ) : (activeProjectorMode === 'LEADERBOARD') ? (
          <div className="w-full mx-auto animate-fadeIn flex-1 min-h-0 flex flex-col justify-center h-full">
            <React.Suspense fallback={null}>
              <Leaderboard
                allResponses={allResponses}
                gameState={gameState}
                activeCount={activeCount}
                isAudienceView={false}
                isStageDisplay={true}
              />
            </React.Suspense>
          </div>
        ) : isVcnvRound ? (
          /* Dedicated Stage Visual for Round 2: Vượt Chướng Ngại Vật */
          !isVcnvOpened ? (
            /* Standby Stage Visual (Matching Client Landing) */
            <div className="text-center max-w-2xl mx-auto space-y-5 bg-[#241148]/85 backdrop-blur-[24px] saturate-150 border border-[#3E1D74] rounded-[4px] p-8 sm:p-12 shadow-2xl animate-fadeIn flex-1 min-h-0 flex flex-col justify-center items-center my-auto">
              <div className="w-16 h-16 rounded-[3px] bg-gradient-horizon flex items-center justify-center shadow-lg">
                <Radio className="w-8 h-8 text-white" />
              </div>
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#F7CAC9] font-mono">
                SẴN SÀNG KẾT NỐI TRỰC TIẾP
              </div>
              <h2 className="text-3xl lg:text-4xl font-black text-white tracking-tight">
                {gameState.round_name || 'Vòng 2: Vượt chướng ngại vật'}
              </h2>
              <p className="text-lg text-[#EBC7D6] font-medium italic">
                &ldquo;Hãy chú ý lắng nghe diễn biến trên sân khấu...&rdquo;
              </p>
              <p className="text-xs text-[#B6A6D8] font-mono">
                Hệ thống đang sẵn sàng nhận lệnh từ Ban Tổ Chức & MC trên sân khấu
              </p>
            </div>
          ) : (
            <div className="w-full mx-auto space-y-4 sm:space-y-6 animate-fadeIn flex-1 min-h-0 flex flex-col justify-center my-auto">
              <div className="flex items-center justify-between">
                <span className="px-4 py-1 rounded-[2px] text-xs font-mono uppercase tracking-wider bg-[#F7CAC9]/20 backdrop-blur-[24px] saturate-150 text-[#F7CAC9] border border-[#F7CAC9]/40 font-bold flex items-center gap-2">
                  <LayoutGrid className="w-4 h-4" /> VÒNG 2: VƯỢT CHƯỚNG NGẠI VẬT
                </span>

                <div className="flex items-center gap-2">
                  {gameState.vcnv_status === 'LOCKED' && (
                    <span className="px-3.5 py-1 rounded-[2px] text-xs font-mono font-bold text-amber-400 fluent-box-nested border border-amber-500/30 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5" /> ĐÃ CHỐT NHẬN DỰ ĐOÁN (CHỜ SÂN KHẤU)
                    </span>
                  )}
                  <div className="px-4 py-1 rounded-[2px] text-xs font-mono text-emerald-400 fluent-box-nested border border-emerald-500/30">
                    {voteStats.total} Khán giả đã gửi dự đoán
                  </div>
                </div>
              </div>

              {/* 2-Column Responsive Layout */}
              <div className={`grid grid-cols-1 lg:grid-cols-12 ${stageGridGapClass} items-center`}>
                {/* LEFT COLUMN: Heatmaps, Risk Box banners, and Keyword Summary */}
                <div className="lg:col-span-6 space-y-3">
                  {/* Live Heatmap tag word-cloud for VCNV Predictions (Hidden when round is finalized to prevent vertical stack overload) */}
                  {showHeatmap && shortStats && !gameState.vcnv_summary_active && (
                    <div className="bg-slate-950/40 border border-white/5 rounded-[2px] p-3 sm:p-3.5 shadow-xl space-y-2 animate-fadeIn">
                      <div className="flex justify-between items-center pb-2 border-b border-white/10">
                        <span className="text-xs font-mono font-bold text-rose-300 uppercase tracking-wider flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5 text-rose-400" /> BẢN ĐỒ NHIỆT: DỰ ĐOÁN TỪ KHÓA CNV ({shortStats.total} câu trả lời)
                        </span>
                      </div>

                      {shortStats.list.length === 0 ? (
                        <p className="text-xs text-white/40 text-center py-4 font-mono">Đang chờ dự đoán từ khán giả...</p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5 justify-center py-0.5">
                          {shortStats.list.map((item, idx) => {
                            const percentage = shortStats.total > 0 ? Math.round((item.count / shortStats.total) * 100) : 0;
                            const heat = getHeatColor(percentage);
                            const sizeClass = percentage > 50
                              ? 'text-base py-1 px-2.5 rounded-[2px]'
                              : percentage > 25
                              ? 'text-sm py-0.5 px-2 rounded-[2px]'
                              : percentage > 10
                              ? 'text-xs py-0.5 px-1.5 rounded-[2px]'
                              : 'text-[10px] py-0.5 px-1 rounded-[2px]';

                            return (
                              <div
                                key={idx}
                                className={`font-mono border flex items-center gap-1 shadow-md transition-all duration-300 ${heat.bg} ${heat.glow} ${sizeClass}`}
                              >
                                <span className="font-bold tracking-wider">{item.raw}</span>
                                <span className={`text-[8px] font-mono font-black py-0.5 px-1 rounded-[2px] ${heat.badge}`}>
                                  {percentage}% ({item.count})
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* STAGE RISK BOX ANNOUNCEMENT BANNER */}
                  {gameState.vcnv_risk_status === 'ACTIVE_ANSWER' && (
                    <div className="p-4 sm:p-5 rounded-[2px] fluent-box border border-amber-500/40 shadow-2xl space-y-2 text-white animate-fadeIn">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-[2px] fluent-box-nested text-amber-400 flex items-center justify-center font-bold text-base">
                            ⚡
                          </div>
                          <div>
                            <h4 className="text-xs sm:text-sm font-bold text-amber-300 uppercase font-mono text-left tracking-wide">
                              THÍ SINH [{gameState.vcnv_risk_claimed_by?.name || 'SÂN KHẤU'}] ĐÃ CHỌN Ô MẠO HIỂM
                            </h4>
                            <p className="text-xs text-slate-300 text-left mt-0.5">
                              Bình chọn đang hiển thị trực tiếp trên thiết bị di động của khán giả
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-mono px-2.5 py-1 fluent-box-nested text-amber-300 border border-amber-500/30 rounded-[2px] font-bold">
                          🔥 {riskSubmissionsCount} KHÁN GIẢ ĐANG DỰ ĐOÁN
                        </span>
                      </div>
                    </div>
                  )}

                  {gameState.vcnv_risk_status === 'FROZEN' && (
                    <div className="p-4 sm:p-5 rounded-[2px] fluent-box border border-[#3E1D74] shadow-2xl text-[#F5EFF9] space-y-1 animate-fadeIn">
                      <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-mono uppercase text-[#F7CAC9] font-bold tracking-wider block">
                          🔒 CÂU TRẢ LỜI Ô MẠO HIỂM ĐÃ ĐÓNG BĂNG
                        </span>
                      </div>
                      <p className="text-xs text-[#B6A6D8] text-left mt-1">
                        Tiếp tục các hàng ngang. Khán giả đoán đúng cả hai nhận được <strong>200 điểm</strong>!
                      </p>
                    </div>
                  )}

                  {/* Stage Info & Live Guidance Box */}
                  {!gameState.vcnv_summary_active && gameState.vcnv_risk_status !== 'REVEALED' && (
                    <div className="p-4 sm:p-5 rounded-[3px] bg-[#241148]/45 border border-[#3E1D74] shadow-xl backdrop-blur-[24px] saturate-150 space-y-2.5 text-left">
                      <div className="flex items-center gap-2 text-[#F7CAC9] font-mono text-xs font-bold uppercase tracking-wider">
                        <Sparkles className="w-4 h-4 text-[#F7CAC9]" />
                        <span>QUY TẮC BÌNH CHỌN VÒNG 2</span>
                      </div>
                      <p className="text-xs sm:text-sm text-[#F5EFF9]/90 leading-relaxed font-sans">
                        Khán giả theo dõi các gợi ý hàng ngang trên sân khấu và gửi dự đoán từ khóa chướng ngại vật trên điện thoại để ghi điểm vào bảng xếp hạng.
                      </p>
                      <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#B6A6D8]">
                        <span className="flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Đoán đúng từ khóa: <strong className="text-emerald-300 font-bold">+100 điểm</strong></span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5 text-amber-400" />
                          <span>Đoán đúng ô mạo hiểm: <strong className="text-amber-300 font-bold">+120 điểm</strong></span>
                        </span>
                      </div>
                    </div>
                  )}

                  {/* RISK REVEALED CARD */}
                  {gameState.vcnv_risk_status === 'REVEALED' && (
                    <div className="p-5 sm:p-6 rounded-[2px] fluent-box border border-[#522b94]/70 shadow-2xl text-[#F5EFF9] space-y-4 animate-fadeIn">
                      <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                        <span className="text-sm font-mono uppercase text-[#F7CAC9] font-black tracking-wider block">
                          🌟 CÔNG BỐ NỘI DUNG Ô MẠO HIỂM
                        </span>
                        <span className="text-xs font-mono px-3 py-1 fluent-box-nested text-emerald-300 rounded-[2px] border border-emerald-500/30 font-bold">
                          +120 ĐIỂM
                        </span>
                      </div>
                      <p className="text-sm sm:text-base text-slate-200 text-left leading-relaxed">
                        <strong>Gợi ý:</strong> {gameState.vcnv_risk_question}
                      </p>
                      <p className="text-sm sm:text-base text-emerald-400 font-mono font-bold text-left fluent-box-nested p-2.5 rounded-[2px] border border-emerald-500/20">
                        <strong>Đáp án:</strong> {gameState.vcnv_risk_answer}
                      </p>

                      {top5Risk.length > 0 && (
                        <div className="pt-2.5 border-t border-white/10 space-y-2">
                          <h5 className="text-xs sm:text-sm font-bold text-amber-400 font-mono flex items-center gap-2">
                            <Trophy className="w-4 h-4 text-amber-400" /> Top Khán Giả Đoán Đúng Ô Mạo Hiểm:
                          </h5>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {top5Risk.map((r, i) => (
                              <div key={r.user_info?.uid || i} className="p-2.5 rounded-[2px] fluent-box-nested border border-amber-500/20 flex items-center justify-between shadow-sm">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="w-5.5 h-5.5 rounded-[2px] bg-amber-500 text-slate-950 font-black flex items-center justify-center text-[10px] font-mono shrink-0 shadow">
                                    #{i + 1}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-white truncate max-w-[120px]">{r.user_info?.name}</p>
                                    <p className="text-[10px] text-[#B6A6D8] font-mono truncate">{r.user_info?.mssv}</p>
                                  </div>
                                </div>
                                <span className="text-xs text-amber-300 font-mono font-bold shrink-0 ml-1.5">
                                  {(r.latency_sec || 0).toFixed(2)}s
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* VCNV KEYWORD SUMMARY */}
                  {gameState.vcnv_summary_active && (
                    <div className="fluent-box border border-emerald-500/50 rounded-[2px] p-5 sm:p-6 shadow-2xl space-y-4 animate-fadeIn">
                      <div className="text-center pb-3 border-b border-white/10">
                        <span className="text-xs font-mono uppercase tracking-widest text-emerald-400 block mb-1 font-bold">
                          TỪ KHÓA CHƯỚNG NGẠI VẬT CHÍNH XÁC
                        </span>
                        <h2 className="text-3xl lg:text-4xl font-black text-rose-300 tracking-widest font-mono uppercase filter drop-shadow-[0_0_12px_rgba(247,202,201,0.4)]">
                          {gameState.vcnv_keyword || '(Chưa công bố)'}
                        </h2>
                      </div>

                      <div className="space-y-2.5">
                        <h3 className="text-xs sm:text-sm font-bold text-emerald-400 uppercase tracking-widest font-mono flex items-center gap-2">
                          <Trophy className="w-4 h-4 text-emerald-400" /> Top 5 Khán Giả Đoán Nhanh & Chính Xác
                        </h3>

                        {top5Vcnv.length === 0 ? (
                          <p className="text-xs sm:text-sm text-white/40 text-center py-4 font-mono">
                            Không có khán giả nào đoán đúng từ khóa này.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {top5Vcnv.map((r, i) => (
                              <div
                                key={r.user_info.uid || i}
                                className="p-2.5 rounded-[2px] fluent-box-nested border border-emerald-500/20 flex items-center justify-between shadow-sm hover:fluent-box-nested transition-all"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="w-6.5 h-6.5 shrink-0 rounded-[2px] bg-emerald-500 text-slate-950 font-black flex items-center justify-center text-xs shadow-md">
                                    #{i + 1}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-xs sm:text-sm font-bold text-white truncate max-w-[120px]">{r.user_info.name}</p>
                                    <p className="text-[10px] text-white/50 font-mono truncate">{r.user_info.mssv}</p>
                                  </div>
                                </div>
                                <div className="text-right font-mono shrink-0 ml-1.5">
                                  <span className="text-xs sm:text-sm text-emerald-400 font-extrabold block">
                                    {(r.latency_sec || 0).toFixed(2)}s
                                  </span>
                                  <span className="text-[10px] text-white/40 truncate max-w-[80px] block font-medium">
                                    {r.choice}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* RIGHT COLUMN: 4 Horizontal Clues Stack ("Thiết kế dạng cột") */}
                <div className="lg:col-span-6 space-y-3">
                  <div className="grid grid-cols-1 gap-2.5 sm:gap-3">
                    {[0, 1, 2, 3].map(idx => {
                      const isOpen = (gameState.vcnv_clues || [])[idx];
                      const text = (gameState.vcnv_clue_texts || [])[idx];
                      return (
                        <div
                          key={idx}
                          className={`py-3 sm:py-3.5 lg:py-4 px-4 sm:px-5 rounded-[3px] border-2 transition-all flex items-center justify-between shadow-lg ${
                            isOpen
                              ? 'bg-[#F7CAC9]/15 backdrop-blur-[24px] saturate-150 border-[#F7CAC9] text-[#FCEEEC] ring-2 ring-[#F7CAC9]/30'
                              : 'bg-[#241148]/45 backdrop-blur-[24px] saturate-150 border-[#3E1D74] text-[#B6A6D8]/50'
                          }`}
                        >
                          <div className="text-left">
                            <span className="text-[10px] sm:text-xs font-mono uppercase tracking-widest text-white/50 block mb-0.5">
                              Gợi ý hàng ngang #{idx + 1}
                            </span>
                            <h3 className="text-sm sm:text-base lg:text-lg font-bold text-white uppercase tracking-wide">
                              {isOpen ? (text ? text : 'HÀNG NGANG ĐÃ MỞ') : 'HÀNG NGANG BÍ ẨN'}
                            </h3>
                          </div>
                          <div
                            className={`w-9 h-9 sm:w-11 sm:h-11 shrink-0 rounded-[2px] flex items-center justify-center font-bold font-mono text-sm sm:text-base ${
                              isOpen ? 'bg-[#F7CAC9]/20 backdrop-blur-[24px] saturate-150 text-[#F7CAC9]' : 'bg-[#0D0420]/55 backdrop-blur-[24px] saturate-150 border border-[#3E1D74]/50 text-[#B6A6D8]'
                            }`}
                          >
                            {isOpen ? 'MỞ' : '?'}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Center Box Stage Matrix */}
                  {gameState.vcnv_center_visible && (
                    <div className={`py-3 sm:py-3.5 lg:py-4 px-4 sm:px-5 rounded-[2px] border-2 transition-all flex items-center justify-between shadow-lg ${
                      gameState.vcnv_center_status
                        ? 'fluent-box-nested border-amber-500 text-amber-200 ring-2 ring-amber-500/30'
                        : 'fluent-box-nested border-white/10 text-white/40'
                    }`}>
                      <div className="text-left">
                        <span className="text-[10px] sm:text-xs font-mono uppercase tracking-widest text-white/50 block mb-0.5">
                          Ô Trung Tâm
                        </span>
                        <h3 className="text-sm sm:text-base lg:text-lg font-bold text-white uppercase tracking-wide">
                          {gameState.vcnv_center_status ? (gameState.vcnv_center_text || 'Ô TRUNG TÂM ĐÃ MỞ') : 'Ô TRUNG TÂM BÍ ẨN'}
                        </h3>
                      </div>
                      <div
                        className={`w-9 h-9 sm:w-11 sm:h-11 shrink-0 rounded-[2px] flex items-center justify-center font-bold font-mono text-sm sm:text-base ${
                          gameState.vcnv_center_status ? 'fluent-box-nested text-amber-300' : 'fluent-box-nested'
                        }`}
                      >
                        {gameState.vcnv_center_status ? 'MỞ' : '?'}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        ) : gameState.status === 'STANDBY' ? (
          /* Standby Stage Visual */
          <div className="text-center max-w-3xl mx-auto space-y-5 bg-[#241148]/60 backdrop-blur-[24px] saturate-150 border border-[#3E1D74] rounded-[4px] p-8 sm:p-12 lg:p-16 min-h-[45vh] md:min-h-[56vh] flex flex-col justify-center items-center shadow-2xl my-auto">
            <div className="w-16 h-16 rounded-[3px] bg-[#F7CAC9]/15 border border-[#F7CAC9]/30 flex items-center justify-center mx-auto text-[#F7CAC9]">
              <Shield className="w-8 h-8" />
            </div>
            <div className="text-xs font-mono uppercase tracking-[0.2em] text-[#F7CAC9] font-bold">
              {gameState.round_name}
            </div>
            <h2 className="text-3xl lg:text-4xl xl:text-5xl font-bold text-white tracking-tight leading-tight max-w-2xl">
              &ldquo;Hãy chú ý lắng nghe diễn biến trên sân khấu...&rdquo;
            </h2>
            <p className="text-sm sm:text-base text-white/55 max-w-md">
              Hệ thống đã sẵn sàng kết nối bình chọn cho tất cả khán giả qua thiết bị di động
            </p>
          </div>
        ) : (
          /* Active / Locked / Reveal Stage Display (Bento Grid) */
          <div className="w-full mx-auto space-y-4 lg:space-y-5 flex-1 min-h-0 flex flex-col justify-center my-auto">
            {/* Category & Timer row */}
            <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 flex-wrap font-mono text-xs uppercase tracking-wider">
                <span className="text-[#F7CAC9] font-bold">
                  {gameState.category || gameState.round_name}
                </span>
                {isTTRound && (
                  <>
                    <span className="text-white/25">·</span>
                    <span className="text-amber-300 font-bold inline-flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5" />
                      TĂNG TỐC
                    </span>
                  </>
                )}
                {survivalStats.totalContestants > 0 && (
                  <>
                    <span className="text-white/25">·</span>
                    <span className="text-emerald-300 font-bold inline-flex items-center gap-1 tabular-nums">
                      <Shield className="w-3.5 h-3.5 text-emerald-400" />
                      SINH TỒN: {survivalStats.survivorsCount}/{survivalStats.totalContestants} ({survivalStats.survivalRate}%)
                    </span>
                  </>
                )}
              </div>

              <ProjectorStageTimerControls
                status={gameState.status}
                serverStartTime={gameState.server_start_time}
                timeLimit={totalTimeLimit}
                isTimerPaused={gameState.is_timer_paused}
                pausedRemainingSeconds={gameState.paused_remaining_seconds}
                isTTRound={isTTRound}
                roundType={gameState.round_type}
              />
            </div>

            <ProjectorSpeedTrackBar
              status={gameState.status}
              serverStartTime={gameState.server_start_time}
              timeLimit={totalTimeLimit}
              isTimerPaused={gameState.is_timer_paused}
              pausedRemainingSeconds={gameState.paused_remaining_seconds}
              isTTRound={isTTRound}
            />

            {/* Responsive Side-by-Side 2-Column layout for computers / tablets */}
            <div className={`grid grid-cols-1 md:grid-cols-12 ${stageGridGapClass} items-stretch flex-1 min-h-0 h-full my-auto`}>
              
              {/* LEFT Column: Question Bento Card */}
              <div className={isLongQuestion ? "col-span-1 md:col-span-12 flex flex-col" : "md:col-span-5 flex flex-col h-full min-h-0"}>
                <div className={`fluent-question-box p-6 sm:p-7 lg:p-8 xl:p-9 shadow-2xl flex flex-col justify-between relative h-full flex-1 min-h-0 rounded-[4px] border border-white/10 backdrop-blur-[24px] saturate-150`}>
                  <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 mb-3 relative z-10 shrink-0">
                    <span className="text-[11px] sm:text-xs text-[#F7CAC9] font-mono tracking-wider font-bold flex items-center gap-1.5 uppercase">
                      <span className="w-1.5 h-1.5 rounded-[2px] bg-[#F7CAC9]" />
                      <span>{gameState.round_name || 'Câu Hỏi'} · {gameState.question_id}</span>
                    </span>
                    <span className="text-[10px] sm:text-[11px] font-mono text-white/60 tracking-wider">
                      Trực Tiếp Sân Khấu
                    </span>
                  </div>
                  {gameState.round_type === 'BLIND_POLL' && gameState.status === 'ACTIVE' ? (
                    <div className="text-center py-4 my-auto relative z-10 flex-1 flex flex-col justify-center items-center">
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[2px] text-xs font-mono uppercase tracking-widest bg-[#F7CAC9]/20 backdrop-blur-[24px] saturate-150 text-[#F7CAC9] border border-[#3E1D74]/80 mb-2">
                        <Sparkles className="w-3.5 h-3.5" /> Tình Huống Khảo Thí (Blind Poll)
                      </div>
                      <h2 className="text-lg lg:text-xl font-medium text-white/90 leading-relaxed">
                        Khán giả đang theo dõi kịch bản trên sân khấu và bình chọn trên điện thoại
                      </h2>
                    </div>
                  ) : (
                    <div 
                      ref={questionContainerRef}
                      className="my-auto py-2 sm:py-3.5 relative z-10 flex-1 flex flex-col justify-center overflow-hidden"
                    >
                      <h2 
                        ref={questionTextRef}
                        style={optimalQuestionStyle}
                        className="font-bold text-white leading-snug tracking-tight"
                      >
                        {gameState.question_text}
                      </h2>
                    </div>
                  )}
                  {gameState.media_type === 'IMAGE' && gameState.media_url && (
                    <div className="mt-2 flex justify-center relative z-10 shrink-0">
                      <img src={gameState.media_url} crossOrigin="anonymous" alt="Question Media" className="max-h-[22vh] rounded-[2px] object-contain border-2 border-white/20 shadow-2xl" />
                    </div>
                  )}
                  {gameState.media_type === 'VIDEO' && gameState.media_url && (
                    <div className="mt-2 flex justify-center relative z-10 shrink-0">
                      <video
                        ref={(el) => { mediaRef.current = el; }}
                        src={gameState.media_url}
                        crossOrigin="anonymous"
                        controls
                        autoPlay={Boolean(gameState.media_autoplay && gameState.status === 'ACTIVE')}
                        className="max-h-[22vh] rounded-[2px] border-2 border-white/20 shadow-2xl"
                      />
                    </div>
                  )}
                  {gameState.media_type === 'AUDIO' && gameState.media_url && (
                    <div className="mt-2 flex justify-center relative z-10 w-full max-w-md mx-auto shrink-0">
                      <audio
                        ref={(el) => { mediaRef.current = el; }}
                        src={gameState.media_url}
                        controls
                        autoPlay={Boolean(gameState.media_autoplay && gameState.status === 'ACTIVE')}
                        className="w-full"
                      />
                    </div>
                  )}

                  <div className="pt-2.5 border-t border-white/5 flex items-center justify-between text-[10px] font-mono text-white/40 shrink-0">
                    <span>BEYOND THE INTERNET 2027</span>
                    <span>MÀN CHIẾU SÂN KHẤU</span>
                  </div>
                </div>
              </div>

              {/* RIGHT Column: Options & Live Heatmaps */}
              <div className={isLongQuestion ? "col-span-1 md:col-span-12 flex flex-col justify-center" : "md:col-span-7 flex flex-col justify-between h-full min-h-0 flex-1"}>
                {gameState.round_type === 'TRUE_FALSE_4' ? (
                  <div className={`grid grid-cols-1 sm:grid-cols-2 ${isLongQuestion ? 'lg:grid-cols-4' : ''} gap-2.5 sm:gap-3.5 h-full flex-1 min-h-0 auto-rows-fr`}>
                    {Object.entries(gameState.options || {}).map(([key, label]) => {
                      // Parse correct key for this sub-statement
                      let expectedAnswer = '';
                      if (gameState.correct_key) {
                        const match = gameState.correct_key.match(new RegExp(`${key}\\s*:\\s*([ĐSđsTFtf])`, 'i'));
                        if (match) {
                          const val = match[1].toUpperCase();
                          expectedAnswer = (val === 'Đ' || val === 'T') ? 'ĐÚNG' : 'SAI';
                        }
                      }

                      const isRevealed = gameState.status === 'REVEAL';
                      const isDung = expectedAnswer === 'ĐÚNG';

                      // Calculate True/False vote heatmap stats inline for this statement
                      const stat = tfStats ? (tfStats[key] || { D: 0, S: 0, total: 0 }) : { D: 0, S: 0, total: 0 };
                      const percentD = stat.total > 0 ? Math.round((stat.D / stat.total) * 100) : 0;
                      const percentS = stat.total > 0 ? Math.round((stat.S / stat.total) * 100) : 0;

                      const heatD = getHeatColor(percentD);
                      const heatS = getHeatColor(percentS);

                      return (
                        <div
                          key={key}
                          className={`p-3.5 sm:p-4 md:p-5 rounded-[2px] border transition-all relative overflow-hidden flex flex-col justify-between h-full flex-1 min-h-[110px] sm:min-h-0 ${
                            isRevealed
                              ? isDung
                                ? 'fluent-box-nested border-emerald-500/60 ring-1 ring-emerald-500/40'
                                : 'fluent-box-nested border-rose-500/60 ring-1 ring-rose-500/40'
                              : 'fluent-box border-white/10'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="w-8 h-8 rounded-[2px] bg-[#F7CAC9]/10 text-[#F7CAC9] font-mono font-bold flex items-center justify-center text-sm border border-white/10">
                                Ý {key})
                              </span>

                              {isRevealed && (
                                <span
                                  className={`px-3 py-1 rounded-[2px] font-mono font-black text-xs uppercase tracking-wider shadow-md ${
                                    isDung
                                      ? 'bg-emerald-500 text-slate-950 ring-1 ring-emerald-400/50'
                                      : 'bg-rose-500 text-white ring-1 ring-rose-400/50'
                                  }`}
                                >
                                  {expectedAnswer}
                                </span>
                              )}
                            </div>

                            <p className="text-sm sm:text-base font-semibold text-white leading-relaxed">
                              {label}
                            </p>
                          </div>

                          {/* Integrated live heatmap inline visualization */}
                          {showHeatmap && !isRevealed && (
                            <div className="mt-3 pt-2.5 border-t border-white/10 space-y-1.5">
                              <div className="flex justify-between items-center text-[10px] font-mono text-rose-300 font-bold uppercase tracking-wider">
                                <span>🔥 BẢN ĐỒ NHIỆT KHÁN GIẢ:</span>
                                <span>{stat.total} phiếu</span>
                              </div>
                              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                                <div className={`p-2 rounded-[2px] border flex items-center justify-between transition-all duration-300 ${heatD.bg} ${heatD.glow}`}>
                                  <span className="opacity-70 font-bold">Ý ĐÚNG</span>
                                  <span className="font-black">{percentD}%</span>
                                </div>
                                <div className={`p-2 rounded-[2px] border flex items-center justify-between transition-all duration-300 ${heatS.bg} ${heatS.glow}`}>
                                  <span className="opacity-70 font-bold">Ý SAI</span>
                                  <span className="font-black">{percentS}%</span>
                                </div>
                              </div>
                            </div>
                          )}

                          {!isRevealed && !showHeatmap && (
                            <div className="mt-3 pt-2 border-t border-white/5 flex justify-between items-center text-xs text-white/40 font-mono">
                              <span>Khán giả chọn: [ĐÚNG / SAI]</span>
                              <span className="text-[#B6A6D8]">Đang chờ chốt</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (gameState.round_type === 'SHORT_ANSWER' || gameState.round_type === 'FILL_IN_BLANK') ? (
                  /* Dedicated display for SHORT_ANSWER / FILL_IN_BLANK */
                  <div className="space-y-4 h-full flex flex-col justify-center">
                    {gameState.status === 'REVEAL' ? (
                      <div className="fluent-box border-emerald-500/50 rounded-[2px] p-6 lg:p-8 text-center space-y-3 shadow-2xl animate-fadeIn">
                        <span className="text-xs font-mono uppercase tracking-widest text-emerald-400 font-bold block">
                          ĐÁP ÁN CHÍNH XÁC (CÂU TRẢ LỜI NGẮN)
                        </span>
                        <h3 className="text-3xl lg:text-4xl font-black text-white font-mono uppercase tracking-wider">
                          {gameState.correct_key || '(Chưa thiết lập đáp án)'}
                        </h3>
                        <div className="pt-2 text-xs font-mono text-white/60">
                          Tổng số khán giả đã tham gia gửi đáp án: <strong className="text-emerald-400">{voteStats.total}</strong>
                        </div>
                      </div>
                    ) : (
                      <div className="fluent-box rounded-[3px] p-8 text-center space-y-3 shadow-xl">
                        <div className="w-12 h-12 shrink-0 rounded-[3px] bg-[#F7CAC9]/15 text-[#F7CAC9] flex items-center justify-center mx-auto border border-white/10">
                          <Sparkles className="w-6 h-6" />
                        </div>
                        <h3 className="text-xl font-bold text-white">
                          Phần thi Trả lời ngắn
                        </h3>
                        <p className="text-sm text-white/60 max-w-lg mx-auto">
                          Khán giả và thí sinh đang nhập câu trả lời trực tiếp trên thiết bị di động.
                        </p>
                        <div className="text-[#F7CAC9] font-mono text-xs font-bold tabular-nums">
                          Đã nhận: {voteStats.total} phản hồi
                        </div>
                      </div>
                    )}

                    {/* Live Integrated Heatmap predictions word cloud for Short Answer */}
                    {showHeatmap && shortStats && (
                      <div className="fluent-box rounded-[2px] p-5 shadow-xl space-y-3 animate-fadeIn">
                        <div className="flex justify-between items-center pb-2 border-b border-white/10">
                          <span className="text-xs font-mono font-bold text-rose-300 uppercase tracking-wider flex items-center gap-1.5">
                            <Zap className="w-3.5 h-3.5 text-rose-400" /> BẢN ĐỒ NHIỆT KHÁN GIẢ ({shortStats.total} câu trả lời)
                          </span>
                        </div>

                        {shortStats.list.length === 0 ? (
                          <p className="text-sm text-white/40 text-center py-4 font-mono">Đang chờ phản hồi của khán giả gửi về...</p>
                        ) : (
                          <div className="flex flex-wrap gap-2 justify-center py-2">
                            {shortStats.list.map((item, idx) => {
                              const percentage = shortStats.total > 0 ? Math.round((item.count / shortStats.total) * 100) : 0;
                              const heat = getHeatColor(percentage);
                              const sizeClass = percentage > 50
                                ? 'text-lg py-1.5 px-3.5 rounded-[2px]'
                                : percentage > 25
                                ? 'text-base py-1 px-3 rounded-[2px]'
                                : percentage > 10
                                ? 'text-xs py-1 px-2 rounded-[2px]'
                                : 'text-[11px] py-0.5 px-1.5 rounded-[2px]';

                              return (
                                <div
                                  key={idx}
                                  className={`font-mono border flex items-center gap-1.5 shadow-md transition-all duration-300 ${heat.bg} ${heat.glow} ${sizeClass}`}
                                >
                                  <span className="font-bold tracking-wider">{item.raw}</span>
                                  <span className={`text-[9px] font-mono font-black py-0.5 px-1 rounded-[2px] ${heat.badge}`}>
                                    {percentage}% ({item.count})
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : gameState.round_type === 'SEQUENCING' ? (
                  /* Dedicated display for SEQUENCING */
                  <div className="space-y-4 h-full flex flex-col justify-center">
                    {gameState.status === 'REVEAL' ? (
                      <div className="fluent-box border-emerald-500/50 rounded-[2px] p-6 lg:p-8 text-center space-y-4 shadow-2xl animate-fadeIn">
                        <span className="text-xs font-mono uppercase tracking-widest text-emerald-400 font-bold block">
                          TRÌNH TỰ CHÍNH XÁC
                        </span>
                        <div className="flex flex-wrap items-center justify-center gap-3 py-2">
                          {(gameState.correct_key || 'A-B-C-D').split('-').map((key, idx) => {
                            const trimmedKey = key.trim();
                            const label = gameState.options?.[trimmedKey] || '';
                            return (
                              <React.Fragment key={trimmedKey}>
                                {idx > 0 && <span className="text-emerald-400 font-black text-xl">➔</span>}
                                <div className="bg-emerald-500 text-slate-950 px-4 py-2.5 rounded-[2px] font-mono font-black text-sm sm:text-base shadow-lg flex items-center gap-2">
                                  <span className="w-6 h-6 rounded-[2px] bg-slate-950 text-emerald-400 text-xs flex items-center justify-center">
                                    {idx + 1}
                                  </span>
                                  <span>[{trimmedKey}] {label}</span>
                                </div>
                              </React.Fragment>
                            );
                          })}
                        </div>
                        <div className="pt-2 text-xs font-mono text-white/60">
                          Tổng số câu trả lời ghi nhận: <strong className="text-emerald-400">{voteStats.total}</strong>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs font-mono font-bold text-[#F7CAC9] px-1">
                          <span>DANH SÁCH CÁC MỤC CẦN SẮP XẾP TRÌNH TỰ:</span>
                          <span className="bg-white/10 px-3 py-1 rounded-[2px] text-white border border-white/10">Đã nhận: {voteStats.total} phản hồi</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {Object.entries(gameState.options || {}).map(([key, label]) => (
                            <div key={key} className="p-4 fluent-box-nested rounded-[2px] flex items-center gap-3">
                              <span className="w-8 h-8 rounded-[2px] bg-[#F7CAC9] text-[#0D0420] font-mono font-black text-sm flex items-center justify-center shrink-0 shadow">
                                {key}
                              </span>
                              <span className="text-sm sm:text-base font-semibold text-white leading-tight">{label}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="h-full flex flex-col justify-between flex-1 min-h-0">
                    {/* Clean Inline Header for Multiple Choice Status */}
                    <div className="flex items-center justify-between mb-2 px-1 pb-1.5 border-b border-white/10 shrink-0">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.15em] text-[#F7CAC9]/85 font-semibold">
                        <LayoutGrid className="w-3.5 h-3.5" />
                        <span>Phương án lựa chọn</span>
                      </span>
                      <span className="text-xs font-mono text-white/65 tabular-nums">
                        Đã nộp: <strong className="text-white font-bold">{voteStats.total}/{activeCount}</strong>
                      </span>
                    </div>

                    <div className={`grid grid-cols-1 sm:grid-cols-2 ${(!hasLongOptions && isLongQuestion) ? 'lg:grid-cols-4' : ''} gap-2.5 sm:gap-3 md:gap-3.5 h-full flex-1 min-h-0 auto-rows-fr`}>
                      {Object.entries(gameState.options || {}).map(([key, label]) => {
                        const count = voteStats.counts[key] || 0;
                        const percent = voteStats.total > 0 ? Math.round((count / voteStats.total) * 100) : 0;
                        const isCorrect = gameState.status === 'REVEAL' && key.toUpperCase() === (gameState.correct_key || '').toUpperCase();
                        const isEliminated = (gameState.eliminated_options || []).includes(key);

                        return (
                          <div
                            key={key}
                            className={`p-3.5 sm:p-4 md:p-5 rounded-[2px] border transition-all relative overflow-hidden flex flex-col justify-between h-full flex-1 min-h-[90px] sm:min-h-0 ${
                              isEliminated
                                ? 'fluent-box-nested border-rose-500/30 opacity-45'
                                : isCorrect
                                ? 'fluent-box-nested border-emerald-500/60 ring-1 ring-emerald-500/40 shadow-emerald-500/20 shadow-lg'
                                : 'fluent-box border-white/10'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-2 relative z-10">
                              <div className="flex items-center gap-3 sm:gap-3.5 min-w-0 flex-1">
                                <div
                                  className={`w-9 h-9 sm:w-10 sm:h-10 md:w-11 md:h-11 shrink-0 rounded-[2px] font-mono font-bold text-base sm:text-lg md:text-xl flex items-center justify-center shadow-md transition-colors ${
                                    isEliminated
                                      ? 'bg-rose-900/60 text-rose-300 border border-rose-500/40 line-through'
                                      : isCorrect
                                      ? 'bg-emerald-500 text-black'
                                      : 'fluent-option-badge text-[#F5EFF9]'
                                  }`}
                                >
                                  {key}
                                </div>
                                <div className="min-w-0 flex-1">
                                  {gameState.option_images?.[key] && (
                                    <img src={gameState.option_images[key]} alt={`Option ${key}`} className="w-full max-h-40 object-cover rounded-[2px] shadow-md border border-white/10 mb-2" />
                                  )}
                                  <span className={`stage-fluid-option font-bold tracking-tight block ${
                                    String(label || '').length > 65
                                      ? 'text-xs sm:text-sm md:text-base'
                                      : String(label || '').length > 35
                                      ? 'text-sm sm:text-base md:text-lg'
                                      : 'text-base sm:text-lg md:text-xl xl:text-2xl'
                                  } ${isEliminated ? 'line-through text-white/50' : 'text-white'}`}>
                                    {label}
                                  </span>
                                  {isEliminated && (
                                    <span className="mt-1 inline-flex items-center gap-1 text-[9px] font-mono text-rose-400 bg-white/10 px-1.5 py-0.5 rounded-[2px] border border-rose-500/30 font-bold uppercase">
                                      <XCircle className="w-3 h-3" /> Đã loại trừ
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Vote Count & Percent */}
                              {(gameState.status === 'REVEAL' || showHeatmap) && (
                                <div className="text-right font-mono ml-2 shrink-0">
                                  <span className={`text-base sm:text-lg font-bold ${showHeatmap && gameState.status !== 'REVEAL' ? 'text-rose-300 font-black' : 'text-white'}`}>
                                    {percent}%
                                  </span>
                                  <span className="text-[9px] text-white/40 block">({count} phiếu)</span>
                                </div>
                              )}
                            </div>

                            {/* Progress Bar (Visible on REVEAL or HEATMAP) */}
                            {(gameState.status === 'REVEAL' || showHeatmap) && (
                              <div className="w-full h-2 bg-black/50 rounded-[2px] overflow-hidden p-0.5 border border-white/5 mt-2 relative z-10 shrink-0">
                                <div
                                  className={`h-full rounded-[1px] transition-all duration-500 ${
                                    isCorrect
                                      ? 'bg-emerald-400 shadow-md shadow-emerald-400/50'
                                      : isEliminated
                                      ? 'bg-rose-600'
                                      : showHeatmap && gameState.status !== 'REVEAL'
                                      ? percent > 70
                                        ? 'bg-gradient-to-r from-orange-500 to-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.5)] animate-pulse'
                                        : percent > 40
                                        ? 'bg-amber-400'
                                        : percent > 15
                                        ? 'bg-emerald-400/80'
                                        : 'bg-blue-400/80'
                                      : 'bg-[#E39A96]'
                                  }`}
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                            )}

                            {/* Subtle Ambient Heatmap Background Tint when Heatmap is active */}
                            {showHeatmap && gameState.status !== 'REVEAL' && percent > 0 && (
                              <div
                                className="absolute inset-0 bg-rose-500/10 pointer-events-none transition-opacity duration-500"
                                style={{ opacity: Math.min(0.35, percent / 100) }}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

            </div>

            {/* Explanation on Reveal */}
            {gameState.status === 'REVEAL' && gameState.explanation && (
              <div className="fluent-box rounded-[2px] p-4 sm:p-5 shadow-xl animate-fadeIn mt-2.5">
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#F7CAC9] mb-1 font-mono flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#F7CAC9]" /> Bóc tách Bẫy Tâm Lý & Căn Cứ Học Thuật:
                </div>
                <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                  {gameState.explanation}
                </p>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Realtime Audience Cheer & Intensity Meter */}
      {(gameState.projector_show_cheer_meter !== false && showCheerMeter && activeProjectorMode !== 'LEADERBOARD' && !isLeaderboardVisible) && (
        <div className={`relative z-20 w-full ${stageWidthClass} mx-auto my-2 animate-fadeIn`}>
          <ProjectorCheerMeter
            theme={gameState.projectorTheme}
            isProjector={true}
            expanded={gameState.projector_cheer_expanded}
          />
        </div>
      )}

      {/* Real-time Audience Shout Marquee Ticker */}
      {(gameState.projector_show_shout_marquee !== false && showShoutMarquee && activeProjectorMode !== 'LEADERBOARD' && !isLeaderboardVisible) && (
        <div className={`relative z-20 w-full ${stageWidthClass} mx-auto my-1.5 animate-fadeIn`}>
          <AudienceShoutMarquee variant="projector" className="rounded-[2px]" />
        </div>
      )}

      {/* Stage Footer (Quiet Minimal Watermark — Hidden in WIDESCREEN mode) */}
      {layoutMode !== 'WIDESCREEN' && (
        <footer className={`relative z-10 w-full ${stageWidthClass} mx-auto flex items-center justify-between gap-3 border-t border-white/10 pt-2 text-[10px] text-white/35 font-mono whitespace-nowrap overflow-hidden shrink-0`}>
          <span className="tracking-wider uppercase truncate">
            BEYOND THE INTERNET 2027 · {gameState.event_schedule?.match_name || gameState.round_name}
          </span>
          <span className="hidden sm:inline text-white/30">MÀN CHIẾU SÂN KHẤU</span>
        </footer>
      )}

      {/* MODAL: Audience QR Code Display (Sync with Admin Portal) */}
      {gameState.show_qr && (
        <div className="fluent-dialog-overlay animate-fadeIn">
          <div className="max-w-md w-full bg-[#190839]/88 backdrop-blur-[24px] saturate-150 border border-blue-500/35 rounded-[4px] p-8 text-center text-[#e5e5e5] shadow-2xl relative overflow-hidden">
            <div className="w-14 h-14 bg-blue-500/15 rounded-[3px] flex items-center justify-center text-blue-300 mx-auto mb-4 border border-blue-500/25">
              <QrCode className="w-7 h-7" />
            </div>

            <h3 className="text-2xl font-black text-white uppercase tracking-wider mb-2">MÃ QR KHÁN GIẢ</h3>
            <p className="text-sm text-white/55 mb-6">
              Quét mã bằng camera điện thoại để vào màn hình tương tác và tham gia bình chọn trực tiếp!
            </p>

            <div className={`p-5 rounded-[3px] inline-block shadow-2xl border-2 border-blue-500/25 mb-3 animate-qr-entrance ${
              gameState.qr_transparent_bg
                ? 'bg-[linear-gradient(45deg,#242424_25%,transparent_25%),linear-gradient(-45deg,#242424_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#242424_75%)] bg-[size:16px_16px] bg-[#141414] ring-1 ring-emerald-400/40'
                : 'bg-white'
            }`}>
              <CrossFadeQrCode
                dataUrl={qrDataUrl}
                alt="QR Code Khán Giả"
                sizeClass=""
                style={{
                  width: `${gameState.qr_code_size || 280}px`,
                  height: `${gameState.qr_code_size || 280}px`,
                  maxWidth: '75vw',
                  maxHeight: '45vh'
                }}
                loadingFallback={
                  <div 
                    className="fluent-box-nested rounded-[2px] mx-auto flex items-center justify-center text-xs text-white/40"
                    style={{
                      width: `${gameState.qr_code_size || 280}px`,
                      height: `${gameState.qr_code_size || 280}px`
                    }}
                  >
                    Đang tạo QR...
                  </div>
                }
              />
            </div>

            {/* Custom Short Caption below the QR Code on Projector */}
            {gameState.qr_custom_caption && (
              <div 
                id="projector-qr-caption"
                className="mb-4 px-4 py-2 rounded-[3px] bg-blue-950/80 border border-blue-400/40 text-sky-200 font-mono font-bold text-sm sm:text-base tracking-wide text-center inline-flex items-center gap-2 max-w-full break-words"
              >
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="truncate">{gameState.qr_custom_caption}</span>
              </div>
            )}

            {/* Direct URL Bar & Copy Button */}
            {audienceJoinUrl && (
              <div className="mb-4 space-y-2">
                <div className="fluent-box-nested border border-white/10 rounded-[2px] p-2 flex items-center justify-between gap-2 text-left">
                  <span className="text-xs font-mono text-sky-300 truncate select-all px-1">
                    {audienceJoinUrl}
                  </span>
                  <button
                    id="btn-projector-copy-qr-url"
                    type="button"
                    onClick={handleCopyAudienceUrl}
                    className={`px-3 py-1.5 rounded-[2px] text-xs font-mono font-bold flex items-center gap-1.5 shrink-0 transition cursor-pointer ${
                      isCopiedUrl
                        ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/30'
                        : 'bg-white/10 hover:bg-white/20 text-white border border-white/15'
                    }`}
                    title="Sao chép link tham gia vào bộ nhớ tạm"
                  >
                    {isCopiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{isCopiedUrl ? 'Đã chép!' : 'Sao chép link'}</span>
                  </button>
                </div>

                {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                  <button
                    id="btn-projector-native-share-qr"
                    type="button"
                    onClick={handleNativeShareAudienceUrl}
                    className="w-full py-2 px-3 bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-bold text-xs uppercase tracking-wider rounded-[2px] transition shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Chia sẻ link qua ứng dụng</span>
                  </button>
                )}
              </div>
            )}

            <div className="text-[10px] font-mono text-white/30 uppercase tracking-widest mt-4">
              BEYOND THE INTERNET 2027 • HỆ THỐNG ĐỒNG BỘ THỜI GIAN THỰC
            </div>
          </div>
        </div>
      )}

      {gameState.projector_dimmed && !isVirtual && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-[24px] saturate-150 z-[9999] pointer-events-none transition-opacity duration-1000 animate-fadeIn" />
      )}

      {/* Realtime Featured Audience Q&A Overlay */}
      {!isVirtual && gameState.featured_qa_question && (
        <React.Suspense fallback={null}>
          <ProjectorQAOverlay 
            question={gameState.featured_qa_question} 
            theme={gameState.projectorTheme} 
          />
        </React.Suspense>
      )}

      {/* Live Broadcast Announcer Overlay */}
      {!isVirtual && (
        <AnnouncerOverlay overlay={gameState.announcer_overlay} mode="projector" />
      )}
      </div>

      {/* Toast Notification for Scale / Stage Changes */}
      {scaleToast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[9999] pointer-events-none animate-fadeIn">
          <div className="px-4 py-2 rounded-[3px] bg-[#140628]/90 border border-purple-500/50 shadow-2xl backdrop-blur-[24px] saturate-150 text-white font-mono text-xs sm:text-sm font-bold flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-purple-300" />
            <span>{scaleToast.text}</span>
          </div>
        </div>
      )}

      {/* Floating Operator Toolbar */}
      {!isVirtual && (
        <ProjectorOperatorToolbar
          isVisible={isControlsVisible}
          isPinned={isControlsPinned}
          isMouseActive={isMouseActive}
          viewportDim={viewportDim}
          localScale={localScale}
          layoutMode={layoutMode}
          overscanMargin={overscanMargin}
          isFullscreen={isFullscreen}
          onTogglePin={() => setIsControlsPinned(prev => !prev)}
          onHide={() => {
            setIsControlsVisible(false);
            setIsControlsPinned(false);
          }}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onSetScale={handleSetScale}
          onResetZoom={handleResetZoom}
          onSetLayoutMode={handleSetLayoutMode}
          onCycleOverscan={handleCycleOverscan}
          onToggleFullscreen={handleToggleFullscreen}
          onSyncToCloud={handleSyncScaleToCloud}
        />
      )}
    </div>
  );
});
