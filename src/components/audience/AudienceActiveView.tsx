import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ZoomIn,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Sparkles,
  HelpCircle,
  Send,
  ArrowUpDown,
  AlertTriangle,
  X,
  GripVertical,
  Users,
  RefreshCw,
  Globe,
  ChevronDown,
  Volume2,
  VolumeX,
  Bot,
} from 'lucide-react';
import type { GameState, UserInfo } from '../../types';
import { SUPPORTED_TRANSLATION_LANGUAGES } from '../../services/translationService';
import { t } from '../../utils/i18n';
import { useAdaptiveFontSize } from '../../hooks/useAdaptiveFontSize';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { CountdownTimer } from '../CountdownTimer';
import { AudienceQuestionSkeleton } from '../AudienceQuestionSkeleton';
import { QuestionLikeButton } from '../QuestionLikeButton';
import { ConfidenceMultiplierControl } from '../ConfidenceMultiplierControl';
import { ConfidenceStaking } from '../ConfidenceStaking';
import { AudienceDesktopSidebar } from '../AudienceDesktopSidebar';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { ResponsiveModal } from '../ui/ResponsiveModal';

const ShareGameModal = lazyWithRetry(
  () => import('../ShareGameModal').then((m) => ({ default: m.ShareGameModal })),
  'ShareGameModal'
);

export interface AudienceActiveViewProps {
  gameState: GameState;
  user: UserInfo | null;
  localLanguage: string;
  onChangeLanguage: (langCode: string) => void;
  activeQuestionText: string;
  activeOptions: Record<string, string>;
  isCjkQuestion: boolean;
  isKoreanQuestion: boolean;
  isCjkText: (text?: unknown, lang?: string) => boolean;
  getLangFlag: (code: string) => string;
  isLongQuestion: boolean;
  showQuestionSkeleton: boolean;
  submitToast: boolean;
  autoSubmitToast: boolean;
  showMiniTip: boolean;
  onDismissMiniTip: () => void;
  seqToast: {
    id: string;
    title: string;
    message: string;
    type: 'warning' | 'error' | 'info';
  } | null;
  onDismissSeqToast: () => void;
  showTabSwitchWarning: boolean;
  tabSwitchCount: number;
  onDismissTabSwitchWarning: () => void;
  offlineNotice: string | null;
  onDismissOfflineNotice: () => void;
  hasVotedThisQuestion: boolean;
  isPendingSync: boolean;
  selectedChoice: string;
  isTimeExpired: boolean;
  streakBadgeElement: React.ReactNode;
  isLanguageMenuOpen: boolean;
  setIsLanguageMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isTranslating: boolean;
  onRequestTranslate: () => void;
  isSpeakingQuestion: boolean;
  onToggleSpeakQuestion: () => void;
  autoSpeakAnswer: boolean;
  onToggleAutoSpeakAnswer: () => void;
  audienceMediaRef: React.MutableRefObject<HTMLVideoElement | HTMLAudioElement | null>;
  confidenceMultiplier: number;
  onConfidenceMultiplierChange: (val: number) => void;
  isSingleSubmitRound: boolean;
  isVeDichRound: boolean;
  isDoubleDownActive: boolean;
  onActivateDoubleDown: () => void;
  isSyncingMultiplier: boolean;
  isHighContrast?: boolean;
  onToggleHighContrast?: () => void;
  isStageFocus?: boolean;
  onToggleStageFocus?: () => void;
  isWakeLockLocked?: boolean;
  isWakeLockSupported?: boolean;
  onToggleWakeLock?: () => void;
  tfChoices: Record<string, 'Đ' | 'S'>;
  onToggleTf: (subKey: string, value: 'Đ' | 'S') => void;
  onSubmitTf: () => void;
  seqItems: string[];
  draggedIdx: number | null;
  onDragStart: (e: React.DragEvent<HTMLDivElement>, index: number) => void;
  onDragOver: (e: React.DragEvent<HTMLDivElement>, index: number) => void;
  onDrop: (e: React.DragEvent<HTMLDivElement>, dropIndex: number) => void;
  onMoveSeqItemUp: (idx: number) => void;
  onMoveSeqItemDown: (idx: number) => void;
  onSequencingSubmit: () => void;
  shortAnswerText: string;
  onChangeShortAnswerText: (val: string) => void;
  shortAnswerTranslation: { text: string; lang: string };
  onClearShortAnswerTranslation: () => void;
  isTranslatingShortAnswer: boolean;
  onTranslateShortAnswer: (targetLang?: string) => void;
  onShortAnswerSubmit: (e?: React.FormEvent) => void;
  isConfirmingShortAnswer: boolean;
  onConfirmShortAnswerSubmit: () => void;
  onCancelShortAnswerSubmit: () => void;
  onOptionSelect: (optionKey: string) => void;
  pollStats: { total: number; percentages: Record<string, number> };
  userPerformance: any;
  lastKeyPressed: string;
  isShareModalOpen: boolean;
  onOpenShareModal: () => void;
  onCloseShareModal: () => void;
  onOpenProfile: () => void;
  onOpenLogModal?: () => void;
  onOpenQAModal?: () => void;
  onOpenLeaderboard?: () => void;
}

