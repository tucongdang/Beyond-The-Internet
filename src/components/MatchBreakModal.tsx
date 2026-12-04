import React from 'react';
import { GameState } from '../types';
import { MatchIntermissionHubModal } from './MatchIntermissionHubModal';

export interface MatchBreakModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: GameState;
  activeCount: number;
  triggerHudToast: (keyLabel: string, actionDesc: string) => void;
  openConfirm?: (
    title: string, 
    message: string, 
    onConfirm: () => void, 
    confirmText?: string, 
    isDanger?: boolean
  ) => void;
}

export const MatchBreakModal: React.FC<MatchBreakModalProps> = React.memo(({
  isOpen,
  onClose,
  gameState,
  activeCount,
  triggerHudToast,
  openConfirm
}) => {
  return (
    <MatchIntermissionHubModal
      isOpen={isOpen}
      onClose={onClose}
      gameState={gameState}
      activeCount={activeCount}
      triggerHudToast={triggerHudToast}
      openConfirm={openConfirm}
      initialTab="control"
    />
  );
});

MatchBreakModal.displayName = 'MatchBreakModal';
