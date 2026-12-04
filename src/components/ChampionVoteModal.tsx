import React from 'react';
import { GameState, UserInfo } from '../types';
import { AudienceCommunityHubModal } from './AudienceCommunityHubModal';

export interface ChampionVoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: GameState;
  user: UserInfo | null;
}

export const ChampionVoteModal: React.FC<ChampionVoteModalProps> = React.memo(({
  isOpen,
  onClose,
  gameState,
  user
}) => {
  return (
    <AudienceCommunityHubModal
      isOpen={isOpen}
      onClose={onClose}
      user={user}
      gameState={gameState}
      initialTab="vote"
    />
  );
});

ChampionVoteModal.displayName = 'ChampionVoteModal';
