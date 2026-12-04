import React from 'react';
import { GameState, QuestionTranslation } from '../types';
import { AdminAiStudioModal } from './AdminAiStudioModal';

export interface AiTranslationModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: GameState;
  onApplyTranslations?: (translations: Record<string, QuestionTranslation>) => void;
}

export const AiTranslationModal: React.FC<AiTranslationModalProps> = React.memo(({
  isOpen,
  onClose,
  gameState,
  onApplyTranslations
}) => {
  return (
    <AdminAiStudioModal
      isOpen={isOpen}
      onClose={onClose}
      gameState={gameState}
      onApplyTranslations={onApplyTranslations}
      initialTab="translate"
    />
  );
});

AiTranslationModal.displayName = 'AiTranslationModal';
