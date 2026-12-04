import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { GameState, UserInfo, PingInfo, AdminUser, TECHNICAL_ROLES } from '../types';
import {
  Users,
  ShieldCheck,
  Volume2,
  VolumeX,
  Database,
  Menu,
  X,
  LogOut,
  QrCode,
  Eye,
  Maximize,
  Minimize,
  Activity,
  Globe,
  Sliders,
  Zap,
  Cookie,
  WifiOff,
  Cloud,
  MoreHorizontal,
} from 'lucide-react';
import { soundFx } from '../services/audioEffects';
import { vibrateTap, vibrateSelection } from '../utils/hapticUtils';
import { syncService } from '../services/syncService';
import { BatteryIndicator } from './BatteryIndicator';
import { AggregateBatteryIndicator } from './AggregateBatteryIndicator';
import { useLanguage } from '../hooks/useLanguage';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { useBatterySaver } from '../utils/batterySaverUtils';
import { useOfflineSyncState } from '../utils/offlineModeUtils';
import { BrandLogo } from './BrandLogo';
import { getUnifiedStageStatus } from '../utils/statusPresentation';

import type { SystemPreferencesTab } from './SystemPreferencesHubModal';

const SystemPreferencesHubModal = lazyWithRetry(
  () =>
    import('./SystemPreferencesHubModal').then((m) => ({
      default: m.SystemPreferencesHubModal,
    })),
  'SystemPreferencesHubModal'
);

interface NavbarProps {
  currentView: 'landing' | 'client_landing' | 'audience' | 'admin' | 'projector' | 'policy';
  onViewChange: (view: 'landing' | 'client_landing' | 'audience' | 'admin' | 'projector' | 'policy') => void;
  gameState: GameState;
  activeCount?: number;
  user: UserInfo | null;
  adminUser?: AdminUser | null;
  isAdminAuthenticated?: boolean;
  isOnboardingOpen?: boolean;
  onOpenProfile: () => void;
  onLogout?: () => void;
  onOpenFirebaseConfig: () => void;
  isFirebaseConnected: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAdminLogout?: () => void;
  onOpenQrCode?: () => void;
  onOpenInstallModal?: () => void;
}

