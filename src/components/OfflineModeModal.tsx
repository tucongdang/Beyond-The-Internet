import React from 'react';
import { SystemPreferencesHubModal } from './SystemPreferencesHubModal';
import { UserInfo } from '../types';

interface OfflineModeModalProps {
  isOpen: boolean;
  onClose: () => void;
  user?: UserInfo | null;
  forceLanguage?: 'vi' | 'en';
  isFirebaseConnected?: boolean;
}

export const OfflineModeModal: React.FC<OfflineModeModalProps> = ({
  isOpen,
  onClose,
  user,
  forceLanguage,
  isFirebaseConnected,
}) => {
  return (
    <SystemPreferencesHubModal
      isOpen={isOpen}
      onClose={onClose}
      initialTab="offline"
      user={user}
      forceLanguage={forceLanguage}
      isFirebaseConnected={isFirebaseConnected}
    />
  );
};
