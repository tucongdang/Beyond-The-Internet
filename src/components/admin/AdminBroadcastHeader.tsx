import React from 'react';
import {
  Activity,
  AlertOctagon,
  BarChart3,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  Coffee,
  Copy,
  Download,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Globe,
  Heart,
  Keyboard,
  Lock,
  Maximize2,
  Megaphone,
  Mic,
  Monitor,
  Printer,
  QrCode,
  RotateCcw,
  Scaling,
  Settings,
  Shield,
  ShieldAlert,
  Sliders,
  Sparkles,
  Target,
  Trophy,
  Unlock,
  Users,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { GameState } from '../../types';
import { syncService } from '../../services/syncService';
import { aiExplanationService } from '../../services/aiExplanationService';
import { soundFx } from '../../services/audioEffects';
import { vibrateGrandCelebration, vibrateImpact, vibrateTap } from '../../utils/hapticUtils';
import { getUnifiedStageStatus } from '../../utils/statusPresentation';

export type AdminHeaderMenuType = 'NONE' | 'STAGE' | 'SAFETY' | 'UTILS';

export interface AdminBroadcastHeaderProps {
  gameState: GameState;
  activeCount: number;
  isFocusMode: boolean;
  setIsFocusMode: (val: boolean) => void;
  activeHeaderMenu: AdminHeaderMenuType;
  setActiveHeaderMenu: React.Dispatch<React.SetStateAction<AdminHeaderMenuType>>;
  isCopiedJoinUrl: boolean;
  speechActive: boolean;
  snapshotCount: number;
  pendingApprovalCount: number;
  showQuickNetworkMonitor: boolean;
  setShowQuickNetworkMonitor: React.Dispatch<React.SetStateAction<boolean>>;
  spssRowsCount: number;
  onToggleLiveQrModal: () => void;
  onCopyAudienceLink: () => void;
  onTriggerHudToast: (keyLabel: string, actionDesc: string) => void;
  onOpenAnnouncerModal: () => void;
  onOpenMcCoPilotModal: () => void;
  onOpenAudioSettingsModal: () => void;
  onSnapAudienceInteraction: () => void;
  onViewChange?: (view: 'landing' | 'audience' | 'admin' | 'projector') => void;
  onOpenLightShowModal: () => void;
  onOpenEmergencyPollModal: () => void;
  onOpenMatchBreakModal: () => void;
  onToggleLobbyLock: () => void;
  onOpenApprovalModal: () => void;
  onOpenConfirm: (title: string, content: string, onConfirm: () => void, confirmLabel?: string) => void;
  onClearAllResponses: () => void;
  onPrintStandee: () => void;
  onDownloadQrPng: () => void;
  onOpenSurveyModal: () => void;
  onOpenContestantsModal: () => void;
  onOpenEventScheduleModal: () => void;
  onOpenAiTranslateModal: () => void;
  onOpenShortcutsModal: () => void;
  onExportSessionCSV: () => void;
}

export const AdminBroadcastHeader: React.FC<AdminBroadcastHeaderProps> = React.memo(({
  gameState,
  activeCount,
  isFocusMode,
  setIsFocusMode,
  activeHeaderMenu,
  setActiveHeaderMenu,
  isCopiedJoinUrl,
  speechActive,
  snapshotCount,
  pendingApprovalCount,
  showQuickNetworkMonitor,
  setShowQuickNetworkMonitor,
  spssRowsCount,
  onToggleLiveQrModal,
  onCopyAudienceLink,
  onTriggerHudToast,
  onOpenAnnouncerModal,
  onOpenMcCoPilotModal,
  onOpenAudioSettingsModal,
  onSnapAudienceInteraction,
  onViewChange,
  onOpenLightShowModal,
  onOpenEmergencyPollModal,
  onOpenMatchBreakModal,
  onToggleLobbyLock,
  onOpenApprovalModal,
  onOpenConfirm,
  onClearAllResponses,
  onPrintStandee,
  onDownloadQrPng,
  onOpenSurveyModal,
  onOpenContestantsModal,
  onOpenEventScheduleModal,
  onOpenAiTranslateModal,
  onOpenShortcutsModal,
  onExportSessionCSV,
}) => {
  const stageStatus = getUnifiedStageStatus({
    status: gameState.status,
    eventSchedule: gameState.event_schedule,
    panicMode: gameState.panic_mode,
    language: 'vi',
  });

  if (isFocusMode) {
    return (
      <header className="fluent-acrylic-panel px-4 py-2 flex items-center justify-between gap-2 border border-purple-500/35 rounded-[4px] animate-fadeIn">
        <div className="flex items-center gap-2 text-xs font-mono text-white min-w-0 flex-wrap">
          <strong className="text-purple-300 uppercase tracking-wider whitespace-nowrap">
            FOCUS MODE
          </strong>
          <span className="text-white/30">·</span>
          <span className="whitespace-nowrap">
            Câu: <strong className="text-white font-bold tabular-nums">{gameState.question_id || 'Chưa nạp'}</strong>
          </span>
          <span className="text-white/30">·</span>
          <span className={`whitespace-nowrap font-bold ${stageStatus.textColorClass}`}>
            {stageStatus.label}
          </span>
          <span className="text-white/30">·</span>
          <span className="whitespace-nowrap tabular-nums text-emerald-300">
            <strong className="font-bold tabular-nums">{activeCount}</strong> kết nối
          </span>
        </div>
        <button
          type="button"
          id="btn-admin-exit-focus"
          onClick={() => setIsFocusMode(false)}
          className="min-h-[36px] px-3 py-1 bg-white/10 hover:bg-white/20 text-white rounded-[3px] text-xs font-mono font-bold transition cursor-pointer flex items-center gap-1.5 border border-white/15 whitespace-nowrap shrink-0"
        >
          <span>✕ Thoát Tập Trung</span>
        </button>
      </header>
    );
  }

  return (
    <header className="fluent-acrylic-panel px-3 py-2 sm:px-4 sm:py-2.5 relative z-50 overflow-visible flex flex-row items-center justify-between gap-3 border border-white/15 rounded-[4px]">
      {/* Brand & Unboxed Unified Broadcast Status */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-[3px] bg-indigo-600/80 text-white flex items-center justify-center font-bold border border-purple-400/30 shrink-0">
          <Shield className="w-4 h-4 text-white" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap font-mono">
            <h1 className="text-xs sm:text-sm font-extrabold tracking-tight text-white truncate">
              BTI 2027 MASTER
            </h1>
            <span className="text-white/25 hidden sm:inline" aria-hidden="true">·</span>
            <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${stageStatus.textColorClass}`}>
              <span className={`w-1.5 h-1.5 rounded-[2px] shrink-0 ${stageStatus.dotColorClass}`} />
              <span>{stageStatus.label}</span>
            </span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="text-[11px] font-bold tabular-nums whitespace-nowrap text-emerald-300">
              {activeCount} kết nối
            </span>
            {gameState.match_break?.active && (
              <>
                <span className="text-white/25" aria-hidden="true">·</span>
                <span className="text-[10px] font-bold whitespace-nowrap text-amber-300 uppercase">
                  Đang nghỉ giải lao
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Streamlined Operator Controls & 2 Grouped Dropdowns */}
      <div className="flex items-center gap-1.5 sm:gap-2 relative shrink-0">
        <div className="fluent-acrylic-subpanel flex items-center border border-white/15 rounded-[3px] text-xs font-mono shrink-0 overflow-hidden">
          <button
            type="button"
            id="btn-admin-quick-qr"
            onClick={() => onToggleLiveQrModal()}
            className={`min-h-[36px] px-2.5 py-1 font-bold transition flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              gameState.show_qr
                ? 'bg-sky-600 text-white'
                : 'text-white/75 hover:text-white hover:bg-white/5'
            }`}
            title="Bật / Tắt hiển thị mã QR trên màn hình khán giả và màn chiếu"
          >
            <QrCode className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">QR:</span> {gameState.show_qr ? 'BẬT' : 'TẮT'}
          </button>
          <button
            type="button"
            onClick={onCopyAudienceLink}
            aria-label="Sao chép link phòng thi khán giả"
            className="min-h-[36px] px-2 border-l border-white/10 hover:text-white hover:bg-white/5 text-white/60 transition cursor-pointer shrink-0"
            title="Sao chép link phòng thi khán giả"
          >
            {isCopiedJoinUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>

        <button
          type="button"
          id="btn-admin-focus-mode"
          onClick={() => {
            vibrateImpact();
            setIsFocusMode(true);
            onTriggerHudToast('FOCUS', 'Đã kích hoạt chế độ Tập Trung (Focus Mode)');
          }}
          className="min-h-[36px] px-2.5 py-1.5 rounded-[3px] bg-white/[0.04] hover:bg-white/10 border border-white/15 text-purple-200 text-xs font-mono font-bold transition flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          title="Chế độ tập trung tối đa (Ẩn menu phụ, giữ điều khiển phát sóng)"
        >
          <Target className="w-3.5 h-3.5 text-purple-300 shrink-0" />
          <span className="hidden lg:inline">Tập Trung</span>
        </button>

        {gameState.audience_light_show?.active && (
          <button
            type="button"
            id="btn-header-bar-stop-light-show"
            onClick={() => {
              soundFx.playLock();
              syncService.updateGameState({ audience_light_show: null });
              onTriggerHudToast('LIGHT SHOW', 'Đã tắt nhanh Biển Ánh Sáng!');
            }}
            className="min-h-[36px] px-2.5 py-1.5 rounded-[3px] bg-rose-600 hover:bg-rose-500 border border-rose-400 text-white text-xs font-mono font-bold transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
            title="Tắt khẩn cấp Biển Ánh Sáng"
          >
            <X className="w-3.5 h-3.5" />
            <span>Tắt Ánh Sáng</span>
          </button>
        )}

        {/* Dropdown 1: Sân khấu & Màn chiếu */}
        <div className="relative">
          <button
            type="button"
            id="btn-header-menu-stage"
            onClick={(e) => {
              e.stopPropagation();
              setActiveHeaderMenu((prev) => (prev === 'STAGE' ? 'NONE' : 'STAGE'));
            }}
            className={`header-menu-btn min-h-[36px] px-2.5 py-1.5 rounded-[3px] border text-xs font-mono font-bold transition flex items-center gap-1 cursor-pointer ${
              activeHeaderMenu === 'STAGE'
                ? 'bg-sky-500 text-slate-950 border-sky-300 font-bold'
                : 'bg-white/5 text-sky-300 border-sky-500/30 hover:bg-sky-950/60'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sân Khấu</span>
            <ChevronDown className="w-3 h-3" />
          </button>

          {activeHeaderMenu === 'STAGE' && (
            <div
              id="header-dropdown-menu"
              className="fluent-acrylic-panel absolute right-0 top-full mt-1.5 w-64 border border-sky-500/40 rounded-[4px] p-1.5 shadow-2xl z-[100] text-xs space-y-1 animate-fadeIn"
            >
              <div className="px-2.5 py-1 text-[10px] font-mono text-sky-400 font-bold uppercase border-b border-white/10 flex items-center justify-between">
                <span>Điều Khiển Màn Chiếu</span>
                <Monitor className="w-3 h-3" />
              </div>
              <div className="fluent-acrylic-subpanel p-1.5 rounded-[3px] border border-white/10 space-y-1">
                <span className="text-[9px] font-mono text-white/50 uppercase font-bold block">Chế độ chiếu sân khấu:</span>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      syncService.updateGameState({
                        show_qr: false,
                        show_summary: false,
                        show_word_cloud: false,
                        projector_view_mode: 'DEFAULT',
                        active_module: 'GAME',
                        lucky_draw: { status: 'IDLE', winner: null },
                      });
                      onTriggerHudToast('STAGE', 'Chiếu Câu Hỏi');
                    }}
                    className={`p-1 rounded-[2px] text-[10px] font-mono text-center font-bold border transition cursor-pointer ${
                      !gameState.show_qr && !gameState.show_summary && !gameState.show_word_cloud && (gameState.projector_view_mode === 'DEFAULT' || !gameState.projector_view_mode)
                        ? 'bg-sky-500 text-slate-950 border-sky-300'
                        : 'bg-white/5 text-white/70 hover:text-white border-white/10'
                    }`}
                  >
                    📺 Câu Hỏi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !gameState.show_qr;
                      syncService.updateGameState({ show_qr: next, show_summary: false, show_word_cloud: false });
                      onTriggerHudToast('STAGE (Q)', next ? 'Bật QR Sân Khấu' : 'Tắt QR Sân Khấu');
                    }}
                    className={`p-1 rounded-[2px] text-[10px] font-mono text-center font-bold border transition cursor-pointer ${
                      gameState.show_qr
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-white/5 text-white/70 hover:text-white border-white/10'
                    }`}
                  >
                    📲 Mã QR (Q)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !gameState.show_summary;
                      syncService.updateGameState({
                        show_summary: next,
                        show_qr: false,
                        show_word_cloud: false,
                        projector_view_mode: next ? 'LEADERBOARD' : 'DEFAULT',
                      });
                      onTriggerHudToast('STAGE (B)', next ? 'Mở Bảng Điểm' : 'Tắt Bảng Điểm');
                    }}
                    className={`p-1 rounded-[2px] text-[10px] font-mono text-center font-bold border transition cursor-pointer ${
                      gameState.show_summary
                        ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                        : 'bg-white/5 text-white/70 hover:text-white border-white/10'
                    }`}
                  >
                    🏆 Bảng Điểm (B)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !gameState.show_word_cloud;
                      syncService.updateGameState({
                        show_word_cloud: next,
                        show_qr: false,
                        show_summary: false,
                        projector_view_mode: next ? 'WORD_CLOUD' : 'DEFAULT',
                      });
                      onTriggerHudToast('STAGE (W)', next ? 'Mở Từ Khóa' : 'Tắt Từ Khóa');
                    }}
                    className={`p-1 rounded-[2px] text-[10px] font-mono text-center font-bold border transition cursor-pointer ${
                      gameState.show_word_cloud
                        ? 'bg-purple-400 text-slate-950 border-purple-300'
                        : 'bg-white/5 text-white/70 hover:text-white border-white/10'
                    }`}
                  >
                    ☁️ Từ Khóa (W)
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onOpenAnnouncerModal();
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <Megaphone className="w-3.5 h-3.5 text-cyan-400" />
                <span className="flex-1">Chữ Chạy &amp; Thông Báo Khẩn (Broadcast)</span>
                {gameState.announcer_overlay?.active && <span className="w-2 h-2 rounded-[2px] bg-cyan-400" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenMcCoPilotModal();
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5 text-amber-400" />
                <span>Cố Vấn Kịch Bản MC Sân Khấu</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenAudioSettingsModal();
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                <span className="flex-1">Cài Đặt Âm Thanh &amp; TTS</span>
                {speechActive && <span className="w-2 h-2 rounded-[2px] bg-emerald-400" />}
              </button>
              {speechActive && (
                <button
                  type="button"
                  onClick={() => {
                    aiExplanationService.stopSpeech();
                    setActiveHeaderMenu('NONE');
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-[2px] bg-rose-950/60 hover:bg-rose-900 text-rose-300 flex items-center gap-2 cursor-pointer font-bold"
                >
                  <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                  <span>⏹ Dừng Ngay Giọng Đọc</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onSnapAudienceInteraction();
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-pink-400" />
                <span className="tabular-nums">📸 Chụp Màn Chiếu ({snapshotCount})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onViewChange) onViewChange('projector');
                  else if (typeof window !== 'undefined') window.location.search = '?view=projector';
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5 text-purple-400" />
                <span>Mở Màn Chiếu Sân Khấu</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenLightShowModal();
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Hiệu Ứng Ánh Sáng (Light Show)</span>
              </button>
              {gameState.audience_light_show?.active && (
                <button
                  id="btn-header-stop-light-show"
                  type="button"
                  onClick={() => {
                    soundFx.playLock();
                    syncService.updateGameState({ audience_light_show: null });
                    onTriggerHudToast('LIGHT SHOW', 'Đã tắt nhanh Biển Ánh Sáng!');
                    setActiveHeaderMenu('NONE');
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-[2px] bg-rose-600/90 hover:bg-rose-500 flex items-center gap-2 text-white font-bold cursor-pointer"
                >
                  <X className="w-3.5 h-3.5 text-white" />
                  <span>Tắt Nhanh Biển Ánh Sáng</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const next = !gameState.projector_dimmed;
                  syncService.updateGameState({ projector_dimmed: next });
                  onTriggerHudToast('STAGE', next ? 'ĐÃ TẮT MÀN CHIẾU (MÀN ĐEN)' : 'ĐÃ BẬT LẠI MÀN CHIẾU');
                  setActiveHeaderMenu('NONE');
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-[2px] flex items-center gap-2 cursor-pointer transition ${
                  gameState.projector_dimmed
                    ? 'bg-amber-500/30 text-amber-200 border border-amber-400 font-bold'
                    : 'hover:bg-white/10 text-white/90'
                }`}
              >
                <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                <span className="flex-1">Màn Đen Sân Khấu (Blackout)</span>
                {gameState.projector_dimmed && <span className="text-[10px] text-amber-300 font-mono font-bold">ĐANG BẬT</span>}
              </button>
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  syncService.updateGameState({ last_updated: Date.now() });
                  onTriggerHudToast('SYNC', 'Đã cưỡng chế đồng bộ toàn bộ màn chiếu!');
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
                <span>Cưỡng Chế Đồng Bộ Sân Khấu</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !(gameState.projector_show_shout_marquee ?? true);
                  syncService.updateGameState({ projector_show_shout_marquee: next });
                  onTriggerHudToast('STAGE', next ? 'Bật Tiếng Hô Khán Giả' : 'Tắt Tiếng Hô Khán Giả');
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <Megaphone className="w-3.5 h-3.5 text-indigo-400" />
                <span className="flex-1">Dải Tiếng Hô Khán Giả</span>
                <span className="text-[10px] font-mono text-white/50">{(gameState.projector_show_shout_marquee ?? true) ? 'BẬT' : 'TẮT'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !(gameState.projector_show_cheer_meter ?? true);
                  syncService.updateGameState({ projector_show_cheer_meter: next });
                  onTriggerHudToast('STAGE', next ? 'Bật Nhịp Tim Cổ Vũ' : 'Tắt Nhịp Tim Cổ Vũ');
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <Heart className="w-3.5 h-3.5 text-rose-400" />
                <span className="flex-1">Thanh Nhịp Tim Cổ Vũ</span>
                <span className="text-[10px] font-mono text-white/50">{(gameState.projector_show_cheer_meter ?? true) ? 'BẬT' : 'TẮT'}</span>
              </button>

              {/* Remote Projector Flexible Layout & Scale Control */}
              <div className="pt-2 mt-1 border-t border-white/10 px-2.5 pb-1">
                <div className="flex items-center justify-between text-[11px] font-mono text-purple-300 font-bold mb-1.5">
                  <span className="flex items-center gap-1.5">
                    <Scaling className="w-3.5 h-3.5 text-purple-400" />
                    BỐ CỤC & TỈ LỆ MÀN CHIẾU
                  </span>
                  <span className="text-[10px] text-white/60 font-mono tabular-nums">
                    {Math.round((gameState.projector_scale || 1.0) * 100)}%
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1 mb-2">
                  {([
                    { id: 'FLUID', label: 'Linh hoạt' },
                    { id: 'WIDESCREEN', label: 'Rộng LED' },
                    { id: 'COMPACT', label: 'Cô đọng' },
                  ] as const).map((mode) => {
                    const activeMode = gameState.projector_layout_mode || 'FLUID';
                    const isSelected = activeMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => {
                          syncService.updateGameState({ projector_layout_mode: mode.id });
                          onTriggerHudToast('STAGE', `Đã chuyển bố cục màn chiếu: ${mode.label}`);
                        }}
                        className={`py-1 px-1.5 rounded-[2px] text-[10px] font-mono font-bold transition cursor-pointer text-center ${
                          isSelected
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-white/5 hover:bg-white/15 text-white/75 border border-white/10'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1 mb-2">
                  <button
                    type="button"
                    onClick={() => {
                      const curr = gameState.projector_scale || 1.0;
                      const next = Math.max(0.75, Number((curr - 0.05).toFixed(2)));
                      syncService.updateGameState({ projector_scale: next });
                      onTriggerHudToast('STAGE', 'Thu phóng màn chiếu: ' + Math.round(next * 100) + '%');
                    }}
                    className="p-1 rounded-[2px] bg-white/10 hover:bg-white/20 text-white text-xs cursor-pointer"
                    title="Giảm tỉ lệ 5%"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>

                  {[0.85, 0.9, 0.95, 1.0, 1.05, 1.1].map((s) => {
                    const isSelected = Math.abs((gameState.projector_scale || 1.0) - s) < 0.02;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          syncService.updateGameState({ projector_scale: s });
                          onTriggerHudToast('STAGE', 'Đã đặt thu phóng màn chiếu: ' + Math.round(s * 100) + '%');
                        }}
                        className={`flex-1 py-0.5 rounded-[2px] text-[10px] font-mono font-bold tabular-nums transition cursor-pointer text-center ${
                          isSelected
                            ? 'bg-purple-600 text-white ring-1 ring-purple-400'
                            : 'bg-white/5 hover:bg-white/15 text-white/70'
                        }`}
                      >
                        {Math.round(s * 100)}%
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      const curr = gameState.projector_scale || 1.0;
                      const next = Math.min(1.25, Number((curr + 0.05).toFixed(2)));
                      syncService.updateGameState({ projector_scale: next });
                      onTriggerHudToast('STAGE', 'Thu phóng màn chiếu: ' + Math.round(next * 100) + '%');
                    }}
                    className="p-1 rounded-[2px] bg-white/10 hover:bg-white/20 text-white text-xs cursor-pointer"
                    title="Tăng tỉ lệ 5%"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      syncService.updateGameState({ projector_scale: 1.0, projector_layout_mode: 'FLUID' });
                      onTriggerHudToast('STAGE', 'Đã đặt lại mặc định: Linh hoạt (100%)');
                    }}
                    className="w-full py-1 px-2 rounded-[2px] bg-white/10 hover:bg-white/20 text-white/80 text-[10px] font-mono font-bold flex items-center justify-center gap-1 cursor-pointer"
                    title="Đặt lại bố cục Linh hoạt & tỉ lệ 100%"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Đặt lại mặc định (Linh hoạt · 100%)</span>
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  vibrateGrandCelebration();
                  soundFx.playReveal(true);
                  syncService.updateGameState({
                    grand_finale: {
                      active: true,
                      winner: {
                        uid: 'winner_ceremony',
                        name: 'Quán Quân 2026',
                        mssv: 'BTI-2026',
                        totalScore: 9999,
                        rank: 1,
                      },
                      stageTheme: 'ROYAL_GOLD',
                      timestamp: Date.now(),
                    },
                    projector_effect: {
                      type: 'CONFETTI',
                      timestamp: Date.now(),
                    },
                  });
                  onTriggerHudToast('FINALE', 'Đã kích hoạt Lễ Vinh Danh Quán Quân!');
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] bg-gradient-to-r from-amber-500/20 to-purple-500/20 hover:from-amber-500/30 hover:to-purple-500/30 border border-amber-400/40 text-amber-200 flex items-center gap-2 cursor-pointer font-bold"
              >
                <Trophy className="w-3.5 h-3.5 text-amber-300" />
                <span>Lễ Vinh Danh Quán Quân (Grand Finale)</span>
              </button>
            </div>
          )}
        </div>

        {/* Dropdown 2: Hệ thống & An toàn (Consolidated Safety + System Utilities) */}
        <div className="relative">
          <button
            type="button"
            id="btn-header-menu-safety"
            onClick={(e) => {
              e.stopPropagation();
              setActiveHeaderMenu((prev) => (prev === 'SAFETY' ? 'NONE' : 'SAFETY'));
            }}
            className={`header-menu-btn min-h-[36px] px-2.5 py-1.5 rounded-[3px] border text-xs font-mono font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              gameState.panic_mode
                ? 'bg-rose-600 text-white border-rose-400'
                : activeHeaderMenu === 'SAFETY'
                ? 'bg-white/15 text-white border-white/30'
                : 'bg-white/[0.04] text-white/85 border-white/15 hover:bg-white/10'
            }`}
          >
            {gameState.panic_mode ? (
              <AlertOctagon className="w-3.5 h-3.5 text-white shrink-0" />
            ) : (
              <Settings className="w-3.5 h-3.5 text-purple-300 shrink-0" />
            )}
            <span className="hidden sm:inline">Hệ Thống</span>
            {pendingApprovalCount > 0 && (
              <span className="px-1 py-0.2 rounded-[2px] bg-amber-400 text-slate-950 text-[9px] font-black tabular-nums">
                {pendingApprovalCount}
              </span>
            )}
            <ChevronDown className="w-3 h-3" />
          </button>

          {activeHeaderMenu === 'SAFETY' && (
            <div
              id="header-dropdown-menu"
              className="fluent-acrylic-panel absolute right-0 top-full mt-1.5 w-72 border border-white/20 rounded-[4px] p-1.5 shadow-2xl z-[100] text-xs space-y-1 animate-fadeIn max-h-[80vh] overflow-y-auto"
            >
              <div className="px-2.5 py-1 text-[10px] font-mono text-rose-300 font-bold uppercase border-b border-white/10 flex items-center justify-between">
                <span>An Toàn & Điều Phối Sự Cố</span>
                <Shield className="w-3 h-3" />
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !gameState.panic_mode;
                  syncService.updateGameState({ panic_mode: next });
                  onTriggerHudToast('PANIC', next ? 'ĐÃ KHÓA KHẨN TOÀN HỆ THỐNG' : 'Đã tắt khóa khẩn');
                  setActiveHeaderMenu('NONE');
                }}
                className={`w-full text-left px-2.5 py-2 rounded-[2px] flex items-center gap-2 font-bold cursor-pointer ${
                  gameState.panic_mode ? 'bg-red-600 text-white' : 'bg-red-950/40 text-red-300 hover:bg-red-900/60'
                }`}
              >
                <AlertOctagon className="w-4 h-4 text-white shrink-0" />
                <span>{gameState.panic_mode ? 'TẮT KHÓA KHẨN CẤP' : 'KHÓA KHẨN (PANIC MODE)'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenEmergencyPollModal();
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5 text-amber-400" />
                <span>Khảo Sát Nhanh (Emergency Poll)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenMatchBreakModal();
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <Coffee className="w-3.5 h-3.5 text-amber-300" />
                <span>Tạm Dừng Trận / Nghỉ Giải Lao</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleLobbyLock();
                  setActiveHeaderMenu('NONE');
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-[2px] flex items-center gap-2 cursor-pointer transition ${
                  gameState.lobby_locked
                    ? 'bg-rose-950/80 text-rose-300 border border-rose-500/40 font-bold'
                    : 'hover:bg-white/10 text-white/90'
                }`}
              >
                {gameState.lobby_locked ? <Lock className="w-3.5 h-3.5 text-rose-400" /> : <Unlock className="w-3.5 h-3.5 text-emerald-400" />}
                <span className="flex-1">{gameState.lobby_locked ? 'Mở Cổng Khán Giả (Lobby)' : 'Khóa Cổng Khán Giả (Lobby)'}</span>
                <span className="text-[10px] font-mono text-white/55">{gameState.lobby_locked ? 'ĐÃ KHÓA' : 'ĐANG MỞ'}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const next = !(gameState.anti_exit_protection ?? true);
                  await syncService.updateGameState({ anti_exit_protection: next });
                  onTriggerHudToast('SECURITY', next ? 'Bật Chống Thoát Trình Duyệt' : 'Tắt Chống Thoát');
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-sky-400" />
                <span className="flex-1">Chống Thoát Trình Duyệt</span>
                <span className="text-[10px] font-mono text-white/50">{(gameState.anti_exit_protection ?? true) ? 'BẬT' : 'TẮT'}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const next = !gameState.seb_mode_enabled;
                  await syncService.updateGameState({ seb_mode_enabled: next, seb_strict_kiosk: next });
                  onTriggerHudToast('SECURITY', next ? 'Bật SEB Anti-Cheat Kiosk' : 'Tắt SEB Mode');
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                <span className="flex-1">Kiosk Chống Gian Lận SEB</span>
                <span className="text-[10px] font-mono text-white/50">{gameState.seb_mode_enabled ? 'BẬT' : 'TẮT'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenApprovalModal();
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 text-sky-400" />
                <span className="flex-1">Duyệt Kỹ Thuật Viên</span>
                {pendingApprovalCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-[2px] bg-amber-500 text-black font-bold text-[9px] tabular-nums">
                    {pendingApprovalCount}
                  </span>
                )}
              </button>

              <div className="px-2.5 pt-2 pb-1 text-[10px] font-mono text-purple-300 font-bold uppercase border-t border-b border-white/10 flex items-center justify-between mt-1">
                <span>Tiện Ích & Dữ Liệu</span>
                <Sliders className="w-3 h-3" />
              </div>
              <button
                type="button"
                onClick={() => {
                  onOpenContestantsModal();
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-amber-200 cursor-pointer font-semibold"
              >
                <Users className="w-3.5 h-3.5 text-amber-400" />
                <span className="flex-1">Quản Lý Thí Sinh ({gameState.teams?.length || 4})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenEventScheduleModal();
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-purple-400" />
                <span className="flex-1">Lịch Trình Trận Đấu & Phòng Chờ</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenSurveyModal();
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-amber-400" />
                <span className="flex-1">Khảo Sát Khán Giả (Google Form)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenAiTranslateModal();
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-indigo-400" />
                <span className="flex-1">Chuyển Ngữ Đa Ngôn Ngữ</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onPrintStandee();
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-sky-200 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-sky-400" />
                <span className="flex-1">In Standee QR (A4/A3)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onDownloadQrPng();
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span className="flex-1">Tải Ảnh Mã QR (PNG HD)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenShortcutsModal();
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <Keyboard className="w-3.5 h-3.5 text-purple-400" />
                <span className="flex-1">Bảng Phím Tắt (Hotkeys)</span>
                <kbd className="px-1 text-[9px] bg-white/10 rounded-[2px]">?</kbd>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowQuickNetworkMonitor((prev) => !prev);
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5 text-emerald-400" />
                <span className="flex-1">Độ Trễ Mạng (Ping / RTT)</span>
                <span className="text-[10px] font-mono text-white/50">{showQuickNetworkMonitor ? 'BẬT' : 'TẮT'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onExportSessionCSV();
                  setActiveHeaderMenu('NONE');
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 flex items-center gap-2 text-white/90 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                <span className="tabular-nums">Xuất CSV SPSS ({spssRowsCount})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveHeaderMenu('NONE');
                  onOpenConfirm(
                    'Xóa Dữ Liệu & Đặt Lại Trận Đấu?',
                    'CẢNH BÁO NGUY HIỂM: Hành động này sẽ xóa sạch toàn bộ phản hồi của khán giả và đặt lại toàn bộ điểm số. Bạn có chắc chắn?',
                    () => {
                      onClearAllResponses();
                    },
                    'Đồng Ý Reset Tất Cả'
                  );
                }}
                className="w-full text-left px-2.5 py-2 rounded-[2px] hover:bg-rose-950/50 text-rose-300 flex items-center gap-2 cursor-pointer font-bold border-t border-white/10 mt-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Đặt Lại Trận Đấu (Reset All)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
});
