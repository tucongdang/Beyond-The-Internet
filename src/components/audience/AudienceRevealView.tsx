import React from 'react';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Flame,
  HelpCircle,
  QrCode,
  RefreshCw,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import type { GameState, UserInfo, UserResponse } from '../../types';
import { t } from '../../utils/i18n';
import { normalizeVcnvAnswer } from '../../utils/exportUtils';
import { evaluateUserChoice, normalizeConfidenceMultiplier } from '../../services/audienceScoringService';
import { soundFx } from '../../services/audioEffects';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { QuestionLikeButton } from '../QuestionLikeButton';
import { ConfidenceStaking } from '../ConfidenceStaking';
import { AudienceDesktopSidebar } from '../AudienceDesktopSidebar';

const ShareGameModal = lazyWithRetry(
  () => import('../ShareGameModal').then((m) => ({ default: m.ShareGameModal })),
  'ShareGameModal'
);

export interface AudienceRevealViewProps {
  gameState: GameState;
  user: UserInfo | null;
  responses: Record<string, UserResponse>;
  selectedChoice: string;
  localLanguage: string;
  autoSubmitToast: boolean;
  activeQuestionText: string;
  activeOptions: Record<string, string>;
  activeExplanation: string;
  isCjkQuestion: boolean;
  isKoreanQuestion: boolean;
  isCjkText: (txt?: string, lang?: string) => boolean;
  revealShortAnswerTranslation: { text?: string; flag?: string };
  isVeDichRound: boolean;
  isDoubleDownActive: boolean;
  confidenceMultiplier: number;
  isSpeakingQuestion: boolean;
  autoSpeakAnswer: boolean;
  onToggleSpeakAnswer: () => void;
  onToggleSpeakQuestion: () => void;
  aiExplanation: string | null;
  isAiExplaining: boolean;
  onRequestAiExplanation: () => void;
  tfStats: Record<string, { D: number; S: number; total: number }> | null;
  shortStats: { list: { count: number; raw: string }[]; total: number } | null;
  voteStats: { totalVotes: number; counts: Record<string, number> };
  userPerformance: any;
  isHighContrast?: boolean;
  onToggleHighContrast?: () => void;
  isStageFocus?: boolean;
  onToggleStageFocus?: () => void;
  isWakeLockLocked?: boolean;
  isWakeLockSupported?: boolean;
  onToggleWakeLock?: () => void;
  isShareModalOpen: boolean;
  onOpenShareModal: () => void;
  onCloseShareModal: () => void;
  onOpenProfile: () => void;
  onOpenLogModal?: () => void;
  onOpenQAModal?: () => void;
  hasVotedThisQuestion: boolean;
  isTimeExpired: boolean;
  lastKeyPressed: string;
}

