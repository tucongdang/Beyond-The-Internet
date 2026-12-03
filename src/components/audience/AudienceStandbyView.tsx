import React from 'react';
import { Radio, Sun, QrCode } from 'lucide-react';
import { GameState, UserInfo } from '../../types';
import { t } from '../../utils/i18n';
import { getUserDisplayUid } from '../../utils/uidUtils';
import { soundFx } from '../../services/audioEffects';
import { vibrateTap } from '../../utils/hapticUtils';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { BatteryIndicator } from '../BatteryIndicator';
import { ConfidenceStaking } from '../ConfidenceStaking';
import { AudienceCheerButton } from '../AudienceCheerButton';
import { AudienceQuestionSkeleton } from '../AudienceQuestionSkeleton';
import { AudienceDesktopSidebar } from '../AudienceDesktopSidebar';

const ShareGameModal = lazyWithRetry(
  () => import('../ShareGameModal').then((m) => ({ default: m.ShareGameModal })),
  'ShareGameModal'
);

export interface AudienceStandbyViewProps {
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
  onOpenQAModal?: (tab?: 'ASK' | 'MY_QUESTIONS' | 'COMMUNITY') => void;
  onOpenLeaderboard?: () => void;
}

export const AudienceStandbyView: React.FC<AudienceStandbyViewProps> = React.memo(({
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
  return (
    <div
      id="audience-state-standby"
      data-stage-focus={isStageFocus ? 'true' : 'false'}
      className="max-w-7xl 2xl:max-w-[104rem] w-full mx-auto px-2.5 py-3 sm:px-5 sm:py-6 text-white relative"
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6 items-stretch">
        {/* LEFT Broadcast Monitor: Tournament Status & Contestant Telemetry */}
        <div className="md:col-span-6 lg:col-span-5 bg-[#160832] border border-white/15 rounded-[2px] p-4 sm:p-6 text-center md:text-left flex flex-col justify-between">
          <div>
            <div className="flex flex-col md:flex-row items-center gap-4 mb-5">
              <div className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 flex items-center justify-center rounded-[2px] border border-[#F7CAC9]/30 bg-[#100526]">
                <Radio className="w-7 h-7 text-[#F7CAC9]" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-center md:justify-start gap-2 flex-wrap text-[11px] font-mono uppercase tracking-widest mb-1.5">
                  {gameState.event_schedule?.match_name && (
                    <span className="font-extrabold text-amber-300">
                      {gameState.event_schedule.match_name}
                    </span>
                  )}
                  {gameState.event_schedule?.match_name && (
                    <span className="text-white/30" aria-hidden="true">·</span>
                  )}
                  <span className="font-bold text-[#F7CAC9]">
                    {t('standby_ready', localLanguage)}
                  </span>
                </div>

                <h2 className="text-xl sm:text-2xl font-black text-white [text-wrap:balance] leading-tight">
                  {gameState.round_name || 'Beyond The Internet 2027'}
                </h2>
              </div>
            </div>

            <p className="text-sm sm:text-base text-[#FCEEEC] font-medium italic mb-5 leading-relaxed">
              &ldquo;{t('view_listen_mc', localLanguage)}&rdquo;
            </p>

            <div className="rounded-[2px] bg-[#100526] border border-white/10 divide-y divide-white/10 text-left text-xs text-[#B6A6D8]">
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span>{t('standby_authenticated', localLanguage)}</span>
                <span className="font-bold text-white truncate">{user.name}</span>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span>{t('standby_uid', localLanguage)}</span>
                <span className="font-mono font-bold text-[#F7CAC9] tabular-nums">{getUserDisplayUid(user)}</span>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span>{t('standby_device_status', localLanguage)}</span>
                <span className="text-emerald-400 font-medium flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" /> {t('standby_ready_to_receive', localLanguage)}
                </span>
              </div>
              <div className="px-3.5 py-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t('standby_wake_lock', localLanguage)}</span>
                </span>
                {isWakeLockSupported !== false && onToggleWakeLock ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      vibrateTap();
                      onToggleWakeLock();
                    }}
                    className={`min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-[2px] text-[11px] font-bold font-mono tabular-nums transition flex items-center gap-1.5 cursor-pointer ${
                      isWakeLockLocked
                        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40'
                        : 'bg-[#160832] text-white/60 hover:text-white border border-white/15'
                    }`}
                    title={isWakeLockLocked ? t('view_wakelock_on', localLanguage) : t('view_wakelock_off', localLanguage)}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${isWakeLockLocked ? 'bg-amber-400' : 'bg-white/40'}`} />
                    {isWakeLockLocked ? t('view_on', localLanguage) : t('view_off', localLanguage)}
                  </button>
                ) : (
                  <span className="text-white/45 text-[10px]">{t('standby_auto_device', localLanguage)}</span>
                )}
              </div>
              {!isStageFocus && (
                <div className="p-2.5">
                  <BatteryIndicator showDetails={true} className="!p-2 !bg-[#160832] !rounded-[2px] !border-white/10" />
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/10 flex flex-col sm:flex-row md:flex-col lg:flex-row items-center justify-between gap-3">
            <span className="text-[11px] text-white/55 text-center md:text-left">
              {t('standby_wait_mc', localLanguage)}
            </span>
            <button
              id="btn-audience-share-standby"
              type="button"
              onClick={() => {
                soundFx.playClick();
                onOpenShareModal();
              }}
              className="w-full sm:w-auto min-h-[44px] py-2.5 px-4 rounded-[2px] bg-[#100526] hover:bg-white/10 border border-[#F7CAC9]/40 text-[#FCEEEC] font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <QrCode className="w-4 h-4 text-[#F7CAC9]" />
              <span>{t('standby_invite', localLanguage)}</span>
            </button>
          </div>
        </div>

        {/* RIGHT Broadcast Zone: Confidence Staking, Cheering & Upcoming Stage Preview */}
        <div className="md:col-span-6 lg:col-span-7 flex flex-col gap-4 sm:gap-5">
          <ConfidenceStaking user={user} gameState={gameState} />
          {!isStageFocus && (
            <AudienceCheerButton user={user} isHighContrast={isHighContrast} />
          )}
          <div className="flex-1">
            <AudienceQuestionSkeleton
              mode="standby-preview"
              roundType={gameState.round_type}
              options={gameState.options}
              localLanguage={localLanguage}
              roundName={gameState.round_name}
            />
          </div>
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
