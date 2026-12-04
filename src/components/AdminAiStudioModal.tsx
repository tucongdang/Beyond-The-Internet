import React, { useState, useEffect, useMemo } from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { GameState, UserResponse, QuestionTranslation } from '../types';
import { ResponsiveModal } from './ui/ResponsiveModal';
import { soundFx } from '../services/audioEffects';
import { vibrateTap, vibrateSuccess, vibrateWarning } from '../utils/hapticUtils';
import { translationService, SUPPORTED_TRANSLATION_LANGUAGES } from '../services/translationService';
import { aiExplanationService, McCoPilotResult } from '../services/aiExplanationService';
import { syncService } from '../services/syncService';
import {
  Globe,
  Mic,
  Sparkles,
  XCircle,
  RefreshCw,
  CheckCircle2,
  Copy,
  Check,
  TrendingUp,
  Megaphone,
  Volume2,
  Radio,
  AlertCircle
} from 'lucide-react';

export type AdminAiTab = 'translate' | 'mc_copilot';

export interface AdminAiStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState?: GameState;
  responses?: Record<string, UserResponse>;
  onApplyTranslations?: (translations: Record<string, QuestionTranslation>) => void;
  onSendToAnnouncer?: (text: string) => void;
  initialTab?: AdminAiTab;
}

