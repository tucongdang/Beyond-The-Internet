import React, { useState, useMemo } from 'react';
import {
  Zap,
  LayoutGrid,
  Flame,
  Target,
  BarChart3,
  ListPlus,
  Trophy,
  Sparkles,
  History,
  MessageSquare,
  Cloud,
  Camera,
  Clock,
  BookOpen,
  Gamepad2,
  Users,
  Settings,
  Calendar,
  Play,
  Flag,
  Shield,
  Radio,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Lock,
  Globe,
  QrCode,
  Tv,
  CheckCircle2,
  AlertTriangle,
  Sliders,
  TrendingUp,
  SlidersHorizontal,
  Volume2,
  Wifi,
} from 'lucide-react';

import { AdminMatchConfigSection } from './AdminMatchConfigSection';
import { syncService } from '../services/syncService';
import { soundFx } from '../services/audioEffects';
import { vibrateTap, vibrateSelection, vibrateWarning, vibrateSuccess } from '../utils/hapticUtils';
import { AggregateBatteryIndicator } from './AggregateBatteryIndicator';
import { GameState, QuestionItem, UserResponse } from '../types';
import { getUnifiedStageStatus } from '../utils/statusPresentation';
import { DirectorSoundboard } from './admin/DirectorSoundboard';

export interface AdminDashboardProps {
  onNavigate: (tabId: any) => void;
  gameState: GameState;
  snapshotCount: number;
  activeCount?: number;
  questionBank?: QuestionItem[];
  currentResponses?: Record<string, UserResponse>;
  totalCurrentVotes?: number;
  onOpenEventSchedule?: () => void;
  onOpenContestantsModal?: () => void;
  onStartEvent?: () => void;
  onEndEvent?: () => void;
  triggerToast?: (message: string) => void;
  onStartQuestion?: () => void;
  onLockVoting?: () => void;
  onRevealResults?: () => void;
  onReturnToStandby?: () => void;
  onNavigateNextQuestion?: () => void;
  onNavigatePrevQuestion?: () => void;
  onEliminateRandom2Options?: () => void;
  onOpenAiTranslateModal?: () => void;
  onOpenShortcutsModal?: () => void;
  onToggleLiveQrModal?: () => void;
  onLoadQuestion?: (qId: string) => void;
}

