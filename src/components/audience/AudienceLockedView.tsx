import React from 'react';
import { Clock, Lock, QrCode } from 'lucide-react';
import { GameState, UserInfo, UserResponse } from '../../types';
import { t } from '../../utils/i18n';
import { soundFx } from '../../services/audioEffects';
import { normalizeConfidenceMultiplier } from '../../services/audienceScoringService';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { ConfidenceStaking } from '../ConfidenceStaking';
import { QuestionLikeButton } from '../QuestionLikeButton';
import { AudienceDesktopSidebar } from '../AudienceDesktopSidebar';

const ShareGameModal = lazyWithRetry(
  () => import('../ShareGameModal').then((m) => ({ default: m.ShareGameModal })),
  'ShareGameModal'
);

export interface AudienceLockedViewProps {
  gameState: GameState;
  user: UserInfo;
  responses: Record<string, UserResponse>;
  localLanguage: string;
  autoSubmitToast: boolean;
  selectedChoice: string;
  confidenceMultiplier: number;
  isVeDichRound: boolean;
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
  onOpenQAModal?: (tab?: 'ASK' | 'MY_QUESTIONS' | 'COMMUNITY') => void;
  onOpenLeaderboard?: () => void;
  hasVotedThisQuestion: boolean;
  isTimeExpired: boolean;
  lastKeyPressed: string;
}

export const AudienceLockedView: React.FC<AudienceLockedViewProps> = React.memo(({
  gameState,
  user,
  responses,
  localLanguage,
  autoSubmitToast,
  selectedChoice,
  confidenceMultiplier,
  isVeDichRound,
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
  onOpenLeaderboard,
  hasVotedThisQuestion,
  isTimeExpired,
  lastKeyPressed,
}) => {
  const userResp = responses[user?.uid || ''];
  const lockedMult = normalizeConfidenceMultiplier(userResp?.confidenceMultiplier ?? confidenceMultiplier);
  const showConfidenceBadge = lockedMult > 1.0 || Boolean(userResp?.isDoubleDown);
  const effectiveMult =
    isVeDichRound && userResp?.isDoubleDown ? Math.max(lockedMult, 2.0) : lockedMult;

  return (
    <div
      id="audience-state-locked"
      data-stage-focus={isStageFocus ? 'true' : 'false'}
      className="max-w-7xl 2xl:max-w-[104rem] w-full mx-auto px-2.5 py-3 sm:px-5 sm:py-6 text-white relative animate-fadeIn"
    >
      {/* Auto-submitted Toast in LOCKED state */}
      {autoSubmitToast && (
        <div className="fixed bottom-[calc(72px+env(safe-area-inset-bottom,0px))] sm:bottom-6 right-4 sm:right-6 z-50 pointer-events-none">
          <div className="flex items-center gap-2.5 bg-amber-400 text-[#190839] px-4 py-2.5 rounded-[2px] border border-amber-300">
            <Clock className="w-4 h-4 text-[#190839] shrink-0" />
            <span className="text-sm font-bold">{t('view_auto_submitted', localLanguage)}</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6 items-stretch">
        {/* LEFT Broadcast Monitor: Locked Answer Lock-In */}
        <div className="md:col-span-6 lg:col-span-5 bg-[#160832] border border-white/15 rounded-[2px] p-5 sm:p-7 text-center flex flex-col justify-center">
          <div className="w-14 h-14 rounded-[2px] bg-[#100526] text-amber-400 border border-amber-500/35 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-7 h-7" />
          </div>

          <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-amber-300 mb-2">
            {gameState.round_name} · {t('view_timeout', localLanguage)}
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-white [text-wrap:balance] mb-3">
            {t('view_locked', localLanguage)}
          </h2>

          <div className="my-4 p-4 rounded-[2px] bg-[#100526] border border-white/10 w-full">
            {selectedChoice ? (
              <div>
                <p className="text-xs text-[#B6A6D8] mb-1">{t('view_recorded_choice', localLanguage)}</p>
                <div className="text-2xl sm:text-3xl font-black font-mono text-[#F7CAC9] tabular-nums">
                  {t('view_option', localLanguage)} [{selectedChoice}]
                </div>
                {showConfidenceBadge && (
                  <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-[#F7CAC9]/15 border border-[#F7CAC9]/40 text-[#FCEEEC] font-mono text-xs font-bold tabular-nums">
                    <span>
                      {localLanguage === 'vi' ? 'Hệ số tự tin:' : 'Confidence Multiplier:'} x
                      {effectiveMult.toFixed(effectiveMult % 1 === 0 ? 1 : 2).replace(/(\.\d)0$/, '$1')}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-sm text-[#B6A6D8]">
                {t('view_no_record', localLanguage)}
              </div>
            )}
          </div>

          <p className="text-sm text-[#B6A6D8] italic leading-relaxed">
            &ldquo;{t('view_recorded_wait', localLanguage)}&rdquo;
          </p>
        </div>

        {/* RIGHT Broadcast Zone: Confidence Staking, Feedback & Reveal Cue */}
        <div className="md:col-span-6 lg:col-span-7 flex flex-col justify-between gap-4 sm:gap-5 bg-[#160832] border border-white/15 rounded-[2px] p-4 sm:p-6">
          <div className="text-left">
            <ConfidenceStaking gameState={gameState} user={user} />
          </div>

          <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
            <QuestionLikeButton
              questionId={gameState.question_id}
              user={user}
              gameState={gameState}
              variant="standard"
            />
            <div className="text-xs font-mono text-white/65">
              {t('view_wait_reveal', localLanguage)}
            </div>
          </div>

          {!isStageFocus && (
            <button
              id="btn-audience-share-locked"
              type="button"
              onClick={() => {
                soundFx.playClick();
                onOpenShareModal();
              }}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-[2px] bg-[#100526] hover:bg-white/10 border border-white/15 text-[#FCEEEC] font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-[#F7CAC9]" />
              <span>{t('view_share_game', localLanguage)}</span>
            </button>
          )}
          {isStageFocus && (
            <button
              id="btn-audience-share-locked"
              type="button"
              onClick={() => {
                soundFx.playClick();
                onOpenShareModal();
              }}
              className="sr-only"
            >
              {t('view_share_game', localLanguage)}
            </button>
          )}
        </div>
      </div>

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
