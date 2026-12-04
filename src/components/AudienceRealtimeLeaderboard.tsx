import React from 'react';
import { GameState, LeaderboardSummaryDoc, UserInfo, UserResponse, QuestionItem } from '../types';
import { MatchAnalyticsHubModal } from './MatchAnalyticsHubModal';

export interface AudienceRealtimeLeaderboardProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserInfo | null;
  gameState: GameState;
  leaderboardSummary?: LeaderboardSummaryDoc | null;
  initialAllResponses?: Record<string, Record<string, UserResponse>>;
  customQuestionBank?: QuestionItem[];
  onOpenShareModal?: () => void;
  isEmbedded?: boolean;
}

export const AudienceRealtimeLeaderboard: React.FC<AudienceRealtimeLeaderboardProps> = React.memo(({
  isOpen,
  onClose,
  user,
  gameState,
  leaderboardSummary = null,
  initialAllResponses,
  customQuestionBank,
  onOpenShareModal
}) => {
  return (
    <MatchAnalyticsHubModal
      isOpen={isOpen}
      onClose={onClose}
      user={user}
      gameState={gameState}
      leaderboardSummary={leaderboardSummary}
      initialAllResponses={initialAllResponses}
      customQuestionBank={customQuestionBank}
      onOpenShareModal={onOpenShareModal}
      initialTab="leaderboard"
    />
  );
});

AudienceRealtimeLeaderboard.displayName = 'AudienceRealtimeLeaderboard';
