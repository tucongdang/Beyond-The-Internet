import React from 'react';
import { Trophy } from 'lucide-react';
import { GameState, LeaderboardSummaryDoc, UserInfo, UserResponse } from '../../types';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { AudienceStatsWorkerResult } from '../../services/workerComputeService';
import { AudienceHighlightedQuestionToast } from '../AudienceHighlightedQuestionToast';
import { AudienceLightShowOverlay } from '../AudienceLightShowOverlay';
import { AnnouncerOverlay } from '../AnnouncerOverlay';

const ShareGameModal = lazyWithRetry(() => import('../ShareGameModal').then((m) => ({ default: m.ShareGameModal })), 'ShareGameModal');
const AudienceRealtimeLeaderboard = lazyWithRetry(() => import('../AudienceRealtimeLeaderboard').then((m) => ({ default: m.AudienceRealtimeLeaderboard })), 'AudienceRealtimeLeaderboard');
const ChampionVoteModal = lazyWithRetry(() => import('../ChampionVoteModal').then((m) => ({ default: m.ChampionVoteModal })), 'ChampionVoteModal');
const LuckOfTheDrawOverlay = lazyWithRetry(() => import('../LuckOfTheDrawOverlay').then((m) => ({ default: m.LuckOfTheDrawOverlay })), 'LuckOfTheDrawOverlay');
const PostMatchCardModal = lazyWithRetry(() => import('../PostMatchCardModal').then((m) => ({ default: m.PostMatchCardModal })), 'PostMatchCardModal');
const AudienceQuestionLogModal = lazyWithRetry(() => import('../AudienceQuestionLogModal').then((m) => ({ default: m.AudienceQuestionLogModal })), 'AudienceQuestionLogModal');
const AudienceCheerModal = lazyWithRetry(() => import('../AudienceCheerModal').then((m) => ({ default: m.AudienceCheerModal })), 'AudienceCheerModal');
const AudienceQAModal = lazyWithRetry(() => import('../AudienceQAModal').then((m) => ({ default: m.AudienceQAModal })), 'AudienceQAModal');
const AudienceShoutModal = lazyWithRetry(() => import('../AudienceShoutModal').then((m) => ({ default: m.AudienceShoutModal })), 'AudienceShoutModal');
const AudienceSurveyModal = lazyWithRetry(() => import('../AudienceSurveyModal').then((m) => ({ default: m.AudienceSurveyModal })), 'AudienceSurveyModal');
const GameRulesModal = lazyWithRetry(() => import('../GameRulesModal').then((m) => ({ default: m.GameRulesModal })), 'GameRulesModal');

interface AudienceGrandFinaleBannerProps {
  grandFinale?: GameState['grand_finale'];
  currentUserUid?: string;
  onOpenPostMatch: () => void;
}

export const AudienceGrandFinaleBanner: React.FC<AudienceGrandFinaleBannerProps> = React.memo(({
  grandFinale,
  currentUserUid,
  onOpenPostMatch,
}) => {
  if (!grandFinale?.active || !grandFinale.winner) return null;
  return (
    <div className="fixed top-14 left-1/2 -translate-x-1/2 z-40 w-11/12 max-w-md animate-in fade-in slide-in-from-top-4 duration-300">
      <div className="bg-gradient-to-r from-amber-600 via-yellow-500 to-amber-700 text-slate-950 p-3.5 rounded-[2px] shadow-2xl border-2 border-yellow-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Trophy className="w-6 h-6 text-slate-950 fill-current shrink-0" />
          <div className="min-w-0">
            <div className="text-[10px] font-mono font-black uppercase tracking-wider text-slate-900">
              {currentUserUid === grandFinale.winner.uid ? '🎉 BẠN LÀ NHÀ VÔ ĐỊCH!' : '🏆 QUÁN QUÂN BTI 2027:'}
            </div>
            <div className="text-sm font-black text-slate-950 truncate tabular-nums">
              {grandFinale.winner.name} ({grandFinale.winner.totalScore} đ)
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenPostMatch}
          className="min-h-[36px] px-2.5 py-1.5 rounded-[2px] bg-slate-950 text-amber-300 hover:bg-slate-900 font-mono text-[11px] font-bold shrink-0 transition shadow cursor-pointer"
        >
          Xem Thẻ
        </button>
      </div>
    </div>
  );
});

