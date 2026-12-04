import React from 'react';
import { SystemPreferencesHubModal } from './SystemPreferencesHubModal';
export { AudioSettingsPanel } from './preferences/AudioSettingsPanel';

interface AudioSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  forceLanguage?: 'vi' | 'en';
}

export const AudioSettingsModal: React.FC<AudioSettingsModalProps> = ({
  isOpen,
  onClose,
  forceLanguage,
}) => {
  return (
    <SystemPreferencesHubModal
      isOpen={isOpen}
      onClose={onClose}
      initialTab="audio"
      forceLanguage={forceLanguage}
    />
  );
};