export const AdminAiStudioModal: React.FC<AdminAiStudioModalProps> = ({
  isOpen,
  onClose,
  gameState = {} as GameState,
  responses = {},
  onApplyTranslations,
  onSendToAnnouncer,
  initialTab = 'translate'
}) => {
  const { localLanguage } = useLanguage();
  const isVi = localLanguage === 'vi';

  const [activeTab, setActiveTab] = useState<AdminAiTab>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // ==========================================
  // TAB 1: Bilingual AI Translation State
  // ==========================================
  const [selectedLangs, setSelectedLangs] = useState<string[]>(['en']);
  const [activePreviewLang, setActivePreviewLang] = useState<string>('en');
  const [isTranslating, setIsTranslating] = useState(false);
  const [isSyncingTranslations, setIsSyncingTranslations] = useState(false);
  const [translateNotice, setTranslateNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [previewTranslations, setPreviewTranslations] = useState<Record<string, QuestionTranslation>>(
    () => gameState.translations || {}
  );

  useEffect(() => {
    setPreviewTranslations(gameState.translations || {});
    setTranslateNotice(null);
  }, [gameState.question_id, gameState.translations]);

  const handleToggleLanguage = (code: string) => {
    soundFx.playClick();
    vibrateTap();
    setSelectedLangs((prev) => {
      if (prev.includes(code)) {
        const next = prev.filter((c) => c !== code);
        return next.length > 0 ? next : [code];
      }
      return [...prev, code];
    });
    setActivePreviewLang(code);
  };

  const handleTranslateSelected = async () => {
    if (!gameState.question_id || !gameState.question_text) {
      vibrateWarning();
      setTranslateNotice({
        type: 'error',
        text: isVi ? 'Chưa có câu hỏi đang phát để biên dịch.' : 'No active question to translate.'
      });
      return;
    }

    setIsTranslating(true);
    setTranslateNotice(null);
    soundFx.playClick();

    try {
      const updated = { ...previewTranslations };
      for (const langCode of selectedLangs) {
        const res = await translationService.translateQuestion(
          {
            id: gameState.question_id,
            question_text: gameState.question_text,
            options: gameState.options || {},
            explanation: gameState.explanation || ''
          },
          langCode
        );
        if (res) {
          updated[langCode] = res;
        }
      }

      setPreviewTranslations(updated);
      if (selectedLangs[0]) {
        setActivePreviewLang(selectedLangs[0]);
      }

      onApplyTranslations?.(updated);
      setTranslateNotice({
        type: 'success',
        text: isVi
          ? `Đã dịch xong ${selectedLangs.length} ngôn ngữ. Bạn có thể bấm Đồng bộ sân khấu để phát song ngữ ngay.`
          : `Translated ${selectedLangs.length} language(s). Push live to broadcast immediately.`
      });
      vibrateSuccess();
    } catch (err) {
      console.error('[AdminAiStudio] Translation failed:', err);
      vibrateWarning();
      setTranslateNotice({
        type: 'error',
        text: isVi ? 'Dịch thuật thất bại. Vui lòng thử lại.' : 'Translation failed. Please retry.'
      });
    } finally {
      setIsTranslating(false);
    }
  };

  const handlePublishTranslationsLive = async () => {
    if (Object.keys(previewTranslations).length === 0) return;
    setIsSyncingTranslations(true);
    soundFx.playClick();
    try {
      onApplyTranslations?.(previewTranslations);
      await syncService.updateGameState({
        translations: previewTranslations
      });
      vibrateSuccess();
      setTranslateNotice({
        type: 'success',
        text: isVi
          ? 'Đã đồng bộ bản dịch lên toàn bộ màn hình khán giả & máy chiếu!'
          : 'Synced translations to all audience and projector screens!'
      });
    } catch (err) {
      console.error('[AdminAiStudio] Failed to sync translations:', err);
      vibrateWarning();
      setTranslateNotice({
        type: 'error',
        text: isVi ? 'Không thể đồng bộ bản dịch lên sân khấu.' : 'Failed to sync translations live.'
      });
    } finally {
      setIsSyncingTranslations(false);
    }
  };

  // ==========================================
  // TAB 2: MC Co-Pilot & Broadcast Teleprompter
  // ==========================================
  const [mcCommentary, setMcCommentary] = useState<McCoPilotResult | null>(null);
  const [editableScript, setEditableScript] = useState('');
  const [isGeneratingMc, setIsGeneratingMc] = useState(false);
  const [isBroadcastingMc, setIsBroadcastingMc] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [announcerSentToast, setAnnouncerSentToast] = useState(false);

  const voteAnalysis = useMemo(() => {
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
    const keysFromOptions = Object.keys(gameState.options || {});
    if (keysFromOptions.length > 0) return keysFromOptions.slice(0, 6);
    const keysFromVotes = Object.keys(voteAnalysis.counts);
    return keysFromVotes.length > 0 ? keysFromVotes.slice(0, 6) : ['A', 'B', 'C', 'D'];
  }, [gameState.options, voteAnalysis.counts]);

  const handleGenerateMcScript = async () => {
    setIsGeneratingMc(true);
    soundFx.playClick();
    vibrateTap();
    try {
      const result = await aiExplanationService.getMcCoPilotCommentary(
        gameState.question_text || '',
        (gameState.correct_key || 'A').toUpperCase(),
        voteAnalysis.counts,
        voteAnalysis.percentages,
        voteAnalysis.total
      );
      setMcCommentary(result);
      setEditableScript(result.mcLine || '');
      vibrateSuccess();
    } catch {
      const fallback: McCoPilotResult = {
        headline: isVi ? 'TÌNH HUỐNG KỊCH TÍNH TRÊN SÂN KHẤU' : 'HIGH TENSION ON STAGE',
        mcLine: isVi
          ? `Hội trường đang rất tập trung với ${voteAnalysis.total} lượt trả lời đã ghi nhận!`
          : `The arena is locked in with ${voteAnalysis.total} recorded responses!`
      };
      setMcCommentary(fallback);
      setEditableScript(fallback.mcLine);
    } finally {
      setIsGeneratingMc(false);
    }
  };

  const handlePushToAnnouncer = async () => {
    const textToSend = (editableScript || mcCommentary?.mcLine || '').trim();
    if (!textToSend) return;

    setIsBroadcastingMc(true);
    soundFx.playClick();
    vibrateTap();

    const formattedText = mcCommentary?.headline
      ? `[MC] ${mcCommentary.headline}: ${textToSend}`
      : `[MC] ${textToSend}`;

    try {
      if (onSendToAnnouncer) {
        onSendToAnnouncer(formattedText);
      } else {
        await syncService.updateGameState({
          announcer_overlay: {
            id: `mc_copilot_${Date.now()}`,
            text: formattedText,
            active: true,
            type: 'INFO',
            speed: 'NORMAL',
            repeat: true,
            updated_at: Date.now()
          }
        });
      }
      vibrateSuccess();
      setAnnouncerSentToast(true);
      setTimeout(() => setAnnouncerSentToast(false), 2600);
    } catch (err) {
      console.error('[AdminAiStudio] Failed to push MC line to announcer:', err);
      vibrateWarning();
    } finally {
      setIsBroadcastingMc(false);
    }
  };

  const handleCopyScript = () => {
    const text = (editableScript || mcCommentary?.mcLine || '').trim();
    if (!text) return;
    soundFx.playClick();
    vibrateTap();
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2000);
  };

  const handleSpeakScript = () => {
    const text = (editableScript || mcCommentary?.mcLine || '').trim();
    if (!text) return;
    soundFx.playClick();
    aiExplanationService.speakQuestionText(text, isVi ? 'vi' : 'en');
  };

  const activePreviewTranslation = previewTranslations[activePreviewLang];

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="4xl"
      zIndexClass="z-[110]"
      panelClassName="!p-0 overflow-hidden border border-white/20 shadow-2xl bg-[#0D0420]/95 backdrop-blur-[24px] rounded-[4px]"
      bodyClassName="!p-0 overflow-hidden flex flex-col"
      ariaLabelledBy="admin-ai-studio-title"
      closeButtonTitle={isVi ? 'Đóng' : 'Close'}
      hideCloseButton
    >
      {/* Header */}
      <div className="p-4 sm:p-5 border-b border-white/10 bg-[#160832]/90 backdrop-blur-[24px] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-[2px] bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300 shrink-0">
            <Sparkles className="w-5 h-5 stroke-[2.25]" />
          </div>
          <div className="min-w-0">
            <h2
              id="admin-ai-studio-title"
              className="text-base sm:text-lg font-bold text-white truncate"
            >
              {isVi ? 'Trợ Lý Điều Phối AI · Admin Studio' : 'Admin AI Broadcast Studio'}
            </h2>
            <p className="text-xs text-white/60 font-mono truncate tabular-nums">
              {gameState.round_name || (isVi ? 'Sẵn sàng' : 'Standby')} <span aria-hidden="true">·</span> {gameState.status || 'STANDBY'}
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
          aria-label={isVi ? 'Đóng' : 'Close'}
        >
          <XCircle className="w-5 h-5 stroke-[2.25]" />
        </button>
      </div>

      {/* 2-Tab Segmented Switcher (Admin Broadcast Tools Only) */}
      <div className="grid grid-cols-2 p-1.5 bg-[#100526] border-b border-white/10 gap-1 font-mono text-xs font-bold select-none shrink-0">
        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            setActiveTab('translate');
          }}
          className={`min-h-[40px] py-2 px-3 rounded-[3px] flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'translate'
              ? 'bg-[#F7CAC9] text-[#190839] font-black shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
        >
          <Globe className="w-4 h-4 stroke-[2.25] shrink-0" />
          <span className="truncate">{isVi ? 'Phiên Dịch Song Ngữ' : 'Live Translation'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            setActiveTab('mc_copilot');
          }}
          className={`min-h-[40px] py-2 px-3 rounded-[3px] flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'mc_copilot'
              ? 'bg-[#F7CAC9] text-[#190839] font-black shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
        >
          <Mic className="w-4 h-4 stroke-[2.25] shrink-0" />
          <span className="truncate">{isVi ? 'Trợ Lý MC & Kịch Bản' : 'MC Co-Pilot'}</span>
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto max-h-[72vh] p-4 sm:p-6 custom-scrollbar text-[#F5EFF9]">
        {activeTab === 'translate' && (
          <div className="space-y-4">
            {/* Target Languages & Action Bar */}
            <div className="p-4 rounded-[3px] bg-[#160832] border border-white/15 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-white font-bold text-sm">
                  <Globe className="w-4 h-4 text-cyan-400 stroke-[2.25]" />
                  <span>{isVi ? 'Ngôn ngữ đích cho câu hỏi hiện tại' : 'Target Translation Languages'}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTranslateSelected}
                    disabled={isTranslating}
                    className="min-h-[38px] px-4 py-1.5 rounded-[2px] bg-[#F7CAC9] hover:bg-[#FDE2E1] text-[#190839] font-mono font-bold text-xs transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
                  >
                    {isTranslating ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin stroke-[2.25]" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 stroke-[2.25]" />
                    )}
                    <span>{isVi ? 'Dịch Câu Hỏi AI' : 'Translate Question'}</span>
                  </button>

                  {Object.keys(previewTranslations).length > 0 && (
                    <button
                      type="button"
                      onClick={handlePublishTranslationsLive}
                      disabled={isSyncingTranslations}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-[2px] bg-emerald-600 hover:bg-emerald-500 text-white font-mono font-bold text-xs transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
                    >
                      <Radio className="w-3.5 h-3.5 stroke-[2.25]" />
                      <span>{isVi ? 'Đồng Bộ Sân Khấu' : 'Sync Live'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {SUPPORTED_TRANSLATION_LANGUAGES.map((lang) => {
                  const isSelected = selectedLangs.includes(lang.code);
                  const hasResult = Boolean(previewTranslations[lang.code]?.question_text);
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => handleToggleLanguage(lang.code)}
                      className={`px-3 py-1.5 rounded-[2px] font-mono text-xs transition border cursor-pointer flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-cyan-950/80 text-cyan-200 border-cyan-400/60 font-bold'
                          : 'bg-[#100526] text-white/65 border-white/10 hover:text-white'
                      }`}
                    >
                      <span>{lang.flag}</span>
                      <span>{lang.nativeLabel}</span>
                      {hasResult && <Check className="w-3 h-3 text-emerald-400 stroke-[2.5]" />}
                    </button>
                  );
                })}
              </div>

              {translateNotice && (
                <div
                  className={`p-3 rounded-[2px] border text-xs font-mono flex items-center gap-2 ${
                    translateNotice.type === 'success'
                      ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
                      : 'bg-rose-950/70 border-rose-500/40 text-rose-200'
                  }`}
                >
                  {translateNotice.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 stroke-[2.25]" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 stroke-[2.25]" />
                  )}
                  <span>{translateNotice.text}</span>
                </div>
              )}
            </div>

            {/* Side-by-side Live Translation Preview */}
            <div className="p-4 rounded-[3px] bg-[#160832] border border-white/12 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-white/65">
                  {isVi ? 'Xem trước bản dịch trực tiếp' : 'Live Translation Preview'}
                </span>
                <div className="flex items-center gap-1">
                  {selectedLangs.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setActivePreviewLang(code)}
                      className={`px-2 py-1 rounded-[2px] font-mono text-[11px] uppercase cursor-pointer transition ${
                        activePreviewLang === code
                          ? 'bg-[#F7CAC9] text-[#190839] font-bold'
                          : 'bg-[#100526] text-white/60 hover:text-white'
                      }`}
                    >
                      {code}
                    </button>
                  ))}
                </div>
              </div>

              {gameState.question_text ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
                  <div className="p-3.5 rounded-[2px] bg-[#100526] border border-white/10 space-y-2">
                    <div className="text-[11px] font-mono text-white/50">
                      {isVi ? 'Bản gốc (Tiếng Việt)' : 'Original Question'}
                    </div>
                    <div className="font-semibold text-white">{gameState.question_text}</div>
                    {gameState.options && Object.keys(gameState.options).length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-white/10 text-xs text-white/75">
                        {Object.entries(gameState.options).map(([key, val]) => (
                          <div key={key}>
                            <span className="font-mono font-bold text-[#F7CAC9] mr-1.5">{key}.</span>
                            <span>{val}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 rounded-[2px] bg-[#100526] border border-cyan-500/25 space-y-2">
                    <div className="text-[11px] font-mono text-cyan-300/80 uppercase">
                      {isVi ? `Bản dịch (${activePreviewLang})` : `Translated (${activePreviewLang})`}
                    </div>
                    {activePreviewTranslation?.question_text ? (
                      <>
                        <div className="font-semibold text-cyan-100">{activePreviewTranslation.question_text}</div>
                        {activePreviewTranslation.options && Object.keys(activePreviewTranslation.options).length > 0 && (
                          <div className="space-y-1 pt-1 border-t border-white/10 text-xs text-cyan-200/85">
                            {Object.entries(activePreviewTranslation.options).map(([key, val]) => (
                              <div key={key}>
                                <span className="font-mono font-bold text-cyan-300 mr-1.5">{key}.</span>
                                <span>{val}</span>
                              </div>
                            ))}
                          </div>
                        )}
                        {activePreviewTranslation.explanation && (
                          <div className="pt-1 text-[11px] text-white/60 italic">
                            {activePreviewTranslation.explanation}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="text-white/45 text-xs">
                        {isVi
                          ? 'Chưa có bản dịch cho ngôn ngữ này. Bấm "Dịch Câu Hỏi AI" ở trên để tạo.'
                          : 'Not translated yet. Click Translate Question above.'}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-[2px] bg-[#100526] border border-white/10 text-white/50 text-xs font-mono">
                  {isVi ? 'Không có câu hỏi trực tiếp vào thời điểm này.' : 'No active question.'}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'mc_copilot' && (
          <div className="space-y-4">
            <div className="p-4 rounded-[3px] bg-[#160832] border border-white/15 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-white font-bold text-sm">
                  <Mic className="w-4 h-4 text-amber-400 stroke-[2.25]" />
                  <span>{isVi ? 'Bình Luận Khảo Thí & Kịch Bản MC' : 'Live MC Commentary & Telemetry'}</span>
                </div>

                <button
                  type="button"
                  onClick={handleGenerateMcScript}
                  disabled={isGeneratingMc}
                  className="min-h-[38px] px-4 py-1.5 rounded-[2px] bg-[#F7CAC9] hover:bg-[#FDE2E1] text-[#190839] font-mono font-bold text-xs transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
                >
                  {isGeneratingMc ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin stroke-[2.25]" />
                  ) : (
                    <TrendingUp className="w-3.5 h-3.5 stroke-[2.25]" />
                  )}
                  <span>{isVi ? 'Tạo Bình Luận AI' : 'Generate Commentary'}</span>
                </button>
              </div>

              {/* Vote Telemetry Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono text-xs">
                <div className="p-2.5 rounded-[2px] bg-[#100526] border border-white/10">
                  <span className="text-white/55 text-[11px] block">
                    {isVi ? 'Tổng phản hồi' : 'Total Votes'}
                  </span>
                  <strong className="text-white tabular-nums text-sm">{voteAnalysis.total}</strong>
                </div>
                {optionKeys.map((key) => (
                  <div key={key} className="p-2.5 rounded-[2px] bg-[#100526] border border-white/10">
                    <span className="text-white/55 text-[11px] block">
                      {isVi ? `Chọn ${key}` : `Option ${key}`}
                    </span>
                    <strong className="text-amber-300 tabular-nums text-sm">
                      {voteAnalysis.percentages[key] || 0}% ({voteAnalysis.counts[key] || 0})
                    </strong>
                  </div>
                ))}
              </div>

              {/* Generated MC Script Editor + Broadcast Actions */}
              {mcCommentary ? (
                <div className="p-4 rounded-[3px] bg-[#100526] border border-purple-400/35 space-y-3">
                  {mcCommentary.headline && (
                    <div className="text-xs font-mono font-bold text-amber-300">
                      {mcCommentary.headline}
                    </div>
                  )}

                  <textarea
                    rows={3}
                    value={editableScript}
                    onChange={(e) => setEditableScript(e.target.value)}
                    aria-label={isVi ? 'Nội dung lời thoại MC' : 'MC teleprompter script'}
                    className="w-full p-3 rounded-[2px] bg-[#160832] border border-white/15 text-sm text-white leading-relaxed outline-none focus:border-[#F7CAC9]"
                  />

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handlePushToAnnouncer}
                      disabled={isBroadcastingMc || !editableScript.trim()}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-[2px] bg-purple-600 hover:bg-purple-500 text-white font-mono text-xs font-bold transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Megaphone className="w-3.5 h-3.5 stroke-[2.25]" />
                      <span>{isVi ? 'Phát Lên Bảng Thông Báo Sân Khấu' : 'Push to Stage Announcer'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSpeakScript}
                      className="min-h-[38px] px-3 py-1.5 rounded-[2px] bg-white/10 hover:bg-white/15 text-white font-mono text-xs transition cursor-pointer flex items-center gap-1.5"
                    >
                      <Volume2 className="w-3.5 h-3.5 stroke-[2.25]" />
                      <span>{isVi ? 'Đọc Thử' : 'Speak'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyScript}
                      className="min-h-[38px] px-3 py-1.5 rounded-[2px] bg-white/10 hover:bg-white/15 text-white font-mono text-xs transition cursor-pointer flex items-center gap-1.5"
                    >
                      {copiedScript ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[2.25]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 stroke-[2.25]" />
                      )}
                      <span>{copiedScript ? (isVi ? 'Đã chép' : 'Copied') : isVi ? 'Sao chép' : 'Copy'}</span>
                    </button>

                    {announcerSentToast && (
                      <span className="text-emerald-300 text-xs font-mono flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.25]" />
                        <span>{isVi ? 'Đã phát lên màn hình sân khấu!' : 'Broadcasted live!'}</span>
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-[2px] bg-[#100526] border border-white/10 text-xs text-white/55 font-mono">
                  {isVi
                    ? 'Bấm "Tạo Bình Luận AI" để phân tích nhanh tỉ lệ đáp án thực tế và gợi ý lời dẫn cho MC.'
                    : 'Click Generate Commentary to synthesize live response telemetry into an MC script.'}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </ResponsiveModal>
  );
};