export const AudienceRevealView: React.FC<AudienceRevealViewProps> = React.memo(({
  gameState,
  user,
  responses,
  selectedChoice,
  localLanguage,
  autoSubmitToast,
  activeQuestionText,
  activeOptions,
  activeExplanation,
  isCjkQuestion,
  isKoreanQuestion,
  isCjkText,
  revealShortAnswerTranslation,
  isVeDichRound,
  isDoubleDownActive,
  confidenceMultiplier,
  isSpeakingQuestion,
  autoSpeakAnswer,
  onToggleSpeakAnswer,
  onToggleSpeakQuestion,
  aiExplanation,
  isAiExplaining,
  onRequestAiExplanation,
  tfStats,
  shortStats,
  voteStats,
  userPerformance,
  isHighContrast,
  onToggleHighContrast,
  isStageFocus = false,
  onToggleStageFocus,
  isWakeLockLocked,
  isWakeLockSupported,
  onToggleWakeLock,
  isShareModalOpen,
  onOpenShareModal,
  onCloseShareModal,
  onOpenProfile,
  onOpenLogModal,
  onOpenQAModal,
  hasVotedThisQuestion,
  isTimeExpired,
  lastKeyPressed,
}) => {
  const effectiveChoice = selectedChoice || (user?.uid ? responses[user.uid]?.choice : '') || '';
  const userChoice = effectiveChoice.trim().toUpperCase();
  const correctKey = (gameState.correct_key || '').trim().toUpperCase();
  const hasAnswered = Boolean(userChoice);
  const isTf4 = gameState.round_type === 'TRUE_FALSE_4';
  const isShort = gameState.round_type === 'SHORT_ANSWER';

  let tfCorrectCount = 0;
  const tfSubResults: {
    key: string;
    label: string;
    userAns: string;
    officialAns: string;
    isItemCorrect: boolean;
  }[] = [];

  if (isTf4) {
    Object.entries(activeOptions || gameState.options || {}).forEach(([k, label]) => {
      let official = '';
      const match = gameState.correct_key.match(new RegExp(`${k}\\s*:\\s*([ĐSđsTFtf])`, 'i'));
      if (match) {
        const val = match[1].toUpperCase();
        official =
          val === 'Đ' || val === 'T'
            ? t('view_tf_true', localLanguage)
            : t('view_tf_false', localLanguage);
      }

      let userVal = '';
      const userMatch = userChoice.match(new RegExp(`${k}\\s*:\\s*([ĐSđsTFtf])`, 'i'));
      if (userMatch) {
        const val = userMatch[1].toUpperCase();
        userVal =
          val === 'Đ' || val === 'T'
            ? t('view_tf_true', localLanguage)
            : t('view_tf_false', localLanguage);
      }

      const isItemCorrect = Boolean(userVal && official && userVal === official);
      if (isItemCorrect) tfCorrectCount++;

      tfSubResults.push({
        key: k,
        label: String(label || ''),
        userAns: userVal || t('view_not_chosen', localLanguage),
        officialAns: official || 'N/A',
        isItemCorrect,
      });
    });
  }

  const isCorrect = isTf4
    ? tfCorrectCount === tfSubResults.length
    : isShort
    ? hasAnswered &&
      (userChoice === correctKey ||
        normalizeVcnvAnswer(userChoice) === normalizeVcnvAnswer(correctKey))
    : hasAnswered && userChoice === correctKey;

  return (
    <div
      id="audience-state-reveal"
      data-stage-focus={isStageFocus ? 'true' : 'false'}
      className={`${
        isStageFocus
          ? 'max-w-full 2xl:max-w-[108rem] px-2.5 py-2.5 sm:px-5 sm:py-4'
          : 'max-w-7xl 2xl:max-w-[104rem] px-2.5 py-3 sm:px-5 sm:py-6'
      } w-full mx-auto text-white relative animate-fadeIn`}
    >
      {autoSubmitToast && (
        <div className="fixed bottom-[calc(72px+env(safe-area-inset-bottom,0px))] sm:bottom-6 right-4 sm:right-6 z-50 pointer-events-none">
          <div className="flex items-center gap-2.5 bg-amber-400 text-[#190839] px-4 py-2.5 rounded-[2px] border border-amber-300">
            <Clock className="w-4 h-4 text-[#190839] shrink-0" />
            <span className="text-sm font-bold">{t('view_auto_submitted', localLanguage)}</span>
          </div>
        </div>
      )}

      <div className="space-y-4 sm:space-y-6">
        <div
          className={`fluent-acrylic-panel border rounded-[4px] p-4 sm:p-7 text-center border-t-2 ${
            !hasAnswered
              ? 'border-white/15 border-t-white/25'
              : isCorrect
              ? 'border-emerald-500/40 border-t-emerald-400'
              : isTf4 && tfCorrectCount > 0
              ? 'border-amber-500/40 border-t-amber-400'
              : 'border-rose-500/40 border-t-rose-400'
          }`}
        >
          <div className="w-16 h-16 rounded-[3px] mx-auto mb-4 flex items-center justify-center">
            {!hasAnswered ? (
              <div className="w-16 h-16 rounded-[3px] fluent-acrylic-subpanel border border-white/12 text-[#B6A6D8] flex items-center justify-center">
                <HelpCircle className="w-8 h-8" />
              </div>
            ) : isCorrect ? (
              <div className="w-16 h-16 rounded-[3px] bg-emerald-500 text-[#0D0420] flex items-center justify-center">
                <CheckCircle2 className="w-10 h-10" />
              </div>
            ) : isTf4 && tfCorrectCount > 0 ? (
              <div className="w-16 h-16 rounded-[3px] bg-amber-500 text-[#0D0420] flex items-center justify-center font-black text-xl font-mono tabular-nums">
                {tfCorrectCount}/4
              </div>
            ) : (
              <div className="w-16 h-16 rounded-[3px] bg-rose-500 text-white flex items-center justify-center">
                <XCircle className="w-10 h-10" />
              </div>
            )}
          </div>

          <div className="text-xs font-mono font-bold uppercase tracking-widest text-[#B6A6D8] mb-1">
            {gameState.round_name} · {gameState.category}
          </div>

          <h2 className="text-2xl sm:text-3xl font-black [text-wrap:balance] mb-2">
            {!hasAnswered
              ? t('view_you_no_ans', localLanguage)
              : isCorrect
              ? t('view_result_correct', localLanguage)
              : isTf4
              ? t('view_result_partial', localLanguage).replace('{count}', String(tfCorrectCount))
              : t('view_result_incorrect', localLanguage)}
          </h2>

          {!isTf4 && (
            <div className="grid grid-cols-2 max-w-md mx-auto gap-3 mt-4">
              <div className="p-3 fluent-acrylic-subpanel border border-white/12 rounded-[3px] text-xs">
                <span className="text-[#B6A6D8] block mb-0.5">{t('view_your_choice', localLanguage)}</span>
                <strong
                  className={`font-mono text-base font-bold tabular-nums ${
                    !hasAnswered
                      ? 'text-white/40'
                      : isCorrect
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }`}
                >
                  {userChoice ? `[${userChoice}]` : t('view_no_ans', localLanguage)}
                </strong>
              </div>

              <div className="p-3 fluent-acrylic-subpanel rounded-[3px] border border-emerald-500/40 text-xs">
                <span className="text-emerald-400 block mb-0.5">{t('view_mc_ans', localLanguage)}</span>
                <strong className="font-mono text-base font-black text-emerald-300 tabular-nums">
                  [{correctKey}]
                </strong>
                {revealShortAnswerTranslation.text && (
                  <span className="block text-[11px] text-emerald-200 mt-1 font-sans">
                    {revealShortAnswerTranslation.flag} {t('view_translated_label', localLanguage)}{' '}
                    <strong>{revealShortAnswerTranslation.text}</strong>
                  </span>
                )}
              </div>
            </div>
          )}

          {isVeDichRound && responses[user?.uid || '']?.isDoubleDown && (
            <div className="mt-3 flex items-center justify-center">
              <div
                className={`px-3.5 py-1.5 rounded-[2px] font-mono font-black text-xs flex items-center gap-2 border ${
                  isCorrect
                    ? 'bg-amber-400 text-black border-amber-300'
                    : 'bg-[#100526] text-rose-200 border-rose-500/60'
                }`}
              >
                <Flame
                  className={`w-4 h-4 shrink-0 ${isCorrect ? 'text-black' : 'text-rose-400'}`}
                />
                <span>
                  {t('view_bet_reveal_badge', localLanguage)}{' '}
                  <strong className={isCorrect ? 'text-black underline' : 'text-rose-200 underline'}>
                    {isCorrect
                      ? t('view_bet_outcome_win', localLanguage)
                      : t('view_bet_outcome_loss', localLanguage)}
                  </strong>
                </span>
              </div>
            </div>
          )}

          {hasAnswered &&
            gameState.correct_key &&
            (() => {
              const myResp = user?.uid ? responses[user.uid] : undefined;
              const recordedMult = normalizeConfidenceMultiplier(
                myResp?.confidenceMultiplier ?? confidenceMultiplier
              );
              const effectiveMult =
                isVeDichRound && myResp?.isDoubleDown
                  ? Math.max(recordedMult, 2.0)
                  : recordedMult;
              const revealEval = evaluateUserChoice(
                userChoice,
                gameState.correct_key || '',
                gameState.round_type,
                gameState.question_id,
                myResp?.latency_sec,
                undefined,
                gameState.time_limit,
                recordedMult,
                myResp?.isDoubleDown
              );
              const ptsText =
                revealEval.pointsEarned > 0
                  ? `+${revealEval.pointsEarned}đ`
                  : `${revealEval.pointsEarned}đ`;

              return (
                <div className="mt-3 flex items-center justify-center">
                  <div
                    className={`px-3.5 py-1.5 rounded-[2px] font-mono text-xs font-bold tabular-nums flex flex-wrap items-center justify-center gap-2 border ${
                      revealEval.pointsEarned > 0
                        ? 'bg-emerald-950/75 border-emerald-500/50 text-emerald-300'
                        : revealEval.pointsEarned < 0
                        ? 'bg-rose-950/80 border-rose-500/60 text-rose-300'
                        : 'bg-white/5 border-white/15 text-slate-300'
                    }`}
                  >
                    <span className="text-[#F7CAC9]">
                      {localLanguage === 'vi' ? 'Hệ số tự tin' : 'Confidence Multiplier'} x
                      {effectiveMult
                        .toFixed(effectiveMult % 1 === 0 ? 1 : 2)
                        .replace(/(\.\d)0$/, '$1')}
                    </span>
                    <span className="opacity-50">·</span>
                    <span className="font-black">
                      {localLanguage === 'vi' ? 'Kết quả:' : 'Net:'} {ptsText}
                    </span>
                  </div>
                </div>
              );
            })()}

          <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-center gap-3">
            <span className="text-xs text-slate-300">{t('view_feedback', localLanguage)}</span>
            <QuestionLikeButton
              questionId={gameState.question_id}
              user={user}
              gameState={gameState}
              variant="pill"
            />

            <button
              type="button"
              onClick={onToggleSpeakAnswer}
              aria-label={
                isSpeakingQuestion
                  ? t('view_ai_stop_reading', localLanguage)
                  : autoSpeakAnswer
                  ? t('view_ai_auto_speak_on', localLanguage)
                  : t('view_ai_auto_speak_off', localLanguage)
              }
              aria-pressed={isSpeakingQuestion || autoSpeakAnswer}
              className={`min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-[2px] border transition cursor-pointer flex items-center gap-1.5 text-xs font-mono font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                isSpeakingQuestion
                  ? 'bg-emerald-500/25 text-emerald-300 border-emerald-400'
                  : autoSpeakAnswer
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/50 hover:bg-emerald-500/25'
                  : 'bg-[#100526] hover:bg-white/10 text-white/55 border-white/15'
              }`}
              title={
                isSpeakingQuestion
                  ? 'Dừng đọc đáp án ngay lập tức'
                  : autoSpeakAnswer
                  ? 'Đọc đáp án AI: Đang BẬT (Bấm để Tắt)'
                  : 'Đọc đáp án AI: Đang TẮT (Bấm để Bật & Đọc)'
              }
            >
              {isSpeakingQuestion ? (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t('view_ai_stop_reading', localLanguage)}</span>
                </>
              ) : autoSpeakAnswer ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t('view_ai_auto_speak_on', localLanguage)}</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-white/40" />
                  <span>{t('view_ai_auto_speak_off', localLanguage)}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Broadcast Studio Two-Column Reveal Breakdown on Tablet & Desktop */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6 items-start">
          <div className="md:col-span-7 space-y-4 sm:space-y-5">
        {/* ORIGINAL QUESTION & OPTIONS */}
        <div className="fluent-acrylic-panel border border-white/15 rounded-[4px] p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3 mb-4">
            <h3
              className={`text-lg sm:text-xl font-black [text-wrap:balance] text-white ${
                isCjkQuestion ? 'cjk-text tracking-wide leading-loose' : 'leading-relaxed'
              } ${isKoreanQuestion ? 'korean-question-font' : ''}`}
              data-question-text="true"
            >
              {activeQuestionText}
            </h3>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onToggleSpeakQuestion}
                aria-label={isSpeakingQuestion ? 'Dừng đọc câu hỏi' : 'Đọc câu hỏi'}
                aria-pressed={isSpeakingQuestion}
                className={`min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] p-1.5 rounded-[2px] border transition cursor-pointer flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9] ${
                  isSpeakingQuestion
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                    : 'fluent-acrylic-subpanel hover:bg-white/10 text-white/80 hover:text-white border-white/15'
                }`}
                title={isSpeakingQuestion ? 'Dừng đọc' : 'Đọc câu hỏi'}
              >
                {isSpeakingQuestion ? (
                  <VolumeX className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#F7CAC9]" />
                )}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {Object.entries(activeOptions || gameState.options || {}).map(([key, label]) => {
              const serverCorrectKey = (gameState.correct_key || '').trim().toUpperCase();
              const isSelected = (selectedChoice || '').toUpperCase() === key.toUpperCase();
              const isCorrectAnswer =
                serverCorrectKey && key.toUpperCase() === serverCorrectKey;
              const isUserIncorrect =
                hasAnswered &&
                isSelected &&
                serverCorrectKey &&
                key.toUpperCase() !== serverCorrectKey;

              return (
                <div
                  key={key}
                  className={`relative w-full p-4 rounded-[3px] text-left flex items-start gap-3 select-none border transition-colors ${
                    isCorrectAnswer
                      ? 'border-emerald-400 bg-emerald-500/15'
                      : isUserIncorrect
                      ? 'border-rose-500 bg-rose-500/15'
                      : isSelected
                      ? 'border-[#F7CAC9] bg-[#F7CAC9]/10'
                      : 'border-white/10 fluent-acrylic-subpanel opacity-70'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-[2px] flex items-center justify-center shrink-0 font-black font-mono text-base sm:text-lg border ${
                      isCorrectAnswer
                        ? 'bg-emerald-500 text-white border-emerald-400'
                        : isUserIncorrect
                        ? 'bg-rose-500 text-white border-rose-400'
                        : isSelected
                        ? 'bg-[#F7CAC9] text-[#190839] border-[#F7CAC9]'
                        : 'bg-[#160832] text-[#F7CAC9] border-white/15'
                    }`}
                  >
                    {key}
                  </div>
                  <span
                    className={`text-sm sm:text-base font-medium flex-1 ${
                      isSelected || isCorrectAnswer ? 'text-white' : 'text-white/75'
                    } ${
                      isCjkText(label, localLanguage)
                        ? 'cjk-text tracking-wide leading-loose'
                        : 'leading-snug'
                    }`}
                  >
                    {label}
                  </span>
                  {isCorrectAnswer && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  )}
                  {isUserIncorrect && (
                    <XCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* TF4 Detailed Item Breakdown */}
        {isTf4 && (
          <div className="fluent-acrylic-panel border border-white/15 rounded-[4px] p-5 space-y-3">
            <div className="text-xs font-bold font-mono text-[#F7CAC9] uppercase tracking-wider pb-2 border-b border-white/10 flex items-center justify-between">
              <span>{t('view_compare_result', localLanguage)}</span>
              <span className="text-white tabular-nums">
                {t('view_score', localLanguage)} {tfCorrectCount}/4
              </span>
            </div>

            <div className="space-y-2">
              {tfSubResults.map((item) => (
                <div
                  key={item.key}
                  className={`p-3.5 rounded-[3px] border fluent-acrylic-subpanel flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 ${
                    item.isItemCorrect
                      ? 'border-emerald-500/40'
                      : 'border-rose-500/40'
                  }`}
                >
                  <div className="flex items-start gap-2.5 flex-1 min-w-0">
                    <span className="w-6 h-6 rounded-[2px] bg-[#160832] text-[#FCEEEC] font-mono font-bold text-xs flex items-center justify-center shrink-0 border border-white/15">
                      {item.key}
                    </span>
                    <p className="text-xs sm:text-sm text-slate-200 line-clamp-2">{item.label}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 font-mono text-xs tabular-nums">
                    <span className="px-2 py-1 rounded-[2px] bg-[#160832] text-[#B6A6D8] border border-white/10">
                      {t('view_you', localLanguage)}{' '}
                      <strong
                        className={
                          item.userAns === 'ĐÚNG' || item.userAns === 'TRUE'
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }
                      >
                        {item.userAns}
                      </strong>
                    </span>
                    <span className="px-2 py-1 rounded-[2px] bg-[#160832] text-slate-200 border border-white/10">
                      {t('view_standard', localLanguage)}{' '}
                      <strong
                        className={
                          item.officialAns === 'ĐÚNG' || item.officialAns === 'TRUE'
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }
                      >
                        {item.officialAns}
                      </strong>
                    </span>
                    {item.isItemCorrect ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Theoretical Explanation */}
        {activeExplanation && (
          <div className="fluent-acrylic-panel border border-[#F7CAC9]/30 rounded-[4px] p-5 sm:p-6">
            <div className="flex items-center gap-2 text-[#F7CAC9] text-xs font-bold uppercase tracking-wider mb-2">
              <Sparkles className="w-4 h-4" /> {t('view_theory', localLanguage)}
            </div>
            <p
              className={`text-sm sm:text-base text-slate-200 ${
                isCjkText(activeExplanation, localLanguage)
                  ? 'cjk-text tracking-wide leading-loose'
                  : 'leading-relaxed'
              }`}
            >
              {activeExplanation}
            </p>
          </div>
        )}
          </div>

          <div className="md:col-span-5 space-y-4 sm:space-y-5">
        {/* AI Instant Explanation Module */}
        <div className="fluent-acrylic-panel border border-white/15 rounded-[4px] p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row md:flex-col xl:flex-row sm:items-center md:items-start xl:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-[3px] fluent-acrylic-subpanel border border-white/10 text-[#F7CAC9] shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-white flex items-center gap-1.5 flex-wrap">
                  <span>
                    {localLanguage !== 'vi' ? 'BTI Academic Advisory' : 'Hội Đồng Cố Vấn BTI'}
                  </span>
                  <span className="text-[10px] font-mono text-[#92A8D1] uppercase">
                    · {localLanguage !== 'vi' ? 'ANSWER BASIS' : 'CĂN CỨ ĐÁP ÁN'}
                  </span>
                </h4>
                <p className="text-xs text-white/65 mt-0.5">
                  {localLanguage !== 'vi'
                    ? 'Want the reasoning behind this answer? Tap to view the detailed explanation from our Academic Council.'
                    : 'Chưa rõ căn cứ kiến thức của câu hỏi này? Bấm để xem phân tích chuyên môn chi tiết từ Hội đồng Học thuật.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRequestAiExplanation}
              disabled={isAiExplaining}
              aria-label={
                localLanguage !== 'vi'
                  ? aiExplanation
                    ? 'Regenerate answer explanation'
                    : 'View answer explanation'
                  : aiExplanation
                  ? 'Xem lại phân tích chuyên môn'
                  : 'Xem giải thích đáp án'
              }
              className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-[3px] bg-[#F7CAC9] hover:bg-[#f2b8b6] text-[#190839] font-black text-xs flex items-center justify-center gap-1.5 transition active:scale-[0.98] shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9]"
            >
              {isAiExplaining ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#190839]" />
                  <span>{localLanguage !== 'vi' ? 'Synthesizing...' : 'Đang tổng hợp...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {localLanguage !== 'vi'
                      ? aiExplanation
                        ? 'Re-analyze'
                        : 'View Explanation'
                      : aiExplanation
                      ? 'Phân tích lại'
                      : 'Xem giải thích'}
                  </span>
                </>
              )}
            </button>
          </div>

          {aiExplanation && (
            <div className="mt-3.5 pt-3 border-t border-white/10">
              <div className="p-3.5 rounded-[3px] fluent-acrylic-subpanel border border-white/10 text-xs sm:text-sm text-white/90 leading-relaxed whitespace-pre-wrap">
                {aiExplanation}
              </div>
            </div>
          )}
        </div>

        {/* Audience Voting Percentage Bar Chart */}
        <div className="fluent-acrylic-panel border border-white/15 rounded-[4px] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-slate-200 text-sm font-bold">
              <BarChart3 className="w-4 h-4 text-[#F7CAC9]" />
              {t('view_audience_poll', localLanguage)}
            </div>
            <span className="text-xs font-mono text-[#B6A6D8] tabular-nums">
              {t('view_total_votes', localLanguage)} <strong>{voteStats.totalVotes}</strong>
            </span>
          </div>

          <div className="space-y-3">
            {gameState.round_type === 'TRUE_FALSE_4' && tfStats ? (
              Object.entries(activeOptions || gameState.options || {}).map(([key, label]) => {
                const stat = tfStats[key] || { D: 0, S: 0, total: 0 };
                const totalStatementVotes = stat.total;
                const percentD =
                  totalStatementVotes > 0 ? Math.round((stat.D / totalStatementVotes) * 100) : 0;
                const percentS =
                  totalStatementVotes > 0 ? Math.round((stat.S / totalStatementVotes) * 100) : 0;

                return (
                  <div
                    key={key}
                    className="space-y-2 p-3 bg-black/40 rounded-[2px] border border-white/5"
                  >
                    <div className="text-xs text-[#B6A6D8] font-medium leading-relaxed break-words">
                      <span className="font-mono font-bold text-white px-1.5 py-0.5 rounded-[2px] bg-white/10 mr-1.5">
                        {key}
                      </span>
                      <span
                        className={
                          isCjkText(label, localLanguage)
                            ? 'cjk-text tracking-wide leading-loose'
                            : ''
                        }
                      >
                        {label}
                      </span>
                    </div>

                    <div className="flex gap-2 w-full h-4 rounded-[2px] overflow-hidden bg-[#0D0420]/50 border border-white/10 p-0.5">
                      {percentD > 0 && (
                        <div
                          className="h-full rounded-[2px] bg-emerald-400/80 transition-all duration-700 flex items-center justify-center overflow-hidden"
                          style={{ width: `${percentD}%` }}
                        >
                          {percentD > 15 && (
                            <span className="text-[9px] font-mono text-emerald-950 font-bold px-1">
                              {t('view_tf_true', localLanguage)} {percentD}%
                            </span>
                          )}
                        </div>
                      )}
                      {percentS > 0 && (
                        <div
                          className="h-full rounded-[2px] bg-rose-400/80 transition-all duration-700 flex items-center justify-center overflow-hidden"
                          style={{ width: `${percentS}%` }}
                        >
                          {percentS > 15 && (
                            <span className="text-[9px] font-mono text-rose-950 font-bold px-1">
                              {t('view_tf_false', localLanguage)} {percentS}%
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex justify-between text-[10px] font-mono tabular-nums text-white/60">
                      <span>
                        {t('view_true', localLanguage)} {stat.D} {t('view_votes', localLanguage)}
                      </span>
                      <span>
                        {t('view_false', localLanguage)} {stat.S} {t('view_votes', localLanguage)}
                      </span>
                    </div>
                  </div>
                );
              })
            ) : (gameState.round_type === 'SHORT_ANSWER' ||
                gameState.round_type === 'FILL_IN_BLANK' ||
                gameState.round_type === 'SEQUENCING' ||
                gameState.round_type === 'VCNV') &&
              shortStats ? (
              shortStats.list.length === 0 ? (
                <div className="text-center text-white/40 text-xs py-4 font-mono">
                  {t('view_wait_ans', localLanguage)}
                </div>
              ) : (
                <div className="space-y-2">
                  {shortStats.list.map((item, idx) => {
                    const percent =
                      shortStats.total > 0 ? Math.round((item.count / shortStats.total) * 100) : 0;
                    return (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-start justify-between text-xs gap-3">
                          <div className="flex items-start gap-1.5 flex-1 min-w-0">
                            <span className="font-mono font-bold px-1.5 py-0.5 rounded-[2px] shrink-0 mt-0.5 bg-white/10 text-white break-all">
                              {item.raw}
                            </span>
                            {item.raw === userChoice && (
                              <span className="text-[10px] bg-[#F7CAC9]/20 text-[#FCEEEC] px-1.5 py-0.5 rounded-[2px] shrink-0 mt-0.5">
                                {t('view_you_chose', localLanguage)}
                              </span>
                            )}
                          </div>
                          <span className="font-mono tabular-nums text-[#B6A6D8] shrink-0 mt-0.5">
                            {item.count} {t('view_votes', localLanguage)} ({percent}%)
                          </span>
                        </div>
                        <div className="w-full h-3 bg-[#0D0420]/50 rounded-[2px] overflow-hidden p-0.5 border border-white/10">
                          <div
                            className="h-full rounded-[2px] transition-all duration-700 bg-amber-400"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : (
              Object.entries(activeOptions || gameState.options || {}).map(([key, label]) => {
                const count = voteStats.counts[key] || 0;
                const percent =
                  voteStats.totalVotes > 0 ? Math.round((count / voteStats.totalVotes) * 100) : 0;
                const isOfficialKey = key.toUpperCase() === correctKey;
                const isUserPick = key.toUpperCase() === userChoice;

                return (
                  <div key={key} className="space-y-1">
                    <div className="flex items-start justify-between text-xs gap-3">
                      <div className="flex items-start gap-1.5 flex-1 min-w-0">
                        <span
                          className={`font-mono font-bold px-1.5 py-0.5 rounded-[2px] shrink-0 mt-0.5 border ${
                            isOfficialKey
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
                              : 'bg-[#100526] text-[#B6A6D8] border-white/10'
                          }`}
                        >
                          {key}
                        </span>
                        <span
                          className={`text-[#B6A6D8] font-medium break-words ${
                            isCjkText(label, localLanguage)
                              ? 'cjk-text tracking-wide leading-loose'
                              : 'leading-relaxed'
                          }`}
                        >
                          {label}
                        </span>
                        {isUserPick && (
                          <span className="text-[10px] bg-[#F7CAC9]/20 text-[#FCEEEC] px-1.5 py-0.5 rounded-[2px] shrink-0 mt-0.5">
                            {t('view_you_chose', localLanguage)}
                          </span>
                        )}
                      </div>
                      <span className="font-mono tabular-nums text-[#B6A6D8] shrink-0 mt-0.5">
                        {count} {t('view_votes', localLanguage)} ({percent}%)
                      </span>
                    </div>

                    <div className="w-full h-3 bg-[#100526] rounded-[2px] overflow-hidden p-0.5 border border-white/10">
                      <div
                        className={`h-full rounded-[2px] transition-all duration-700 ${
                          isOfficialKey
                            ? 'bg-emerald-400'
                            : isUserPick
                            ? 'bg-[#F7CAC9]'
                            : 'bg-[#3E1D74]/80'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <ConfidenceStaking
          gameState={gameState}
          user={user}
          isVeDichRound={isVeDichRound}
          isDoubleDownActive={isDoubleDownActive}
          hasDoubleDownSubmitted={Boolean(responses[user?.uid || '']?.isDoubleDown)}
          isAnswerCorrectOnReveal={isCorrect}
        />

        <div className="flex justify-center pt-1">
          <button
            id="btn-audience-share-reveal"
            type="button"
            onClick={() => {
              soundFx.playClick();
              onOpenShareModal();
            }}
            className="w-full min-h-[44px] py-3 px-5 rounded-[3px] fluent-acrylic-subpanel hover:bg-white/10 border border-[#F7CAC9]/35 text-[#FCEEEC] font-bold text-xs flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
          >
            <QrCode className="w-4 h-4 text-[#F7CAC9]" />
            <span>{t('view_share_qr_alt', localLanguage)}</span>
          </button>
        </div>
          </div>
        </div>
      </div>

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
AudienceRevealView.displayName = 'AudienceRevealView';
