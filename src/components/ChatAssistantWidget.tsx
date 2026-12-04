import React from 'react';
import { GameState, UserInfo } from '../types';
import { AudienceChatWidget } from './AudienceChatWidget';
import { AdminAssistantPanel } from './AdminAssistantPanel';

export interface ChatAssistantWidgetProps {
  gameState: GameState;
  user?: UserInfo | null;
  currentView?: string;
  className?: string;
  onMessageSent?: () => void;
  onMessageReceived?: () => void;
  initialTab?: 'chat' | 'translate' | 'facts';
}

/**
 * Compatibility router splitting ChatAssistantWidget into AdminAssistantPanel (Admin)
 * and AudienceChatWidget (Audience & Landing).
 */
export const ChatAssistantWidget: React.FC<ChatAssistantWidgetProps> = React.memo(({
  gameState,
  user,
  currentView,
  className,
  onMessageSent,
  onMessageReceived,
  initialTab
}) => {
  if (currentView === 'projector' || currentView === 'policy') {
    return null;
  }

  if (currentView === 'admin') {
    return (
      <AdminAssistantPanel
        gameState={gameState}
        className={className}
      />
    );
  }

  return (
    <AudienceChatWidget
      gameState={gameState}
      user={user}
      currentView={currentView}
      className={className}
      onMessageSent={onMessageSent}
      onMessageReceived={onMessageReceived}
      initialTab={initialTab}
    />
  );
});

ChatAssistantWidget.displayName = 'ChatAssistantWidget';
