import React from 'react';
import { GameState, UserInfo } from '../types';
import { AudienceAiModal } from './AudienceAiModal';

export type MessageRole = 'user' | 'assistant' | 'system';
export type SystemMessageType = 'status_update' | 'technical_alert' | 'security_alert' | 'game_event' | 'general';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: number;
  systemType?: SystemMessageType;
  title?: string;
}

export interface AssistantChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: GameState;
  user?: UserInfo | null;
  activeRoundName?: string;
  activeStatus?: string;
  promptContext?: string;
  onMessageSent?: () => void;
  onMessageReceived?: () => void;
  initialTab?: string;
}

export const AssistantChatModal: React.FC<AssistantChatModalProps> = React.memo(({
  isOpen,
  onClose,
  gameState,
  user,
  activeRoundName,
  activeStatus,
  promptContext,
  onMessageSent,
  onMessageReceived,
  initialTab
}) => {
  return (
    <AudienceAiModal
      isOpen={isOpen}
      onClose={onClose}
      gameState={gameState}
      user={user}
      activeRoundName={activeRoundName}
      activeStatus={activeStatus}
      promptContext={promptContext}
      onMessageSent={onMessageSent}
      onMessageReceived={onMessageReceived}
      initialTab={initialTab}
    />
  );
});

AssistantChatModal.displayName = 'AssistantChatModal';
