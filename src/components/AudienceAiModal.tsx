import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { GameState, UserInfo, QuestionTranslation } from '../types';
import { ResponsiveModal } from './ui/ResponsiveModal';
import { soundFx } from '../services/audioEffects';
import { vibrateTap, vibrateSuccess, vibrateWarning } from '../utils/hapticUtils';
import { translationService, SUPPORTED_TRANSLATION_LANGUAGES } from '../services/translationService';
import { aiExplanationService } from '../services/aiExplanationService';
import {
  Bot,
  BookOpen,
  Globe,
  Send,
  XCircle,
  RefreshCw,
  ShieldCheck,
  Clock,
  Award,
  HelpCircle,
  Zap,
  Volume2,
  Sparkles,
  CheckCircle2,
  Copy,
  Check
} from 'lucide-react';

export type AudienceAiTab = 'chat' | 'translate' | 'facts';

export interface AudienceAiModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState?: GameState;
  user?: UserInfo | null;
  activeRoundName?: string;
  activeStatus?: string;
  promptContext?: string;
  onMessageSent?: () => void;
  onMessageReceived?: () => void;
  initialTab?: AudienceAiTab | string;
}

interface AudienceChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export const AudienceAiModal: React.FC<AudienceAiModalProps> = ({
  isOpen,
  onClose,
  gameState = {} as GameState,
  user = null,
  activeRoundName,
  activeStatus,
  onMessageSent,
  onMessageReceived,
  initialTab = 'chat'
}) => {
  const { localLanguage } = useLanguage();
  const isVi = localLanguage === 'vi';

  const normalizeTab = (tab?: string): AudienceAiTab => {
    if (tab === 'translate') return 'translate';
    if (tab === 'facts') return 'facts';
    return 'chat';
  };

  const [activeTab, setActiveTab] = useState<AudienceAiTab>(() => normalizeTab(initialTab));

  useEffect(() => {
    if (isOpen) {
      setActiveTab(normalizeTab(initialTab));
    }
  }, [isOpen, initialTab]);

  const roundLabel = activeRoundName || gameState.round_name?.trim() || (isVi ? 'Khởi động' : 'Warm-up');
  const statusLabel = activeStatus || gameState.status || 'STANDBY';
  const isRevealed = gameState.status === 'REVEAL';

  // ==========================================
  // TAB 1: Audience Q&A Advisor
  // ==========================================
  const [chatMessages, setChatMessages] = useState<AudienceChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      content: isVi
        ? `Xin chào${user?.name ? ` ${user.name}` : ''}! Tôi là Trợ Lý Khán Giả BTI 2027. Bạn có thể hỏi về thể lệ vòng thi, cách tính điểm, quy chế SEB hoặc chuyển sang thẻ Dịch Trực Tiếp để dịch câu hỏi ngay trên điện thoại.`
        : `Hello${user?.name ? ` ${user.name}` : ''}! I am your BTI 2027 Audience Assistant. Ask about tournament rules, scoring, SEB guidelines, or switch to Live Translate for instant question translation.`,
      timestamp: Date.now()
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, isThinking]);

  const buildContextualReply = (query: string): string => {
    const q = query.toLowerCase();

    if (
      q.includes('giải thích') ||
      q.includes('câu hỏi') ||
      q.includes('đáp án') ||
      q.includes('explain') ||
      q.includes('answer')
    ) {
      if (isRevealed && gameState.explanation?.trim()) {
        return isVi
          ? `Giải thích câu hỏi (${roundLabel}): Đáp án đúng là ${gameState.correct_key}. ${gameState.explanation}`
          : `Question Explanation (${roundLabel}): Correct answer is ${gameState.correct_key}. ${gameState.explanation}`;
      }
      if (gameState.status === 'ACTIVE' || gameState.status === 'LOCKED') {
        return isVi
          ? 'Câu hỏi đang trong thời gian thi đấu hoặc chờ công bố kết quả. Để đảm bảo công bằng khảo thí, giải thích chi tiết chỉ hiển thị sau khi Ban Tổ Chức mở đáp án (REVEAL).'
          : 'This question is currently active or awaiting reveal. Explanations unlock only after official answer reveal.';
      }
      return isVi
        ? `Hiện tại chưa có giải thích câu hỏi nào được công bố ở vòng "${roundLabel}". Bạn có thể xem lại chi tiết trong Lịch sử câu hỏi sau khi mỗi câu kết thúc.`
        : `No revealed explanation is active in "${roundLabel}" yet. Check Question Log after each question concludes.`;
    }

    if (q.includes('dịch') || q.includes('ngôn ngữ') || q.includes('translate') || q.includes('english')) {
      return isVi
        ? 'Bạn có thể chạm thẻ "Dịch Ngay" phía trên để chuyển ngữ câu hỏi và các phương án trả lời sang Tiếng Anh, Nhật, Hàn, Trung và 7 ngôn ngữ khác ngay lập tức.'
        : 'Tap the "Translate" tab above to localize the live question and options into English, Japanese, Korean, Chinese, and 7 other languages.';
    }

    if (q.includes('điểm') || q.includes('tính') || q.includes('speed') || q.includes('score') || q.includes('tự tin')) {
      return isVi
        ? 'Quy tắc tính điểm BTI 2027: Vòng 1 (+10 điểm +5 thưởng nhanh), Vòng 2 VCNV (Ô mạo hiểm +120, Từ khóa +80), Vòng 3 Tăng tốc (+40/+30/+20/+10 theo tốc độ), Vòng 4 Về đích (+40 hoặc nhân hệ số tự tin).'
        : 'BTI 2027 Scoring: Round 1 (+10 base, +5 speed bonus), Round 2 Obstacle (+120 risk / +80 keyword), Round 3 Acceleration (+40/+30/+20/+10 by rank), Round 4 Finale (+40 with confidence scaling).';
    }

    if (q.includes('seb') || q.includes('gian lận') || q.includes('tab') || q.includes('luật') || q.includes('quy chế') || q.includes('rule')) {
      return isVi
        ? 'Quy chế bảo mật phòng thi: Vui lòng giữ nguyên cửa sổ thi đấu, không chuyển tab hoặc thoát toàn màn hình quá giới hạn cho phép. Hệ thống đồng bộ thời gian NTP để đảm bảo công bằng tốc độ phản hồi.'
        : 'Exam Integrity Rules: Keep the arena window active without switching tabs or exiting fullscreen beyond threshold. All response timestamps are validated against NTP server time.';
    }

    if (q.includes('trợ giúp') || q.includes('quyền') || q.includes('lifeline') || q.includes('50')) {
      return isVi
        ? 'Quyền trợ giúp khán giả: Tùy theo vòng đấu và cấu hình từ Ban Tổ Chức, bạn có thể tham gia bình chọn Quán quân, dự đoán kết quả hoặc đặt câu hỏi giao lưu Q&A trực tiếp tại mục Cộng Đồng.'
        : 'Audience Interactions: Depending on the active stage, you can vote for the Champion, submit live predictions, and participate in Stage Q&A from the Community hub.';
    }

    return isVi
      ? `Bạn đang ở vòng "${roundLabel}" (trạng thái: ${statusLabel}). Hãy chọn nhanh một chủ đề bên trên hoặc mở thẻ Dịch Ngay nếu cần chuyển ngữ câu hỏi.`
      : `You are currently in "${roundLabel}" (status: ${statusLabel}). Pick a quick topic above or open Translate to localize the current question.`;
  };

  const handleSend = (presetText?: string) => {
    const text = (presetText || chatInput).trim();
    if (!text || isThinking) return;

    soundFx.playClick();
    vibrateTap();
    setChatInput('');
    onMessageSent?.();

    const userMsg: AudienceChatMessage = {
      id: `aud_u_${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: Date.now()
    };
    setChatMessages((prev) => [...prev, userMsg]);
    setIsThinking(true);

    setTimeout(() => {
      const reply = buildContextualReply(text);
      setChatMessages((prev) => [
        ...prev,
        {
          id: `aud_a_${Date.now()}`,
          role: 'assistant',
          content: reply,
          timestamp: Date.now()
        }
      ]);
      setIsThinking(false);
      vibrateSuccess();
      onMessageReceived?.();
    }, 360);
  };

  // ==========================================
  // TAB 2: Live Audience Translation State
  // ==========================================
  const [targetLang, setTargetLang] = useState<string>(() => (localLanguage && localLanguage !== 'vi' ? localLanguage : 'en'));
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatedData, setTranslatedData] = useState<QuestionTranslation | null>(null);
  const [translateError, setTranslateError] = useState('');
  const [copiedTranslation, setCopiedTranslation] = useState(false);

  useEffect(() => {
    const preset =
      gameState.translations?.[targetLang] ||
      (gameState.question_id ? translationService.getCachedTranslation(gameState.question_id, targetLang) : null);
    setTranslatedData(preset || null);
    setTranslateError('');
  }, [gameState.question_id, gameState.translations, targetLang]);

  const handleAudienceTranslate = async (langCode: string) => {
    setTargetLang(langCode);
    setTranslateError('');
    soundFx.playClick();
    vibrateTap();

    if (!gameState.question_text) return;

    const existing =
      gameState.translations?.[langCode] ||
      (gameState.question_id ? translationService.getCachedTranslation(gameState.question_id, langCode) : null);
    if (existing) {
      setTranslatedData(existing);
      return;
    }

    setIsTranslating(true);
    try {
      const res = await translationService.translateQuestion(
        {
          id: gameState.question_id || `live_${Date.now()}`,
          question_text: gameState.question_text,
          options: gameState.options || {},
          explanation: isRevealed ? gameState.explanation || '' : ''
        },
        langCode
      );
      setTranslatedData(res);
      vibrateSuccess();
    } catch (err) {
      console.error('[AudienceAiModal] Live translation failed:', err);
      vibrateWarning();
      setTranslateError(isVi ? 'Chưa thể dịch trực tiếp lúc này. Vui lòng thử lại.' : 'Translation temporarily unavailable.');
    } finally {
      setIsTranslating(false);
    }
  };

  const handleSpeakTranslated = () => {
    const text = translatedData?.question_text || gameState.question_text;
    if (!text) return;
    soundFx.playClick();
    aiExplanationService.speakQuestionText(text, translatedData ? targetLang : 'vi', undefined, undefined, {
      options: translatedData?.options || gameState.options,
      roundType: gameState.round_type,
      isReveal: isRevealed,
      correctKey: isRevealed ? gameState.correct_key : undefined,
      explanation: isRevealed ? (translatedData?.explanation || gameState.explanation) : undefined
    });
  };

  const handleCopyTranslation = () => {
    if (!translatedData?.question_text) return;
    soundFx.playClick();
    vibrateTap();
    const lines = [translatedData.question_text];
    if (translatedData.options) {
      Object.entries(translatedData.options).forEach(([k, v]) => lines.push(`${k}. ${v}`));
    }
    navigator.clipboard?.writeText(lines.join('\n')).catch(() => {});
    setCopiedTranslation(true);
    setTimeout(() => setCopiedTranslation(false), 2000);
  };

  const quickPrompts = [
    isVi ? 'Cách tính điểm & Speed bonus' : 'Scoring & Speed Bonus',
    isVi ? 'Quy chế chống thoát tab SEB' : 'SEB & Integrity Rules',
    isVi ? 'Giải thích câu hỏi vừa công bố' : 'Explain Revealed Question',
    isVi ? 'Quyền lợi & tương tác khán giả' : 'Audience Lifelines & Voting'
  ];

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="2xl"
      zIndexClass="z-[110]"
      panelClassName="!p-0 overflow-hidden border border-white/20 shadow-2xl bg-[#0D0420]/90 backdrop-blur-[24px] rounded-t-[4px] sm:rounded-[4px]"
      bodyClassName="!p-0 overflow-hidden flex flex-col"
      ariaLabelledBy="audience-ai-modal-title"
      closeButtonTitle={isVi ? 'Đóng' : 'Close'}
      hideCloseButton
    >
      {/* Header */}
      <div className="px-4 py-3 sm:p-5 border-b border-white/10 bg-[#160832]/85 backdrop-blur-[24px] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-[2px] bg-[#F7CAC9]/15 border border-[#F7CAC9]/40 flex items-center justify-center text-[#F7CAC9] shrink-0">
            <Bot className="w-5 h-5 stroke-[2.25]" />
          </div>
          <div className="min-w-0">
            <h2 id="audience-ai-modal-title" className="text-sm sm:text-lg font-bold text-white truncate">
              {isVi ? 'Trợ Lý Khán Giả BTI' : 'BTI Audience Assistant'}
            </h2>
            <p className="text-[11px] sm:text-xs text-white/60 font-mono truncate tabular-nums">
              {roundLabel} <span aria-hidden="true">·</span> {statusLabel}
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
          className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] p-2 rounded-[2px] hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9]"
          aria-label={isVi ? 'Đóng' : 'Close'}
        >
          <XCircle className="w-5 h-5 stroke-[2.25]" />
        </button>
      </div>

      {/* 3-Tab Fluent Switcher (>=44px mobile touch target) */}
      <div className="grid grid-cols-3 p-1.5 bg-[#100526]/90 border-b border-white/10 gap-1 font-mono text-xs font-bold select-none shrink-0">
        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            setActiveTab('chat');
          }}
          className={`min-h-[44px] py-2 px-2 rounded-[3px] flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'chat'
              ? 'bg-[#F7CAC9] text-[#190839] font-black shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
        >
          <Bot className="w-4 h-4 stroke-[2.25] shrink-0" />
          <span className="truncate">{isVi ? 'Hỏi Đáp' : 'Q&A'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            setActiveTab('translate');
          }}
          className={`min-h-[44px] py-2 px-2 rounded-[3px] flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'translate'
              ? 'bg-[#F7CAC9] text-[#190839] font-black shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
        >
          <Globe className="w-4 h-4 stroke-[2.25] shrink-0" />
          <span className="truncate">{isVi ? 'Dịch Ngay' : 'Translate'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            setActiveTab('facts');
          }}
          className={`min-h-[44px] py-2 px-2 rounded-[3px] flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'facts'
              ? 'bg-[#F7CAC9] text-[#190839] font-black shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
        >
          <BookOpen className="w-4 h-4 stroke-[2.25] shrink-0" />
          <span className="truncate">{isVi ? 'Cẩm Nang' : 'Guide'}</span>
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto max-h-[75dvh] sm:max-h-[72vh] p-3.5 sm:p-6 pb-[max(1rem,env(safe-area-inset-bottom,1rem))] sm:pb-6 custom-scrollbar text-[#F5EFF9]">
        {activeTab === 'chat' && (
          <div className="flex flex-col h-[58dvh] sm:h-[52vh] min-h-[280px] space-y-3">
            {/* Horizontal snap scroll on mobile so chips never crowd viewport */}
            <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 text-xs font-mono shrink-0">
              {quickPrompts.map((chip, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSend(chip)}
                  className="min-h-[38px] px-3 py-1.5 rounded-[2px] bg-white/5 hover:bg-[#F7CAC9] text-white/85 hover:text-[#190839] border border-white/10 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  {chip}
                </button>
              ))}
            </div>

            <div
              ref={chatScrollRef}
              className="flex-1 overflow-y-auto p-3 sm:p-3.5 rounded-[3px] bg-[#100526] border border-white/12 space-y-3 custom-scrollbar"
            >
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-2.5 text-xs sm:text-sm ${
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <div className="w-7 h-7 rounded-[2px] bg-cyan-950/80 border border-cyan-400/35 text-cyan-300 flex items-center justify-center shrink-0">
                      <Bot className="w-4 h-4 stroke-[2.25]" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] sm:max-w-[82%] p-3 rounded-[3px] leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#F7CAC9] text-[#190839] font-medium'
                        : 'bg-[#160832] border border-white/12 text-white/90'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}

              {isThinking && (
                <div className="flex items-center gap-2 text-cyan-300 font-mono text-xs">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin stroke-[2.25]" />
                  <span>{isVi ? 'Đang tra cứu thể lệ...' : 'Checking tournament guide...'}</span>
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={
                  isVi
                    ? 'Hỏi về thể lệ, tính điểm, hoặc bảo mật thi...'
                    : 'Ask about scoring, rules, or exam integrity...'
                }
                className="flex-1 min-h-[44px] px-3.5 py-2 bg-[#100526] border border-white/15 rounded-[2px] text-sm text-white placeholder-white/40 outline-none focus:border-[#F7CAC9]"
              />
              <button
                type="submit"
                disabled={!chatInput.trim() || isThinking}
                className="min-h-[44px] min-w-[44px] px-4 py-2 rounded-[2px] bg-[#F7CAC9] hover:bg-[#FDE2E1] text-[#190839] font-mono font-bold text-xs cursor-pointer transition disabled:opacity-50 flex items-center justify-center gap-1.5 shrink-0"
              >
                <Send className="w-4 h-4 stroke-[2.25]" />
                <span>{isVi ? 'Gửi' : 'Send'}</span>
              </button>
            </form>
          </div>
        )}

        {activeTab === 'translate' && (
          <div className="space-y-4">
            {/* Language Picker + Action */}
            <div className="p-3.5 sm:p-4 rounded-[3px] bg-[#160832] border border-white/12 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Globe className="w-4 h-4 text-cyan-300 stroke-[2.25]" />
                  <span>{isVi ? 'Dịch câu hỏi trực tiếp' : 'Live Question Translation'}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAudienceTranslate(targetLang)}
                    disabled={isTranslating || !gameState.question_text}
                    className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-[2px] bg-[#F7CAC9] hover:bg-[#FDE2E1] text-[#190839] font-mono font-bold text-xs transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isTranslating ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin stroke-[2.25]" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 stroke-[2.25]" />
                    )}
                    <span>{isVi ? 'Dịch Ngay' : 'Translate'}</span>
                  </button>

                  {gameState.question_text && (
                    <button
                      type="button"
                      onClick={handleSpeakTranslated}
                      className="min-h-[44px] min-w-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-[2px] bg-white/10 hover:bg-white/15 text-white font-mono text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
                      title={isVi ? 'Nghe đọc bản dịch' : 'Listen to translation'}
                    >
                      <Volume2 className="w-4 h-4 stroke-[2.25]" />
                      <span className="hidden xs:inline">{isVi ? 'Nghe' : 'Listen'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 pt-1">
                {SUPPORTED_TRANSLATION_LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => handleAudienceTranslate(lang.code)}
                    className={`min-h-[44px] sm:min-h-[36px] px-2.5 py-1.5 rounded-[2px] font-mono text-xs transition border cursor-pointer flex items-center gap-1.5 ${
                      targetLang === lang.code
                        ? 'bg-cyan-950/85 text-cyan-200 border-cyan-400/60 font-bold'
                        : 'bg-[#100526] text-white/70 border-white/10 hover:text-white'
                    }`}
                  >
                    <span>{lang.flag}</span>
                    <span className="truncate">{lang.nativeLabel}</span>
                  </button>
                ))}
              </div>

              {translateError && (
                <div className="text-xs font-mono text-rose-300">{translateError}</div>
              )}
            </div>

            {/* Translation Result Display */}
            {gameState.question_text ? (
              <div className="p-3.5 sm:p-4 rounded-[3px] bg-[#100526] border border-white/12 space-y-3">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-white/55">
                  <span>{isVi ? 'Câu hỏi đang phát trên sân khấu' : 'Active Stage Question'}</span>
                  <div className="flex items-center gap-2">
                    {translatedData && (
                      <>
                        <span className="text-emerald-300 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.25]" />
                          <span>{targetLang.toUpperCase()}</span>
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyTranslation}
                          className="min-h-[32px] px-2 py-1 rounded-[2px] bg-white/10 hover:bg-white/15 text-white flex items-center gap-1 cursor-pointer"
                        >
                          {copiedTranslation ? (
                            <Check className="w-3 h-3 text-emerald-400 stroke-[2.25]" />
                          ) : (
                            <Copy className="w-3 h-3 stroke-[2.25]" />
                          )}
                          <span>{copiedTranslation ? (isVi ? 'Đã chép' : 'Copied') : isVi ? 'Chép' : 'Copy'}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="text-sm font-semibold text-white/80 pb-2 border-b border-white/10">
                  {gameState.question_text}
                </div>

                {isTranslating ? (
                  <div className="flex items-center gap-2 text-cyan-300 text-xs font-mono py-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin stroke-[2.25]" />
                    <span>{isVi ? 'Đang chuyển ngữ câu hỏi và các phương án...' : 'Translating question and options...'}</span>
                  </div>
                ) : translatedData ? (
                  <div className="space-y-2.5">
                    <div className="text-sm sm:text-base font-bold text-cyan-100 leading-relaxed">
                      {translatedData.question_text}
                    </div>
                    {translatedData.options && Object.keys(translatedData.options).length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {Object.entries(translatedData.options).map(([key, label]) => (
                          <div
                            key={key}
                            className="p-2.5 rounded-[2px] bg-[#160832] border border-white/10 text-xs sm:text-sm text-white/90"
                          >
                            <span className="font-mono font-bold text-[#F7CAC9] mr-1.5">{key}.</span>
                            <span>{label}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {isRevealed && translatedData.explanation && (
                      <div className="pt-2 border-t border-white/10 text-xs text-emerald-200/90 leading-relaxed">
                        {translatedData.explanation}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-xs text-white/55 font-mono">
                    {isVi
                      ? 'Chọn ngôn ngữ và bấm "Dịch Ngay" để xem bản dịch tức thời.'
                      : 'Select a language and click Translate for instant localization.'}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-[3px] bg-[#100526] border border-white/12 text-xs text-white/55 font-mono">
                {isVi
                  ? 'Sân khấu đang ở chế độ chờ. Khi câu hỏi mới bắt đầu, bạn có thể dịch trực tiếp tại đây.'
                  : 'Stage is currently in standby. Live translation activates as soon as a question starts.'}
              </div>
            )}
          </div>
        )}

        {activeTab === 'facts' && (
          <div className="space-y-4 sm:space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
              <div className="p-3.5 rounded-[3px] bg-[#160832] border border-white/12">
                <div className="text-[11px] text-white/55 font-mono flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-[#F7CAC9] stroke-[2.25]" />
                  <span>{isVi ? 'Vòng hiện tại' : 'Current Round'}</span>
                </div>
                <div className="mt-1 text-sm font-bold text-white truncate">{roundLabel}</div>
              </div>

              <div className="p-3.5 rounded-[3px] bg-[#160832] border border-white/12">
                <div className="text-[11px] text-white/55 font-mono flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-cyan-300 stroke-[2.25]" />
                  <span>{isVi ? 'Thời lượng câu' : 'Time Limit'}</span>
                </div>
                <div className="mt-1 text-sm font-bold text-white font-mono tabular-nums">
                  {gameState.time_limit ? `${gameState.time_limit}s` : '--'}
                </div>
              </div>

              <div className="p-3.5 rounded-[3px] bg-[#160832] border border-white/12 col-span-2 sm:col-span-1">
                <div className="text-[11px] text-white/55 font-mono flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 stroke-[2.25]" />
                  <span>{isVi ? 'Trạng thái' : 'Stage Status'}</span>
                </div>
                <div className="mt-1 text-sm font-bold text-white font-mono">{statusLabel}</div>
              </div>
            </div>

            <div className="rounded-[3px] bg-[#160832] border border-white/12 divide-y divide-white/10">
              <div className="px-4 py-3 flex items-center gap-2">
                <Award className="w-4 h-4 text-[#F7CAC9] stroke-[2.25]" />
                <h3 className="text-sm font-bold text-white">
                  {isVi ? 'Cấu trúc điểm thưởng 4 vòng thi' : '4-Round Scoring Structure'}
                </h3>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4 text-xs sm:text-sm">
                <span className="text-white/85 font-medium">01. {isVi ? 'Khởi động chung' : 'Warm-up'}</span>
                <span className="font-mono text-[#F7CAC9] tabular-nums shrink-0">+10 · +5 Speed</span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4 text-xs sm:text-sm">
                <span className="text-white/85 font-medium">02. {isVi ? 'Vượt chướng ngại vật (VCNV)' : 'Obstacle Course'}</span>
                <span className="font-mono text-[#F7CAC9] tabular-nums shrink-0">+120 Risk · +80 Keyword</span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4 text-xs sm:text-sm">
                <span className="text-white/85 font-medium">03. {isVi ? 'Tăng tốc' : 'Acceleration'}</span>
                <span className="font-mono text-[#F7CAC9] tabular-nums shrink-0">+40 / +30 / +20 / +10</span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4 text-xs sm:text-sm">
                <span className="text-white/85 font-medium">04. {isVi ? 'Về đích & Tự tin' : 'Finale & Confidence'}</span>
                <span className="font-mono text-[#F7CAC9] tabular-nums shrink-0">+40 · 1.0x–3.0x</span>
              </div>
            </div>

            <div className="p-4 rounded-[3px] bg-[#100526] border border-white/12 flex items-start gap-3 text-xs sm:text-sm text-white/80 leading-relaxed">
              <HelpCircle className="w-4 h-4 text-cyan-300 stroke-[2.25] shrink-0 mt-0.5" />
              <p>
                {isVi
                  ? 'Mẹo dự thi: Đáp án được chốt theo thời gian máy chủ NTP ngay khi bạn bấm gửi. Trả lời chính xác sớm trong 5 giây đầu sẽ tối ưu điểm tốc độ và hệ số tự tin.'
                  : 'Pro tip: Submissions are stamped against NTP server time. Answering accurately within the first 5 seconds maximizes your speed bonus.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </ResponsiveModal>
  );
};
