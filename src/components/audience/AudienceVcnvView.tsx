import React from 'react';
import {
  CheckCircle2,
  Lock,
  QrCode,
  Radio,
  RefreshCw,
  Send,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import type { GameState, UserInfo, UserResponse } from '../../types';
import { t } from '../../utils/i18n';
import { getUserDisplayUid } from '../../utils/uidUtils';
import { normalizeVcnvAnswer } from '../../utils/exportUtils';
import { soundFx } from '../../services/audioEffects';
import { vibrateTap } from '../../utils/hapticUtils';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { BatteryIndicator } from '../BatteryIndicator';
import { AudienceQuestionSkeleton } from '../AudienceQuestionSkeleton';
import { ConfidenceMultiplierControl } from '../ConfidenceMultiplierControl';
import { AudienceDesktopSidebar } from '../AudienceDesktopSidebar';

const ShareGameModal = lazyWithRetry(
  () => import('../ShareGameModal').then((m) => ({ default: m.ShareGameModal })),
  'ShareGameModal'
);

export interface AudienceVcnvViewProps {
  gameState: GameState;
  user: UserInfo;
  localLanguage: string;
  isHighContrast?: boolean;
  onToggleHighContrast?: () => void;
  isStageFocus?: boolean;
  onToggleStageFocus?: () => void;
  isWakeLockLocked?: boolean;
  isWakeLockSupported?: boolean;
  onToggleWakeLock?: () => void;
  showQuestionSkeleton: boolean;
  isPendingSync: boolean;
  userResponse?: UserResponse;
  userRiskResponse?: UserResponse;
  riskAnswerText: string;
  onChangeRiskAnswerText: (val: string) => void;
  riskCnvText: string;
  onChangeRiskCnvText: (val: string) => void;
  hasSubmittedRisk: boolean;
  isEditingRisk: boolean;
  onSetIsEditingRisk: (val: boolean) => void;
  onSubmitRiskAnswer: () => void;
  vcnvPrediction: string;
  onChangeVcnvPrediction: (val: string) => void;
  isEditingVcnv: boolean;
  onSetIsEditingVcnv: (val: boolean) => void;
  onSubmitVcnv: () => void;
  confidenceMultiplier: number;
  onChangeConfidenceMultiplier: (val: number) => void;
  userPerformance: any;
  selectedChoice: string;
  hasVotedThisQuestion: boolean;
  isTimeExpired: boolean;
  lastKeyPressed: string;
  isShareModalOpen: boolean;
  onOpenShareModal: () => void;
  onCloseShareModal: () => void;
  onOpenProfile: () => void;
  onOpenLogModal?: () => void;
  onOpenQAModal?: () => void;
  onOpenLeaderboard?: () => void;
}

export const AudienceVcnvView: React.FC<AudienceVcnvViewProps> = React.memo(({
  gameState,
  user,
  localLanguage,
  isHighContrast,
  onToggleHighContrast,
  isStageFocus = false,
  onToggleStageFocus,
  isWakeLockLocked,
  isWakeLockSupported,
  onToggleWakeLock,
  showQuestionSkeleton,
  isPendingSync,
  userResponse,
  userRiskResponse,
  riskAnswerText,
  onChangeRiskAnswerText,
  riskCnvText,
  onChangeRiskCnvText,
  hasSubmittedRisk,
  isEditingRisk,
  onSetIsEditingRisk,
  onSubmitRiskAnswer,
  vcnvPrediction,
  onChangeVcnvPrediction,
  isEditingVcnv,
  onSetIsEditingVcnv,
  onSubmitVcnv,
  confidenceMultiplier,
  onChangeConfidenceMultiplier,
  userPerformance,
  selectedChoice,
  hasVotedThisQuestion,
  isTimeExpired,
  lastKeyPressed,
  isShareModalOpen,
  onOpenShareModal,
  onCloseShareModal,
  onOpenProfile,
  onOpenLogModal,
  onOpenQAModal,
  onOpenLeaderboard,
}) => {
  const isVcnvLocked = gameState.vcnv_status === 'LOCKED';
  const isVcnvRevealed = gameState.vcnv_status === 'REVEALED' || Boolean(gameState.vcnv_summary_active);
  const isRiskUser = Boolean(user?.uid && gameState.vcnv_risk_claimed_by?.uid === user.uid);

  const isRiskActive =
    gameState.vcnv_risk_status === 'ACTIVE_ANSWER' || gameState.vcnv_risk_status === 'COUNTDOWN_10S';
  const isBranch2 = gameState.vcnv_risk_branch === 'BRANCH_2' || gameState.vcnv_risk_status === 'FROZEN';
  const isBranch1 = gameState.vcnv_risk_branch === 'BRANCH_1';
  const isRiskRevealed = gameState.vcnv_risk_status === 'REVEALED';

  const isVcnvOpened =
    isRiskActive ||
    isBranch1 ||
    isBranch2 ||
    isRiskRevealed ||
    isVcnvRevealed ||
    gameState.vcnv_status === 'OPEN' ||
    gameState.vcnv_status === 'LOCKED';

  if (!isVcnvOpened) {
    return (
      <div
        id="audience-state-vcnv-standby"
        data-stage-focus={isStageFocus ? 'true' : 'false'}
        className="min-h-[calc(100dvh-4rem)] flex flex-col items-center justify-center px-2.5 py-4 sm:p-6 text-white text-center"
      >
        <div className="max-w-xl w-full fluent-box bg-[#160832] border border-white/15 rounded-[2px] p-5 sm:p-8 shadow-2xl relative overflow-hidden">
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 mx-auto mb-6 flex items-center justify-center">
            <div className="absolute inset-0 rounded-[4px] border border-[#F7CAC9]/25 bg-[#100526]" />
            <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-[2px] bg-gradient-horizon flex items-center justify-center shadow-xl shadow-[#F7CAC9]/25">
              <Radio className="w-9 h-9 sm:w-10 sm:h-10 text-[#0D0420]" />
            </div>
          </div>

          <div className="inline-block px-3.5 py-1 rounded-[2px] text-xs font-bold uppercase tracking-widest bg-[#F7CAC9]/10 text-[#F7CAC9] border border-[#F7CAC9]/30 mb-3">
            {t('standby_ready', localLanguage)}
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-slate-100 mb-3">
            {gameState.round_name || t('view_round2_fallback', localLanguage)}
          </h2>

          <p className="text-base sm:text-lg text-[#FCEEEC] font-medium italic mb-6 leading-relaxed">
            &ldquo;{t('view_listen_mc', localLanguage)}&rdquo;
          </p>

          <div className="p-4 rounded-[2px] fluent-box-nested bg-[#100526] border border-white/15 text-left text-xs space-y-2 text-[#B6A6D8]">
            <div className="flex items-center justify-between text-[#B6A6D8] border-b border-white/10 pb-2">
              <span>{t('standby_authenticated', localLanguage)}</span>
              <span className="font-bold text-white">{user.name}</span>
            </div>
            <div className="flex items-center justify-between text-[#B6A6D8] border-b border-white/10 pb-2">
              <span>{t('standby_uid', localLanguage)}</span>
              <span className="font-mono font-bold text-[#F7CAC9] tabular-nums">{getUserDisplayUid(user)}</span>
            </div>
            <div className="flex items-center justify-between text-[#B6A6D8]">
              <span>{t('standby_device_status', localLanguage)}</span>
              <span className="text-emerald-400 font-medium flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />{' '}
                {t('standby_ready_to_receive', localLanguage)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#B6A6D8] border-t border-white/10 pt-2">
              <span className="flex items-center gap-1.5">
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>{t('standby_wake_lock', localLanguage)}</span>
              </span>
              {isWakeLockSupported !== false && onToggleWakeLock ? (
                <button
                  type="button"
                  aria-label={
                    isWakeLockLocked
                      ? t('view_wakelock_on', localLanguage)
                      : t('view_wakelock_off', localLanguage)
                  }
                  aria-pressed={isWakeLockLocked}
                  onClick={() => {
                    soundFx.playClick();
                    vibrateTap();
                    onToggleWakeLock();
                  }}
                  className={`min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-[2px] text-[11px] font-bold font-mono tabular-nums transition flex items-center gap-1.5 hover-effect cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isWakeLockLocked
                      ? 'fluent-box text-amber-300 border-amber-500/40'
                      : 'fluent-box-nested text-slate-400 hover:text-white'
                  }`}
                  title={
                    isWakeLockLocked
                      ? t('view_wakelock_on', localLanguage)
                      : t('view_wakelock_off', localLanguage)
                  }
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isWakeLockLocked ? 'bg-amber-400 animate-pulse' : 'bg-slate-500'
                    }`}
                  />
                  {isWakeLockLocked ? t('view_on', localLanguage) : t('view_off', localLanguage)}
                </button>
              ) : (
                <span className="text-slate-500 text-[10px]">{t('standby_auto_device', localLanguage)}</span>
              )}
            </div>
            <div className="border-t border-white/10 pt-2">
              <BatteryIndicator showDetails={true} className="!p-2.5 !rounded-[2px] fluent-box-nested" />
            </div>
          </div>

          <div className="mt-6 text-[11px] text-slate-500">{t('view_auto_switch', localLanguage)}</div>

          <button
            id="btn-audience-share-standby"
            type="button"
            aria-label={t('standby_invite', localLanguage)}
            onClick={() => {
              soundFx.playClick();
              onOpenShareModal();
            }}
            className="w-full min-h-[44px] mt-4 py-3 px-4 rounded-[2px] fluent-box hover-effect border border-[#F7CAC9]/40 text-[#FCEEEC] font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9]"
          >
            <QrCode className="w-4 h-4 text-[#F7CAC9]" />
            <span>{t('standby_invite', localLanguage)}</span>
          </button>
        </div>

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
  }

  return (
    <div
      id="audience-state-vcnv"
      data-stage-focus={isStageFocus ? 'true' : 'false'}
      className={`${
        isStageFocus
          ? 'max-w-full 2xl:max-w-[108rem] px-2.5 py-3 sm:px-5 sm:py-5'
          : 'max-w-7xl 2xl:max-w-[104rem] px-2.5 py-3 sm:px-5 sm:py-6'
      } w-full mx-auto text-white pt-3 sm:pt-6 space-y-5`}
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 md:gap-6 lg:gap-7 items-start animate-fadeIn">
        {/* LEFT COLUMN: 4 Horizontal Clues Stack */}
        <div className="md:col-span-5 space-y-4">
          <div className="fluent-box bg-[#160832] border border-white/15 rounded-[2px] p-5 shadow-xl space-y-4 text-left">
            <div className="pb-2 border-b border-white/10">
              <h4 className="text-xs uppercase text-[#F7CAC9] font-bold tracking-widest font-mono">
                {t('view_row_map', localLanguage)}
              </h4>
            </div>

            <div className="flex flex-col gap-3">
              {[0, 1, 2, 3].map((idx) => {
                const isOpen = (gameState.vcnv_clues || [])[idx];
                const text = (gameState.vcnv_clue_texts || [])[idx];
                return (
                  <div
                    key={idx}
                    className={`p-4 rounded-[2px] border flex items-center justify-between gap-3 transition ${
                      isOpen
                        ? 'fluent-box border-[#F7CAC9] text-white shadow-inner animate-fadeIn'
                        : 'fluent-box-nested border-white/10 text-slate-400'
                    }`}
                  >
                    <div className="text-left">
                      <span className="text-[9px] font-mono uppercase tracking-wider block opacity-70 font-sans">
                        {t('view_row', localLanguage)}
                        {idx + 1}
                      </span>
                      <span className="font-bold text-xs sm:text-sm uppercase font-sans">
                        {isOpen
                          ? text
                            ? text
                            : t('view_revealed', localLanguage)
                          : t('view_unopened', localLanguage)}
                      </span>
                    </div>
                    <div
                      className={`w-8 h-8 rounded-[2px] flex items-center justify-center font-bold text-xs shrink-0 ${
                        isOpen
                          ? 'bg-[#F7CAC9]/20 text-[#F7CAC9]'
                          : 'fluent-box-nested text-[#B6A6D8]/50 border border-white/10'
                      }`}
                    >
                      {isOpen ? (localLanguage !== 'vi' ? 'OPEN' : 'MỞ') : '?'}
                    </div>
                  </div>
                );
              })}
            </div>

            {gameState.vcnv_center_visible && (
              <div
                className={`p-4 rounded-[2px] border flex items-center justify-between gap-3 transition ${
                  gameState.vcnv_center_status
                    ? 'fluent-box border-amber-500 text-amber-200'
                    : 'fluent-box-nested border-white/10 text-slate-400'
                }`}
              >
                <div className="text-left">
                  <span className="text-[9px] font-mono uppercase tracking-wider block opacity-70 font-sans">
                    {t('view_center', localLanguage)}
                  </span>
                  <span className="font-bold text-xs sm:text-sm uppercase font-sans">
                    {gameState.vcnv_center_status
                      ? gameState.vcnv_center_text || t('view_revealed', localLanguage)
                      : t('view_unopened', localLanguage)}
                  </span>
                </div>
                <div
                  className={`w-8 h-8 rounded-[2px] flex items-center justify-center font-bold text-xs shrink-0 ${
                    gameState.vcnv_center_status
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'fluent-box-nested text-white/20'
                  }`}
                >
                  {gameState.vcnv_center_status ? (localLanguage !== 'vi' ? 'OPEN' : 'MỞ') : '?'}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Prediction Forms & Risk states */}
        <div className="md:col-span-7 space-y-6">
          {isRiskActive && (
            <div className="fluent-box bg-[#160832] border-2 border-amber-500/70 rounded-[2px] p-5 sm:p-6 shadow-2xl space-y-5 animate-fadeIn">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-amber-500/30">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-[2px] fluent-box border border-amber-500/50 flex items-center justify-center text-amber-400 shadow-inner">
                    <Zap className="w-5 h-5 fill-current" />
                  </div>
                  <div>
                    <h3 className="text-xs uppercase text-amber-400 font-mono font-bold tracking-wider">
                      {isRiskUser
                        ? t('view_risk_answering', localLanguage)
                        : t('view_risk_chosen', localLanguage)}
                    </h3>
                    <p className="text-sm font-bold text-white">
                      {gameState.vcnv_risk_claimed_by?.name || t('view_contestant', localLanguage)}{' '}
                      {gameState.vcnv_risk_claimed_by?.mssv
                        ? `(${gameState.vcnv_risk_claimed_by.mssv})`
                        : ''}
                    </p>
                  </div>
                </div>

                <span className="px-3 py-1 fluent-box text-amber-300 border border-amber-500/40 rounded-[2px] font-mono text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> {t('view_120_pts', localLanguage)}
                </span>
              </div>

              {showQuestionSkeleton || !gameState.vcnv_risk_question?.trim() ? (
                <AudienceQuestionSkeleton
                  mode="vcnv-card"
                  localLanguage={localLanguage}
                  roundName={gameState.round_name}
                />
              ) : (
                <div className="p-4 fluent-box-nested border border-amber-500/40 rounded-[2px] space-y-1.5 text-left">
                  <p className="text-[11px] text-amber-300 font-mono uppercase font-bold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" /> {t('view_risk_clue', localLanguage)}
                  </p>
                  <p className="text-sm sm:text-base text-white font-semibold leading-relaxed">
                    {gameState.vcnv_risk_question || t('view_risk_clue_wait', localLanguage)}
                  </p>
                </div>
              )}

              {isRiskUser ? (
                <div className="space-y-4">
                  {hasSubmittedRisk && !isEditingRisk ? (
                    <div className="p-5 fluent-box-nested border border-emerald-500/50 rounded-[2px] text-center space-y-3 animate-fadeIn">
                      <div className="w-10 h-10 rounded-[2px] bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 mx-auto">
                        {isPendingSync ? (
                          <RefreshCw className="w-5 h-5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <p className="text-xs text-emerald-300 font-mono uppercase font-bold">
                          {isPendingSync
                            ? t('view_submitting_ans', localLanguage)
                            : t('view_submitted_risk', localLanguage)}
                        </p>
                        <div className="mt-2 space-y-1">
                          <p className="text-xs text-[#B6A6D8]">
                            {t('view_risk_ans', localLanguage)}{' '}
                            <span className="font-mono font-bold text-white">
                              {riskAnswerText || t('view_no_input', localLanguage)}
                            </span>
                          </p>
                          <p className="text-xs text-amber-300">
                            {t('view_cnv_keyword', localLanguage)}{' '}
                            <span className="font-mono font-bold text-white">
                              {riskCnvText || t('view_no_input', localLanguage)}
                            </span>
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={t('view_edit_ans', localLanguage)}
                        onClick={() => onSetIsEditingRisk(true)}
                        className="min-h-[44px] sm:min-h-[36px] px-4 py-2 fluent-box hover-effect text-white rounded-[2px] text-xs font-mono transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        {t('view_edit_ans', localLanguage)}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-mono text-slate-200 mb-1 font-bold text-left">
                          {t('view_risk_1', localLanguage)}
                        </label>
                        <input
                          type="text"
                          aria-label={t('view_risk_1', localLanguage)}
                          value={riskAnswerText}
                          onChange={(e) => onChangeRiskAnswerText(e.target.value)}
                          placeholder={t('view_risk_ph', localLanguage)}
                          className="w-full fluent-box-nested border border-white/15 focus:border-amber-500 rounded-[2px] px-3.5 py-2.5 text-sm text-white font-mono uppercase outline-none focus:ring-2 focus:ring-amber-400"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-amber-300 mb-1 font-bold text-left">
                          {t('view_cnv_1', localLanguage)}
                        </label>
                        <input
                          type="text"
                          aria-label={t('view_cnv_1', localLanguage)}
                          value={riskCnvText}
                          onChange={(e) => onChangeRiskCnvText(e.target.value)}
                          placeholder={t('view_cnv_ph', localLanguage)}
                          className="w-full fluent-box-nested border border-amber-500/60 focus:border-amber-400 rounded-[2px] px-3.5 py-2.5 text-sm text-amber-200 font-mono uppercase outline-none focus:ring-2 focus:ring-amber-400"
                        />
                      </div>
                      <button
                        type="button"
                        aria-label={t('view_submit_risk', localLanguage)}
                        onClick={onSubmitRiskAnswer}
                        disabled={!riskAnswerText.trim() && !riskCnvText.trim()}
                        className="w-full min-h-[44px] py-3.5 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-yellow-300 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-black rounded-[2px] text-xs uppercase tracking-wider transition shadow-lg flex items-center justify-center gap-2 hover-effect cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <Send className="w-4 h-4" /> {t('view_submit_risk', localLanguage)}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {hasSubmittedRisk && !isEditingRisk ? (
                    <div className="p-5 fluent-box-nested border border-amber-500/40 rounded-[2px] text-center space-y-3 animate-fadeIn">
                      <div className="w-10 h-10 rounded-[2px] bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 mx-auto">
                        {isPendingSync ? (
                          <RefreshCw className="w-5 h-5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <p className="text-xs uppercase text-amber-300 font-mono font-bold">
                          {isPendingSync
                            ? t('view_syncing_predict', localLanguage)
                            : t('view_recorded_predict_risk', localLanguage)}
                        </p>
                        <div className="mt-2 inline-block px-4 py-2 fluent-box-nested border border-amber-500/40 rounded-[2px] font-mono font-bold text-amber-200 text-base uppercase">
                          {riskAnswerText || userRiskResponse?.choice}
                        </div>
                        <p className="text-[11px] text-[#B6A6D8] mt-2">
                          {t('view_wait_admin', localLanguage)}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={t('view_edit_predict', localLanguage)}
                        onClick={() => onSetIsEditingRisk(true)}
                        className="min-h-[44px] sm:min-h-[36px] px-4 py-2 fluent-box hover-effect text-white rounded-[2px] text-xs font-mono transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        {t('view_edit_predict', localLanguage)}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-mono text-amber-300 mb-1.5 font-bold text-left">
                          {t('view_your_risk_predict', localLanguage)}
                        </label>
                        <input
                          type="text"
                          aria-label={t('view_your_risk_predict', localLanguage)}
                          value={riskAnswerText}
                          onChange={(e) => onChangeRiskAnswerText(e.target.value)}
                          placeholder={t('view_predict_risk_ph', localLanguage)}
                          className="w-full fluent-box-nested border border-amber-500/50 focus:border-amber-400 rounded-[2px] px-3.5 py-3 text-sm text-white font-mono uppercase outline-none placeholder:text-slate-500 focus:ring-2 focus:ring-amber-400"
                        />
                      </div>
                      <ConfidenceMultiplierControl
                        value={confidenceMultiplier}
                        onChange={onChangeConfidenceMultiplier}
                        roundId="round2"
                        isHighContrast={isHighContrast}
                        isVi={localLanguage === 'vi'}
                      />
                      <button
                        type="button"
                        aria-label={t('view_send_risk_predict', localLanguage)}
                        onClick={onSubmitRiskAnswer}
                        disabled={!riskAnswerText.trim()}
                        className="w-full min-h-[44px] py-3 bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-yellow-300 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold rounded-[2px] text-xs uppercase tracking-wider transition shadow-lg flex items-center justify-center gap-2 hover-effect cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <Send className="w-4 h-4" /> {t('view_send_risk_predict', localLanguage)}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {gameState.vcnv_risk_status === 'FROZEN' && (
            <div className="fluent-box border-2 border-[#E39A96]/50 rounded-[2px] p-5 shadow-2xl space-y-3 animate-fadeIn">
              <div className="flex items-center justify-between pb-2 border-b border-[#E39A96]/30">
                <div className="flex items-center gap-2 text-[#FCEEEC] font-mono text-xs font-bold uppercase">
                  <Lock className="w-4 h-4" /> {t('view_risk_frozen', localLanguage)}
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 fluent-box-nested text-blue-300 rounded-[2px] border border-[#E39A96]/30 font-bold">
                  {localLanguage !== 'vi'
                    ? 'BRANCH 2 · REVEAL AT END OF ROUND'
                    : 'NHÁNH 2 · CHỜ CÔNG BỐ CUỐI VÒNG'}
                </span>
              </div>

              <p className="text-xs text-[#B6A6D8] leading-relaxed text-left">
                {t('view_frozen', localLanguage)}
              </p>

              {userRiskResponse?.choice && (
                <div className="p-3 fluent-box-nested border border-[#E39A96]/30 rounded-[2px] text-left">
                  <p className="text-[11px] text-blue-300 font-mono">
                    {t('view_risk_submitted', localLanguage)}
                  </p>
                  <p className="text-sm font-mono font-bold text-white uppercase mt-1">
                    {userRiskResponse.choice}
                  </p>
                </div>
              )}

              <div className="p-3 fluent-box-nested border border-amber-500/30 rounded-[2px] text-left text-xs text-amber-300/90 space-y-1">
                <p className="font-bold">{t('view_200pts', localLanguage)}</p>
                <p className="text-[11px]">{t('view_frozen_desc', localLanguage)}</p>
              </div>
            </div>
          )}

          {gameState.vcnv_risk_status === 'REVEALED' && (
            <div className="fluent-box border-2 border-emerald-500/50 rounded-[2px] p-5 sm:p-6 shadow-2xl space-y-4 animate-fadeIn">
              <div className="flex items-center justify-between pb-3 border-b border-emerald-500/30">
                <div className="flex items-center gap-2 text-emerald-400 font-mono text-xs font-bold uppercase">
                  <Sparkles className="w-4 h-4" />{' '}
                  {localLanguage !== 'vi' ? 'RISK BOX RESULT' : 'KẾT QUẢ Ô MẠO HIỂM'}
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 fluent-box-nested text-emerald-300 rounded-[2px] border border-emerald-500/30 font-bold">
                  {t('view_announced', localLanguage)}
                </span>
              </div>

              <div className="space-y-2 text-left">
                <p className="text-xs text-[#B6A6D8] leading-relaxed">
                  <strong> {t('view_hint', localLanguage)}</strong>{' '}
                  {gameState.vcnv_risk_question || t('view_no_hint', localLanguage)}
                </p>
                <div className="p-3 fluent-box-nested border border-emerald-500/30 rounded-[2px]">
                  <p className="text-xs text-[#B6A6D8] mb-0.5">{t('view_official_risk', localLanguage)}</p>
                  <p className="text-base font-mono font-black text-emerald-400 uppercase tracking-wide">
                    {gameState.vcnv_risk_answer || 'DEEPFAKE'}
                  </p>
                </div>
              </div>

              {(() => {
                const myPrediction = userRiskResponse?.choice || riskAnswerText;
                if (!myPrediction) {
                  return (
                    <p className="text-xs text-[#B6A6D8] italic text-center">
                      {t('view_no_risk_predict', localLanguage)}
                    </p>
                  );
                }
                const isCorrect =
                  normalizeVcnvAnswer(myPrediction) ===
                  normalizeVcnvAnswer(gameState.vcnv_risk_answer);
                return (
                  <div
                    className={`p-4 rounded-[2px] border text-center space-y-1.5 ${
                      isCorrect
                        ? 'fluent-box border-emerald-500/60 text-emerald-300'
                        : 'fluent-box-nested border-rose-500/40 text-rose-300'
                    }`}
                  >
                    <p className="text-xs font-mono font-bold uppercase">
                      {isCorrect
                        ? t('view_guess_correct', localLanguage)
                        : t('view_guess_incorrect', localLanguage)}
                    </p>
                    <p className="text-xs text-white">
                      {t('view_your_predict', localLanguage)}{' '}
                      <strong className="font-mono uppercase">{myPrediction}</strong>
                    </p>
                  </div>
                );
              })()}
            </div>
          )}

          {(isBranch2 ||
            isVcnvRevealed ||
            gameState.vcnv_status === 'OPEN' ||
            gameState.vcnv_status === 'LOCKED') &&
            !isRiskActive && (
              <div className="fluent-box rounded-[2px] p-6 sm:p-8 shadow-xl space-y-6">
                <div className="text-center">
                  <h2 className="text-xs uppercase text-[#F7CAC9] font-bold tracking-widest font-mono mb-2">
                    {t('view_round2_title', localLanguage)}
                  </h2>
                  <h3 className="text-xl sm:text-2xl font-black text-white">
                    {t('view_predict_cnv', localLanguage)}
                  </h3>
                  <p className="text-sm text-[#B6A6D8] mt-2">{t('view_predict_desc', localLanguage)}</p>
                </div>

                {isVcnvRevealed ? (
                  <div
                    className={`p-5 sm:p-6 rounded-[2px] border text-center animate-fadeIn ${
                      userResponse &&
                      normalizeVcnvAnswer(userResponse.choice) ===
                        normalizeVcnvAnswer(gameState.vcnv_keyword)
                        ? 'fluent-box border-emerald-500/50 text-emerald-400'
                        : 'fluent-box border-rose-500/50 text-rose-400'
                    }`}
                  >
                    <h3 className="text-xl font-bold mb-2">
                      {userResponse &&
                      normalizeVcnvAnswer(userResponse.choice) ===
                        normalizeVcnvAnswer(gameState.vcnv_keyword)
                        ? t('view_correct', localLanguage)
                        : t('view_incorrect', localLanguage)}
                    </h3>
                    <p className="text-sm font-medium mb-1">
                      {t('view_official_keyword', localLanguage)}{' '}
                      <strong className="text-white text-base fluent-box px-2.5 py-0.5 rounded-[2px] ml-1 font-mono">
                        {gameState.vcnv_keyword}
                      </strong>
                    </p>
                    <p className="text-xs opacity-80 mt-2">
                      {t('view_your_predict', localLanguage)}{' '}
                      <span className="font-mono font-bold text-white">
                        {userResponse?.choice || t('view_not_participated', localLanguage)}
                      </span>
                    </p>
                  </div>
                ) : isVcnvLocked ? (
                  <div className="p-6 rounded-[2px] fluent-box border border-amber-500/40 text-center animate-fadeIn space-y-4">
                    <div className="w-12 h-12 rounded-[2px] bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 mx-auto">
                      <Lock className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-xs uppercase text-amber-400 font-mono tracking-wider font-bold mb-1">
                        {t('view_predict_closed', localLanguage)}
                      </h3>
                      {userResponse ? (
                        <div className="mt-3">
                          <p className="text-xs text-[#B6A6D8] mb-1">
                            {t('view_recorded_predict', localLanguage)}
                          </p>
                          <div className="inline-block px-4 py-2 fluent-box-nested border border-amber-500/40 text-amber-300 font-mono font-bold text-lg rounded-[2px] uppercase shadow-inner">
                            {userResponse.choice}
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-[#B6A6D8] mt-2 italic">
                          {t('view_no_predict', localLanguage)}
                        </p>
                      )}
                    </div>
                    <p className="text-xs text-amber-200/70 font-sans">
                      {t('view_wait_contestant', localLanguage)}
                    </p>
                  </div>
                ) : userResponse && !isEditingVcnv ? (
                  <div className="p-6 rounded-[2px] fluent-box border border-white/10 text-center animate-fadeIn space-y-4">
                    <CheckCircle2 className="w-12 h-12 text-[#F7CAC9] mx-auto" />
                    <div>
                      <h3 className="text-xs uppercase text-[#B6A6D8] font-mono tracking-wider mb-1">
                        {t('view_predict_recorded', localLanguage)}
                      </h3>
                      <div className="inline-block px-4 py-2 bg-[#F7CAC9]/20 border border-[#F7CAC9]/40 text-[#FCEEEC] font-mono font-bold text-lg rounded-[2px] uppercase shadow-inner">
                        {userResponse.choice}
                      </div>
                    </div>
                    <p className="text-xs text-[#B6A6D8]">{t('view_edit_predict_desc', localLanguage)}</p>
                    <div>
                      <button
                        type="button"
                        aria-label={t('view_edit_predict', localLanguage)}
                        onClick={() => {
                          onChangeVcnvPrediction(userResponse.choice);
                          onSetIsEditingVcnv(true);
                        }}
                        className="min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs text-[#F7CAC9] hover:text-[#FCEEEC] underline font-medium transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9]"
                      >
                        {t('view_edit_predict', localLanguage)}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-mono text-[#B6A6D8] mb-2 text-left">
                        {t('view_enter_predict', localLanguage)}
                      </label>
                      <input
                        type="text"
                        aria-label={t('view_enter_predict', localLanguage)}
                        value={vcnvPrediction}
                        onChange={(e) => onChangeVcnvPrediction(e.target.value)}
                        placeholder={t('view_ph_predict_cnv', localLanguage)}
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') onSubmitVcnv();
                        }}
                        className="w-full min-h-[44px] fluent-box-nested bg-[#100526] border border-white/15 focus:border-[#F7CAC9] rounded-[2px] px-4 py-3.5 text-sm sm:text-base text-white font-mono uppercase text-center transition outline-none shadow-inner placeholder:text-[#B6A6D8]/60 focus:ring-2 focus:ring-[#F7CAC9]"
                      />
                    </div>
                    <ConfidenceMultiplierControl
                      value={confidenceMultiplier}
                      onChange={onChangeConfidenceMultiplier}
                      roundId="round2"
                      isHighContrast={isHighContrast}
                      isVi={localLanguage === 'vi'}
                    />
                    <div className="flex gap-2">
                      {isEditingVcnv && (
                        <button
                          type="button"
                          aria-label={t('view_cancel', localLanguage)}
                          onClick={() => onSetIsEditingVcnv(false)}
                          className="min-h-[44px] px-4 py-3 fluent-box-nested hover:bg-white/10 text-[#B6A6D8] font-semibold rounded-[2px] text-xs uppercase tracking-wider transition hover-effect cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                        >
                          {t('view_cancel', localLanguage)}
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={
                          isEditingVcnv
                            ? t('view_update_predict', localLanguage)
                            : t('view_send_predict', localLanguage)
                        }
                        onClick={onSubmitVcnv}
                        disabled={!vcnvPrediction.trim()}
                        className="flex-1 min-h-[44px] py-3 bg-gradient-horizon hover:from-[#F7CAC9] hover:to-[#E39A96] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-[2px] text-xs uppercase tracking-wider transition shadow-lg flex items-center justify-center gap-2 hover-effect cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        <Send className="w-4 h-4" />
                        {isEditingVcnv
                          ? t('view_update_predict', localLanguage)
                          : t('view_send_predict', localLanguage)}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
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
AudienceVcnvView.displayName = 'AudienceVcnvView';