export const Navbar: React.FC<NavbarProps> = React.memo(({
  currentView,
  onViewChange,
  gameState,
  activeCount: propActiveCount,
  user,
  adminUser,
  isAdminAuthenticated = false,
  isOnboardingOpen = false,
  onOpenProfile,
  onLogout,
  onOpenFirebaseConfig,
  isFirebaseConnected,
  soundEnabled,
  onToggleSound: _onToggleSound,
  onAdminLogout,
  onOpenQrCode,
}) => {
  const { localLanguage, toggleLanguage } = useLanguage();
  const effectiveLanguage: 'vi' | 'en' =
    currentView === 'admin' ? 'vi' : localLanguage === 'en' ? 'en' : 'vi';
  const isEn = effectiveLanguage === 'en';
  const isLanding = currentView === 'landing' || currentView === 'client_landing';

  const isLoginScreen =
    isLanding ||
    (currentView === 'admin' && !isAdminAuthenticated) ||
    (currentView === 'projector' && !isAdminAuthenticated) ||
    (currentView === 'audience' && (!user || isOnboardingOpen));

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isAudioSettingsOpen, setIsAudioSettingsOpen] = useState(false);
  const [isBatterySaverModalOpen, setIsBatterySaverModalOpen] = useState(false);
  const [isOfflineModalOpen, setIsOfflineModalOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const offlineSyncState = useOfflineSyncState();

  const { isBatterySaver, batteryLevel } = useBatterySaver();
  const [isCharging, setIsCharging] = useState(false);

  useEffect(() => {
    let isMounted = true;
    if (typeof navigator !== 'undefined' && 'getBattery' in navigator) {
      (navigator as any)
        .getBattery()
        .then((bm: any) => {
          if (!isMounted) return;
          setIsCharging(bm.charging);
          const handleChargingChange = () => {
            if (isMounted) setIsCharging(bm.charging);
          };
          bm.addEventListener('chargingchange', handleChargingChange);
        })
        .catch(() => {});
    }
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isMoreMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setIsMoreMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMoreMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isMoreMenuOpen]);

  const getEnergyBadge = () => {
    const pct = batteryLevel !== null ? Math.round(batteryLevel * 100) : null;

    if (isBatterySaver) {
      return {
        pct,
        color: 'green',
        textClass: 'text-emerald-300',
        label: isEn ? 'Eco' : 'Tiết kiệm',
        fullText: isEn ? 'Energy Mode: Eco Active' : 'Chế độ năng lượng: Tiết kiệm pin',
      };
    }

    if (isCharging) {
      return {
        pct,
        color: 'green',
        textClass: 'text-emerald-300',
        label: isEn ? 'Charging' : 'Đang sạc',
        fullText: isEn ? 'Energy Mode: Charging' : 'Chế độ năng lượng: Đang sạc',
      };
    }

    if (pct !== null && pct <= 15) {
      return {
        pct,
        color: 'red',
        textClass: 'text-rose-300',
        label: isEn ? 'Low' : 'Pin yếu',
        fullText: isEn ? 'Energy Mode: Critical Low' : 'Chế độ năng lượng: Pin yếu',
      };
    }

    if (pct !== null && pct <= 30) {
      return {
        pct,
        color: 'orange',
        textClass: 'text-amber-300',
        label: isEn ? 'Medium' : 'Trung bình',
        fullText: isEn ? 'Energy Mode: Medium' : 'Chế độ năng lượng: Trung bình',
      };
    }

    return {
      pct,
      color: 'green',
      textClass: 'text-emerald-300',
      label: isEn ? 'Optimal' : 'Tối ưu',
      fullText: isEn ? 'Energy Mode: Optimal' : 'Chế độ năng lượng: Tối ưu',
    };
  };

  const energyBadge = getEnergyBadge();

  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => {
    if (typeof document !== 'undefined') {
      return !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );
    }
    return false;
  });

  useEffect(() => {
    const handleFullscreenChange = () => {
      const isFull = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );
      setIsFullscreen(isFull);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, []);

  const handleToggleFullscreen = async () => {
    vibrateSelection();
    soundFx.playClick();
    try {
      if (!isFullscreen) {
        const elem = document.documentElement;
        if (elem.requestFullscreen) await elem.requestFullscreen();
        else if ((elem as any).webkitRequestFullscreen) await (elem as any).webkitRequestFullscreen();
        else if ((elem as any).mozRequestFullScreen) await (elem as any).mozRequestFullScreen();
        else if ((elem as any).msRequestFullscreen) await (elem as any).msRequestFullscreen();
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if ((document as any).webkitExitFullscreen) await (document as any).webkitExitFullscreen();
        else if ((document as any).mozCancelFullScreen) await (document as any).mozCancelFullScreen();
        else if ((document as any).msExitFullscreen) await (document as any).msExitFullscreen();
      }
    } catch (err) {
      console.warn('Fullscreen request could not be completed:', err);
    }
  };

  const [pingInfo, setPingInfo] = useState<PingInfo>(() => syncService.getPingInfo());
  const [isMeasuringPing, setIsMeasuringPing] = useState(false);
  const [liveActiveCount, setLiveActiveCount] = useState<number>(1);

  useEffect(() => {
    const unsubscribe = syncService.subscribeToPing((info) => {
      setPingInfo(info);
      setIsMeasuringPing(false);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (isLoginScreen || propActiveCount !== undefined) return;
    return syncService.subscribeToPresence((count) => {
      setLiveActiveCount(count);
    });
  }, [isLoginScreen, propActiveCount]);

  const activeCount = propActiveCount ?? liveActiveCount;

  const handleManualPing = async () => {
    vibrateTap();
    soundFx.playClick();
    setIsMeasuringPing(true);
    await syncService.measurePing();
    setIsMeasuringPing(false);
  };

  const getPingBadgeStyle = () => {
    if (pingInfo.quality === 'offline' || pingInfo.latencyMs === null) {
      if (offlineSyncState.isOfflineMode) {
        return {
          dot: 'bg-amber-400',
          text: 'text-amber-300',
          label: isEn ? 'Local Backup' : 'Lưu cục bộ',
          description: isEn ? 'Network lost — saving locally' : 'Mất mạng — đang lưu cục bộ',
        };
      }
      return {
        dot: 'bg-zinc-500',
        text: 'text-zinc-400',
        label: 'Offline',
        description: isEn ? 'Realtime Disconnected' : 'Mất kết nối máy chủ',
      };
    }
    if (pingInfo.quality === 'excellent') {
      return {
        dot: 'bg-emerald-400',
        text: 'text-emerald-300',
        label: `${pingInfo.latencyMs}ms`,
        description: isEn ? 'Ultra-low latency (< 100ms)' : 'Độ trễ rất tốt (< 100ms)',
      };
    }
    if (pingInfo.quality === 'good') {
      return {
        dot: 'bg-sky-400',
        text: 'text-sky-300',
        label: `${pingInfo.latencyMs}ms`,
        description: isEn ? 'Stable latency (< 250ms)' : 'Độ trễ ổn định (< 250ms)',
      };
    }
    if (pingInfo.quality === 'fair') {
      return {
        dot: 'bg-amber-400',
        text: 'text-amber-300',
        label: `${pingInfo.latencyMs}ms`,
        description: isEn ? 'Moderate latency (< 500ms)' : 'Độ trễ trung bình (< 500ms)',
      };
    }
    return {
      dot: 'bg-rose-400',
      text: 'text-rose-300',
      label: `${pingInfo.latencyMs}ms`,
      description: isEn ? 'High latency (> 500ms)' : 'Độ trễ cao (> 500ms)',
    };
  };

  const stageStatus = getUnifiedStageStatus({
    status: gameState.status,
    eventSchedule: gameState.event_schedule,
    panicMode: gameState.panic_mode,
    language: effectiveLanguage,
  });

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        vibrateTap();
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isMobileMenuOpen]);

  const pingBadge = getPingBadgeStyle();
  const hasUtilityAttention =
    offlineSyncState.pendingCount > 0 || (offlineSyncState.isOfflineMode && !isFirebaseConnected);

  return (
    <header
      id="app-navbar"
      className="sticky top-0 z-50 w-full px-2 sm:px-4 pt-1.5 pb-1 select-none transition-all"
    >
      <div className="max-w-[1440px] mx-auto px-2.5 sm:px-4 h-13 sm:h-14 rounded-[4px] fluent-navbar-floating flex items-center justify-between gap-2 sm:gap-3">
        {/* Zone 1: Brand + Unboxed Unified Stage Status */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onViewChange('landing');
            }}
            aria-label={isEn ? 'Back to Beyond The Internet 2027 Home' : 'Về trang chủ Beyond The Internet 2027'}
            className="flex items-center cursor-pointer shrink-0 rounded-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9] hover:opacity-95 transition"
            title={isEn ? 'BTI 2027 Home' : 'Trang chủ BTI 2027'}
          >
            <BrandLogo variant="square" size="sm" />
          </button>

          {!isLoginScreen && (
            <>
              <span className="hidden md:inline text-white/30" aria-hidden="true">·</span>
              <div
                className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] bg-white/[0.05] border border-white/10 font-mono text-[11px] font-black uppercase tracking-wider whitespace-nowrap shadow-inner ${stageStatus.textColorClass}`}
              >
                <span className={`w-1.5 h-1.5 rounded-[2px] shrink-0 ${stageStatus.dotColorClass}`} />
                <span>{stageStatus.label}</span>
              </div>

              {/* Compact Mobile Inline Telemetry */}
              <button
                type="button"
                onClick={handleManualPing}
                disabled={isMeasuringPing}
                aria-label={isEn ? `Connection ${pingBadge.label}, ${activeCount} online` : `Kết nối ${pingBadge.label}, ${activeCount} trực tuyến`}
                className="md:hidden inline-flex items-center gap-1.5 px-2 py-1 min-h-[34px] rounded-[3px] bg-white/[0.06] border border-white/12 text-[10px] font-mono cursor-pointer active:scale-95 transition whitespace-nowrap shadow-sm hover:bg-white/[0.10]"
              >
                <span className={`w-1.5 h-1.5 rounded-[2px] shrink-0 ${pingBadge.dot}`} />
                <span className={`font-black tabular-nums ${pingBadge.text}`}>
                  {isMeasuringPing ? '...' : pingInfo.latencyMs !== null ? `${pingInfo.latencyMs}ms` : 'Off'}
                </span>
                <span className="text-white/30">·</span>
                <Users className="w-3.5 h-3.5 text-emerald-300 shrink-0 stroke-[2.25]" />
                <span className="font-black text-emerald-300 tabular-nums">{activeCount}</span>
              </button>
            </>
          )}
        </div>

        {/* Zone 2 & 3: Consolidated Telemetry + High-Frequency Utilities + Overflow + Identity */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Admin Quick Stage Actions */}
          {!isLoginScreen && currentView === 'admin' && (
            <div className="hidden sm:inline-flex items-center bg-white/[0.05] border border-white/12 rounded-[4px] shadow-inner divide-x divide-white/10 overflow-hidden">
              <button
                type="button"
                aria-label="Cấu hình đồng bộ Firebase"
                onClick={() => {
                  vibrateTap();
                  onOpenFirebaseConfig();
                }}
                data-tooltip={isFirebaseConnected ? 'Firebase Live: Đang đồng bộ thời gian thực' : 'Firebase Offline: Chế độ lưu trữ cục bộ'}
                data-tooltip-title="Đồng Bộ Dữ Liệu"
                data-tooltip-placement="bottom"
                data-tooltip-variant={isFirebaseConnected ? 'success' : 'warning'}
                className={`has-tooltip min-w-[38px] min-h-[38px] px-2.5 flex items-center justify-center gap-1.5 transition cursor-pointer hover:bg-white/10 ${
                  isFirebaseConnected
                    ? 'text-emerald-300'
                    : 'text-amber-300'
                }`}
              >
                <Database className="w-4 h-4 stroke-[2.25]" />
                <span
                  className={`w-1.5 h-1.5 rounded-[2px] ${
                    isFirebaseConnected ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]' : 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)]'
                  }`}
                />
              </button>

              {onOpenQrCode && (
                <button
                  type="button"
                  aria-label="Mã QR Khán Giả"
                  onClick={() => {
                    vibrateTap();
                    onOpenQrCode();
                  }}
                  data-tooltip="Bật/Tắt mã QR tham gia"
                  data-tooltip-title="Mã QR Khán Giả"
                  data-tooltip-hotkey="Q"
                  data-tooltip-placement="bottom"
                  className="has-tooltip min-w-[38px] min-h-[38px] px-2.5 text-sky-300 hover:text-white hover:bg-white/10 transition cursor-pointer flex items-center justify-center"
                >
                  <QrCode className="w-4 h-4 stroke-[2.25]" />
                </button>
              )}

              <button
                type="button"
                aria-label="Chuyển sang Màn Chiếu LED"
                onClick={() => {
                  vibrateTap();
                  onViewChange('projector');
                }}
                data-tooltip="Mở giao diện Màn Chiếu LED"
                data-tooltip-title="Màn Chiếu LED"
                data-tooltip-placement="bottom"
                data-tooltip-variant="accent"
                className="has-tooltip min-w-[38px] min-h-[38px] px-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 transition cursor-pointer flex items-center justify-center gap-1.5 text-[11px] font-mono font-black whitespace-nowrap shadow-sm"
              >
                <Eye className="w-4 h-4 stroke-[2.5]" />
                <span className="hidden lg:inline">LED</span>
              </button>

              <div className="pl-1 pr-1 flex items-center bg-black/20">
                <AggregateBatteryIndicator />
              </div>
            </div>
          )}

          {/* Unified Flat Telemetry Strip */}
          {!isLoginScreen && (
            <div className="hidden md:inline-flex items-center bg-white/[0.05] border border-white/12 rounded-[4px] text-[11px] font-mono shadow-inner divide-x divide-white/10 overflow-hidden">
              <button
                id="btn-ping-latency-indicator"
                type="button"
                onClick={handleManualPing}
                disabled={isMeasuringPing}
                data-tooltip={
                  pingInfo.latencyMs !== null
                    ? (isEn
                        ? `Realtime ping: ${pingInfo.latencyMs}ms (${pingBadge.description}). Click to re-check.`
                        : `Độ trễ máy chủ: ${pingInfo.latencyMs}ms (${pingBadge.description}). Bấm để đo lại.`)
                    : offlineSyncState.isOfflineMode
                    ? (isEn
                        ? 'Network offline — Offline Backup active. Click to retry.'
                        : 'Đang mất mạng — Dự phòng ngoại tuyến đang bật. Bấm để thử lại.')
                    : (isEn ? 'Realtime offline' : 'Mất kết nối máy chủ')
                }
                data-tooltip-title={isEn ? 'Ping Latency' : 'Độ Trễ Mạng'}
                data-tooltip-placement="bottom"
                className="has-tooltip min-h-[38px] px-2.5 flex items-center gap-1.5 text-white/90 hover:text-white hover:bg-white/10 cursor-pointer whitespace-nowrap transition"
              >
                <Activity className={`w-4 h-4 stroke-[2.25] ${isMeasuringPing ? 'animate-spin text-white' : pingBadge.text}`} />
                <span className={`font-black tabular-nums ${pingBadge.text}`}>
                  {isMeasuringPing ? '...' : pingInfo.latencyMs !== null ? `${pingInfo.latencyMs}ms` : 'Off'}
                </span>
              </button>

              <button
                type="button"
                id="btn-navbar-energy-mode"
                onClick={() => {
                  vibrateTap();
                  soundFx.playClick();
                  setIsBatterySaverModalOpen(true);
                }}
                data-tooltip={`${energyBadge.pct !== null ? `${isEn ? 'Battery' : 'Pin'}: ${energyBadge.pct}% · ` : ''}${energyBadge.fullText}`}
                data-tooltip-title={isEn ? 'Battery & Energy Mode' : 'Pin & Tiết Kiệm Năng Lượng'}
                data-tooltip-placement="bottom"
                data-tooltip-variant={energyBadge.color === 'red' ? 'danger' : energyBadge.color === 'orange' ? 'warning' : 'success'}
                className={`has-tooltip min-h-[38px] px-2.5 flex items-center gap-1.5 font-bold hover:bg-white/10 transition cursor-pointer whitespace-nowrap ${energyBadge.textClass}`}
              >
                <Zap className="w-3.5 h-3.5 fill-current shrink-0" />
                {energyBadge.pct !== null && (
                  <span className="tabular-nums font-black text-white">{energyBadge.pct}%</span>
                )}
                <span className="hidden xl:inline text-white/30 font-normal">·</span>
                <span className="hidden xl:inline text-[10px] font-bold uppercase">{energyBadge.label}</span>
              </button>

              <div
                data-tooltip={isEn ? 'Online arena participants' : 'Số người đang trực tuyến'}
                data-tooltip-title={isEn ? 'Online' : 'Trực Tuyến'}
                data-tooltip-placement="bottom"
                className="has-tooltip min-h-[38px] px-2.5 flex items-center gap-1.5 text-emerald-300 whitespace-nowrap bg-emerald-950/20"
              >
                <Users className="w-4 h-4 text-emerald-400 stroke-[2.25]" />
                <span className="font-black font-mono tabular-nums text-emerald-300">{activeCount}</span>
              </div>
            </div>
          )}

          {/* High-Frequency Controls + Overflow Menu */}
          <div className="inline-flex items-center bg-white/[0.05] border border-white/12 rounded-[4px] shadow-inner divide-x divide-white/10">
            {currentView !== 'admin' && (
              <button
                id="btn-toggle-language"
                type="button"
                onClick={() => {
                  vibrateTap();
                  soundFx.playClick();
                  toggleLanguage();
                }}
                data-tooltip={localLanguage !== 'vi' ? 'Chuyển sang Tiếng Việt' : 'Switch to English'}
                data-tooltip-title="Language / Ngôn Ngữ"
                data-tooltip-placement="bottom"
                className="has-tooltip min-w-[40px] min-h-[38px] px-2.5 rounded-l-[3px] text-white hover:text-white hover:bg-white/10 flex items-center justify-center gap-1.5 text-[11px] font-mono font-black cursor-pointer whitespace-nowrap transition"
              >
                <Globe className="w-4 h-4 text-sky-300 stroke-[2.25]" />
                <span className="tracking-wider">{localLanguage.toUpperCase()}</span>
              </button>
            )}

            <button
              id="btn-toggle-sound"
              type="button"
              onClick={() => {
                vibrateSelection();
                soundFx.playClick();
                setIsAudioSettingsOpen(true);
              }}
              aria-label={
                soundEnabled
                  ? (isEn ? 'Audio: ON — Open volume & voice settings' : 'Âm thanh: BẬT — Mở cài đặt âm lượng & giọng đọc')
                  : (isEn ? 'Audio: MUTED — Open volume & voice settings' : 'Âm thanh: TẮT — Mở cài đặt âm lượng & giọng đọc')
              }
              data-tooltip={
                soundEnabled
                  ? (isEn ? 'Audio ON · Click for Volume & Voice (M to mute)' : 'Âm thanh BẬT · Bấm chỉnh Âm lượng & Giọng đọc (Phím M)')
                  : (isEn ? 'Audio MUTED · Click for Volume & Voice (M to unmute)' : 'Âm thanh TẮT · Bấm chỉnh Âm lượng & Giọng đọc (Phím M)')
              }
              data-tooltip-title={isEn ? 'Audio Settings' : 'Cài Đặt Âm Thanh'}
              data-tooltip-hotkey="M"
              data-tooltip-placement="bottom"
              className={`has-tooltip min-w-[40px] min-h-[38px] px-2.5 transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                currentView === 'admin' ? 'rounded-l-[3px]' : ''
              } ${!hasUtilityAttention ? 'max-sm:rounded-r-[3px]' : ''} ${
                soundEnabled
                  ? 'text-[#F7CAC9] hover:bg-white/10'
                  : 'text-rose-300 bg-rose-950/40 hover:bg-rose-950/60'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#F7CAC9] stroke-[2.25] shrink-0" />
              ) : (
                <VolumeX className="w-4 h-4 text-rose-400 stroke-[2.25] shrink-0" />
              )}
              <span className="hidden lg:inline text-[10px] font-mono font-black uppercase">
                {soundEnabled ? (isEn ? 'ON' : 'BẬT') : (isEn ? 'MUTED' : 'TẮT')}
              </span>
              <Sliders className="hidden sm:inline w-3.5 h-3.5 text-white/70 shrink-0 stroke-[2]" />
            </button>

            {/* Offline Warning Pill when disconnected/pending on desktop, otherwise tucked in overflow */}
            {hasUtilityAttention && (
              <button
                id="btn-navbar-offline-mode"
                type="button"
                onClick={() => {
                  vibrateSelection();
                  soundFx.playClick();
                  setIsOfflineModalOpen(true);
                }}
                aria-label={isEn ? 'Offline Backup Status' : 'Trạng thái Ngoại tuyến'}
                className="hidden sm:flex min-h-[38px] px-2.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 items-center gap-1.5 text-[10px] font-mono font-black cursor-pointer whitespace-nowrap transition"
              >
                <WifiOff className="w-4 h-4 text-amber-300 stroke-[2.25] shrink-0" />
                {offlineSyncState.pendingCount > 0 && (
                  <span className="tabular-nums font-black text-amber-200">{offlineSyncState.pendingCount}</span>
                )}
              </button>
            )}

            {/* Desktop Overflow Menu (⋯) for secondary utilities */}
            <div ref={moreMenuRef} className="relative hidden sm:block">
              <button
                id="btn-navbar-more-menu"
                type="button"
                aria-expanded={isMoreMenuOpen}
                aria-haspopup="menu"
                aria-label={isEn ? 'More utilities and legal links' : 'Tiện ích bổ sung và pháp lý'}
                onClick={() => {
                  vibrateTap();
                  setIsMoreMenuOpen((prev) => !prev);
                }}
                className={`min-w-[38px] min-h-[38px] px-2.5 rounded-r-[3px] flex items-center justify-center transition cursor-pointer ${
                  isMoreMenuOpen ? 'bg-white/20 text-white' : 'text-white/85 hover:text-white hover:bg-white/10'
                }`}
              >
                <MoreHorizontal className="w-4 h-4 stroke-[2.25]" />
              </button>

              {isMoreMenuOpen && (
                <div
                  id="navbar-more-menu-popover"
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-64 rounded-[4px] bg-[#140827]/95 backdrop-blur-[24px] saturate-150 border border-white/15 shadow-2xl p-1.5 z-[120] space-y-1 text-xs animate-fadeIn"
                >
                  <button
                    id={!hasUtilityAttention ? 'btn-navbar-offline-mode' : undefined}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      vibrateSelection();
                      soundFx.playClick();
                      setIsOfflineModalOpen(true);
                      setIsMoreMenuOpen(false);
                    }}
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-[3px] hover:bg-white/10 flex items-center justify-between text-white font-medium cursor-pointer text-left transition"
                  >
                    <span className="flex items-center gap-2">
                      {offlineSyncState.isOfflineMode && !isFirebaseConnected ? (
                        <WifiOff className="w-4 h-4 text-amber-300 stroke-[2.25]" />
                      ) : (
                        <Cloud className={`w-4 h-4 stroke-[2.25] ${offlineSyncState.isOfflineMode ? 'text-emerald-300' : 'text-white/80'}`} />
                      )}
                      <span>{isEn ? 'Offline Backup Mode' : 'Chế Độ Ngoại Tuyến'}</span>
                    </span>
                    <span className="text-[10px] font-mono font-bold text-white/60">
                      {offlineSyncState.isOfflineMode ? (isEn ? 'ON' : 'BẬT') : (isEn ? 'OFF' : 'TẮT')}
                    </span>
                  </button>

                  <button
                    id="btn-toggle-fullscreen"
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      handleToggleFullscreen();
                      setIsMoreMenuOpen(false);
                    }}
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-[3px] hover:bg-white/10 flex items-center justify-between text-white font-medium cursor-pointer text-left transition"
                  >
                    <span className="flex items-center gap-2">
                      {isFullscreen ? (
                        <Minimize className="w-4 h-4 text-sky-300 stroke-[2.25]" />
                      ) : (
                        <Maximize className="w-4 h-4 text-white/80 stroke-[2.25]" />
                      )}
                      <span>{isEn ? (isFullscreen ? 'Exit Fullscreen' : 'Fullscreen') : (isFullscreen ? 'Thoát Toàn Màn Hình' : 'Toàn Màn Hình')}</span>
                    </span>
                    <span className="text-[10px] font-mono font-bold text-white/50">F11</span>
                  </button>

                  <div className="my-1 border-t border-white/10" />

                  <button
                    id="btn-navbar-policy"
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      vibrateTap();
                      soundFx.playClick();
                      onViewChange('policy');
                      setIsMoreMenuOpen(false);
                    }}
                    className={`w-full min-h-[38px] px-2.5 py-1.5 rounded-[3px] flex items-center justify-between cursor-pointer text-left transition ${
                      currentView === 'policy'
                        ? 'bg-[#F7CAC9]/15 text-[#F7CAC9]'
                        : 'hover:bg-white/10 text-white font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#F7CAC9] stroke-[2.25]" />
                      <span>{isEn ? 'Privacy Policy & Terms' : 'Chính Sách & Pháp Lý'}</span>
                    </span>
                  </button>

                  <button
                    id="btn-navbar-cookie"
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      vibrateTap();
                      soundFx.playClick();
                      window.dispatchEvent(new CustomEvent('bti-open-cookie-settings'));
                      setIsMoreMenuOpen(false);
                    }}
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-[3px] hover:bg-white/10 flex items-center justify-between text-white font-medium cursor-pointer text-left transition"
                  >
                    <span className="flex items-center gap-2">
                      <Cookie className="w-4 h-4 text-sky-300 stroke-[2.25]" />
                      <span>{isEn ? 'Cookie Settings (GDPR)' : 'Cài Đặt Cookie (GDPR)'}</span>
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Identity + Logout */}
          {!isLoginScreen &&
            (currentView === 'admin' ? (
              <div className="flex items-center bg-sky-950/40 border border-sky-400/35 rounded-[4px] shadow-inner divide-x divide-sky-400/20 overflow-hidden">
                <div
                  className="flex items-center gap-2 px-2.5 min-h-[38px] text-xs select-none"
                  title={`Ban Kỹ Thuật: ${adminUser ? adminUser.fullName : 'Admin'}`}
                >
                  <div className="w-5 h-5 rounded-[2px] bg-sky-500 text-slate-950 font-black flex items-center justify-center text-[10px]">
                    {(adminUser?.fullName || adminUser?.username || 'A').charAt(0).toUpperCase()}
                  </div>
                  <span className="hidden xl:inline font-mono font-bold text-sky-200 text-[10px] truncate max-w-[100px]">
                    {adminUser?.fullName || adminUser?.username || 'Ban Kỹ Thuật'}
                  </span>
                </div>

                {onAdminLogout && (
                  <button
                    type="button"
                    aria-label="Đăng xuất Admin"
                    onClick={() => {
                      vibrateTap();
                      soundFx.playClick();
                      onAdminLogout();
                    }}
                    data-tooltip="Đăng xuất Admin"
                    data-tooltip-title="Đăng Xuất"
                    data-tooltip-placement="bottom"
                    data-tooltip-variant="danger"
                    className="has-tooltip min-w-[38px] min-h-[38px] p-2 text-rose-300 hover:text-white hover:bg-rose-950/70 transition cursor-pointer flex items-center justify-center"
                  >
                    <LogOut className="w-4 h-4 stroke-[2.25]" />
                  </button>
                )}
              </div>
            ) : user ? (
              <div className="flex items-center bg-white/[0.05] border border-white/12 rounded-[4px] shadow-inner divide-x divide-white/10 overflow-hidden">
                <button
                  id="btn-user-profile"
                  type="button"
                  aria-label={isEn ? 'Audience profile' : 'Hồ sơ khán giả'}
                  onClick={() => {
                    vibrateTap();
                    soundFx.playClick();
                    onOpenProfile();
                  }}
                  data-tooltip={isEn ? 'View personal profile' : 'Xem thông tin cá nhân'}
                  data-tooltip-title={isEn ? 'Audience Profile' : 'Hồ Sơ Khán Giả'}
                  data-tooltip-placement="bottom"
                  className="has-tooltip min-h-[38px] flex items-center gap-2 px-2.5 text-xs transition cursor-pointer hover:bg-white/10"
                >
                  <div className="w-5 h-5 rounded-[2px] bg-[#F7CAC9] text-slate-950 font-black flex items-center justify-center text-[10px]">
                    {user.name.slice(0, 1).toUpperCase()}
                  </div>
                  <span className="hidden xl:inline font-mono font-bold text-white text-[10px] truncate max-w-[100px]">
                    {user.name}
                  </span>
                </button>

                {onLogout && (
                  <button
                    type="button"
                    aria-label={isEn ? 'Sign out' : 'Đăng xuất tài khoản'}
                    onClick={() => {
                      vibrateTap();
                      soundFx.playClick();
                      onLogout();
                    }}
                    data-tooltip={isEn ? 'Sign out' : 'Đăng xuất'}
                    data-tooltip-title={isEn ? 'Sign Out' : 'Đăng Xuất'}
                    data-tooltip-placement="bottom"
                    data-tooltip-variant="danger"
                    className="has-tooltip min-w-[38px] min-h-[38px] p-2 text-rose-300 hover:text-white hover:bg-rose-950/70 transition cursor-pointer flex items-center justify-center"
                  >
                    <LogOut className="w-4 h-4 stroke-[2.25]" />
                  </button>
                )}
              </div>
            ) : null)}

          {/* Mobile Menu Toggle Button */}
          <button
            id="btn-navbar-mobile-menu"
            type="button"
            aria-expanded={isMobileMenuOpen}
            onClick={() => {
              vibrateTap();
              setIsMobileMenuOpen((prev) => !prev);
            }}
            className="md:hidden min-w-[40px] min-h-[40px] p-2 rounded-[4px] bg-white/[0.06] border border-white/12 text-white hover:bg-white/[0.12] flex items-center justify-center shrink-0 transition cursor-pointer"
            aria-label={isEn ? 'Toggle mobile menu' : 'Mở menu điều khiển'}
          >
            {isMobileMenuOpen ? <X className="w-4 h-4 stroke-[2.25]" /> : <Menu className="w-4 h-4 stroke-[2.25]" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Sheet */}
      {typeof document !== 'undefined' &&
        !!document.body &&
        isMobileMenuOpen &&
        createPortal(
          <div className="fixed inset-0 z-[120] md:hidden flex flex-col justify-start pointer-events-auto">
            <div
              className="fixed inset-0 bg-[#0D0420]/75 backdrop-blur-[24px] animate-fadeIn cursor-pointer"
              onClick={() => {
                vibrateTap();
                setIsMobileMenuOpen(false);
              }}
              aria-hidden="true"
            />

            <div className="relative z-10 mx-auto w-full max-w-lg mt-[calc(3.5rem+env(safe-area-inset-top,0px))] max-h-[calc(100dvh-4.5rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] overflow-y-auto rounded-[4px] bg-[#0D0420]/95 backdrop-blur-[24px] saturate-150 border border-white/15 p-4 space-y-3 shadow-2xl animate-slideUpFade">
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <BrandLogo variant="square" size="sm" />
                  <span className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                    {isEn ? 'Controls' : 'Điều Khiển'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    setIsMobileMenuOpen(false);
                  }}
                  className="min-w-[40px] min-h-[40px] p-2 rounded-[3px] bg-white/10 text-white/80 hover:text-white flex items-center justify-center cursor-pointer transition"
                  aria-label={isEn ? 'Close menu' : 'Đóng menu'}
                >
                  <X className="w-4 h-4 stroke-[2.25]" />
                </button>
              </div>

              {isLoginScreen ? (
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      vibrateSelection();
                      soundFx.playClick();
                      setIsAudioSettingsOpen(true);
                      setIsMobileMenuOpen(false);
                    }}
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-[3px] border border-white/10 bg-white/5 hover:bg-white/10 transition flex items-center justify-between text-xs font-mono cursor-pointer text-white"
                  >
                    <span className="flex items-center gap-2">
                      {soundEnabled ? <Volume2 className="w-4 h-4 text-[#F7CAC9] stroke-[2.25]" /> : <VolumeX className="w-4 h-4 text-rose-400 stroke-[2.25]" />}
                      <span>{isEn ? 'Audio & Voice Settings' : 'Âm Thanh & Giọng Đọc'}</span>
                    </span>
                    <span className={`font-bold text-[10px] uppercase ${soundEnabled ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {soundEnabled ? (isEn ? 'ON' : 'BẬT') : (isEn ? 'MUTED' : 'TẮT')}
                    </span>
                  </button>

                  <button
                    id="btn-mobile-offline-mode"
                    type="button"
                    onClick={() => {
                      vibrateSelection();
                      soundFx.playClick();
                      setIsOfflineModalOpen(true);
                      setIsMobileMenuOpen(false);
                    }}
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-[3px] border border-white/10 bg-white/5 hover:bg-white/10 transition flex items-center justify-between text-xs font-mono cursor-pointer text-white"
                  >
                    <span className="flex items-center gap-2">
                      {offlineSyncState.isOfflineMode && !isFirebaseConnected ? (
                        <WifiOff className="w-4 h-4 text-amber-300 stroke-[2.25]" />
                      ) : (
                        <Cloud className={`w-4 h-4 stroke-[2.25] ${offlineSyncState.isOfflineMode ? 'text-emerald-300' : 'text-white/80'}`} />
                      )}
                      <span>{isEn ? 'Offline Mode (Backup)' : 'Chế Độ Ngoại Tuyến'}</span>
                    </span>
                    <span className="text-[10px] font-bold text-white/60 uppercase">
                      {offlineSyncState.isOfflineMode ? (isEn ? 'ON' : 'BẬT') : (isEn ? 'OFF' : 'TẮT')}
                    </span>
                  </button>

                  {currentView !== 'admin' && (
                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        soundFx.playClick();
                        toggleLanguage();
                      }}
                      className="w-full min-h-[44px] px-3 py-2.5 bg-white/5 hover:bg-white/10 text-white border border-white/10 rounded-[3px] flex items-center justify-between text-xs font-mono cursor-pointer transition"
                    >
                      <span className="flex items-center gap-2">
                        <Globe className="w-4 h-4 text-sky-300 stroke-[2.25]" />
                        <span>{isEn ? 'Language' : 'Ngôn Ngữ'}</span>
                      </span>
                      <span className="font-bold text-sky-300">{localLanguage.toUpperCase()}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      handleToggleFullscreen();
                      setIsMobileMenuOpen(false);
                    }}
                    className="w-full min-h-[44px] px-3 py-2.5 bg-white/5 hover:bg-white/10 text-white border border-white/10 rounded-[3px] flex items-center justify-between text-xs font-mono cursor-pointer transition"
                  >
                    <span className="flex items-center gap-2">
                      {isFullscreen ? <Minimize className="w-4 h-4 text-sky-300 stroke-[2.25]" /> : <Maximize className="w-4 h-4 text-white/80 stroke-[2.25]" />}
                      <span>{isEn ? (isFullscreen ? 'Exit Fullscreen' : 'Fullscreen') : (isFullscreen ? 'Thoát Toàn Màn Hình' : 'Toàn Màn Hình')}</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      soundFx.playClick();
                      onViewChange('policy');
                      setIsMobileMenuOpen(false);
                    }}
                    className="w-full min-h-[44px] px-3 py-2.5 bg-white/5 hover:bg-white/10 text-[#F7CAC9] border border-white/10 rounded-[3px] flex items-center justify-between text-xs font-mono cursor-pointer transition"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#F7CAC9] stroke-[2.25]" />
                      <span>{isEn ? 'Privacy Policy & Terms' : 'Chính Sách & Điều Lệ'}</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      soundFx.playClick();
                      window.dispatchEvent(new CustomEvent('bti-open-cookie-settings'));
                      setIsMobileMenuOpen(false);
                    }}
                    className="w-full min-h-[44px] px-3 py-2.5 bg-white/5 hover:bg-white/10 text-white/90 border border-white/10 rounded-[3px] flex items-center justify-between text-xs font-mono cursor-pointer transition"
                  >
                    <span className="flex items-center gap-2">
                      <Cookie className="w-4 h-4 text-sky-300 stroke-[2.25]" />
                      <span>{isEn ? 'EU Cookie Preferences' : 'Cài Đặt Cookie (GDPR)'}</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      soundFx.playClick();
                      onViewChange('landing');
                      setIsMobileMenuOpen(false);
                    }}
                    className="w-full min-h-[44px] px-3 py-2.5 bg-white/5 hover:bg-white/10 text-white/90 border border-white/10 rounded-[3px] flex items-center justify-center gap-2 text-xs font-mono mt-2 cursor-pointer transition"
                  >
                    <span>{isEn ? 'Back to Home' : 'Quay Về Trang Chủ BTI'}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {currentView === 'admin' ? (
                    <div className="p-3 bg-sky-950/40 border border-sky-400/35 rounded-[3px] flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-[2px] bg-sky-500 text-slate-950 flex items-center justify-center text-xs font-bold font-mono">
                          {(adminUser?.fullName || adminUser?.username || 'A').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-sky-300 font-mono">
                            {adminUser?.fullName || adminUser?.username || 'Ban Kỹ Thuật'}
                          </div>
                          <div className="text-[9px] text-white/60 font-mono uppercase tracking-wider">
                            {adminUser && adminUser.technicalRole ? (TECHNICAL_ROLES[adminUser.technicalRole]?.label || 'Kỹ Thuật Viên') : 'Quản Trị Viên'}
                          </div>
                        </div>
                      </div>
                      {onAdminLogout && (
                        <button
                          type="button"
                          onClick={() => {
                            vibrateTap();
                            onAdminLogout();
                            setIsMobileMenuOpen(false);
                          }}
                          aria-label="Đăng xuất Admin"
                          className="min-w-[40px] min-h-[40px] p-2 bg-rose-950/40 text-rose-300 hover:text-white hover:bg-rose-950/70 border border-rose-500/30 rounded-[3px] flex items-center justify-center cursor-pointer transition"
                        >
                          <LogOut className="w-4 h-4 stroke-[2.25]" />
                        </button>
                      )}
                    </div>
                  ) : user ? (
                    <div className="p-3 bg-white/10 border border-white/15 rounded-[3px] flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          vibrateTap();
                          onOpenProfile();
                          setIsMobileMenuOpen(false);
                        }}
                        className="flex items-center gap-2.5 text-left cursor-pointer min-h-[44px]"
                      >
                        <div className="w-7 h-7 rounded-[2px] bg-[#F7CAC9] text-slate-950 flex items-center justify-center text-xs font-black font-mono border border-blue-400/40">
                          {user.name.slice(0, 1).toUpperCase()}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-white font-mono">{user.name}</div>
                          <div className="text-[9px] text-emerald-400 font-mono">{user.mssv}</div>
                        </div>
                      </button>
                      {onLogout && (
                        <button
                          type="button"
                          onClick={() => {
                            vibrateTap();
                            onLogout();
                            setIsMobileMenuOpen(false);
                          }}
                          aria-label={isEn ? 'Sign out' : 'Đăng xuất tài khoản'}
                          className="min-w-[40px] min-h-[40px] p-2 bg-rose-950/40 text-rose-300 hover:text-white hover:bg-rose-950/70 border border-rose-500/30 rounded-[3px] flex items-center justify-center cursor-pointer transition"
                        >
                          <LogOut className="w-4 h-4 stroke-[2.25]" />
                        </button>
                      )}
                    </div>
                  ) : null}

                  <div className="p-3 fluent-acrylic-subpanel rounded-[3px] space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-[2px] ${pingBadge.dot}`} />
                        <span className="text-white/80">{isEn ? 'Ping latency:' : 'Độ trễ Ping:'}</span>
                        <span className={`font-bold tabular-nums ${pingBadge.text}`}>
                          {pingInfo.latencyMs !== null ? `${pingInfo.latencyMs}ms` : 'Offline'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleManualPing}
                        disabled={isMeasuringPing}
                        className="min-h-[34px] px-2.5 py-1 text-[10px] bg-white/10 hover:bg-white/15 border border-white/15 rounded-[3px] text-white cursor-pointer transition font-mono font-bold"
                      >
                        {isMeasuringPing ? '...' : isEn ? 'Retry' : 'Đo lại'}
                      </button>
                    </div>

                    <BatteryIndicator
                      showDetails
                      className="w-full"
                      forceLanguage={currentView === 'admin' ? 'vi' : undefined}
                      onOpenBatterySaverModal={() => {
                        setIsBatterySaverModalOpen(true);
                        setIsMobileMenuOpen(false);
                      }}
                    />
                  </div>

                  {currentView === 'admin' && (
                    <div className="flex flex-col gap-1.5 pt-2 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => {
                          vibrateTap();
                          onOpenFirebaseConfig();
                          setIsMobileMenuOpen(false);
                        }}
                        className={`min-h-[44px] px-3 py-2.5 rounded-[3px] flex items-center gap-2 text-xs font-bold border cursor-pointer transition ${
                          isFirebaseConnected
                            ? 'bg-emerald-950/40 text-emerald-300 border-emerald-500/30'
                            : 'bg-amber-950/40 text-amber-300 border-amber-500/30'
                        }`}
                      >
                        <Database className="w-4 h-4 stroke-[2.25]" /> {isFirebaseConnected ? 'Firebase Live' : 'Firebase Offline'}
                      </button>

                      {onOpenQrCode && (
                        <button
                          type="button"
                          onClick={() => {
                            vibrateTap();
                            onOpenQrCode();
                            setIsMobileMenuOpen(false);
                          }}
                          className="min-h-[44px] px-3 py-2.5 bg-sky-950/30 text-sky-300 hover:text-white border border-sky-500/30 rounded-[3px] flex items-center gap-2 text-xs font-bold cursor-pointer transition"
                        >
                          <QrCode className="w-4 h-4 stroke-[2.25]" /> Mã QR Khán Giả
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          vibrateTap();
                          onViewChange('projector');
                          setIsMobileMenuOpen(false);
                        }}
                        className="min-h-[44px] px-3 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-[3px] flex items-center gap-2 text-xs font-black cursor-pointer shadow-sm transition"
                      >
                        <Eye className="w-4 h-4 stroke-[2.5]" /> Mở Màn Chiếu LED Sân Khấu
                      </button>
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        vibrateSelection();
                        soundFx.playClick();
                        setIsAudioSettingsOpen(true);
                        setIsMobileMenuOpen(false);
                      }}
                      className="min-h-[44px] px-3 py-2.5 rounded-[3px] border border-white/10 bg-white/5 hover:bg-white/10 transition flex items-center justify-between text-xs font-mono cursor-pointer text-white"
                    >
                      <span className="flex items-center gap-2">
                        {soundEnabled ? <Volume2 className="w-4 h-4 text-[#F7CAC9] stroke-[2.25]" /> : <VolumeX className="w-4 h-4 text-rose-400 stroke-[2.25]" />}
                        <span>{isEn ? 'Audio & Voice Settings' : 'Âm Thanh & Giọng Đọc'}</span>
                      </span>
                      <span className={`font-bold text-[10px] uppercase ${soundEnabled ? 'text-emerald-300' : 'text-rose-300'}`}>
                        {soundEnabled ? (isEn ? 'ON' : 'BẬT') : (isEn ? 'MUTED' : 'TẮT')}
                      </span>
                    </button>

                    <button
                      id="btn-mobile-offline-mode"
                      type="button"
                      onClick={() => {
                        vibrateSelection();
                        soundFx.playClick();
                        setIsOfflineModalOpen(true);
                        setIsMobileMenuOpen(false);
                      }}
                      className="min-h-[44px] px-3 py-2.5 rounded-[3px] border border-white/10 bg-white/5 hover:bg-white/10 transition flex items-center justify-between text-xs font-mono cursor-pointer text-white"
                    >
                      <span className="flex items-center gap-2">
                        {offlineSyncState.isOfflineMode && !isFirebaseConnected ? (
                          <WifiOff className="w-4 h-4 text-amber-300 stroke-[2.25]" />
                        ) : (
                          <Cloud className={`w-4 h-4 stroke-[2.25] ${offlineSyncState.isOfflineMode ? 'text-emerald-300' : 'text-white/80'}`} />
                        )}
                        <span>{isEn ? 'Offline Mode (Backup)' : 'Chế Độ Ngoại Tuyến'}</span>
                      </span>
                      <span className="text-[10px] font-bold text-white/60 uppercase">
                        {offlineSyncState.isOfflineMode ? (isEn ? 'ON' : 'BẬT') : (isEn ? 'OFF' : 'TẮT')}
                      </span>
                    </button>

                    {currentView !== 'admin' && (
                      <button
                        type="button"
                        onClick={() => {
                          vibrateTap();
                          soundFx.playClick();
                          toggleLanguage();
                        }}
                        className="min-h-[44px] px-3 py-2.5 bg-white/5 hover:bg-white/10 text-white/90 border border-white/10 rounded-[3px] flex items-center justify-between text-xs font-mono cursor-pointer transition"
                      >
                        <span className="flex items-center gap-2">
                          <Globe className="w-4 h-4 text-sky-300 stroke-[2.25]" />
                          <span>{isEn ? 'Language' : 'Ngôn Ngữ'}</span>
                        </span>
                        <span className="font-bold text-sky-200">{localLanguage.toUpperCase()}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        soundFx.playClick();
                        onViewChange('policy');
                        setIsMobileMenuOpen(false);
                      }}
                      className="min-h-[44px] px-3 py-2.5 bg-white/5 hover:bg-white/10 text-[#F7CAC9] border border-white/10 rounded-[3px] flex items-center justify-between text-xs font-mono cursor-pointer transition"
                    >
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-[#F7CAC9] stroke-[2.25]" />
                        <span>{isEn ? 'Privacy Policy & Terms' : 'Chính Sách & Điều Lệ'}</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        soundFx.playClick();
                        window.dispatchEvent(new CustomEvent('bti-open-cookie-settings'));
                        setIsMobileMenuOpen(false);
                      }}
                      className="min-h-[44px] px-3 py-2.5 bg-white/5 hover:bg-white/10 text-white/90 border border-white/10 rounded-[3px] flex items-center justify-between text-xs font-mono cursor-pointer transition"
                    >
                      <span className="flex items-center gap-2">
                        <Cookie className="w-4 h-4 text-sky-300 stroke-[2.25]" />
                        <span>{isEn ? 'EU Cookie Preferences' : 'Cài Đặt Cookie (GDPR)'}</span>
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}

      {(isAudioSettingsOpen || isBatterySaverModalOpen || isOfflineModalOpen) && (
        <React.Suspense fallback={null}>
          <SystemPreferencesHubModal
            isOpen={isAudioSettingsOpen || isBatterySaverModalOpen || isOfflineModalOpen}
            initialTab={
              (isAudioSettingsOpen
                ? 'audio'
                : isBatterySaverModalOpen
                ? 'battery'
                : 'offline') as SystemPreferencesTab
            }
            onClose={() => {
              setIsAudioSettingsOpen(false);
              setIsBatterySaverModalOpen(false);
              setIsOfflineModalOpen(false);
            }}
            user={user}
            isFirebaseConnected={isFirebaseConnected}
            forceLanguage={currentView === 'admin' ? 'vi' : undefined}
          />
        </React.Suspense>
      )}
    </header>
  );
});
