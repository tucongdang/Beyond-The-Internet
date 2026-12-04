import React, { useState, useEffect, useMemo } from 'react';
import {
  Clapperboard,
  Mic,
  FileEdit,
  X,
  Play,
  Lock,
  Eye,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  RefreshCw,
  Volume2,
  CheckCircle2,
  Save,
  TrendingUp,
  Maximize2,
  AlertCircle,
  Radio
} from 'lucide-react';
import { GameState, UserResponse } from '../types';
import { soundFx } from '../services/audioEffects';
import { vibrateTap, vibrateSuccess, vibrateWarning } from '../utils/hapticUtils';
import { aiExplanationService, McCoPilotResult } from '../services/aiExplanationService';
import { syncService } from '../services/syncService';
import { lazyWithRetry } from '../utils/lazyWithRetry';

const AdminAiStudioModal = lazyWithRetry(
  () => import('./AdminAiStudioModal').then((m) => ({ default: m.AdminAiStudioModal })),
  'AdminAiStudioModal'
);

export type AdminAssistantTab = 'dispatch' | 'mc' | 'script';

export interface AdminAssistantPanelProps {
  gameState: GameState;
  responses?: Record<string, UserResponse>;
  activeCount?: number;
  onStartQuestion?: () => void;
  onLockVoting?: () => void;
  onRevealResults?: () => void;
  onReturnToStandby?: () => void;
  onNavigateNext?: () => void;
  onNavigatePrev?: () => void;
  triggerHudToast?: (key: string, text: string) => void;
  className?: string;
}