export interface AudienceOverlayModalsProps {
  gameState: GameState;
  user: UserInfo | null;
  resolvedAllResponses: Record<string, Record<string, UserResponse>>;
  leaderboardSummary?: LeaderboardSummaryDoc | null;
  isHighContrast: boolean;
  onOpenRegister: () => void;
  isShoutModalOpen: boolean;
  onCloseShoutModal: () => void;
  isCheerModalOpen: boolean;
  onCloseCheerModal: () => void;
  isChampionVoteModalOpen: boolean;
  onCloseChampionVoteModal: () => void;
  isPredictorDrawActive: boolean;
  isPredictorOverlayMinimized: boolean;
  onMinimizePredictorOverlay: () => void;
  onRestorePredictorOverlay: () => void;
  isQAModalOpen: boolean;
  qaModalInitialTab: 'ASK' | 'MY_QUESTIONS' | 'COMMUNITY';
  onCloseQAModal: () => void;
  onOpenQACommunityModal: () => void;
  isLogModalOpen: boolean;
  onCloseLogModal: () => void;
  isRealtimeLeaderboardOpen: boolean;
  onCloseRealtimeLeaderboard: () => void;
  isShareModalOpen: boolean;
  onOpenShareModal: () => void;
  onCloseShareModal: () => void;
  isPostMatchModalOpen: boolean;
  postMatchStats: AudienceStatsWorkerResult | null;
  maxStreak: number;
  onOpenPostMatchModal: () => void;
  onClosePostMatchModal: () => void;
  isRulesModalOpen: boolean;
  onCloseRulesModal: () => void;
}

