import React from 'react';
import { GameState, UserInfo, UserResponse, QuestionTranslation } from '../types';
import { AudienceAiModal } from './AudienceAiModal';
import { AdminAiStudioModal } from './AdminAiStudioModal';

export type ArenaAiTab = 'advisor' | 'translate' | 'mc_copilot';

export interface ArenaAiHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState?: GameState;
  user?: UserInfo | null;
  initialTab?: ArenaAiTab;
  currentView?: string;
  responses?: Record<string, UserResponse>;
  onApplyTranslations?: (translations: Record<string, QuestionTranslation>) => void;
  onSendToAnnouncer?: (text: string) => void;
  isAdmin?: boolean;
}

/**
 * Compatibility router delegating to AudienceAiModal (Audience) or AdminAiStudioModal (Admin).
 */
export const ArenaAiHubModal: React.FC<ArenaAiHubModalProps> = ({
  isOpen,
  onClose,
  gameState,
  user = null,
  initialTab = 'advisor',
  responses,
  onApplyTranslations,
  onSendToAnnouncer,
  isAdmin = false
}) => {
  const shouldRenderAdmin = isAdmin || initialTab === 'translate' || initialTab === 'mc_copilot';

  if (shouldRenderAdmin) {
    return (
      <AdminAiStudioModal
        isOpen={isOpen}
        onClose={onClose}
        gameState={gameState}
        responses={responses}
        onApplyTranslations={onApplyTranslations}
        onSendToAnnouncer={onSendToAnnouncer}
        initialTab={initialTab === 'mc_copilot' ? 'mc_copilot' : 'translate'}
      />
    );
  }

  return (
    <AudienceAiModal
      isOpen={isOpen}
      onClose={onClose}
      gameState={gameState}
      user={user}
      initialTab="chat"
    />
  );
};