export type LeftConsoleTab = 'STAGE' | 'INTERACTION' | 'CONFIG';
export type RightConsoleTab = 'TELEMETRY' | 'RESULTS' | 'SYSTEM';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onNavigate,
  gameState,
  snapshotCount,
  activeCount = 0,
  questionBank = [],
  currentResponses = {},
  totalCurrentVotes = 0,
  onOpenEventSchedule,
  onOpenContestantsModal,
  onStartEvent,
  onEndEvent,
  triggerToast,
  onStartQuestion,
  onLockVoting,
  onRevealResults,
  onReturnToStandby,
  onNavigateNextQuestion,
  onNavigatePrevQuestion,
  onEliminateRandom2Options,
  onOpenAiTranslateModal,
  onOpenShortcutsModal,
  onToggleLiveQrModal,
  onLoadQuestion,
}) => {
  const [leftTab, setLeftTab] = useState<LeftConsoleTab>('STAGE');
  const [rightTab, setRightTab] = useState<RightConsoleTab>('TELEMETRY');

  const stageStatus = getUnifiedStageStatus({
    status: gameState.status,
    eventSchedule: gameState.event_schedule,
    panicMode: gameState.panic_mode,
  });

  const schedule = gameState.event_schedule;
  const isScheduled = schedule?.enabled && schedule?.status === 'SCHEDULED';
  const isLive = schedule?.enabled && schedule?.status === 'IN_PROGRESS';
  const isConcluded = schedule?.enabled && schedule?.status === 'CONCLUDED';

  const handleQuickNav = (tabId: string) => {
    vibrateTap();
    soundFx.playClick();
    onNavigate(tabId);
    if (tabId === 'LUCKY_DRAW') {
      syncService.updateGameState({ active_module: 'LUCKY_DRAW' });
    } else if (gameState.active_module === 'LUCKY_DRAW') {
      syncService.updateGameState({ active_module: 'GAME' });
    }
  };

  // Compute live vote distribution across options for the active question
  const voteStats = useMemo(() => {
    const counts: Record<string, number> = {};
    let total = 0;
    if (currentResponses && typeof currentResponses === 'object') {
      for (const resp of Object.values(currentResponses)) {
        if (resp && resp.choice) {
          const ch = String(resp.choice).trim();
          counts[ch] = (counts[ch] || 0) + 1;
          total += 1;
        }
      }
    }
    return {
      total: totalCurrentVotes || total,
      counts,
    };
  }, [currentResponses, totalCurrentVotes]);

  const activeOptionsList = useMemo(() => {
    if (!gameState.options || typeof gameState.options !== 'object') return [];
    return Object.entries(gameState.options).map(([key, val]) => ({
      key,
      text: String(val || ''),
      votes: voteStats.counts[key] || voteStats.counts[key.toUpperCase()] || 0,
      pct: voteStats.total > 0
        ? Math.round(((voteStats.counts[key] || voteStats.counts[key.toUpperCase()] || 0) / voteStats.total) * 100)
        : 0,
    }));
  }, [gameState.options, voteStats]);

  const isCurrentCorrect = (key: string): boolean => {
    if (!gameState.correct_key) return false;
    const target = String(gameState.correct_key).trim().toLowerCase();
    return target === key.toLowerCase() || target.includes(key.toLowerCase());
  };

  return (
    <div id="admin-grid-dashboard" className="space-y-4 animate-fadeIn pb-10 select-none">
      {/* ================= 1. BROADCAST TOP EXECUTIVE BAR ================= */}
      <div className="p-3.5 sm:p-4 rounded-[2px] border border-white/10 border-t-2 border-t-[#F7CAC9]/60 bg-[#160832] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-[2px] bg-[#100526] border border-white/10 flex items-center justify-center shrink-0 text-[#F7CAC9]">
            <Tv className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-extrabold text-white tracking-tight truncate">
                {schedule?.title || 'Beyond The Internet 2027'}
              </h2>
              <span className="text-white/30">·</span>
              <span className="text-xs font-mono font-bold text-[#F7CAC9] uppercase tracking-wider">
                {schedule?.match_name || 'Bàn Điều Phối Sân Khấu'}
              </span>
              <span className="text-white/30">·</span>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] text-[10px] font-mono font-bold uppercase tracking-wider border ${stageStatus.badgeClass}`}
              >
                <span className={`w-1.5 h-1.5 rounded-[1px] ${stageStatus.dotColorClass}`} />
                <span>{stageStatus.label}</span>
              </span>
            </div>
            <p className="text-white/55 text-xs font-mono mt-0.5 truncate flex items-center gap-1.5">
              <span>Mã câu: <strong className="text-white font-bold tabular-nums">{gameState.question_id || 'Chưa nạp'}</strong></span>
              <span>·</span>
              <span>Vòng: <strong className="text-white/80">{gameState.round_name || 'Chờ thi đấu'}</strong></span>
              <span>·</span>
              <span>Trực tuyến: <strong className="text-emerald-400 font-bold tabular-nums">{activeCount}</strong> máy</span>
            </p>
          </div>
        </div>

        {/* Global Action Switches */}
        <div className="flex items-center gap-2 flex-wrap shrink-0 self-start md:self-auto">
          {/* Show Summary on Projector Toggle */}
          <button
            type="button"
            id="btn-admin-dash-toggle-summary"
            onClick={() => {
              vibrateTap();
              soundFx.playClick();
              const nextVal = !gameState.show_summary;
              syncService.updateGameState({ show_summary: nextVal });
              triggerToast?.(nextVal ? 'Đã bật BXH Sân Khấu trên màn chiếu' : 'Đã đóng BXH Sân Khấu');
            }}
            className={`min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-[2px] font-mono text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
              gameState.show_summary
                ? 'bg-[#F7CAC9] text-[#190839] border-[#F7CAC9]'
                : 'bg-[#100526] hover:bg-white/10 text-amber-300 border-amber-500/35'
            }`}
            title="Bật/Tắt hiển thị bảng xếp hạng tổng kết trên màn chiếu"
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>{gameState.show_summary ? 'BXH Sân Khấu: BẬT' : 'Mở BXH Sân Khấu'}</span>
          </button>

          {onOpenContestantsModal && (
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                soundFx.playClick();
                onOpenContestantsModal();
              }}
              className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-[2px] bg-[#100526] hover:bg-white/10 text-white font-mono text-xs font-bold border border-white/10 flex items-center gap-1.5 cursor-pointer transition"
              title="Quản lý danh sách thí sinh trên sân khấu"
            >
              <Users className="w-3.5 h-3.5 text-sky-400" />
              <span className="tabular-nums">Thí Sinh ({gameState.teams?.length || 4})</span>
            </button>
          )}

          {onOpenEventSchedule && (
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                soundFx.playClick();
                onOpenEventSchedule();
              }}
              className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-[2px] bg-[#100526] hover:bg-white/10 text-white font-mono text-xs font-bold border border-white/10 flex items-center gap-1.5 cursor-pointer transition"
              title="Điều chỉnh lịch trình và tiêu đề trận đấu"
            >
              <Calendar className="w-3.5 h-3.5 text-[#B6A6D8]" />
              <span>Lịch Trình</span>
            </button>
          )}
        </div>
      </div>

      {/* ================= 2. MAIN 12-COLUMN OPERATOR GRID ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-start">
        {/* ================= LEFT / PRIMARY CONSOLE (COL 7–8) ================= */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-3">
          {/* Segmented Tab Header for Left Container */}
          <div className="p-1 rounded-[2px] border border-white/10 bg-[#100526] flex items-center justify-between gap-1 overflow-x-auto scrollbar-none">
            <div className="flex items-center gap-1 min-w-max">
              <button
                type="button"
                id="tab-btn-dash-stage"
                onClick={() => {
                  vibrateTap();
                  setLeftTab('STAGE');
                }}
                className={`min-h-[40px] sm:min-h-[36px] px-3.5 py-1.5 rounded-[2px] text-xs font-mono font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                  leftTab === 'STAGE'
                    ? 'bg-[#F7CAC9] text-[#190839] border-[#F7CAC9]'
                    : 'border-transparent text-white/65 hover:text-white hover:bg-white/5'
                }`}
              >
                <Zap className={`w-3.5 h-3.5 ${leftTab === 'STAGE' ? 'text-[#190839]' : 'text-amber-300'}`} />
                <span>01. ĐIỀU HÀNH SÂN KHẤU</span>
                {gameState.status === 'ACTIVE' && (
                  <span className="w-1.5 h-1.5 rounded-[1px] bg-emerald-400" />
                )}
              </button>

              <button
                type="button"
                id="tab-btn-dash-interaction"
                onClick={() => {
                  vibrateTap();
                  setLeftTab('INTERACTION');
                }}
                className={`min-h-[40px] sm:min-h-[36px] px-3.5 py-1.5 rounded-[2px] text-xs font-mono font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                  leftTab === 'INTERACTION'
                    ? 'bg-[#F7CAC9] text-[#190839] border-[#F7CAC9]'
                    : 'border-transparent text-white/65 hover:text-white hover:bg-white/5'
                }`}
              >
                <MessageSquare className={`w-3.5 h-3.5 ${leftTab === 'INTERACTION' ? 'text-[#190839]' : 'text-sky-300'}`} />
                <span>02. TƯƠNG TÁC KHÁN GIẢ</span>
              </button>

              <button
                type="button"
                id="tab-btn-dash-config"
                onClick={() => {
                  vibrateTap();
                  setLeftTab('CONFIG');
                }}
                className={`min-h-[40px] sm:min-h-[36px] px-3.5 py-1.5 rounded-[2px] text-xs font-mono font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                  leftTab === 'CONFIG'
                    ? 'bg-[#F7CAC9] text-[#190839] border-[#F7CAC9]'
                    : 'border-transparent text-white/65 hover:text-white hover:bg-white/5'
                }`}
              >
                <SlidersHorizontal className={`w-3.5 h-3.5 ${leftTab === 'CONFIG' ? 'text-[#190839]' : 'text-rose-300'}`} />
                <span>03. TIẾN TRÌNH & CẤU HÌNH</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleQuickNav('KDC')}
              className="text-[11px] font-mono text-[#F7CAC9] hover:text-white hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-[2px] hover:bg-white/5 cursor-pointer shrink-0"
              title="Chuyển sang giao diện Đấu Trường Đầy Đủ"
            >
              <span>Vào Sàn Đấu</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>

          {/* Tab 1 Body: STAGE ARENA CONSOLE */}
          {leftTab === 'STAGE' && (
            <div className="space-y-3">
              {/* Active Question Preview & Live Control Card */}
              <div className="p-4 sm:p-5 rounded-[2px] border border-white/10 bg-[#160832] space-y-3.5">
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="font-bold text-[#F7CAC9] uppercase tracking-wider">
                      {gameState.round_name || 'Vòng 1: Khởi Động'}
                    </span>
                    <span className="text-white/30">·</span>
                    <span className="text-white/70">
                      Mã: <strong className="text-white font-bold tabular-nums">{gameState.question_id || 'Chưa nạp'}</strong>
                    </span>
                    {gameState.round_type && (
                      <>
                        <span className="text-white/30">·</span>
                        <span className="text-sky-300">{gameState.round_type}</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {onNavigatePrevQuestion && (
                      <button
                        type="button"
                        onClick={onNavigatePrevQuestion}
                        className="min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] px-2 rounded-[2px] bg-[#100526] hover:bg-white/10 text-white border border-white/10 flex items-center justify-center transition cursor-pointer"
                        title="Lùi về câu hỏi trước (Phím [)"
                        aria-label="Câu trước"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                    )}
                    {onNavigateNextQuestion && (
                      <button
                        type="button"
                        onClick={onNavigateNextQuestion}
                        className="min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] px-2 rounded-[2px] bg-[#100526] hover:bg-white/10 text-white border border-white/10 flex items-center justify-center transition cursor-pointer"
                        title="Tiến sang câu hỏi tiếp (Phím ])"
                        aria-label="Câu tiếp theo"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Question Text */}
                <div className="min-h-[52px] flex items-center">
                  <p className="text-sm sm:text-base font-semibold text-white leading-relaxed [text-wrap:balance]">
                    {gameState.question_text || '(Chưa nạp nội dung câu hỏi lên sàn đấu. Bấm "Mở Ngân Hàng Đề" để chọn câu hỏi.)'}
                  </p>
                </div>

                {/* Options List with Live Distribution Bars */}
                {activeOptionsList.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {activeOptionsList.map((opt) => {
                      const isCorrect = gameState.status === 'REVEAL' && isCurrentCorrect(opt.key);
                      return (
                        <div
                          key={opt.key}
                          className={`relative p-2.5 rounded-[2px] border transition flex items-center justify-between gap-2 overflow-hidden ${
                            isCorrect
                              ? 'bg-emerald-950/40 border-emerald-400/70 text-emerald-200 font-bold'
                              : 'bg-[#100526] border-white/10 text-white/90'
                          }`}
                        >
                          {/* Vote progress fill bar behind text */}
                          {voteStats.total > 0 && (
                            <div
                              className={`absolute inset-y-0 left-0 pointer-events-none transition-all duration-300 ${
                                isCorrect ? 'bg-emerald-500/20' : 'bg-[#F7CAC9]/12'
                              }`}
                              style={{ width: `${opt.pct}%` }}
                            />
                          )}
                          <div className="relative z-10 flex items-center gap-2 min-w-0">
                            <span className="w-6 h-6 rounded-[2px] bg-white/10 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                              {opt.key}
                            </span>
                            <span className="text-xs truncate">{opt.text}</span>
                          </div>
                          <span className="relative z-10 font-mono text-[11px] font-bold text-white/70 tabular-nums shrink-0">
                            {opt.votes} ({opt.pct}%)
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Stage Execution Toolbar (>= 44px hitboxes) */}
                <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2">
                  {/* Master Action Button based on Current Status */}
                  {gameState.status === 'STANDBY' && onStartQuestion && (
                    <button
                      type="button"
                      id="btn-dash-start-question"
                      onClick={() => {
                        vibrateSuccess();
                        onStartQuestion();
                      }}
                      className="min-h-[44px] px-4 py-2 rounded-[2px] bg-emerald-600 hover:bg-emerald-500 text-white font-mono font-bold text-xs flex items-center gap-2 cursor-pointer shadow-md shadow-emerald-950/40 active:scale-95 transition"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>BẮT ĐẦU CÂU HỎI (SPACE)</span>
                    </button>
                  )}

                  {gameState.status === 'ACTIVE' && onLockVoting && (
                    <button
                      type="button"
                      id="btn-dash-lock-voting"
                      onClick={() => {
                        vibrateWarning();
                        onLockVoting();
                      }}
                      className="min-h-[44px] px-4 py-2 rounded-[2px] bg-amber-500 hover:bg-amber-400 text-slate-950 font-mono font-bold text-xs flex items-center gap-2 cursor-pointer shadow-md shadow-amber-950/40 active:scale-95 transition"
                    >
                      <Lock className="w-4 h-4" />
                      <span>KHÓA BÌNH CHỌN (SPACE)</span>
                    </button>
                  )}

                  {gameState.status === 'LOCKED' && onRevealResults && (
                    <button
                      type="button"
                      id="btn-dash-reveal-results"
                      onClick={() => {
                        vibrateSuccess();
                        onRevealResults();
                      }}
                      className="min-h-[44px] px-4 py-2 rounded-[2px] bg-purple-600 hover:bg-purple-500 text-white font-mono font-bold text-xs flex items-center gap-2 cursor-pointer shadow-md shadow-purple-950/40 active:scale-95 transition"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>CÔNG BỐ ĐÁP ÁN (SPACE)</span>
                    </button>
                  )}

                  {gameState.status === 'REVEAL' && onReturnToStandby && (
                    <button
                      type="button"
                      id="btn-dash-return-standby"
                      onClick={() => {
                        vibrateTap();
                        onReturnToStandby();
                      }}
                      className="min-h-[44px] px-4 py-2 rounded-[2px] bg-sky-600 hover:bg-sky-500 text-white font-mono font-bold text-xs flex items-center gap-2 cursor-pointer shadow-md shadow-sky-950/40 active:scale-95 transition"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>CHỜ CÂU HỎI TIẾP (R)</span>
                    </button>
                  )}

                  {/* Secondary Quick Action Buttons */}
                  {onEliminateRandom2Options && (
                    <button
                      type="button"
                      onClick={onEliminateRandom2Options}
                      className="min-h-[44px] px-3 py-2 rounded-[2px] bg-white/5 hover:bg-white/10 text-rose-300 hover:text-white border border-white/10 font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                      title="Loại ngẫu nhiên 2 phương án sai (50:50)"
                    >
                      <Zap className="w-3.5 h-3.5 text-rose-400" />
                      <span>Loại 2 Sai</span>
                    </button>
                  )}

                  {onOpenAiTranslateModal && (
                    <button
                      type="button"
                      onClick={onOpenAiTranslateModal}
                      className="min-h-[44px] px-3 py-2 rounded-[2px] bg-white/5 hover:bg-white/10 text-sky-300 hover:text-white border border-white/10 font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                      title="Chuyển ngữ đề thi sang Tiếng Anh, Tiếng Hàn, Tiếng Trung"
                    >
                      <Globe className="w-3.5 h-3.5 text-sky-400" />
                      <span>Dịch Đề AI</span>
                    </button>
                  )}

                  {onToggleLiveQrModal && (
                    <button
                      type="button"
                      onClick={onToggleLiveQrModal}
                      className="min-h-[44px] px-3 py-2 rounded-[2px] bg-white/5 hover:bg-white/10 text-purple-300 hover:text-white border border-white/10 font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                      title="Mở mã QR truy cập cho khán giả hội trường"
                    >
                      <QrCode className="w-3.5 h-3.5 text-purple-400" />
                      <span>Mã QR</span>
                    </button>
                  )}

                  {/* Quick Question Bank selector shortcut */}
                  <button
                    type="button"
                    onClick={() => handleQuickNav('QUESTIONS')}
                    className="min-h-[44px] px-3 py-2 rounded-[2px] bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/10 font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ml-auto"
                    title="Mở Ngân Hàng Đề Thi để chọn câu hỏi khác"
                  >
                    <ListPlus className="w-3.5 h-3.5" />
                    <span>Đổi Câu Hỏi</span>
                  </button>
                </div>
              </div>

              {/* 4 Rounds Fast Navigator Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 border border-white/10 rounded-[2px] bg-[#160832] divide-x divide-y sm:divide-y-0 divide-white/10 overflow-hidden">
                {[
                  { id: 'KDC', label: '1. Khởi Động', icon: Zap, color: 'text-sky-300', desc: '45 câu trắc nghiệm' },
                  { id: 'VCNV', label: '2. Chướng Ngại Vật', icon: LayoutGrid, color: 'text-orange-300', desc: '4 hàng & trung tâm' },
                  { id: 'TT', label: '3. Tăng Tốc', icon: Flame, color: 'text-rose-300', desc: 'Sắp xếp & 6 phương án' },
                  { id: 'VD', label: '4. Về Đích', icon: Target, color: 'text-emerald-300', desc: 'Gói điểm & ngôi sao' },
                ].map((round) => (
                  <button
                    key={round.id}
                    type="button"
                    onClick={() => handleQuickNav(round.id)}
                    className="min-h-[54px] p-3 hover:bg-white/5 text-left cursor-pointer transition group"
                  >
                    <div className="flex items-center gap-1.5 font-bold text-xs mb-0.5">
                      <round.icon className={`w-3.5 h-3.5 ${round.color}`} />
                      <span className="text-white group-hover:text-[#F7CAC9] transition-colors">{round.label}</span>
                    </div>
                    <p className="text-[11px] text-white/45 font-mono truncate">{round.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Tab 2 Body: AUDIENCE INTERACTION HUB */}
          {leftTab === 'INTERACTION' && (
            <div className="p-4 sm:p-5 rounded-[2px] border border-white/10 bg-[#160832] space-y-3.5">
              <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                <span className="text-xs font-mono font-bold text-white/80 uppercase tracking-wider">
                  Các Phân Hệ Tương Tác Sân Khấu Trực Tiếp
                </span>
                <span className="text-[11px] font-mono text-white/45">1-click để điều khiển</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 border border-white/10 rounded-[2px] bg-[#100526] divide-y sm:divide-x divide-white/10 overflow-hidden">
                <button
                  type="button"
                  onClick={() => handleQuickNav('QA_MANAGER')}
                  className="min-h-[68px] p-3.5 hover:bg-white/5 text-left transition cursor-pointer flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-[2px] bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 flex items-center justify-center shrink-0">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-white mb-0.5">Hỏi Đáp (Q&A) Khán Giả</h4>
                    <p className="text-[11px] text-white/50">Duyệt và đẩy câu hỏi khán giả lên màn chiếu lớn</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickNav('CHAT_MANAGER')}
                  className="min-h-[68px] p-3.5 hover:bg-white/5 text-left transition cursor-pointer flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-[2px] bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 flex items-center justify-center shrink-0">
                    <Radio className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-white mb-0.5">Chat & Cổ Vũ Trực Tuyến</h4>
                    <p className="text-[11px] text-white/50">Kiểm duyệt lời cổ vũ và phát sóng chạy chữ</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickNav('POLL_MANAGER')}
                  className="min-h-[68px] p-3.5 hover:bg-white/5 text-left transition cursor-pointer flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-[2px] bg-amber-500/15 border border-amber-500/30 text-amber-300 flex items-center justify-center shrink-0">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-white mb-0.5">Khảo Sát Nhanh (Live Poll)</h4>
                    <p className="text-[11px] text-white/50">Phát động thăm dò ý kiến khẩn cấp tại hội trường</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickNav('WORD_CLOUD')}
                  className="min-h-[68px] p-3.5 hover:bg-white/5 text-left transition cursor-pointer flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-[2px] bg-sky-500/15 border border-sky-500/30 text-sky-300 flex items-center justify-center shrink-0">
                    <Cloud className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-white mb-0.5">Mây Từ Khóa Hội Trường</h4>
                    <p className="text-[11px] text-white/50">Trực quan hóa cảm xúc và từ khóa khán giả gửi về</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickNav('LUCKY_DRAW')}
                  className="min-h-[68px] p-3.5 hover:bg-white/5 text-left transition cursor-pointer flex items-start gap-3 sm:col-span-2"
                >
                  <div className="w-9 h-9 rounded-[2px] bg-[#F7CAC9]/15 border border-[#F7CAC9]/30 text-[#F7CAC9] flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-white mb-0.5">Quay Số May Mắn (Lucky Draw)</h4>
                    <p className="text-[11px] text-white/50">Quay thưởng ngẫu nhiên theo UID/MSSV khán giả có mặt</p>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Tab 3 Body: LIFECYCLE & MATCH CONFIG */}
          {leftTab === 'CONFIG' && (
            <div className="space-y-3">
              {/* Event Lifecycle Master Control */}
              <div className="p-4 sm:p-5 rounded-[2px] border border-white/10 bg-[#160832] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
                  <div className="space-y-0.5">
                    <span className="text-xs font-mono font-bold text-white/80 uppercase tracking-wider block">
                      Điều Phối Tiến Trình Sự Kiện Toàn Cục
                    </span>
                    <p className="text-xs text-white/55 font-mono">
                      {isScheduled
                        ? 'Khán giả đang ở Phòng Chờ Khai Mạc.'
                        : isLive
                        ? 'Sự kiện đang phát sóng trực tiếp.'
                        : isConcluded
                        ? 'Sự kiện đã khép lại và bế mạc.'
                        : 'Chế độ thử nghiệm tự do.'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {onStartEvent && (
                      <button
                        type="button"
                        onClick={onStartEvent}
                        disabled={isLive}
                        className={`min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-[2px] font-mono font-bold text-xs flex items-center gap-1.5 transition ${
                          isLive
                            ? 'bg-white/5 text-white/30 border border-white/5 cursor-not-allowed'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Khai Mạc Trận Đấu</span>
                      </button>
                    )}

                    {onEndEvent && (
                      <button
                        type="button"
                        onClick={onEndEvent}
                        disabled={isConcluded || !isLive}
                        className={`min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-[2px] font-mono font-bold text-xs flex items-center gap-1.5 transition ${
                          isConcluded || !isLive
                            ? 'bg-white/5 text-white/30 border border-white/5 cursor-not-allowed'
                            : 'bg-rose-600 hover:bg-rose-500 text-white cursor-pointer'
                        }`}
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>Bế Mạc Sự Kiện</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Match Preset Section */}
                <AdminMatchConfigSection
                  gameState={gameState}
                  onOpenFullScheduleModal={onOpenEventSchedule}
                  onOpenContestantsModal={onOpenContestantsModal}
                  triggerToast={triggerToast}
                />
              </div>
            </div>
          )}
        </div>

        {/* ================= RIGHT / TELEMETRY & TOOLS (COL 4–5) ================= */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-3">
          {/* Segmented Tab Header for Right Container */}
          <div className="p-1 rounded-[2px] border border-white/10 bg-[#100526] flex items-center justify-between gap-1 overflow-x-auto scrollbar-none">
            <div className="flex items-center gap-1 min-w-max">
              <button
                type="button"
                id="tab-btn-dash-telemetry"
                onClick={() => {
                  vibrateTap();
                  setRightTab('TELEMETRY');
                }}
                className={`min-h-[40px] sm:min-h-[36px] px-3 py-1.5 rounded-[2px] text-xs font-mono font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                  rightTab === 'TELEMETRY'
                    ? 'bg-[#F7CAC9] text-[#190839] border-[#F7CAC9]'
                    : 'border-transparent text-white/65 hover:text-white hover:bg-white/5'
                }`}
              >
                <Radio className={`w-3.5 h-3.5 ${rightTab === 'TELEMETRY' ? 'text-[#190839]' : 'text-emerald-400'}`} />
                <span>CHỈ SỐ LIVE</span>
              </button>

              <button
                type="button"
                id="tab-btn-dash-results"
                onClick={() => {
                  vibrateTap();
                  setRightTab('RESULTS');
                }}
                className={`min-h-[40px] sm:min-h-[36px] px-3 py-1.5 rounded-[2px] text-xs font-mono font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                  rightTab === 'RESULTS'
                    ? 'bg-[#F7CAC9] text-[#190839] border-[#F7CAC9]'
                    : 'border-transparent text-white/65 hover:text-white hover:bg-white/5'
                }`}
              >
                <Trophy className={`w-3.5 h-3.5 ${rightTab === 'RESULTS' ? 'text-[#190839]' : 'text-amber-300'}`} />
                <span>KẾT QUẢ & SPSS</span>
              </button>

              <button
                type="button"
                id="tab-btn-dash-system"
                onClick={() => {
                  vibrateTap();
                  setRightTab('SYSTEM');
                }}
                className={`min-h-[40px] sm:min-h-[36px] px-3 py-1.5 rounded-[2px] text-xs font-mono font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                  rightTab === 'SYSTEM'
                    ? 'bg-[#F7CAC9] text-[#190839] border-[#F7CAC9]'
                    : 'border-transparent text-white/65 hover:text-white hover:bg-white/5'
                }`}
              >
                <Shield className={`w-3.5 h-3.5 ${rightTab === 'SYSTEM' ? 'text-[#190839]' : 'text-sky-400'}`} />
                <span>BẢO MẬT</span>
              </button>
            </div>
          </div>

          {/* Tab 1 Body: REALTIME TELEMETRY */}
          {rightTab === 'TELEMETRY' && (
            <div className="space-y-3">
              {/* 4 Compact Telemetry Metric Matrix (hairline divided, flat) */}
              <div className="grid grid-cols-2 rounded-[2px] border border-white/10 bg-[#160832] divide-x divide-y divide-white/10 overflow-hidden">
                {/* KPI 1: Audience */}
                <div className="p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-white/50 text-[10px] font-mono uppercase tracking-wider font-bold">
                    <span>Khán Giả</span>
                    <Users className="w-3.5 h-3.5 text-sky-400" />
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-black font-mono text-white tabular-nums">
                      {activeCount}
                    </span>
                    <span className="text-[10px] text-white/45 font-mono">thiết bị</span>
                  </div>
                  <div className="text-[10px] text-emerald-400 font-mono truncate">
                    Firestore Stream Nominal
                  </div>
                </div>

                {/* KPI 2: Live Votes */}
                <div className="p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-white/50 text-[10px] font-mono uppercase tracking-wider font-bold">
                    <span>Đã Nộp Bài</span>
                    <BarChart3 className="w-3.5 h-3.5 text-[#F7CAC9]" />
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-black font-mono text-white tabular-nums">
                      {voteStats.total}
                    </span>
                    <span className="text-[10px] text-white/45 font-mono tabular-nums">
                      / {activeCount || 0}
                    </span>
                  </div>
                  <div className="text-[10px] text-[#B6A6D8] font-mono truncate tabular-nums">
                    {activeCount > 0 ? Math.round((voteStats.total / activeCount) * 100) : 0}% hội trường
                  </div>
                </div>

                {/* KPI 3: Question State */}
                <div className="p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-white/50 text-[10px] font-mono uppercase tracking-wider font-bold">
                    <span>Trạng Thái</span>
                    <Target className="w-3.5 h-3.5 text-amber-400" />
                  </div>
                  <div className="text-sm font-bold font-mono text-white truncate">
                    {stageStatus.label}
                  </div>
                  <div className="text-[10px] text-amber-300/80 font-mono truncate tabular-nums">
                    {gameState.question_id || 'Chưa nạp'} ({gameState.status})
                  </div>
                </div>

                {/* KPI 4: Audience Battery Health */}
                <div className="p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-white/50 text-[10px] font-mono uppercase tracking-wider font-bold">
                    <span>Pin Khán Giả</span>
                    <Zap className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <div className="pt-0.5">
                    <AggregateBatteryIndicator triggerToast={triggerToast} />
                  </div>
                </div>
              </div>

              {/* Quick Network & Stream Health Card */}
              <div className="p-3.5 rounded-[2px] border border-white/10 bg-[#160832] space-y-2">
                <div className="flex items-center justify-between text-xs font-mono font-bold text-white/80">
                  <span className="flex items-center gap-1.5">
                    <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Hạ Tầng Kết Nối Phát Sóng</span>
                  </span>
                  <span className="text-[10px] text-emerald-400 font-mono">ONLINE</span>
                </div>
                <p className="text-[11px] text-white/55 leading-relaxed font-mono">
                  Đồng bộ song song qua Firestore delta listener và Express lightweight proxy. Hàng đợi ngoại tuyến IndexedDB sẵn sàng chống nghẽn WiFi.
                </p>
              </div>
            </div>
          )}

          {/* Tab 2 Body: RESULTS & SPSS */}
          {rightTab === 'RESULTS' && (
            <div className="p-4 rounded-[2px] border border-white/10 bg-[#160832] space-y-3">
              <span className="text-xs font-mono font-bold text-white/80 uppercase tracking-wider block border-b border-white/10 pb-2">
                Báo Cáo & Số Liệu Nghiên Cứu Khảo Thí
              </span>

              <div className="divide-y divide-white/10 border border-white/10 rounded-[2px] bg-[#100526] overflow-hidden">
                <button
                  type="button"
                  onClick={() => handleQuickNav('STATS')}
                  className="w-full min-h-[54px] p-3 hover:bg-white/5 text-left transition flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Trophy className="w-4 h-4 text-teal-400 shrink-0" />
                    <div>
                      <h4 className="text-xs font-bold text-white">Bảng Xếp Hạng & Phân Tích SPSS</h4>
                      <p className="text-[11px] text-white/50">Tính toán độ phân cách, Cronbach Alpha và xuất CSV</p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-white/40" />
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickNav('POLL_HISTORY')}
                  className="w-full min-h-[54px] p-3 hover:bg-white/5 text-left transition flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <History className="w-4 h-4 text-pink-400 shrink-0" />
                    <div>
                      <h4 className="text-xs font-bold text-white">Lịch Sử Khảo Sát (Poll Archive)</h4>
                      <p className="text-[11px] text-white/50">Xem lại tỉ lệ bình chọn các vòng trước</p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-white/40" />
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickNav('SNAPSHOTS')}
                  className="w-full min-h-[54px] p-3 hover:bg-white/5 text-left transition flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Camera className="w-4 h-4 text-cyan-400 shrink-0" />
                    <div>
                      <h4 className="text-xs font-bold text-white">Khoảnh Khắc Phát Sóng</h4>
                      <p className="text-[11px] text-white/50 tabular-nums">Lưu vết hình ảnh ({snapshotCount} bản ghi chụp nhanh)</p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-white/40" />
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickNav('ACTIVITY_LOG')}
                  className="w-full min-h-[54px] p-3 hover:bg-white/5 text-left transition flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-lime-400 shrink-0" />
                    <div>
                      <h4 className="text-xs font-bold text-white">Nhật Ký Kiểm Toán (Audit Log)</h4>
                      <p className="text-[11px] text-white/50">Theo dõi toàn bộ can thiệp của kỹ thuật viên</p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-white/40" />
                </button>
              </div>
            </div>
          )}

          {/* Tab 3 Body: SECURITY & SHORTCUTS */}
          {rightTab === 'SYSTEM' && (
            <div className="p-4 rounded-[2px] border border-white/10 bg-[#160832] space-y-3">
              <span className="text-xs font-mono font-bold text-white/80 uppercase tracking-wider block border-b border-white/10 pb-2">
                Bảo Mật Phòng Thi & Tiện Ích Sân Khấu
              </span>

              <div className="divide-y divide-white/10 border border-white/10 rounded-[2px] bg-[#100526] overflow-hidden">
                {/* Anti Exit Guard Toggle */}
                <div className="p-3 flex items-center justify-between gap-2">
                  <div>
                    <h5 className="text-xs font-bold text-white">Cảnh Báo Chống Thoát Tab</h5>
                    <p className="text-[11px] text-white/50">Bật thông báo khi thí sinh chuyển app</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      const nextVal = !gameState.anti_exit_protection;
                      syncService.updateGameState({ anti_exit_protection: nextVal });
                      triggerToast?.(nextVal ? 'Đã bật Cảnh báo Chống Thoát Tab' : 'Đã tắt Cảnh báo Chống Thoát Tab');
                    }}
                    className={`min-h-[38px] px-3 rounded-[2px] font-mono text-[11px] font-bold cursor-pointer transition border ${
                      gameState.anti_exit_protection
                        ? 'bg-emerald-600 text-white border-emerald-400/50'
                        : 'bg-white/10 text-white/55 border-white/10'
                    }`}
                  >
                    {gameState.anti_exit_protection ? 'BẬT' : 'TẮT'}
                  </button>
                </div>

                {/* Safe Exam Browser Toggle */}
                <div className="p-3 flex items-center justify-between gap-2">
                  <div>
                    <h5 className="text-xs font-bold text-white">Kiosk Thi Safe Exam Browser</h5>
                    <p className="text-[11px] text-white/50">Khóa trình duyệt toàn màn hình</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      const nextVal = !gameState.seb_mode_enabled;
                      syncService.updateGameState({ seb_mode_enabled: nextVal });
                      triggerToast?.(nextVal ? 'Đã kích hoạt chế độ Kiosk SEB' : 'Đã tắt chế độ Kiosk SEB');
                    }}
                    className={`min-h-[38px] px-3 rounded-[2px] font-mono text-[11px] font-bold cursor-pointer transition border ${
                      gameState.seb_mode_enabled
                        ? 'bg-[#F7CAC9] text-[#190839] border-[#F7CAC9]'
                        : 'bg-white/10 text-white/55 border-white/10'
                    }`}
                  >
                    {gameState.seb_mode_enabled ? 'BẬT' : 'TẮT'}
                  </button>
                </div>

                {/* Keyboard Shortcuts Trigger */}
                {onOpenShortcutsModal && (
                  <button
                    type="button"
                    onClick={onOpenShortcutsModal}
                    className="w-full min-h-[44px] p-3 hover:bg-white/5 text-left font-mono text-xs text-white/80 hover:text-white flex items-center justify-between transition cursor-pointer"
                  >
                    <span>Xem Bảng Phím Tắt Sân Khấu (F1–F12)</span>
                    <ChevronRight className="w-3.5 h-3.5 text-white/40" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Dedicated Studio Soundboard HUD */}
          <DirectorSoundboard
            gameState={gameState}
            triggerToast={triggerToast}
          />
        </div>
      </div>
    </div>
  );
};
