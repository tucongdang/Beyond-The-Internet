import React from 'react';
import { GameState, UserResponse } from '../types';
import { AdminAiStudioModal } from './AdminAiStudioModal';

export interface AiMcCoPilotModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: GameState;
  responses: Record<string, UserResponse>;
  onSendToAnnouncer?: (text: string) => void;
}

export const AiMcCoPilotModal: React.FC<AiMcCoPilotModalProps> = React.memo(({
  isOpen,
  onClose,
  gameState,
  responses,
  onSendToAnnouncer
}) => {
  return (
    <AdminAiStudioModal
      isOpen={isOpen}
      onClose={onClose}
      gameState={gameState}
      responses={responses}
      onSendToAnnouncer={onSendToAnnouncer}
      initialTab="mc_copilot"
    />
  );
});

AiMcCoPilotModal.displayName = 'AiMcCoPilotModal';