export const AdminAssistantPanel: React.FC<AdminAssistantPanelProps> = React.memo(({
  gameState,
  responses = {},
  activeCount = 0,
  onStartQuestion,
  onLockVoting,
  onRevealResults,
  onReturnToStandby,
  onNavigateNext,
  onNavigatePrev,
  triggerHudToast,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminAssistantTab>('dispatch');
  const [showStudioModal, setShowStudioModal] = useState(false);
  const [studioModalTab, setStudioModalTab] = useState<'translate' | 'mc_copilot'>('translate');

  // ==========================================
  // TAB 1: Director Dispatch & Announcer State
  // ==========================================
  const [announcerDraft, setAnnouncerDraft] = useState('');
  const [isSendingAnnouncer, setIsSendingAnnouncer] = useState(false);
  const [dispatchNotice, setDispatchNotice] = useState<string | null>(null);

  // ==========================================
  // TAB 2: MC Co-Pilot Telemetry State
  // ==========================================
  const [mcResult, setMcResult] = useState<McCoPilotResult | null>(null);
  const [mcScriptDraft, setMcScriptDraft] = useState('');
  const [isGeneratingMc, setIsGeneratingMc] = useState(false);
  const [isPushingMc, setIsPushingMc] = useState(false);

  const voteStats = useMemo(() => {
    const counts: Record<string, number> = {};
    let total = 0;
    Object.values(responses || {}).forEach((r) => {
      const choice = (r?.choice || '').trim().toUpperCase();
      if (choice) {
        counts[choice] = (counts[choice] || 0) + 1;
        total++;
      }
    });
    const percentages: Record<string, number> = {};
    Object.keys(counts).forEach((k) => {
      percentages[k] = total > 0 ? Math.round((counts[k] / total) * 100) : 0;
    });
    return { counts, percentages, total };
  }, [responses]);

  const optionKeys = useMemo(() => {
    const keys = Object.keys(gameState.options || {});
    if (keys.length > 0) return keys.slice(0, 6);
    const voteKeys = Object.keys(voteStats.counts);
    return voteKeys.length > 0 ? voteKeys.slice(0, 6) : ['A', 'B', 'C', 'D'];
  }, [gameState.options, voteStats.counts]);

  // ==========================================
  // TAB 3: Live Script Hotfix State
  // ==========================================
  const [draftQuestionText, setDraftQuestionText] = useState(gameState.question_text || '');
  const [draftOptions, setDraftOptions] = useState<Record<string, string>>(gameState.options || {});
  const [draftExplanation, setDraftExplanation] = useState(gameState.explanation || '');
  const [draftTimeLimit, setDraftTimeLimit] = useState<number>(gameState.time_limit || 20);
  const [isSavingScript, setIsSavingScript] = useState(false);
  const [scriptSaveNotice, setScriptSaveNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setDraftQuestionText(gameState.question_text || '');
    setDraftOptions(gameState.options || {});
    setDraftExplanation(gameState.explanation || '');
    setDraftTimeLimit(gameState.time_limit || 20);
    setScriptSaveNotice(null);
  }, [
    gameState.question_id,
    gameState.question_text,
    gameState.options,
    gameState.explanation,
    gameState.time_limit
  ]);

  const notifyHud = (key: string, msg: string) => {
    setDispatchNotice(msg);
    triggerHudToast?.(key, msg);
    setTimeout(() => setDispatchNotice(null), 2600);
  };

  const handleStageTransition = async (action: 'START' | 'LOCK' | 'REVEAL' | 'STANDBY') => {
    soundFx.playClick();
    vibrateTap();
    try {
      if (action === 'START') {
        if (onStartQuestion) onStartQuestion();
        else await syncService.updateGameState({ status: 'ACTIVE', server_start_time: Date.now() });
        notifyHud('DIR', 'Đã phát tín hiệu bắt đầu câu hỏi');
      } else if (action === 'LOCK') {
        if (onLockVoting) onLockVoting();
        else await syncService.updateGameState({ status: 'LOCKED' });
        notifyHud('DIR', 'Đã khóa cổng bình chọn');
      } else if (action === 'REVEAL') {
        if (onRevealResults) onRevealResults();
        else await syncService.updateGameState({ status: 'REVEAL' });
        notifyHud('DIR', 'Đã mở đáp án chính thức');
      } else {
        if (onReturnToStandby) onReturnToStandby();
        else await syncService.updateGameState({ status: 'STANDBY' });
        notifyHud('DIR', 'Đã đưa sân khấu về trạng thái chờ');
      }
      vibrateSuccess();
    } catch (err) {
      console.error('[AdminAssistantPanel] Stage transition error:', err);
      vibrateWarning();
    }
  };

  const handleBroadcastCue = async (presetText?: string) => {
    const text = (presetText || announcerDraft).trim();
    if (!text) return;
    setIsSendingAnnouncer(true);
    soundFx.playClick();
    vibrateTap();
    try {
      await syncService.updateGameState({
        announcer_overlay: {
          id: `dir_cue_${Date.now()}`,
          text,
          active: true,
          type: 'INFO',
          speed: 'NORMAL',
          repeat: true,
          updated_at: Date.now()
        }
      });
      if (!presetText) setAnnouncerDraft('');
      vibrateSuccess();
      notifyHud('CUE', 'Đã phát tín hiệu điều phối lên sân khấu');
    } catch (err) {
      console.error('[AdminAssistantPanel] Failed to broadcast cue:', err);
      vibrateWarning();
    } finally {
      setIsSendingAnnouncer(false);
    }
  };

  const handleClearAnnouncer = async () => {
    soundFx.playClick();
    vibrateTap();
    try {
      await syncService.updateGameState({ announcer_overlay: null });
      notifyHud('CUE', 'Đã tắt bảng thông báo sân khấu');
    } catch (err) {
      console.error('[AdminAssistantPanel] Failed to clear announcer:', err);
    }
  };

  const handleGenerateMc = async () => {
    setIsGeneratingMc(true);
    soundFx.playClick();
    vibrateTap();
    try {
      const result = await aiExplanationService.getMcCoPilotCommentary(
        gameState.question_text || '',
        (gameState.correct_key || 'A').toUpperCase(),
        voteStats.counts,
        voteStats.percentages,
        voteStats.total
      );
      setMcResult(result);
      setMcScriptDraft(result.mcLine || '');
      vibrateSuccess();
    } catch {
      const fallback: McCoPilotResult = {
        headline: 'NHỊP ĐỘ HỘI TRƯỜNG ĐANG TĂNG CAO',
        mcLine: `Đã ghi nhận ${voteStats.total} phản hồi từ khán phòng. Xin mời MC chuẩn bị công bố diễn biến tiếp theo!`
      };
      setMcResult(fallback);
      setMcScriptDraft(fallback.mcLine);
    } finally {
      setIsGeneratingMc(false);
    }
  };

  const handlePushMcLine = async () => {
    const line = mcScriptDraft.trim();
    if (!line) return;
    setIsPushingMc(true);
    soundFx.playClick();
    try {
      await syncService.updateGameState({
        announcer_overlay: {
          id: `mc_dir_${Date.now()}`,
          text: mcResult?.headline ? `[MC] ${mcResult.headline}: ${line}` : `[MC] ${line}`,
          active: true,
          type: 'INFO',
          speed: 'NORMAL',
          repeat: true,
          updated_at: Date.now()
        }
      });
      vibrateSuccess();
      notifyHud('MC', 'Đã gửi lời dẫn lên màn hình MC');
    } catch (err) {
      console.error('[AdminAssistantPanel] Push MC line failed:', err);
      vibrateWarning();
    } finally {
      setIsPushingMc(false);
    }
  };

  const handleApplyScriptFix = async () => {
    if (!draftQuestionText.trim()) {
      vibrateWarning();
      setScriptSaveNotice({ type: 'err', text: 'Nội dung câu hỏi không được để trống.' });
      return;
    }

    setIsSavingScript(true);
    setScriptSaveNotice(null);
    soundFx.playClick();

    try {
      await syncService.updateGameState({
        question_text: draftQuestionText.trim(),
        options: draftOptions,
        explanation: draftExplanation.trim(),
        time_limit: Math.max(5, Math.min(300, Number(draftTimeLimit) || 20)),
        last_updated: Date.now()
      });
      vibrateSuccess();
      setScriptSaveNotice({
        type: 'ok',
        text: 'Đã cập nhật trực tiếp kịch bản lên máy chiếu & thiết bị khán giả.'
      });
      triggerHudToast?.('SCRIPT', 'Đã sửa nóng kịch bản câu hỏi trực tiếp');
    } catch (err) {
      console.error('[AdminAssistantPanel] Live script hotfix failed:', err);
      vibrateWarning();
      setScriptSaveNotice({
        type: 'err',
        text: 'Không thể lưu thay đổi lên máy chủ lúc này.'
      });
    } finally {
      setIsSavingScript(false);
    }
  };

  const statusLabel = gameState.status || 'STANDBY';
  const roundLabel = gameState.round_name?.trim() || 'Sẵn sàng';

  return (
    <>
      {/* Collapsed Director Trigger */}
      {!isOpen && (
        <button
          type="button"
          id="btn-admin-assistant-panel"
          onClick={() => {
            soundFx.playTing();
            vibrateTap();
            setIsOpen(true);
          }}
          className={`fixed bottom-5 right-5 z-40 min-h-[44px] px-3.5 py-2.5 rounded-[4px] bg-[#160832]/88 hover:bg-[#210D47]/95 backdrop-blur-[24px] border border-cyan-400/35 hover:border-[#F7CAC9]/60 text-[#F5EFF9] shadow-2xl transition cursor-pointer flex items-center gap-2.5 whitespace-nowrap ${className}`}
          title={`Bảng Điều Phối Đạo Diễn (${roundLabel} · ${statusLabel})`}
          aria-label="Mở bảng điều phối đạo diễn AI"
        >
          <div className="relative flex items-center justify-center shrink-0">
            <Clapperboard className="w-5 h-5 text-cyan-300 stroke-[2.25]" />
            <span
              className={`absolute -top-1 -right-1 w-2 h-2 rounded-[2px] ${
                statusLabel === 'ACTIVE' ? 'bg-emerald-400' : 'bg-amber-300'
              }`}
            />
          </div>

          <div className="flex flex-col text-left">
            <span className="text-[11px] font-bold font-mono text-white leading-tight">
              Đạo Diễn Studio
            </span>
            <span className="text-[10px] text-white/70 font-mono tabular-nums leading-tight">
              {statusLabel} · {voteStats.total} phiếu · {activeCount} online
            </span>
          </div>
        </button>
      )}

      {/* Expanded Fluent UI v2 Acrylic Director Panel */}
      {isOpen && (
        <aside
          aria-label="Bảng điều phối đạo diễn AI"
          className={`fixed bottom-4 right-4 z-50 w-[calc(100vw-32px)] sm:w-[440px] max-h-[82vh] flex flex-col rounded-[4px] bg-[#0D0420]/90 backdrop-blur-[24px] border border-white/20 shadow-2xl overflow-hidden text-[#F5EFF9] ${className}`}
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-white/10 bg-[#160832]/85 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-[2px] bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300 shrink-0">
                <Clapperboard className="w-4 h-4 stroke-[2.25]" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white truncate">Đạo Diễn &amp; Trợ Lý MC</h3>
                <p className="text-[11px] text-white/60 font-mono truncate tabular-nums">
                  {roundLabel} <span aria-hidden="true">·</span> {statusLabel} <span aria-hidden="true">·</span> {voteStats.total} phiếu
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setStudioModalTab(activeTab === 'mc' ? 'mc_copilot' : 'translate');
                  setShowStudioModal(true);
                }}
                className="min-w-[32px] min-h-[32px] p-1.5 rounded-[2px] hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer flex items-center justify-center"
                title="Mở Studio toàn màn hình (Dịch song ngữ & MC)"
                aria-label="Mở Studio toàn màn hình"
              >
                <Maximize2 className="w-4 h-4 stroke-[2.25]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  vibrateTap();
                  setIsOpen(false);
                }}
                className="min-w-[32px] min-h-[32px] p-1.5 rounded-[2px] hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer flex items-center justify-center"
                aria-label="Thu gọn bảng đạo diễn"
              >
                <X className="w-4 h-4 stroke-[2.25]" />
              </button>
            </div>
          </div>

          {/* 3-Tab Segmented Switcher */}
          <div className="grid grid-cols-3 p-1.5 bg-[#100526]/90 border-b border-white/10 gap-1 font-mono text-xs font-bold shrink-0">
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setActiveTab('dispatch');
              }}
              className={`min-h-[36px] px-2 py-1.5 rounded-[3px] flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                activeTab === 'dispatch'
                  ? 'bg-[#F7CAC9] text-[#190839] font-black'
                  : 'text-white/70 hover:text-white hover:bg-white/5'
              }`}
            >
              <Radio className="w-3.5 h-3.5 stroke-[2.25] shrink-0" />
              <span>Điều Phối</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setActiveTab('mc');
              }}
              className={`min-h-[36px] px-2 py-1.5 rounded-[3px] flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                activeTab === 'mc'
                  ? 'bg-[#F7CAC9] text-[#190839] font-black'
                  : 'text-white/70 hover:text-white hover:bg-white/5'
              }`}
            >
              <Mic className="w-3.5 h-3.5 stroke-[2.25] shrink-0" />
              <span>Gợi Ý MC</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                setActiveTab('script');
              }}
              className={`min-h-[36px] px-2 py-1.5 rounded-[3px] flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                activeTab === 'script'
                  ? 'bg-[#F7CAC9] text-[#190839] font-black'
                  : 'text-white/70 hover:text-white hover:bg-white/5'
              }`}
            >
              <FileEdit className="w-3.5 h-3.5 stroke-[2.25] shrink-0" />
              <span>Sửa Kịch Bản</span>
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
            {dispatchNotice && (
              <div className="p-2.5 rounded-[2px] bg-emerald-950/75 border border-emerald-500/40 text-emerald-200 text-xs font-mono flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 stroke-[2.25]" />
                <span>{dispatchNotice}</span>
              </div>
            )}

            {/* TAB 1: Director Dispatch */}
            {activeTab === 'dispatch' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="text-[11px] font-mono text-white/60">
                    Điều khiển nhịp trận đấu trực tiếp
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => handleStageTransition('START')}
                      className="min-h-[38px] px-3 py-2 rounded-[3px] bg-emerald-600/90 hover:bg-emerald-500 text-white transition cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5 stroke-[2.25]" />
                      <span>Phát Câu Hỏi</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStageTransition('LOCK')}
                      className="min-h-[38px] px-3 py-2 rounded-[3px] bg-amber-600/90 hover:bg-amber-500 text-white transition cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Lock className="w-3.5 h-3.5 stroke-[2.25]" />
                      <span>Khóa Bình Chọn</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStageTransition('REVEAL')}
                      className="min-h-[38px] px-3 py-2 rounded-[3px] bg-cyan-600/90 hover:bg-cyan-500 text-white transition cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5 stroke-[2.25]" />
                      <span>Mở Đáp Án</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStageTransition('STANDBY')}
                      className="min-h-[38px] px-3 py-2 rounded-[3px] bg-white/10 hover:bg-white/15 text-white transition cursor-pointer flex items-center justify-center gap-1.5 border border-white/10"
                    >
                      <RotateCcw className="w-3.5 h-3.5 stroke-[2.25]" />
                      <span>Về Chế Độ Chờ</span>
                    </button>
                  </div>

                  {(onNavigatePrev || onNavigateNext) && (
                    <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          onNavigatePrev?.();
                        }}
                        disabled={!onNavigatePrev}
                        className="min-h-[36px] px-3 py-1.5 rounded-[3px] bg-[#160832] hover:bg-white/10 border border-white/12 text-white/85 transition cursor-pointer flex items-center justify-center gap-1 disabled:opacity-40"
                      >
                        <ChevronLeft className="w-4 h-4 stroke-[2.25]" />
                        <span>Câu Trước</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          onNavigateNext?.();
                        }}
                        disabled={!onNavigateNext}
                        className="min-h-[36px] px-3 py-1.5 rounded-[3px] bg-[#160832] hover:bg-white/10 border border-white/12 text-white/85 transition cursor-pointer flex items-center justify-center gap-1 disabled:opacity-40"
                      >
                        <span>Câu Tiếp Theo</span>
                        <ChevronRight className="w-4 h-4 stroke-[2.25]" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Live Director Cue Broadcast */}
                <div className="pt-3 border-t border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-mono text-white/60">
                    <span>Tín hiệu nhắc sân khấu / MC</span>
                    {gameState.announcer_overlay?.active && (
                      <button
                        type="button"
                        onClick={handleClearAnnouncer}
                        className="text-rose-300 hover:text-rose-200 underline cursor-pointer"
                      >
                        Tắt bảng nhắc
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                    {[
                      'Còn 10 giây cuối cùng!',
                      'MC chuẩn bị giao lưu thí sinh',
                      'Ổn định trật tự trước khi công bố'
                    ].map((cue) => (
                      <button
                        key={cue}
                        type="button"
                        onClick={() => handleBroadcastCue(cue)}
                        className="px-2.5 py-1 rounded-[2px] bg-[#160832] hover:bg-white/10 border border-white/12 text-white/80 cursor-pointer transition"
                      >
                        {cue}
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={announcerDraft}
                      onChange={(e) => setAnnouncerDraft(e.target.value)}
                      placeholder="Nhập lệnh điều phối nhanh..."
                      className="flex-1 min-h-[38px] px-3 py-1.5 rounded-[2px] bg-[#100526] border border-white/15 text-xs text-white placeholder-white/40 outline-none focus:border-[#F7CAC9]"
                    />
                    <button
                      type="button"
                      onClick={() => handleBroadcastCue()}
                      disabled={!announcerDraft.trim() || isSendingAnnouncer}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-[2px] bg-[#F7CAC9] hover:bg-[#FDE2E1] text-[#190839] font-mono font-bold text-xs transition cursor-pointer disabled:opacity-50 flex items-center gap-1"
                    >
                      <Megaphone className="w-3.5 h-3.5 stroke-[2.25]" />
                      <span>Phát</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: MC Co-Pilot */}
            {activeTab === 'mc' && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-white/65">
                    Thống kê trực tiếp ({voteStats.total} phản hồi)
                  </span>
                  <button
                    type="button"
                    onClick={handleGenerateMc}
                    disabled={isGeneratingMc}
                    className="min-h-[36px] px-3 py-1.5 rounded-[2px] bg-[#F7CAC9] hover:bg-[#FDE2E1] text-[#190839] font-mono font-bold text-xs transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isGeneratingMc ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin stroke-[2.25]" />
                    ) : (
                      <TrendingUp className="w-3.5 h-3.5 stroke-[2.25]" />
                    )}
                    <span>Gợi Ý Lời Dẫn</span>
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1.5 font-mono text-xs">
                  {optionKeys.slice(0, 4).map((k) => (
                    <div key={k} className="p-2 rounded-[2px] bg-[#160832] border border-white/10 text-center">
                      <div className="text-[10px] text-white/55">{k}</div>
                      <div className="font-bold text-amber-300 tabular-nums">
                        {voteStats.percentages[k] || 0}%
                      </div>
                    </div>
                  ))}
                </div>

                {mcResult && (
                  <div className="space-y-2.5 pt-2 border-t border-white/10">
                    {mcResult.headline && (
                      <div className="text-xs font-mono font-bold text-amber-300">
                        {mcResult.headline}
                      </div>
                    )}
                    <textarea
                      rows={3}
                      value={mcScriptDraft}
                      onChange={(e) => setMcScriptDraft(e.target.value)}
                      className="w-full p-2.5 rounded-[2px] bg-[#100526] border border-white/15 text-xs sm:text-sm text-white leading-relaxed outline-none focus:border-[#F7CAC9]"
                      aria-label="Chỉnh sửa lời gợi ý cho MC"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handlePushMcLine}
                        disabled={isPushingMc || !mcScriptDraft.trim()}
                        className="flex-1 min-h-[36px] px-3 py-1.5 rounded-[2px] bg-purple-600 hover:bg-purple-500 text-white font-mono font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        <Megaphone className="w-3.5 h-3.5 stroke-[2.25]" />
                        <span>Đẩy Lên Màn Hình MC</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          if (mcScriptDraft.trim()) {
                            aiExplanationService.speakQuestionText(mcScriptDraft.trim(), 'vi');
                          }
                        }}
                        className="min-h-[36px] px-3 py-1.5 rounded-[2px] bg-white/10 hover:bg-white/15 text-white font-mono text-xs transition cursor-pointer flex items-center gap-1"
                        title="Đọc thử lời thoại"
                      >
                        <Volume2 className="w-3.5 h-3.5 stroke-[2.25]" />
                        <span>Đọc</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: Live Script Hotfix */}
            {activeTab === 'script' && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-mono text-white/60">
                    Nội dung câu hỏi đang phát
                  </label>
                  <textarea
                    rows={3}
                    value={draftQuestionText}
                    onChange={(e) => setDraftQuestionText(e.target.value)}
                    placeholder="Chưa có câu hỏi đang hoạt động..."
                    className="w-full p-2.5 rounded-[2px] bg-[#100526] border border-white/15 text-xs text-white leading-relaxed outline-none focus:border-[#F7CAC9]"
                  />
                </div>

                {Object.keys(draftOptions).length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-mono text-white/60">
                      Sửa nhanh các phương án trả lời
                    </div>
                    <div className="space-y-1.5">
                      {Object.entries(draftOptions).map(([key, val]) => (
                        <div key={key} className="flex items-center gap-2">
                          <span className="w-6 text-center font-mono font-bold text-xs text-[#F7CAC9] shrink-0">
                            {key}
                          </span>
                          <input
                            type="text"
                            value={val}
                            onChange={(e) =>
                              setDraftOptions((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                            className="flex-1 min-h-[34px] px-2.5 py-1 rounded-[2px] bg-[#100526] border border-white/15 text-xs text-white outline-none focus:border-[#F7CAC9]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2 space-y-1">
                    <label className="block text-[11px] font-mono text-white/60">
                      Giải thích đáp án (sau REVEAL)
                    </label>
                    <input
                      type="text"
                      value={draftExplanation}
                      onChange={(e) => setDraftExplanation(e.target.value)}
                      placeholder="Ghi chú giải thích..."
                      className="w-full min-h-[36px] px-2.5 py-1.5 rounded-[2px] bg-[#100526] border border-white/15 text-xs text-white outline-none focus:border-[#F7CAC9]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-mono text-white/60">
                      Thời gian (giây)
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={300}
                      value={draftTimeLimit}
                      onChange={(e) => setDraftTimeLimit(Number(e.target.value))}
                      className="w-full min-h-[36px] px-2.5 py-1.5 rounded-[2px] bg-[#100526] border border-white/15 text-xs font-mono tabular-nums text-white outline-none focus:border-[#F7CAC9]"
                    />
                  </div>
                </div>

                {scriptSaveNotice && (
                  <div
                    className={`p-2.5 rounded-[2px] border text-xs font-mono flex items-center gap-2 ${
                      scriptSaveNotice.type === 'ok'
                        ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
                        : 'bg-rose-950/70 border-rose-500/40 text-rose-200'
                    }`}
                  >
                    {scriptSaveNotice.type === 'ok' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 stroke-[2.25]" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 stroke-[2.25]" />
                    )}
                    <span>{scriptSaveNotice.text}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleApplyScriptFix}
                  disabled={isSavingScript}
                  className="w-full min-h-[40px] px-4 py-2 rounded-[3px] bg-[#F7CAC9] hover:bg-[#FDE2E1] text-[#190839] font-mono font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {isSavingScript ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin stroke-[2.25]" />
                  ) : (
                    <Save className="w-3.5 h-3.5 stroke-[2.25]" />
                  )}
                  <span>Cập Nhật Kịch Bản Trực Tiếp</span>
                </button>
              </div>
            )}
          </div>
        </aside>
      )}

      {showStudioModal && (
        <React.Suspense fallback={null}>
          <AdminAiStudioModal
            isOpen={showStudioModal}
            onClose={() => setShowStudioModal(false)}
            gameState={gameState}
            responses={responses}
            initialTab={studioModalTab}
          />
        </React.Suspense>
      )}
    </>
  );
});

AdminAssistantPanel.displayName = 'AdminAssistantPanel';