export const AudienceActiveView: React.FC<AudienceActiveViewProps> = React.memo(({
  gameState,
  user,
  localLanguage,
  onChangeLanguage,
  activeQuestionText,
  activeOptions,
  isCjkQuestion,
  isKoreanQuestion,
  isCjkText,
  getLangFlag,
  isLongQuestion,
  showQuestionSkeleton,
  submitToast,
  autoSubmitToast,
  showMiniTip,
  onDismissMiniTip,
  seqToast,
  onDismissSeqToast,
  showTabSwitchWarning,
  tabSwitchCount,
  onDismissTabSwitchWarning,
  offlineNotice,
  onDismissOfflineNotice,
  hasVotedThisQuestion,
  isPendingSync,
  selectedChoice,
  isTimeExpired,
  streakBadgeElement,
  isLanguageMenuOpen,
  setIsLanguageMenuOpen,
  isTranslating,
  onRequestTranslate,
  isSpeakingQuestion,
  onToggleSpeakQuestion,
  autoSpeakAnswer,
  onToggleAutoSpeakAnswer,
  audienceMediaRef,
  confidenceMultiplier,
  onConfidenceMultiplierChange,
  isSingleSubmitRound,
  isVeDichRound,
  isDoubleDownActive,
  onActivateDoubleDown,
  isSyncingMultiplier,
  isHighContrast,
  onToggleHighContrast,
  isStageFocus = false,
  onToggleStageFocus,
  isWakeLockLocked,
  isWakeLockSupported,
  onToggleWakeLock,
  tfChoices,
  onToggleTf,
  onSubmitTf,
  seqItems,
  draggedIdx,
  onDragStart,
  onDragOver,
  onDrop,
  onMoveSeqItemUp,
  onMoveSeqItemDown,
  onSequencingSubmit,
  shortAnswerText,
  onChangeShortAnswerText,
  shortAnswerTranslation,
  onClearShortAnswerTranslation,
  isTranslatingShortAnswer,
  onTranslateShortAnswer,
  onShortAnswerSubmit,
  isConfirmingShortAnswer,
  onConfirmShortAnswerSubmit,
  onCancelShortAnswerSubmit,
  onOptionSelect,
  pollStats,
  userPerformance,
  lastKeyPressed,
  isShareModalOpen,
  onOpenShareModal,
  onCloseShareModal,
  onOpenProfile,
  onOpenLogModal,
  onOpenQAModal,
  onOpenLeaderboard,
}) => {
  const [isQuestionZoomed, setIsQuestionZoomed] = useState<boolean>(false);

  const {
    containerRef: audienceQuestionBoxRef,
    textRef: audienceQuestionTextRef,
    style: audienceOptimalQuestionStyle,
  } = useAdaptiveFontSize(activeQuestionText || '', {
    minFontSize: isStageFocus ? 16 : 15,
    maxFontSize: isStageFocus ? 28 : 26,
    lineHeight: isCjkQuestion ? 1.6 : 1.38,
  });

  const isBlindPoll = gameState.round_type === 'BLIND_POLL';
  const isShortAnswer = gameState.round_type === 'SHORT_ANSWER' || gameState.round_type === 'FILL_IN_BLANK';
  const isTrueFalse4 = gameState.round_type === 'TRUE_FALSE_4';
  const isTrueFalse = gameState.round_type === 'TRUE_FALSE';
  const isImagePoll = gameState.round_type === 'IMAGE_POLL';
  const isSequencing = gameState.round_type === 'SEQUENCING';
  const isTTRound =
    gameState.round_type === 'ELIMINATION_6' ||
    gameState.round_type === 'SEQUENCING' ||
    gameState.round_name?.includes('Tăng tốc') ||
    gameState.question_id?.startsWith('TT');
  const questionRevealKey = `${gameState.question_id || 'q'}-${gameState.server_start_time || 0}`;
  const canUsePortal =
    typeof document !== 'undefined' &&
    Boolean(document.body) &&
    typeof (document.body as unknown as { appendChild?: unknown }).appendChild === 'function';

  return (
    <div
      id="audience-state-active"
      data-stage-focus={isStageFocus ? 'true' : 'false'}
      className={`${
        isStageFocus
          ? 'max-w-full 2xl:max-w-[108rem] px-2.5 py-2.5 sm:px-5 sm:py-4 md:px-6 space-y-3 sm:space-y-4'
          : 'max-w-7xl 2xl:max-w-[104rem] px-2.5 py-3 sm:px-5 sm:py-5 md:px-6 space-y-4 sm:space-y-5'
      } w-full mx-auto pb-6 sm:pb-8 text-[#F5EFF9] relative`}
    >
      {/* Prioritized Bottom Feedback Slot (max 1 visible so mobile canvas stays clear) */}
      {autoSubmitToast ? (
        <div className="fixed bottom-[calc(64px+env(safe-area-inset-bottom,0px))] sm:bottom-6 right-4 sm:right-6 z-50 animate-fadeIn pointer-events-none">
          <div className="flex items-center gap-2.5 bg-amber-500 text-[#0D0420] px-4 py-2.5 rounded-[2px] shadow-lg border border-amber-300">
            <Clock className="w-4 h-4 text-[#0D0420] shrink-0" />
            <span className="text-sm font-bold">{t('view_auto_submitted', localLanguage)}</span>
          </div>
        </div>
      ) : submitToast ? (
        <div className="fixed bottom-[calc(64px+env(safe-area-inset-bottom,0px))] sm:bottom-6 right-4 sm:right-6 z-50 animate-fadeIn pointer-events-none">
          <div className="flex items-center gap-2 bg-emerald-500 text-[#0D0420] px-4 py-2.5 rounded-[2px] shadow-lg">
            <CheckCircle2 className="w-4 h-4" />
            <span className="text-sm font-bold">{t('active_submitted', localLanguage)}</span>
          </div>
        </div>
      ) : showMiniTip ? (
        <div className="fixed bottom-[calc(68px+env(safe-area-inset-bottom,0px))] sm:bottom-24 right-4 sm:right-6 z-50 animate-slideUp">
          <div className="flex items-start gap-3 bg-[#160832]/90 backdrop-blur-[24px] saturate-150 border border-[#F7CAC9]/35 text-[#F5EFF9] p-4 rounded-[3px] shadow-2xl max-w-xs sm:max-w-sm relative">
            <div className="bg-[#F7CAC9]/15 p-2 rounded-[2px] shrink-0 mt-0.5">
              <HelpCircle className="w-5 h-5 text-[#F7CAC9]" />
            </div>
            <div className="flex-1 pr-8">
              <h4 className="text-[#F7CAC9] text-xs font-black mb-1 uppercase tracking-wider">
                {t('view_tips', localLanguage)}
              </h4>
              <p className="text-sm text-slate-200 leading-tight">
                {gameState.round_type === 'MULTIPLE_CHOICE'
                  ? t('view_tip_mc', localLanguage)
                  : gameState.round_type === 'TRUE_FALSE_4'
                  ? t('view_tip_tf', localLanguage)
                  : gameState.round_type === 'SEQUENCING'
                  ? t('view_tip_sort', localLanguage)
                  : gameState.round_type === 'SHORT_ANSWER' || gameState.round_type === 'FILL_IN_BLANK'
                  ? t('view_tip_short', localLanguage)
                  : gameState.round_type === 'VCNV'
                  ? t('view_tip_cnv', localLanguage)
                  : t('view_tip_default', localLanguage)}
              </p>
            </div>
            <button
              type="button"
              onClick={onDismissMiniTip}
              aria-label={t('view_close', localLanguage)}
              className="absolute top-1.5 right-1.5 min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] flex items-center justify-center text-[#B6A6D8] hover:text-white transition rounded-[2px] hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Prioritized Top Alert Banner (Tab Switch > Validation Warning > Offline Notice) */}
      {showTabSwitchWarning ? (
        <div
          id="audience-tab-warning"
          className="fixed top-[calc(4.5rem+env(safe-area-inset-top,0px))] sm:top-20 left-1/2 -translate-x-1/2 z-[95] w-[92%] max-w-lg animate-fadeIn shadow-2xl"
        >
          <div className="p-4 rounded-[3px] border bg-rose-950/90 border-rose-500 text-rose-100 flex items-start gap-3 backdrop-blur-[24px] saturate-150 shadow-2xl">
            <div className="p-2 rounded-[2px] bg-rose-500/20 text-rose-400 shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5 text-rose-400" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-bold text-sm text-rose-300 font-mono uppercase tracking-wider">
                  {localLanguage !== 'vi' ? 'TAB SWITCH DETECTED' : 'CẢNH BÁO CHUYỂN MÀN HÌNH'}
                </h4>
                <span className="text-[10px] font-mono font-black px-1.5 py-0.5 bg-rose-500/30 text-rose-200 rounded-[2px] shrink-0 border border-rose-400/30 tabular-nums">
                  {localLanguage !== 'vi' ? `#${tabSwitchCount}` : `LẦN ${tabSwitchCount}`}
                </span>
              </div>
              <p className="text-xs text-rose-100 font-medium mt-1 leading-relaxed">
                {localLanguage !== 'vi'
                  ? 'Please stay on this screen to keep your connection stable and avoid missing points.'
                  : 'Hãy duy trì màn hình này để giữ kết nối ổn định và không bỏ lỡ điểm số câu hỏi.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onDismissTabSwitchWarning}
              aria-label={localLanguage !== 'vi' ? 'Dismiss tab switch warning' : 'Đóng cảnh báo chuyển màn hình'}
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center text-rose-300 hover:text-white rounded-[2px] hover:bg-rose-900/50 cursor-pointer shrink-0 transition"
              title={localLanguage !== 'vi' ? 'Dismiss' : 'Đóng cảnh báo'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : seqToast ? (
        <div className="fixed top-[calc(4.5rem+env(safe-area-inset-top,0px))] sm:top-20 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-lg animate-fadeIn shadow-2xl pointer-events-auto">
          <div
            className={`p-4 rounded-[3px] border backdrop-blur-[24px] saturate-150 flex items-start gap-3 transition-all shadow-2xl ${
              seqToast.type === 'error'
                ? 'bg-rose-950/90 border-rose-500 text-rose-100'
                : 'bg-amber-950/90 border-amber-400 text-amber-100'
            }`}
          >
            <div
              className={`p-2 rounded-[2px] shrink-0 ${
                seqToast.type === 'error' ? 'bg-white/10 text-rose-400' : 'bg-white/10 text-amber-300'
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0 pr-1">
              <div className="flex items-center justify-between mb-1">
                <h4 className="font-mono font-black text-xs sm:text-sm uppercase tracking-wider text-amber-300">
                  {seqToast.title}
                </h4>
              </div>
              <p className="text-xs sm:text-sm font-semibold leading-relaxed text-white/95">
                {seqToast.message}
              </p>
            </div>
            <button
              type="button"
              onClick={onDismissSeqToast}
              aria-label={t('view_close_toast', localLanguage)}
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-[2px] bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition shrink-0 cursor-pointer"
              title={t('view_close_toast', localLanguage)}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : offlineNotice && canUsePortal ? (
        createPortal(
          <div
            id="audience-offline-notice-toast"
            style={{ position: 'fixed', opacity: 1 }}
            className="fixed top-[calc(4.5rem+env(safe-area-inset-top,0px))] sm:top-20 left-1/2 -translate-x-1/2 z-[110] w-[calc(100%-2rem)] max-w-lg opacity-100 pointer-events-auto"
          >
            <div className="flex items-center gap-2.5 bg-[#100526]/90 border border-amber-400/50 text-amber-200 px-4 py-2.5 rounded-[3px] shadow-2xl text-xs font-semibold backdrop-blur-[24px] saturate-150">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="flex-1 leading-snug">{offlineNotice}</span>
              <button
                type="button"
                onClick={onDismissOfflineNotice}
                aria-label={localLanguage !== 'vi' ? 'Dismiss offline notice' : 'Đóng thông báo ngoại tuyến'}
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center text-[#B6A6D8] hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>,
          document.body
        )
      ) : null}

      {/* Reusable CountdownTimer Header */}
      <CountdownTimer
        totalTime={gameState.time_limit}
        gameState={gameState}
        isTTRound={isTTRound}
        isPaused={Boolean(gameState.is_timer_paused)}
        hasAnswered={hasVotedThisQuestion}
        isStageFocus={isStageFocus}
        label={gameState.category || gameState.round_name}
      >
        {streakBadgeElement}
      </CountdownTimer>

      {/* Active Question & Options Area — Expanded mobile/tablet & Broadcast Studio md:grid-cols-12 split */}
      <div className={`w-full ${isStageFocus ? 'max-w-full' : 'max-w-7xl 2xl:max-w-[104rem]'} mx-auto space-y-4 sm:space-y-5`}>
        <div
          className={`grid grid-cols-1 ${
            isLongQuestion ? '' : 'md:grid-cols-12'
          } gap-4 sm:gap-5 md:gap-6 lg:gap-7 ${isLongQuestion ? '' : 'items-stretch'}`}
        >
          {/* LEFT Column: Question Box */}
          <div
            className={
              isLongQuestion
                ? 'col-span-1 md:col-span-12 flex flex-col'
                : 'md:col-span-5 flex flex-col justify-start'
            }
          >
            {showQuestionSkeleton ? (
              <AudienceQuestionSkeleton
                mode="active-question-card"
                roundType={gameState.round_type}
                options={gameState.options}
                isLongQuestion={isLongQuestion}
                localLanguage={localLanguage}
                roundName={gameState.round_name}
              />
            ) : !isBlindPoll ? (
              <div
                key={questionRevealKey}
                ref={audienceQuestionBoxRef}
                className={`fluent-question-box fluent-acrylic-panel rounded-[4px] ${
                  isStageFocus ? 'p-4 sm:p-6 lg:p-8 border-white/30' : 'p-3.5 sm:p-6 lg:p-7 xl:p-8'
                } flex flex-col justify-center relative group animate-fadeIn ${
                  isLongQuestion ? 'min-h-[120px] md:min-h-[160px] w-full' : 'min-h-[140px] md:min-h-[280px] h-full'
                }`}
              >
                {/* Broadcast Studio Unboxed Monitor Header */}
                <div className="text-xs font-mono font-bold text-[#F7CAC9] uppercase tracking-wider mb-3 sm:mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-2.5 sm:pb-3">
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span className="truncate">
                      {gameState.round_name} · {t('view_code', localLanguage)}: {gameState.question_id}
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    {/* Translation status indicator & language switcher */}
                    <div className="relative">
                      <button
                        type="button"
                        aria-haspopup="true"
                        aria-expanded={isLanguageMenuOpen}
                        aria-label={
                          localLanguage === 'vi'
                            ? 'Chọn ngôn ngữ hiển thị'
                            : `Đang hiển thị: ${localLanguage.toUpperCase()}`
                        }
                        onClick={() => setIsLanguageMenuOpen(!isLanguageMenuOpen)}
                        className={`inline-flex items-center gap-1.5 min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] px-2.5 py-1 rounded-[2px] text-[11px] font-bold border transition shadow-sm cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                          localLanguage !== 'vi'
                            ? 'bg-sky-500/20 text-sky-200 border-sky-400/40 hover:bg-sky-500/30'
                            : 'bg-white/10 text-white/90 border-white/20 hover:bg-white/15'
                        }`}
                        title={
                          localLanguage === 'vi'
                            ? 'Chọn ngôn ngữ hiển thị'
                            : `Đang hiển thị: ${localLanguage.toUpperCase()}`
                        }
                      >
                        <Globe className="w-3.5 h-3.5 text-sky-300" />
                        <span>
                          {localLanguage === 'vi'
                            ? '🇻🇳 VI'
                            : `${
                                SUPPORTED_TRANSLATION_LANGUAGES.find((l) => l.code === localLanguage)?.flag || '🌐'
                              } ${localLanguage.toUpperCase()}`}
                        </span>
                        {isTranslating ? (
                          <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-spin" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                        )}
                      </button>

                      {isLanguageMenuOpen && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setIsLanguageMenuOpen(false)} />
                          <div
                            role="menu"
                            aria-label="Danh sách ngôn ngữ hiển thị"
                            className="absolute right-0 top-full mt-1.5 w-60 py-1 rounded-[4px] bg-[#160832]/90 backdrop-blur-[24px] saturate-150 border border-white/20 shadow-2xl z-50 text-left animate-fadeIn max-h-72 overflow-y-auto"
                          >
                            <div className="px-3 py-1.5 text-[10px] font-mono font-bold text-[#F7CAC9] border-b border-white/10 uppercase tracking-wider flex items-center justify-between sticky top-0 bg-[#160832] z-10">
                              <span>Ngôn ngữ hiển thị</span>
                              <Sparkles className="w-3 h-3 text-[#F7CAC9]" />
                            </div>

                            <button
                              type="button"
                              role="menuitem"
                              aria-label="Chọn ngôn ngữ Tiếng Việt (VI)"
                              onClick={() => {
                                onChangeLanguage('vi');
                                setIsLanguageMenuOpen(false);
                              }}
                              className={`w-full min-h-[40px] px-3 py-1.5 text-xs text-left flex items-center justify-between hover:bg-white/10 transition cursor-pointer focus:outline-none focus-visible:bg-white/15 ${
                                localLanguage === 'vi'
                                  ? 'bg-sky-500/25 text-white font-bold border-l-2 border-sky-400'
                                  : 'text-white/80'
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                <span className="text-base">🇻🇳</span>
                                <span>Tiếng Việt (VI)</span>
                              </span>
                              {localLanguage === 'vi' && <span className="text-sky-300 font-bold text-xs">✓</span>}
                            </button>

                            {SUPPORTED_TRANSLATION_LANGUAGES.map((lang) => {
                              const isSelected = localLanguage === lang.code;
                              return (
                                <button
                                  key={lang.code}
                                  type="button"
                                  role="menuitem"
                                  aria-label={`Chọn ngôn ngữ ${lang.nativeLabel} (${lang.code.toUpperCase()})`}
                                  onClick={() => {
                                    onChangeLanguage(lang.code);
                                    setIsLanguageMenuOpen(false);
                                  }}
                                  className={`w-full min-h-[40px] px-3 py-1.5 text-xs text-left flex items-center justify-between hover:bg-white/10 transition cursor-pointer focus:outline-none focus-visible:bg-white/15 ${
                                    isSelected
                                      ? 'bg-sky-500/25 text-white font-bold border-l-2 border-sky-400'
                                      : 'text-white/80'
                                  }`}
                                >
                                  <span className="flex items-center gap-2 truncate">
                                    <span className="text-base">{lang.flag}</span>
                                    <span className="truncate">{lang.nativeLabel}</span>
                                    <span className="text-[10px] font-mono text-white/40">
                                      ({lang.code.toUpperCase()})
                                    </span>
                                  </span>
                                  {isSelected && <span className="text-sky-300 font-bold text-xs">✓</span>}
                                </button>
                              );
                            })}

                            {localLanguage !== 'vi' && (
                              <div className="border-t border-white/10 mt-1 pt-1">
                                <button
                                  type="button"
                                  role="menuitem"
                                  aria-label="Chuyển ngữ lại câu hỏi"
                                  onClick={() => {
                                    onRequestTranslate();
                                    setIsLanguageMenuOpen(false);
                                  }}
                                  className="w-full min-h-[40px] px-3 py-1.5 text-xs text-left flex items-center justify-between hover:bg-white/10 transition cursor-pointer text-sky-300 font-bold bg-white/5 focus:outline-none focus-visible:bg-white/15"
                                >
                                  <span className="flex items-center gap-1.5">
                                    <RefreshCw
                                      className={`w-3.5 h-3.5 text-sky-400 ${isTranslating ? 'animate-spin' : ''}`}
                                    />
                                    {isTranslating ? 'Đang chuyển ngữ...' : 'Chuyển ngữ lại câu hỏi'}
                                  </span>
                                </button>
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    {isLongQuestion && (
                      <button
                        type="button"
                        onClick={() => setIsQuestionZoomed(true)}
                        aria-label={t('view_auto_zoom', localLanguage)}
                        className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] p-1.5 flex items-center justify-center rounded-[2px] bg-white/5 hover:bg-white/15 text-white/80 hover:text-white transition shadow-sm border border-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9] cursor-pointer"
                        title={t('view_auto_zoom', localLanguage)}
                      >
                        <ZoomIn className="w-4 h-4" />
                      </button>
                    )}

                    <QuestionLikeButton
                      questionId={gameState.question_id}
                      user={user}
                      gameState={gameState}
                      variant="compact"
                    />

                    {/* AI Voice TTS Button */}
                    <button
                      type="button"
                      onClick={onToggleSpeakQuestion}
                      aria-label={
                        isSpeakingQuestion ? t('view_tts_stop', localLanguage) : t('view_tts_start', localLanguage)
                      }
                      aria-pressed={isSpeakingQuestion}
                      className={`min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] p-1.5 flex items-center justify-center rounded-[2px] border transition shadow-sm cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9] ${
                        isSpeakingQuestion
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                          : 'bg-white/5 hover:bg-white/15 text-white/80 hover:text-white border-white/10'
                      }`}
                      title={
                        isSpeakingQuestion ? t('view_tts_stop', localLanguage) : t('view_tts_start', localLanguage)
                      }
                    >
                      {isSpeakingQuestion ? (
                        <VolumeX className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-[#F7CAC9]" />
                      )}
                    </button>

                    {/* AI Auto-Read Answer Quick Toggle Button */}
                    <button
                      type="button"
                      onClick={onToggleAutoSpeakAnswer}
                      aria-label={
                        localLanguage !== 'vi'
                          ? autoSpeakAnswer
                            ? 'Disable AI answer voiceover'
                            : 'Enable AI answer voiceover'
                          : autoSpeakAnswer
                          ? 'Tắt AI tự đọc đáp án đúng'
                          : 'Bật AI tự đọc đáp án đúng'
                      }
                      aria-pressed={autoSpeakAnswer}
                      className={`min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] px-2 py-1.5 rounded-[2px] border transition shadow-sm cursor-pointer flex items-center justify-center gap-1 text-[10px] font-mono focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                        autoSpeakAnswer
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40 hover:bg-emerald-500/25'
                          : 'bg-white/5 hover:bg-white/10 text-white/40 border-white/10'
                      }`}
                      title={
                        localLanguage !== 'vi'
                          ? autoSpeakAnswer
                            ? 'AI Answer Voiceover: ON (click to disable)'
                            : 'AI Answer Voiceover: OFF (click to enable)'
                          : autoSpeakAnswer
                          ? 'AI tự đọc đáp án đúng: Đang BẬT (bấm để Tắt)'
                          : 'AI tự đọc đáp án đúng: Đang TẮT (bấm để Bật)'
                      }
                    >
                      <Bot className={`w-3.5 h-3.5 ${autoSpeakAnswer ? 'text-emerald-400' : 'text-white/30'}`} />
                      <span className="hidden xl:inline font-bold">
                        {localLanguage !== 'vi'
                          ? autoSpeakAnswer
                            ? 'AI Answer: ON'
                            : 'AI Answer: OFF'
                          : autoSpeakAnswer
                          ? 'AI Đáp án: BẬT'
                          : 'AI Đáp án: TẮT'}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="my-auto py-2 sm:py-3.5">
                  <h2
                    ref={audienceQuestionTextRef}
                    style={audienceOptimalQuestionStyle}
                    className={`font-bold text-white [text-wrap:balance] tracking-tight ${
                      isCjkQuestion ? 'cjk-text tracking-wide leading-loose' : 'leading-relaxed'
                    } ${isKoreanQuestion ? 'korean-question-font' : ''}`}
                    data-question-text="true"
                  >
                    {activeQuestionText}
                  </h2>
                </div>

                {gameState.media_type === 'IMAGE' && gameState.media_url && (
                  <div className="mt-4 sm:mt-5 flex justify-center">
                    <img
                      src={gameState.media_url}
                      alt={t('view_media_alt', localLanguage)}
                      className="max-h-52 rounded-[2px] object-contain border border-[#F7CAC9]/30 shadow-lg"
                    />
                  </div>
                )}
                {gameState.media_type === 'VIDEO' && gameState.media_url && (
                  <div className="mt-4 sm:mt-5 flex justify-center w-full">
                    <video
                      ref={(el) => {
                        audienceMediaRef.current = el;
                      }}
                      src={gameState.media_url}
                      controls
                      autoPlay={Boolean(gameState.media_autoplay && gameState.status === 'ACTIVE')}
                      className="max-h-52 w-full rounded-[2px] border border-[#F7CAC9]/30 shadow-lg"
                    />
                  </div>
                )}
                {gameState.media_type === 'AUDIO' && gameState.media_url && (
                  <div className="mt-4 sm:mt-5 flex justify-center w-full">
                    <audio
                      ref={(el) => {
                        audienceMediaRef.current = el;
                      }}
                      src={gameState.media_url}
                      controls
                      autoPlay={Boolean(gameState.media_autoplay && gameState.status === 'ACTIVE')}
                      className="w-full"
                    />
                  </div>
                )}
              </div>
            ) : (
              /* Round 4 BLIND POLLING MODE BANNER */
              <div
                className={`fluent-question-box p-5 sm:p-6 lg:p-7 text-center shadow-xl flex flex-col justify-center ${
                  isLongQuestion ? 'min-h-[120px] md:min-h-[160px] w-full' : 'min-h-[150px] md:min-h-[280px] h-full'
                }`}
              >
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[2px] text-xs font-extrabold uppercase tracking-widest bg-white/10 text-purple-300 border border-purple-500/40 mb-2 mx-auto">
                  <Sparkles className="w-3.5 h-3.5 text-purple-400" /> {t('active_blind_poll_title', localLanguage)}
                </div>
                <p className="text-sm md:text-base text-purple-200 font-medium leading-relaxed">
                  {t('active_blind_poll_desc', localLanguage)}
                </p>
              </div>
            )}
          </div>

          {/* RIGHT Column: Input Controls & Choice Confirmation */}
          <div
            className={
              isLongQuestion
                ? 'col-span-1 md:col-span-12 flex flex-col justify-between gap-4'
                : 'md:col-span-7 flex flex-col justify-between gap-4'
            }
          >
            <div className="flex-1">
              {!showQuestionSkeleton && (
                <ConfidenceMultiplierControl
                  value={confidenceMultiplier}
                  onChange={onConfidenceMultiplierChange}
                  roundId={gameState.round_name || gameState.question_id || 'round1'}
                  disabled={
                    gameState.status !== 'ACTIVE' || isTimeExpired || (hasVotedThisQuestion && isSingleSubmitRound)
                  }
                  isDoubleDown={isVeDichRound && isDoubleDownActive}
                  isHighContrast={isHighContrast}
                  isVi={localLanguage === 'vi'}
                  canUpdateAfterVote={!isSingleSubmitRound}
                  hasVotedThisQuestion={hasVotedThisQuestion}
                  isSyncingMultiplier={isSyncingMultiplier}
                  className="mb-4"
                />
              )}

              {/* Input Controls */}
              {showQuestionSkeleton ? (
                <AudienceQuestionSkeleton
                  mode="active-options"
                  roundType={gameState.round_type}
                  options={gameState.options}
                  isLongQuestion={isLongQuestion}
                  localLanguage={localLanguage}
                  roundName={gameState.round_name}
                />
              ) : isTrueFalse4 ? (
                <div className="space-y-3 pt-1" role="group" aria-label={t('view_choose_tf', localLanguage)}>
                  <div className="text-xs font-mono font-bold text-[#F7CAC9] uppercase tracking-wider flex items-center justify-between pb-1 border-b border-white/10">
                    <span>{t('view_choose_tf', localLanguage)}</span>
                  </div>

                  <div className={`grid grid-cols-1 ${isLongQuestion ? 'md:grid-cols-2' : ''} gap-3`}>
                    {Object.entries(activeOptions || gameState.options || {}).map(([key, label], idx) => {
                      const currentChoice = tfChoices[key];

                      return (
                        <div
                          key={`${questionRevealKey}-${key}`}
                          style={{ '--option-index': idx } as React.CSSProperties}
                          className="p-3.5 sm:p-4 rounded-[3px] fluent-acrylic-subpanel space-y-2.5 animate-audience-option-in"
                        >
                          <div className="flex items-start gap-2.5">
                            <span className="w-6 h-6 rounded-[2px] bg-[#F7CAC9]/20 text-[#FCEEEC] font-mono font-bold text-xs flex items-center justify-center shrink-0 border border-[#F7CAC9]/30">
                              {key}
                            </span>
                            <p
                              className={`text-xs sm:text-sm font-medium text-slate-200 ${
                                isCjkText(label, localLanguage) ? 'cjk-text tracking-wide leading-loose' : 'leading-relaxed'
                              }`}
                            >
                              {label}
                            </p>
                          </div>

                          <div
                            className="grid grid-cols-2 gap-2.5 pt-1"
                            role="group"
                            aria-label={`Lựa chọn đúng sai cho ý ${key}`}
                          >
                            <button
                              type="button"
                              aria-label={`${key}: ${t('view_stmt_true', localLanguage).replace('{key}', key)}`}
                              aria-pressed={currentChoice === 'Đ'}
                              onClick={() => onToggleTf(key, 'Đ')}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  onToggleTf(key, 'Đ');
                                }
                              }}
                              className={`min-h-[48px] sm:min-h-[44px] py-2.5 px-3 rounded-[3px] font-bold font-mono text-xs transition active:scale-[0.98] border flex items-center justify-center gap-1.5 hover-effect focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer ${
                                currentChoice === 'Đ'
                                  ? 'bg-emerald-500 text-[#0D0420] border-emerald-400 shadow-md shadow-emerald-500/30 font-black'
                                  : 'fluent-acrylic-subpanel text-[#B6A6D8] border-white/10 hover:border-white/25'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />{' '}
                              {t('view_stmt_true', localLanguage).replace('{key}', key)}
                            </button>

                            <button
                              type="button"
                              aria-label={`${key}: ${t('view_stmt_false', localLanguage).replace('{key}', key)}`}
                              aria-pressed={currentChoice === 'S'}
                              onClick={() => onToggleTf(key, 'S')}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  onToggleTf(key, 'S');
                                }
                              }}
                              className={`min-h-[48px] sm:min-h-[44px] py-2.5 px-3 rounded-[3px] font-bold font-mono text-xs transition active:scale-[0.98] border flex items-center justify-center gap-1.5 hover-effect focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 cursor-pointer ${
                                currentChoice === 'S'
                                  ? 'bg-rose-500 text-white border-rose-400 shadow-md shadow-rose-500/30 font-black'
                                  : 'fluent-acrylic-subpanel text-[#B6A6D8] border-white/10 hover:border-white/25'
                              }`}
                            >
                              <XCircle className="w-3.5 h-3.5" />{' '}
                              {t('view_stmt_false', localLanguage).replace('{key}', key)}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={onSubmitTf}
                    disabled={Object.keys(tfChoices).length === 0 || hasVotedThisQuestion}
                    aria-label={t('view_send_tf', localLanguage)}
                    onKeyDown={(e) => {
                      if (
                        (e.key === 'Enter' || e.key === ' ') &&
                        !hasVotedThisQuestion &&
                        Object.keys(tfChoices).length > 0
                      ) {
                        e.preventDefault();
                        onSubmitTf();
                      }
                    }}
                    className={`w-full min-h-[48px] mt-4 py-3.5 sm:py-4 rounded-[3px] font-black text-sm sm:text-base transition-all active:scale-[0.98] flex items-center justify-center gap-2 hover-effect focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer ${
                      hasVotedThisQuestion
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 cursor-not-allowed'
                        : 'bg-[#F7CAC9] hover:bg-white text-[#0D0420] disabled:opacity-50'
                    }`}
                  >
                    {hasVotedThisQuestion ? (
                      <>
                        {isPendingSync ? (
                          <RefreshCw className="w-5 h-5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-5 h-5" />
                        )}{' '}
                        {isPendingSync ? t('view_syncing', localLanguage) : t('view_recorded', localLanguage)}
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        {t('view_send_tf', localLanguage)}
                      </>
                    )}
                  </button>
                </div>
              ) : isSequencing ? (
                /* SEQUENCING Drag & Reorder UI */
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between text-xs font-mono font-bold text-[#F7CAC9] pb-1 border-b border-white/10">
                    <span className="flex items-center gap-1.5">
                      <ArrowUpDown className="w-4 h-4 text-[#F7CAC9]" /> {t('view_drag_drop', localLanguage)}
                    </span>
                    <span className="bg-[#F7CAC9]/20 px-2 py-0.5 rounded-[2px] text-[10px] tabular-nums">
                      {seqItems.length} {localLanguage !== 'vi' ? 'ITEMS' : 'MỤC'}
                    </span>
                  </div>

                  <div className="space-y-2" role="list" aria-label="Danh sách mục cần sắp xếp thứ tự">
                    {seqItems.map((optKey, idx) => {
                      const itemText = activeOptions?.[optKey] || gameState.options?.[optKey] || '';
                      return (
                        <div
                          key={`${questionRevealKey}-${optKey}`}
                          role="listitem"
                          tabIndex={0}
                          aria-label={`Vị trí ${idx + 1}: ${optKey} - ${itemText}. Nhấn Mũi tên Lên hoặc Xuống để đổi vị trí.`}
                          draggable
                          onDragStart={(e) => onDragStart(e, idx)}
                          onDragOver={(e) => onDragOver(e, idx)}
                          onDrop={(e) => onDrop(e, idx)}
                          onKeyDown={(e) => {
                            if (e.key === 'ArrowUp' && idx > 0) {
                              e.preventDefault();
                              onMoveSeqItemUp(idx);
                            } else if (e.key === 'ArrowDown' && idx < seqItems.length - 1) {
                              e.preventDefault();
                              onMoveSeqItemDown(idx);
                            }
                          }}
                          style={{ '--option-index': idx } as React.CSSProperties}
                          className={`p-3.5 fluent-acrylic-subpanel rounded-[3px] flex items-center justify-between gap-3 transition-all cursor-grab active:cursor-grabbing hover:border-[#F7CAC9] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9] animate-audience-option-in ${
                            draggedIdx === idx
                              ? 'border-amber-400 bg-white/15 opacity-60 scale-[0.98]'
                              : 'border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 flex-1 min-w-0">
                            <span className="text-white/40 hover:text-white cursor-grab shrink-0 p-0.5" aria-hidden="true">
                              <GripVertical className="w-4 h-4" />
                            </span>
                            <span
                              className="w-7 h-7 rounded-[2px] bg-[#F7CAC9] text-[#0D0420] font-mono font-black text-xs flex items-center justify-center shrink-0 shadow-sm tabular-nums"
                              aria-hidden="true"
                            >
                              {idx + 1}
                            </span>
                            <span
                              className="w-6 h-6 rounded-[2px] bg-white/10 text-[#FCEEEC] font-mono font-bold text-xs flex items-center justify-center shrink-0"
                              aria-hidden="true"
                            >
                              {optKey}
                            </span>
                            <p
                              className={`text-xs sm:text-sm font-semibold text-white break-words ${
                                isCjkText(itemText, localLanguage) ? 'cjk-text tracking-wide leading-loose' : 'leading-tight'
                              }`}
                            >
                              {itemText}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onMoveSeqItemUp(idx)}
                              onKeyDown={(e) => {
                                if ((e.key === 'Enter' || e.key === ' ') && idx > 0) {
                                  e.preventDefault();
                                  onMoveSeqItemUp(idx);
                                }
                              }}
                              disabled={idx === 0}
                              aria-label={`${t('view_move_up', localLanguage)}: ${optKey}`}
                              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-[2px] bg-white/10 hover:bg-[#F7CAC9] hover:text-[#0D0420] text-white disabled:opacity-20 flex items-center justify-center font-bold text-sm transition active:scale-95 hover-effect focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9] cursor-pointer"
                              title={t('view_move_up', localLanguage)}
                            >
                              ▲
                            </button>
                            <button
                              type="button"
                              onClick={() => onMoveSeqItemDown(idx)}
                              onKeyDown={(e) => {
                                if ((e.key === 'Enter' || e.key === ' ') && idx < seqItems.length - 1) {
                                  e.preventDefault();
                                  onMoveSeqItemDown(idx);
                                }
                              }}
                              disabled={idx === seqItems.length - 1}
                              aria-label={`${t('view_move_down', localLanguage)}: ${optKey}`}
                              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-[2px] bg-white/10 hover:bg-[#F7CAC9] hover:text-[#0D0420] text-white disabled:opacity-20 flex items-center justify-center font-bold text-sm transition active:scale-95 hover-effect focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9] cursor-pointer"
                              title={t('view_move_down', localLanguage)}
                            >
                              ▼
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="p-3 fluent-acrylic-subpanel rounded-[3px] flex items-center justify-between text-xs font-mono">
                    <span className="text-[#B6A6D8]">{t('view_your_seq', localLanguage)}</span>
                    <span className="text-[#F7CAC9] font-black text-sm tracking-wider">
                      {seqItems.join(' ➔ ')}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={hasVotedThisQuestion}
                    onClick={onSequencingSubmit}
                    aria-label={localLanguage !== 'vi' ? 'Confirm order' : `Xác nhận sắp xếp: ${seqItems.join('-')}`}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && !hasVotedThisQuestion) {
                        e.preventDefault();
                        onSequencingSubmit();
                      }
                    }}
                    className={`w-full min-h-[48px] py-3.5 sm:py-4 rounded-[3px] font-black text-sm sm:text-base transition-all active:scale-[0.98] flex items-center justify-center gap-2 hover-effect focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer ${
                      hasVotedThisQuestion
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 cursor-not-allowed'
                        : 'bg-[#F7CAC9] hover:bg-white text-[#0D0420] shadow-lg shadow-[#F7CAC9]/20'
                    }`}
                  >
                    {hasVotedThisQuestion ? (
                      <>
                        {isPendingSync ? (
                          <RefreshCw className="w-5 h-5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-5 h-5" />
                        )}{' '}
                        {isPendingSync
                          ? t('view_syncing', localLanguage)
                          : t('view_recorded_val', localLanguage).replace('{val}', selectedChoice)}
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />{' '}
                        {localLanguage !== 'vi' ? 'CONFIRM ORDER' : 'XÁC NHẬN SẮP XẾP'} ({seqItems.join('-')})
                      </>
                    )}
                  </button>
                </div>
              ) : isShortAnswer ? (
                <>
                  <form onSubmit={onShortAnswerSubmit} className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-semibold text-[#B6A6D8]">
                        {gameState.round_type === 'FILL_IN_BLANK'
                          ? t('view_enter_blank', localLanguage)
                          : t('view_enter_short', localLanguage)}
                      </label>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        aria-label={
                          gameState.round_type === 'FILL_IN_BLANK'
                            ? t('view_enter_blank', localLanguage)
                            : t('view_enter_short', localLanguage)
                        }
                        placeholder={
                          gameState.round_type === 'FILL_IN_BLANK'
                            ? t('view_ph_blank', localLanguage)
                            : t('view_ph_short', localLanguage)
                        }
                        value={shortAnswerText}
                        onChange={(e) => {
                          onChangeShortAnswerText(e.target.value);
                          if (shortAnswerTranslation.text) onClearShortAnswerTranslation();
                        }}
                        disabled={hasVotedThisQuestion}
                        className={`flex-1 min-h-[48px] fluent-acrylic-subpanel text-white px-4 py-3 rounded-[3px] font-mono text-base outline-none uppercase transition-all ${
                          hasVotedThisQuestion
                            ? 'border-emerald-500/50 bg-emerald-900/20 text-emerald-100 opacity-80 cursor-not-allowed'
                            : 'focus:ring-2 focus:ring-[#F7CAC9] focus:border-[#F7CAC9]'
                        }`}
                      />
                      <button
                        type="submit"
                        disabled={hasVotedThisQuestion}
                        aria-label={t('view_send', localLanguage)}
                        className={`min-h-[48px] font-black px-5 sm:px-6 rounded-[3px] flex items-center justify-center gap-2 transition active:scale-[0.98] hover-effect focus:outline-none cursor-pointer ${
                          hasVotedThisQuestion
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 cursor-not-allowed'
                            : 'bg-[#F7CAC9] hover:bg-white text-[#0D0420] focus-visible:ring-2 focus-visible:ring-amber-400'
                        }`}
                      >
                        {hasVotedThisQuestion ? (
                          <>
                            {isPendingSync ? (
                              <RefreshCw className="w-4 h-4 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4" />
                            )}{' '}
                            {isPendingSync ? t('active_syncing', localLanguage) : t('view_sent', localLanguage)}
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4" /> {t('view_send', localLanguage)}
                          </>
                        )}
                      </button>
                    </div>

                    {shortAnswerText.trim() && !hasVotedThisQuestion && (
                      <div className="flex items-center flex-wrap gap-2 text-xs pt-0.5 animate-fadeIn">
                        <button
                          type="button"
                          aria-label={`Dịch câu trả lời AI sang ${localLanguage !== 'vi' ? localLanguage : 'en'}`}
                          onClick={() => onTranslateShortAnswer(localLanguage !== 'vi' ? localLanguage : 'en')}
                          disabled={isTranslatingShortAnswer}
                          className="min-h-[36px] text-[11px] font-mono font-semibold px-2.5 py-1 rounded-[2px] bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 flex items-center gap-1.5 transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                          title="Dịch câu trả lời AI sang ngôn ngữ mục tiêu"
                        >
                          <Sparkles className="w-3 h-3 text-sky-300" />
                          <span>
                            {isTranslatingShortAnswer
                              ? t('view_translating', localLanguage)
                              : `${getLangFlag(localLanguage !== 'vi' ? localLanguage : 'en')} ${t(
                                  'view_translate_short',
                                  localLanguage
                                ).replace('{lang}', (localLanguage !== 'vi' ? localLanguage : 'EN').toUpperCase())}`}
                          </span>
                        </button>
                        {localLanguage !== 'vi' && (
                          <button
                            type="button"
                            aria-label="Dịch sang Tiếng Việt"
                            onClick={() => onTranslateShortAnswer('vi')}
                            disabled={isTranslatingShortAnswer}
                            className="min-h-[36px] text-[11px] font-mono font-semibold px-2.5 py-1 rounded-[2px] bg-white/10 hover:bg-white/15 border border-white/20 text-slate-200 flex items-center gap-1 transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                            title="Dịch sang Tiếng Việt"
                          >
                            <span>🇻🇳 VI</span>
                          </button>
                        )}
                        {shortAnswerTranslation.text && (
                          <div className="flex items-center gap-1.5 text-[11px] text-emerald-300 font-mono bg-emerald-950/60 border border-emerald-500/40 px-2.5 py-1 rounded-[2px]">
                            <span>
                              {getLangFlag(shortAnswerTranslation.lang)} {t('view_translated_label', localLanguage)}{' '}
                              <strong>{shortAnswerTranslation.text}</strong>
                            </span>
                            <button
                              type="button"
                              aria-label="Điền bản dịch vào ô trả lời"
                              onClick={() => onChangeShortAnswerText(shortAnswerTranslation.text)}
                              className="ml-1 underline text-[10px] text-emerald-200 hover:text-white cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-emerald-300"
                              title="Điền từ này vào ô trả lời"
                            >
                              ({t('view_use_translated', localLanguage)})
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </form>

                  {/* Short Answer Confirm Modal */}
                  <ConfirmDialog
                    isOpen={isConfirmingShortAnswer}
                    onClose={onCancelShortAnswerSubmit}
                    onConfirm={onConfirmShortAnswerSubmit}
                    tone="warning"
                    maxWidth="sm"
                    zIndexClass="z-[60]"
                    language={localLanguage === 'en' ? 'en' : 'vi'}
                    icon={<AlertCircle className="w-5 h-5" />}
                    title={t('view_confirm_send', localLanguage)}
                    cancelLabel={t('view_cancel', localLanguage)}
                    confirmLabel={t('view_confirm_btn', localLanguage)}
                  >
                    <div className="space-y-2 text-sm text-slate-200 text-center py-1">
                      <p>{t('view_sending', localLanguage)}</p>
                      <strong className="text-[#F7CAC9] font-mono block text-xl break-all">
                        {shortAnswerText.toUpperCase()}
                      </strong>
                      <p className="text-xs text-white/60">{t('view_no_change', localLanguage)}</p>
                    </div>
                  </ConfirmDialog>
                </>
              ) : isTrueFalse ? (
                /* Toggle cho Đúng/Sai */
                <div
                  className="flex flex-col sm:flex-row gap-4 pt-4 items-center justify-center"
                  role="group"
                  aria-label="Lựa chọn Đúng hoặc Sai"
                >
                  {Object.entries(activeOptions || gameState.options || {}).map(([key, label], idx) => {
                    const serverCorrectKey = (gameState.correct_key || '').trim().toUpperCase();
                    const isCorrectAnswer = serverCorrectKey && key.toUpperCase() === serverCorrectKey;
                    const isSelected = (selectedChoice || '').toUpperCase() === key.toUpperCase();
                    const isOptionA = key.toUpperCase() === 'A';

                    return (
                      <button
                        key={`${questionRevealKey}-${key}`}
                        type="button"
                        aria-label={`${label} (${key})${isSelected ? ` - ${t('view_selected', localLanguage)}` : ''}`}
                        aria-pressed={isSelected}
                        onClick={() => !hasVotedThisQuestion && onOptionSelect(key)}
                        onKeyDown={(e) => {
                          if ((e.key === 'Enter' || e.key === ' ') && !hasVotedThisQuestion) {
                            e.preventDefault();
                            onOptionSelect(key);
                          }
                        }}
                        disabled={hasVotedThisQuestion}
                        style={{ '--option-index': idx } as React.CSSProperties}
                        className={`relative flex-1 w-full min-h-[84px] sm:max-w-xs px-4 py-7 sm:py-10 rounded-[3px] border-2 transition-all duration-150 active:scale-[0.98] overflow-hidden shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 animate-audience-option-in cursor-pointer ${
                          isSelected
                            ? isOptionA
                              ? 'border-emerald-400 bg-emerald-500/20'
                              : 'border-rose-400 bg-rose-500/20'
                            : 'border-white/10 fluent-acrylic-subpanel hover:border-white/30 hover:bg-white/5'
                        } ${hasVotedThisQuestion && !isSelected ? 'opacity-40 grayscale' : ''} ${
                          isTimeExpired && isCorrectAnswer ? 'ring-4 ring-amber-400 border-amber-400' : ''
                        }`}
                      >
                        {isSelected && (
                          <div
                            className={`absolute inset-0 opacity-20 pointer-events-none ${
                              isOptionA ? 'bg-emerald-400' : 'bg-rose-400'
                            }`}
                          />
                        )}
                        <div className="flex flex-col items-center gap-3 relative z-10">
                          <span
                            className={`text-3xl sm:text-4xl md:text-5xl font-black ${
                              isCjkText(label, localLanguage)
                                ? 'cjk-text tracking-wide leading-loose'
                                : 'tracking-tight'
                            } ${
                              isSelected ? (isOptionA ? 'text-emerald-400' : 'text-rose-400') : 'text-white'
                            }`}
                          >
                            {label}
                          </span>
                        </div>
                        {isSelected && (
                          <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
                            <span
                              className={`text-[10px] font-mono font-black px-2 py-0.5 rounded-[2px] flex items-center gap-1 shadow-md ${
                                isOptionA ? 'bg-emerald-400 text-emerald-950' : 'bg-rose-400 text-rose-950'
                              }`}
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              {t('view_selected', localLanguage)}
                            </span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : isImagePoll ? (
                /* Grid ảnh cho Poll hình ảnh */
                <div
                  className={`grid grid-cols-1 sm:grid-cols-2 ${isLongQuestion ? 'lg:grid-cols-4' : ''} gap-3.5 sm:gap-4 pt-1`}
                  role="group"
                  aria-label="Danh sách phương án bình chọn"
                >
                  {Object.entries(activeOptions || gameState.options || {}).map(([key, label], idx) => {
                    const serverCorrectKey = (gameState.correct_key || '').trim().toUpperCase();
                    const isCorrectAnswer = serverCorrectKey && key.toUpperCase() === serverCorrectKey;
                    const isSelected = (selectedChoice || '').toUpperCase() === key.toUpperCase();
                    const isUserIncorrect =
                      hasVotedThisQuestion &&
                      isSelected &&
                      serverCorrectKey &&
                      key.toUpperCase() !== serverCorrectKey;
                    const isEliminated = gameState.eliminated_options?.includes(key);

                    return (
                      <button
                        key={`${questionRevealKey}-${key}`}
                        type="button"
                        aria-label={`${key}: ${label}${isSelected ? ` - ${t('view_selected', localLanguage)}` : ''}`}
                        aria-pressed={isSelected}
                        onClick={() => !hasVotedThisQuestion && !isEliminated && onOptionSelect(key)}
                        onKeyDown={(e) => {
                          if ((e.key === 'Enter' || e.key === ' ') && !hasVotedThisQuestion && !isEliminated) {
                            e.preventDefault();
                            onOptionSelect(key);
                          }
                        }}
                        disabled={hasVotedThisQuestion || isEliminated}
                        style={{ '--option-index': idx } as React.CSSProperties}
                        className={`relative text-left min-h-[64px] p-3.5 sm:p-4 rounded-[3px] border-2 transition-all duration-150 active:scale-[0.98] flex flex-col gap-3 overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9] animate-audience-option-in cursor-pointer ${
                          isEliminated
                            ? 'border-rose-500/30 opacity-40 grayscale bg-rose-900/20'
                            : isSelected
                            ? isUserIncorrect
                              ? 'border-rose-500 bg-rose-900/60 shadow-[0_0_20px_rgba(244,63,94,0.3)] ring-1 ring-rose-500'
                              : 'border-[#F7CAC9] bg-[#F7CAC9]/10 shadow-[0_0_20px_rgba(247,202,201,0.2)] ring-1 ring-[#F7CAC9]'
                            : isCorrectAnswer && isTimeExpired
                            ? 'border-emerald-500 bg-emerald-900/40 ring-2 ring-emerald-500 shadow-[0_0_20px_rgba(16,185,129,0.3)]'
                            : hasVotedThisQuestion
                            ? 'border-white/5 opacity-50 grayscale fluent-acrylic-subpanel'
                            : 'border-white/10 hover:border-white/30 fluent-acrylic-subpanel hover:bg-white/5'
                        }`}
                      >
                        {gameState.option_images?.[key] && (
                          <img
                            src={gameState.option_images[key]}
                            alt={`Option ${key}`}
                            className="w-full h-40 sm:h-48 object-cover rounded-[2px] shadow-sm border border-white/10"
                          />
                        )}

                        <div className="flex items-start gap-3 w-full">
                          <div className="flex flex-col items-center gap-1 shrink-0 relative z-10">
                            <div
                              className={`w-10 h-10 rounded-[2px] font-mono font-black text-base flex items-center justify-center transition-all ${
                                isSelected
                                  ? 'bg-[#F7CAC9] text-[#0D0420] shadow-[0_0_15px_rgba(247,202,201,0.8)]'
                                  : 'bg-white/10 text-[#F7CAC9]'
                              }`}
                            >
                              {key}
                            </div>
                          </div>

                          <div className="flex-1 pt-1 relative z-10">
                            <div
                              className={`text-sm sm:text-base font-bold ${
                                isSelected ? 'text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.8)]' : 'text-slate-200'
                              } ${
                                isCjkText(label, localLanguage) ? 'cjk-text tracking-wide leading-loose' : 'leading-snug'
                              }`}
                            >
                              {label}
                            </div>
                          </div>
                        </div>

                        {isSelected && (
                          <div className="absolute top-2.5 right-2.5 text-[#F7CAC9] flex items-center gap-1.5 z-10">
                            <span className="text-[10px] font-mono font-black bg-[#F7CAC9] text-[#0D0420] px-2 py-0.5 rounded-[2px] shadow-[0_0_10px_rgba(247,202,201,0.6)] flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              {t('view_selected', localLanguage)}
                            </span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                /* Options Grid */
                <div
                  className={`grid grid-cols-1 sm:grid-cols-2 ${isLongQuestion ? 'lg:grid-cols-4' : ''} gap-3 sm:gap-4 pt-1`}
                  role="group"
                  aria-label="Danh sách phương án trắc nghiệm"
                >
                  {Object.entries(activeOptions || gameState.options || {}).map(([key, label], idx) => {
                    const serverCorrectKey = (gameState.correct_key || '').trim().toUpperCase();
                    const isCorrectAnswer = serverCorrectKey && key.toUpperCase() === serverCorrectKey;
                    const isSelected = (selectedChoice || '').toUpperCase() === key.toUpperCase();
                    const isUserIncorrect =
                      hasVotedThisQuestion &&
                      isSelected &&
                      serverCorrectKey &&
                      key.toUpperCase() !== serverCorrectKey;
                    const isEliminated = gameState.eliminated_options?.includes(key);

                    const displayText = isBlindPoll ? `${t('active_option', localLanguage)} ${key}` : label;

                    const numKey = idx + 1;
                    const badgeKeyClass = `fluent-badge-key-${key}`;

                    return (
                      <button
                        key={`${questionRevealKey}-${key}`}
                        id={`btn-option-${key}`}
                        type="button"
                        aria-label={`${t('active_option', localLanguage)} ${key}: ${displayText}${
                          isSelected ? ` - ${t('view_selected', localLanguage)}` : ''
                        }`}
                        aria-pressed={isSelected}
                        disabled={isEliminated || isTimeExpired}
                        onClick={() => onOptionSelect(key)}
                        onKeyDown={(e) => {
                          if ((e.key === 'Enter' || e.key === ' ') && !isEliminated && !isTimeExpired) {
                            e.preventDefault();
                            onOptionSelect(key);
                          }
                        }}
                        style={{ '--option-index': idx } as React.CSSProperties}
                        className={`relative w-full min-h-[64px] sm:min-h-[72px] p-4 sm:p-5 rounded-[3px] text-left flex items-start gap-3.5 select-none overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9] transition-all duration-200 cursor-pointer animate-audience-option-in ${
                          isEliminated
                            ? 'opacity-30 fluent-box-nested line-through cursor-not-allowed border-white/5'
                            : isCorrectAnswer && (gameState.status === 'REVEAL' || isTimeExpired)
                            ? 'fluent-option-btn border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.45)] bg-emerald-500/25 z-10 scale-[1.01] ring-1 ring-emerald-400'
                            : isUserIncorrect && (gameState.status === 'REVEAL' || isTimeExpired)
                            ? 'fluent-option-btn border-rose-500 shadow-[0_0_24px_rgba(244,63,94,0.45)] bg-rose-500/25 z-10 scale-[1.01] ring-1 ring-rose-500'
                            : isSelected
                            ? 'fluent-option-btn selected shadow-[0_0_24px_rgba(247,202,201,0.28)] z-10 scale-[1.008]'
                            : hasVotedThisQuestion
                            ? 'fluent-option-btn opacity-50 hover:opacity-80 scale-[0.99]'
                            : 'fluent-option-btn hover:border-white/30'
                        }`}
                      >
                        {isSelected && (
                          <div className="absolute inset-0 bg-gradient-to-r from-[#F7CAC9]/18 via-white/8 to-transparent pointer-events-none" />
                        )}

                        {/* Option Key Badge */}
                        <div className="flex flex-col items-center gap-1 shrink-0 relative z-10">
                          <div
                            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-[2px] font-mono font-black text-base flex items-center justify-center transition-all ${
                              isSelected
                                ? 'bg-[#F7CAC9] text-[#0D0420] shadow-[0_0_15px_rgba(247,202,201,0.85)]'
                                : `fluent-option-badge ${badgeKeyClass}`
                            }`}
                          >
                            {key}
                          </div>
                          <span className="text-[9px] font-mono text-amber-300/80 font-bold hidden sm:inline px-1 py-0.5 rounded-[2px] bg-white/10 border border-white/15">
                            [{numKey}]
                          </span>
                        </div>

                        {/* Option Text & Image */}
                        <div className="flex-1 pt-0.5 relative z-10 flex flex-col gap-2">
                          {gameState.option_images?.[key] && (
                            <img
                              src={gameState.option_images[key]}
                              alt={`Option ${key}`}
                              className="w-full h-32 sm:h-36 object-cover rounded-[2px] shadow-sm border border-white/10"
                            />
                          )}
                          <div
                            className={`text-sm sm:text-base font-semibold tracking-tight ${
                              isSelected ? 'text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.8)] font-bold' : 'text-slate-100'
                            } ${
                              isCjkText(displayText, localLanguage) ? 'cjk-text tracking-wide leading-loose' : 'leading-relaxed'
                            }`}
                          >
                            {displayText}
                          </div>
                        </div>

                        {isSelected && (
                          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 z-10">
                            <span
                              className={`text-[10px] font-mono font-black px-2 py-0.5 rounded-[2px] flex items-center gap-1 ${
                                isPendingSync
                                  ? 'bg-amber-400/20 text-amber-300 border border-amber-400/50'
                                  : 'bg-[#F7CAC9] text-[#0D0420] shadow-[0_0_10px_rgba(247,202,201,0.6)]'
                              }`}
                            >
                              {isPendingSync ? (
                                <RefreshCw className="w-3 h-3 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3 h-3" />
                              )}
                              {isPendingSync
                                ? t('view_syncing', localLanguage)
                                : t('view_you_chose_final', localLanguage)}
                            </span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* User current choice confirmation footer */}
            {hasVotedThisQuestion && (
              <div className="p-3.5 rounded-[3px] fluent-acrylic-subpanel text-xs text-[#FCEEEC] flex flex-col sm:flex-row sm:items-center justify-between mt-2 gap-2">
                <div className="flex flex-col gap-1.5">
                  <span className="flex items-center gap-2">
                    {isPendingSync ? (
                      <RefreshCw className="w-4 h-4 text-amber-400 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-[#F7CAC9]" />
                    )}
                    {isPendingSync ? t('active_syncing', localLanguage) : t('active_voted', localLanguage)}{' '}
                    <strong className="text-white font-mono text-sm">[{selectedChoice}]</strong>
                  </span>
                  {!isPendingSync && pollStats.total > 1 && (
                    <span className="flex items-center gap-1.5 text-[11px] text-[#B6A6D8] font-medium bg-[#160832] px-2 py-1 rounded-[2px] border border-white/15 w-fit tabular-nums">
                      <Users className="w-3 h-3" />
                      {t('view_there_are', localLanguage)} {pollStats.percentages[selectedChoice] || 0}% (
                      {Math.round(((pollStats.percentages[selectedChoice] || 0) * pollStats.total) / 100)}{' '}
                      {t('active_similar_votes', localLanguage)})
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-[#B6A6D8] italic sm:text-right">
                  {t('view_can_change', localLanguage)}
                </span>
              </div>
            )}

            {/* Unified Prediction, Betting & Confidence Staking Hub */}
            <ConfidenceStaking
              gameState={gameState}
              user={user}
              className="mt-3"
              isVeDichRound={isVeDichRound}
              isDoubleDownActive={isDoubleDownActive}
              hasVotedThisQuestion={hasVotedThisQuestion}
              onActivateDoubleDown={onActivateDoubleDown}
            />
          </div>
        </div>
      </div>

      {/* Auto-Zoom Long Text Question Modal */}
      <ResponsiveModal
        isOpen={isQuestionZoomed && isLongQuestion}
        onClose={() => setIsQuestionZoomed(false)}
        maxWidth="2xl"
        zIndexClass="z-[70]"
        language={localLanguage === 'en' ? 'en' : 'vi'}
        ariaLabelledBy="zoom-modal-title"
        icon={<ZoomIn className="w-4 h-4 text-[#F7CAC9]" />}
        title={
          <span className="text-[#F7CAC9] font-mono font-bold text-xs sm:text-sm tracking-widest uppercase">
            {t('view_easier_read', localLanguage)}
          </span>
        }
        footer={
          <div className="text-center">
            <button
              type="button"
              aria-label={t('view_close', localLanguage)}
              onClick={() => setIsQuestionZoomed(false)}
              className="min-h-[44px] px-6 py-2 rounded-[2px] bg-white/10 hover:bg-white/20 text-white font-medium text-sm transition cursor-pointer"
            >
              {t('view_close', localLanguage)}
            </button>
          </div>
        }
      >
        <div className="py-2 sm:py-4">
          <h2
            className={`text-xl sm:text-2xl md:text-3xl font-bold text-white ${
              isCjkQuestion ? 'cjk-text tracking-wide leading-loose' : 'leading-relaxed tracking-tight'
            } ${isKoreanQuestion ? 'korean-question-font' : ''}`}
            data-question-text="true"
          >
            {activeQuestionText}
          </h2>
        </div>
      </ResponsiveModal>

      {/* Floating Companion Tab & Drawer */}
      <AudienceDesktopSidebar
        user={user}
        gameState={gameState}
        userPerformance={userPerformance}
        isHighContrast={isHighContrast}
        onToggleHighContrast={onToggleHighContrast}
        isStageFocus={isStageFocus}
        onToggleStageFocus={onToggleStageFocus}
        isWakeLockLocked={isWakeLockLocked}
        isWakeLockSupported={isWakeLockSupported}
        onToggleWakeLock={onToggleWakeLock}
        onOpenShareModal={onOpenShareModal}
        onOpenProfile={onOpenProfile}
        onOpenLogModal={onOpenLogModal}
        onOpenQAModal={onOpenQAModal}
        onOpenLeaderboard={onOpenLeaderboard}
        selectedChoice={selectedChoice}
        hasVotedThisQuestion={hasVotedThisQuestion}
        isTimeExpired={isTimeExpired}
        lastKeyPressed={lastKeyPressed}
      />

      {isShareModalOpen && (
        <React.Suspense fallback={null}>
          <ShareGameModal
            isOpen={isShareModalOpen}
            onClose={onCloseShareModal}
            gameTitle="Beyond The Internet 2027"
            roundName={gameState.round_name || gameState.category}
          />
        </React.Suspense>
      )}
    </div>
  );
});

AudienceActiveView.displayName = 'AudienceActiveView';
