import React from 'react';
import { GameState, UserInfo, UserResponse, QuestionItem } from '../types';
import { AudienceCommunityHubModal } from './AudienceCommunityHubModal';

export interface AudienceQuestionLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserInfo | null;
  allResponses?: Record<string, Record<string, UserResponse>>;
  gameState: GameState;
  questionBank?: QuestionItem[];
}

export const AudienceQuestionLogModal: React.FC<AudienceQuestionLogModalProps> = React.memo(({
  isOpen,
  onClose,
  user,
  allResponses,
  gameState,
  questionBank
}) => {
  return (
    <AudienceCommunityHubModal
      isOpen={isOpen}
      onClose={onClose}
      user={user}
      gameState={gameState}
      allResponses={allResponses}
      questionBank={questionBank}
      initialTab="log"
    />
  );
});

AudienceQuestionLogModal.displayName = 'AudienceQuestionLogModal';
