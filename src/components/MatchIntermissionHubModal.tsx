import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { GameState, MatchBreakState } from '../types';
import { syncService } from '../services/syncService';
import { soundFx } from '../services/audioEffects';
import { vibrateTap, vibrateSuccess, vibrateWarning } from '../utils/hapticUtils';
import { ResponsiveModal } from './ui/ResponsiveModal';
import { MatchBreakAudienceOverlay } from './MatchBreakAudienceOverlay';
import { MatchBreakProjectorOverlay } from './MatchBreakProjectorOverlay';
import {
  Coffee,
  Clock,
  Play,
  Pause,
  RotateCcw,
  Plus,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  Tv,
  Users,
  Calendar,
  XCircle,
  Radio,
  SlidersHorizontal,
  ChevronRight,
  ShieldCheck
} from 'lucide-react';

export type IntermissionHubTab = 'control' | 'audience' | 'projector' | 'agenda';

export interface MatchIntermissionHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: GameState;
  activeCount?: number;
  initialTab?: IntermissionHubTab;
  triggerHudToast?: (keyLabel: string, actionDesc: string) => void;
  openConfirm?: (
    title: string,
    message: string,
    onConfirm: () => void,
    confirmText?: string,
    isDanger?: boolean
  ) => void;
}

const PRESET_DURATIONS = [
  { label: 'Không hẹn giờ (Vô thời hạn)', seconds: 0 },
  { label: '1 Phút (Hội ý nhanh)', seconds: 60 },
  { label: '2 Phút (Kỹ thuật)', seconds: 120 },
  { label: '3 Phút (Chuẩn bị)', seconds: 180 },
  { label: '5 Phút (Giải lao hiệp)', seconds: 300 },
  { label: '10 Phút (Nghỉ giữa 2 trận)', seconds: 600 },
  { label: '15 Phút (Giải lao dài)', seconds: 900 }
];

const PRESET_TITLES = [
  { title: '☕ TẠM DỪNG GIẢI LAO GIỮA TRẬN', subtitle: 'Thời gian nghỉ ngơi thư giãn & nạp năng lượng cho các thí sinh' },
  { title: '⚖️ HỘI Ý BAN CỐ VẤN & TRỌNG TÀI', subtitle: 'Hội đồng chuyên môn đang tiến hành rà soát & hội ý kết quả' },
  { title: '🛠️ TẠM DỪNG KIỂM TRA KỸ THUẬT', subtitle: 'Ban Kỹ Thuật đang tối ưu đường truyền & thiết bị thi đấu' },
  { title: '🔥 CHUẨN BỊ CHO VÒNG THI TIẾP THEO', subtitle: 'Khán giả và thí sinh vui lòng chuẩn bị thiết bị để bước vào phần thi gay cấn' },
  { title: '🎤 GIAO LƯU KHÁN GIẢ HỘI TRƯỜNG', subtitle: 'Thời gian tương tác & giao lưu trực tiếp cùng MC' }
];