export const AudienceOverlayModals: React.FC<AudienceOverlayModalsProps> = React.memo(({
  gameState,
  user,
  resolvedAllResponses,
  leaderboardSummary,
  isHighContrast,
  onOpenRegister,
  isShoutModalOpen,
  onCloseShoutModal,
  isCheerModalOpen,
  onCloseCheerModal,
  isChampionVoteModalOpen,
  onCloseChampionVoteModal,
  isPredictorDrawActive,
  isPredictorOverlayMinimized,
  onMinimizePredictorOverlay,
  onRestorePredictorOverlay,
  isQAModalOpen,
  qaModalInitialTab,
  onCloseQAModal,
  onOpenQACommunityModal,
  isLogModalOpen,
  onCloseLogModal,
  isRealtimeLeaderboardOpen,
  onCloseRealtimeLeaderboard,
  isShareModalOpen,
  onOpenShareModal,
  onCloseShareModal,
  isPostMatchModalOpen,
  postMatchStats,
  maxStreak,
  onOpenPostMatchModal,
  onClosePostMatchModal,
  isRulesModalOpen,
  onCloseRulesModal,
}) => {
  return (
    <>
      <React.Suspense fallback={null}>
        {isShoutModalOpen && (
          <AudienceShoutModal
            isOpen={isShoutModalOpen}
            onClose={onCloseShoutModal}
            user={user}
            onOpenRegister={onOpenRegister}
          />
        )}

        {isCheerModalOpen && (
          <AudienceCheerModal
            isOpen={isCheerModalOpen}
            onClose={onCloseCheerModal}
            user={user}
            isHighContrast={isHighContrast}
          />
        )}

        {isChampionVoteModalOpen && (
          <ChampionVoteModal
            isOpen={isChampionVoteModalOpen}
            onClose={onCloseChampionVoteModal}
            gameState={gameState}
            user={user}
          />
        )}

        {isPredictorDrawActive && (
          <LuckOfTheDrawOverlay
            gameState={gameState}
            currentUserInfo={user}
            isMinimized={isPredictorOverlayMinimized}
            onClose={onMinimizePredictorOverlay}
            onRestore={onRestorePredictorOverlay}
          />
        )}

        {isQAModalOpen && (
          <AudienceQAModal
            isOpen={isQAModalOpen}
            onClose={onCloseQAModal}
            user={user}
            isHighContrast={isHighContrast}
            initialTab={qaModalInitialTab}
          />
        )}

        {isLogModalOpen && (
          <AudienceQuestionLogModal
            isOpen={isLogModalOpen}
            onClose={onCloseLogModal}
            user={user}
            allResponses={resolvedAllResponses}
            gameState={gameState}
          />
        )}

        {isRealtimeLeaderboardOpen && (
          <AudienceRealtimeLeaderboard
            isOpen={isRealtimeLeaderboardOpen}
            onClose={onCloseRealtimeLeaderboard}
            user={user}
            gameState={gameState}
            initialAllResponses={resolvedAllResponses}
            leaderboardSummary={leaderboardSummary}
            onOpenShareModal={onOpenShareModal}
          />
        )}

        {isShareModalOpen && (
          <ShareGameModal
            isOpen={isShareModalOpen}
            onClose={onCloseShareModal}
            gameTitle="Beyond The Internet 2027"
            roundName={gameState.round_name || gameState.category}
          />
        )}

        {isPostMatchModalOpen && (postMatchStats || leaderboardSummary) && (() => {
          const matchedSummaryEntry = user
            ? leaderboardSummary?.entries?.find(
                (entry) =>
                  entry.uid === user.uid ||
                  (user.mssv &&
                    entry.mssv &&
                    entry.mssv.trim().toUpperCase() === user.mssv.trim().toUpperCase())
              )
            : undefined;
          const hasLocalStats = Boolean(postMatchStats && postMatchStats.totalAnswered > 0);
          const resolvedTotalScore = hasLocalStats
            ? postMatchStats!.totalScore
            : (matchedSummaryEntry?.totalScore ?? postMatchStats?.totalScore ?? 0);
          const resolvedRank = matchedSummaryEntry?.rank ?? (typeof postMatchStats?.rank === 'number' ? postMatchStats.rank : 1);
          const resolvedTotalContestants = Math.max(
            postMatchStats?.survivalStats.totalContestants || 0,
            postMatchStats?.totalPlayers || 0,
            leaderboardSummary?.totalPlayers || 0,
            1
          );
          const resolvedAccuracyRate = hasLocalStats
            ? postMatchStats!.accuracyRate
            : (matchedSummaryEntry?.accuracyRate ?? postMatchStats?.accuracyRate ?? 0);
          const resolvedIsSurvivor = postMatchStats?.survivalStats.isUserAlive ?? true;

          return (
            <PostMatchCardModal
              isOpen={isPostMatchModalOpen}
              onClose={onClosePostMatchModal}
              user={user}
              totalScore={resolvedTotalScore}
              rank={resolvedRank}
              totalContestants={resolvedTotalContestants}
              accuracyRate={resolvedAccuracyRate}
              maxStreak={maxStreak}
              isSurvivor={resolvedIsSurvivor}
            />
          );
        })()}

        {isRulesModalOpen && (
          <GameRulesModal
            isOpen={isRulesModalOpen}
            onClose={onCloseRulesModal}
            isHighContrast={isHighContrast}
          />
        )}
      </React.Suspense>

      <AudienceHighlightedQuestionToast
        featuredQuestion={gameState.featured_qa_question}
        onOpenQAModal={onOpenQACommunityModal}
        isHighContrast={isHighContrast}
      />

      <AudienceLightShowOverlay lightShow={gameState.audience_light_show} />

      <AudienceGrandFinaleBanner
        grandFinale={gameState.grand_finale}
        currentUserUid={user?.uid}
        onOpenPostMatch={onOpenPostMatchModal}
      />

      <React.Suspense fallback={null}>
        <AudienceSurveyModal
          gameState={gameState}
          user={user}
          isHighContrast={isHighContrast}
        />
      </React.Suspense>

      <AnnouncerOverlay overlay={gameState.announcer_overlay} mode="audience" isHighContrast={isHighContrast} />
    </>
  );
});
