import React from 'react';
import { SystemPreferencesHubModal } from './SystemPreferencesHubModal';
export { BatterySaverPanel } from './preferences/BatterySaverPanel';

interface BatterySaverModalProps {
  isOpen: boolean;
  onClose: () => void;
  forceLanguage?: 'vi' | 'en';
}

export const BatterySaverModal: React.FC<BatterySaverModalProps> = ({
  isOpen,
  onClose,
  forceLanguage,
}) => {
  return (
    <SystemPreferencesHubModal
      isOpen={isOpen}
      onClose={onClose}
      initialTab="battery"
      forceLanguage={forceLanguage}
    />
  );
};