export const MatchIntermissionHubModal: React.FC<MatchIntermissionHubModalProps> = ({
  isOpen,
  onClose,
  gameState,
  activeCount = 0,
  initialTab = 'control',
  triggerHudToast,
  openConfirm
}) => {
  const { localLanguage } = useLanguage();
  const isVi = localLanguage === 'vi';

  const [activeTab, setActiveTab] = useState<IntermissionHubTab>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const matchBreak = gameState.match_break;
  const isBreakActive = Boolean(matchBreak && matchBreak.active);

  // Form State
  const [selectedDuration, setSelectedDuration] = useState<number>(() => matchBreak?.duration_seconds || 180);
  const [customTitle, setCustomTitle] = useState<string>(() => matchBreak?.title || PRESET_TITLES[0].title);
  const [customSubtitle, setCustomSubtitle] = useState<string>(() => matchBreak?.subtitle || PRESET_TITLES[0].subtitle);

  // Realtime clock
  const [now, setNow] = useState<number>(syncService.getSynchronizedNow());
  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(() => {
      setNow(syncService.getSynchronizedNow());
    }, 500);
    return () => clearInterval(interval);
  }, [isOpen]);

  const { remainingSeconds, isPaused } = useMemo(() => {
    if (!matchBreak || !matchBreak.active) return { remainingSeconds: 0, isPaused: false };
    const total = matchBreak.duration_seconds || 180;
    if (matchBreak.is_paused) {
      return { remainingSeconds: matchBreak.paused_remaining_seconds ?? total, isPaused: true };
    }
    const elapsedSec = Math.floor(Math.max(0, now - (matchBreak.start_time || now)) / 1000);
    return { remainingSeconds: Math.max(0, total - elapsedSec), isPaused: false };
  }, [matchBreak, now]);

  const formattedTime = useMemo(() => {
    const mins = Math.floor(remainingSeconds / 60);
    const secs = remainingSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, [remainingSeconds]);

  // Actions
  const handleStartBreak = async () => {
    soundFx.playClick();
    vibrateSuccess();
    try {
      await syncService.updateGameState({
        match_break: {
          active: true,
          title: customTitle,
          subtitle: customSubtitle,
          duration_seconds: selectedDuration,
          start_time: Date.now(),
          ends_at: selectedDuration > 0 ? Date.now() + selectedDuration * 1000 : undefined,
          is_paused: false
        }
      });
      triggerHudToast?.('BREAK', 'Đã bắt đầu tạm dừng giải lao');
    } catch (e) {
      console.error(e);
    }
  };

  const handlePauseResume = async () => {
    soundFx.playClick();
    vibrateTap();
    if (isPaused) {
      const remaining = matchBreak?.paused_remaining_seconds ?? remainingSeconds;
      await syncService.updateGameState({
        match_break: {
          ...(matchBreak || {
            title: customTitle,
            duration_seconds: selectedDuration,
            start_time: Date.now()
          }),
          active: true,
          is_paused: false,
          start_time: Date.now(),
          ends_at: remaining > 0 ? Date.now() + remaining * 1000 : undefined,
          paused_remaining_seconds: undefined
        }
      });
      triggerHudToast?.('RESUME', 'Đã tiếp tục đồng hồ giải lao');
    } else {
      await syncService.updateGameState({
        match_break: {
          ...(matchBreak || {
            title: customTitle,
            duration_seconds: selectedDuration,
            start_time: Date.now()
          }),
          active: true,
          is_paused: true,
          paused_remaining_seconds: remainingSeconds
        }
      });
      triggerHudToast?.('PAUSE', 'Đã tạm dừng đồng hồ giải lao');
    }
  };

  const handleStopBreak = async () => {
    soundFx.playClick();
    vibrateWarning();
    const execute = async () => {
      await syncService.updateGameState({
        match_break: null
      });
      triggerHudToast?.('STOP', 'Đã kết thúc giải lao');
    };
    if (openConfirm) {
      openConfirm(
        isVi ? 'KẾT THÚC GIẢI LAO' : 'END INTERMISSION',
        isVi ? 'Bạn có chắc chắn muốn kết thúc giải lao và đưa sân khấu trở lại trận đấu?' : 'Are you sure you want to resume the match?',
        execute,
        isVi ? 'Kết Thúc Ngay' : 'End Now',
        true
      );
    } else {
      execute();
    }
  };

  const handleAddMinutes = async (additionalMinutes: number) => {
    soundFx.playClick();
    vibrateTap();
    const currentEnds = matchBreak?.ends_at || (Date.now() + remainingSeconds * 1000);
    const newDuration = (matchBreak?.duration_seconds || selectedDuration) + additionalMinutes * 60;
    await syncService.updateGameState({
      match_break: {
        ...(matchBreak || {
          title: customTitle,
          duration_seconds: selectedDuration,
          start_time: Date.now()
        }),
        active: true,
        duration_seconds: newDuration,
        ends_at: currentEnds + additionalMinutes * 60 * 1000
      }
    });
    triggerHudToast?.('+TIME', `Cộng thêm ${additionalMinutes} phút`);
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="4xl"
      zIndexClass="z-[110]"
      panelClassName="!p-0 overflow-hidden border border-white/20 shadow-2xl bg-[#0D0420] rounded-[4px]"
      bodyClassName="!p-0 overflow-hidden flex flex-col"
      ariaLabelledBy="match-intermission-hub-title"
      closeButtonTitle={isVi ? 'Đóng' : 'Close'}
    >
      {/* Header */}
      <div className="p-4 sm:p-5 border-b border-white/10 bg-[#160832]/95 backdrop-blur-[24px] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-[2px] bg-gradient-to-tr from-amber-600 to-yellow-500 flex items-center justify-center text-slate-950 shrink-0 shadow-md">
            <Coffee className="w-5 h-5 stroke-[2.25]" />
          </div>
          <div className="min-w-0">
            <h2 id="match-intermission-hub-title" className="text-base sm:text-lg font-black text-white font-mono uppercase tracking-wide truncate flex items-center gap-2">
              <span>{isVi ? 'Trung Tâm Tạm Dừng & Giải Lao Trận Đấu' : 'Match Intermission & Break Hub'}</span>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded-[2px] font-bold uppercase ${
                isBreakActive ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white/60'
              }`}>
                {isBreakActive ? (isVi ? 'Đang Giải Lao' : 'Live Break') : (isVi ? 'Chưa Bật' : 'Standby')}
              </span>
            </h2>
            <p className="text-xs text-white/60 font-mono truncate">
              {isVi ? 'Điều phối giải lao, đồng bộ đồng hồ đếm ngược và xem trước màn chiếu / khán giả' : 'Control breaks, sync countdown timers, preview stage and audience screens'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            onClose();
          }}
          className="min-w-[36px] min-h-[36px] p-2 rounded-[2px] hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer flex items-center justify-center shrink-0"
        >
          <XCircle className="w-5 h-5 stroke-[2.25]" />
        </button>
      </div>

      {/* 4-Tab Segmented Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 p-1.5 bg-[#100526] border-b border-white/10 gap-1 font-mono text-xs font-bold select-none shrink-0">
        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            setActiveTab('control');
          }}
          className={`min-h-[40px] py-2 px-2.5 rounded-[3px] flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'control'
              ? 'bg-[#F7CAC9] text-[#190839] font-black shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5 stroke-[2.25]" />
          <span className="truncate">1. {isVi ? 'Bảng Điều Khiển' : 'Break Controls'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            setActiveTab('audience');
          }}
          className={`min-h-[40px] py-2 px-2.5 rounded-[3px] flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'audience'
              ? 'bg-[#F7CAC9] text-[#190839] font-black shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
        >
          <Users className="w-3.5 h-3.5 stroke-[2.25]" />
          <span className="truncate">2. {isVi ? 'Xem Màn Khán Giả' : 'Audience View'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            setActiveTab('projector');
          }}
          className={`min-h-[40px] py-2 px-2.5 rounded-[3px] flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'projector'
              ? 'bg-[#F7CAC9] text-[#190839] font-black shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
        >
          <Tv className="w-3.5 h-3.5 stroke-[2.25]" />
          <span className="truncate">3. {isVi ? 'Xem Màn Chiếu' : 'Projector View'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            setActiveTab('agenda');
          }}
          className={`min-h-[40px] py-2 px-2.5 rounded-[3px] flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'agenda'
              ? 'bg-[#F7CAC9] text-[#190839] font-black shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
        >
          <Calendar className="w-3.5 h-3.5 stroke-[2.25]" />
          <span className="truncate">4. {isVi ? 'Lịch Trình & Cố Vấn' : 'Agenda & Sponsors'}</span>
        </button>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto max-h-[70vh] p-4 sm:p-6 custom-scrollbar text-[#F5EFF9]">

        {/* TAB 1: Break Controls */}
        {activeTab === 'control' && (
          <div className="space-y-5 animate-fadeIn">
            {/* Live Break Monitor Status */}
            {isBreakActive && (
              <div className="p-4 rounded-[3px] bg-[#160832] border border-amber-400/50 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-amber-300 font-bold block">
                    {isVi ? 'ĐỒNG HỒ GIẢI LAO ĐANG CHẠY TRỰC TIẾP' : 'INTERMISSION TIMER ACTIVE'}
                  </span>
                  <div className="font-mono text-3xl sm:text-4xl font-black text-amber-300 tabular-nums">
                    {formattedTime}
                  </div>
                  <p className="text-xs text-white/80 font-mono">
                    {matchBreak?.title}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePauseResume}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-[2px] bg-white/10 hover:bg-white/20 text-white font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {isPaused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
                    <span>{isPaused ? (isVi ? 'Tiếp Tục' : 'Resume') : (isVi ? 'Tạm Dừng' : 'Pause')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddMinutes(1)}
                    className="min-h-[38px] px-3 py-1.5 rounded-[2px] bg-white/10 hover:bg-white/20 text-white font-mono text-xs cursor-pointer"
                  >
                    +1p
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddMinutes(3)}
                    className="min-h-[38px] px-3 py-1.5 rounded-[2px] bg-white/10 hover:bg-white/20 text-white font-mono text-xs cursor-pointer"
                  >
                    +3p
                  </button>

                  <button
                    type="button"
                    onClick={handleStopBreak}
                    className="min-h-[38px] px-4 py-1.5 rounded-[2px] bg-rose-600/80 hover:bg-rose-600 text-white font-mono font-bold text-xs uppercase cursor-pointer"
                  >
                    {isVi ? 'Kết Thúc Nghỉ' : 'End Break'}
                  </button>
                </div>
              </div>
            )}

            {/* Presets & Config Form */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Presets Column */}
              <div className="p-4 rounded-[3px] bg-[#160832] border border-white/10 space-y-3">
                <label className="text-xs font-mono uppercase tracking-wider font-bold text-white block">
                  {isVi ? 'Mẫu Tiêu Đề Giải Lao:' : 'Preset Titles:'}
                </label>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {PRESET_TITLES.map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        vibrateTap();
                        setCustomTitle(preset.title);
                        setCustomSubtitle(preset.subtitle);
                      }}
                      className="w-full p-2.5 rounded-[2px] bg-[#100526] hover:bg-white/10 border border-white/10 text-left transition cursor-pointer space-y-0.5"
                    >
                      <div className="text-xs font-bold text-white font-mono">{preset.title}</div>
                      <div className="text-[11px] text-white/60 truncate">{preset.subtitle}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Duration & Start Column */}
              <div className="p-4 rounded-[3px] bg-[#160832] border border-white/10 space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <label className="text-xs font-mono uppercase tracking-wider font-bold text-white block">
                    {isVi ? 'Thời Gian Giải Lao:' : 'Break Duration:'}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 font-mono text-xs">
                    {PRESET_DURATIONS.map(d => (
                      <button
                        key={d.seconds}
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          setSelectedDuration(d.seconds);
                        }}
                        className={`p-2 rounded-[2px] transition border cursor-pointer text-left ${
                          selectedDuration === d.seconds
                            ? 'bg-[#F7CAC9] text-[#190839] font-bold border-[#F7CAC9]'
                            : 'bg-[#100526] text-white/75 border-white/10 hover:border-white/20'
                        }`}
                      >
                        <span className="block truncate">{d.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1 pt-2">
                    <label className="text-[11px] font-mono text-white/60 block">
                      {isVi ? 'Tiêu đề tùy chỉnh:' : 'Custom Title:'}
                    </label>
                    <input
                      type="text"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      className="w-full p-2 bg-[#100526] border border-white/15 rounded-[2px] text-xs text-white outline-none focus:border-[#F7CAC9]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleStartBreak}
                  className="min-h-[42px] w-full mt-3 py-2.5 px-4 rounded-[3px] bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-mono font-bold text-xs uppercase tracking-wider transition cursor-pointer shadow-md flex items-center justify-center gap-2"
                >
                  <Coffee className="w-4 h-4 stroke-[2.25]" />
                  <span>{isBreakActive ? (isVi ? 'Cập Nhật Giải Lao' : 'Update Break') : (isVi ? 'Kích Hoạt Giải Lao Ngay' : 'Start Intermission')}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Audience Preview */}
        {activeTab === 'audience' && (
          <div className="space-y-3 animate-fadeIn">
            <div className="text-xs font-mono text-white/60 pb-2 border-b border-white/10 flex items-center justify-between">
              <span>{isVi ? 'Mô phỏng chính xác giao diện hiển thị trên điện thoại khán giả:' : 'Audience mobile screen simulation:'}</span>
              <span className="text-emerald-400">● Live Preview</span>
            </div>
            <div className="p-4 sm:p-6 rounded-[4px] bg-[#100526] border border-white/15 flex items-center justify-center">
              <div className="w-full max-w-md">
                <MatchBreakAudienceOverlay gameState={gameState} activeCount={activeCount} />
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: Projector Preview */}
        {activeTab === 'projector' && (
          <div className="space-y-3 animate-fadeIn">
            <div className="text-xs font-mono text-white/60 pb-2 border-b border-white/10 flex items-center justify-between">
              <span>{isVi ? 'Mô phỏng hiển thị sân khấu màn chiếu lớn (Projector LED):' : 'Projector arena screen preview:'}</span>
              <span className="text-amber-400">● 16:9 Cinema Preview</span>
            </div>
            <div className="p-4 rounded-[4px] bg-[#100526] border border-white/15 overflow-hidden">
              <div className="aspect-video w-full relative rounded-[2px] overflow-hidden border border-white/10">
                <MatchBreakProjectorOverlay
                  gameState={gameState}
                  activeCount={activeCount}
                  audienceJoinUrl="https://bti2027.edu.vn"
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Agenda & Sponsors */}
        {activeTab === 'agenda' && (
          <div className="space-y-4 animate-fadeIn">
            <div className="p-4 rounded-[3px] bg-[#160832] border border-white/10 space-y-3">
              <h3 className="text-sm font-bold text-white font-mono flex items-center gap-2">
                <Calendar className="w-4 h-4 text-sky-400" />
                <span>{isVi ? 'Thông Tin & Kịch Bản Vòng Thi Kế Tiếp' : 'Next Round Briefing'}</span>
              </h3>
              <p className="text-xs text-white/80 font-sans leading-relaxed">
                {isVi
                  ? 'Khi thời gian giải lao kết thúc, hệ thống sẽ tự động đưa tất cả thiết bị của thí sinh và khán giả về trạng thái thi đấu chính thức. Đạo diễn có thể cấu hình thông số kịch bản tại đây.'
                  : 'Once intermission concludes, all client devices automatically return to live contest mode.'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 font-mono text-xs">
                <div className="p-3 rounded-[2px] bg-[#100526] border border-white/10">
                  <span className="text-white/50 text-[10px] uppercase block">Trạng Thái Hiện Tại:</span>
                  <strong className="text-white">{gameState.status || 'STANDBY'}</strong>
                </div>
                <div className="p-3 rounded-[2px] bg-[#100526] border border-white/10">
                  <span className="text-white/50 text-[10px] uppercase block">Tổng Khán Giả:</span>
                  <strong className="text-white tabular-nums">{activeCount}</strong>
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
    </ResponsiveModal>
  );
};
