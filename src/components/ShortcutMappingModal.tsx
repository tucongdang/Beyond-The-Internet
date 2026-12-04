import React from 'react';
import { SystemPreferencesHubModal } from './SystemPreferencesHubModal';
export { ShortcutMappingPanel } from './preferences/ShortcutMappingPanel';

interface ShortcutMappingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTriggerHudToast?: (keyLabel: string, actionDesc: string) => void;
}

export const ShortcutMappingModal: React.FC<ShortcutMappingModalProps> = ({
  isOpen,
  onClose,
  onTriggerHudToast,
}) => {
  return (
    <SystemPreferencesHubModal
      isOpen={isOpen}
      onClose={onClose}
      initialTab="shortcuts"
      includeShortcutsTab={true}
      forceLanguage="vi"
      onTriggerHudToast={onTriggerHudToast}
    />
  );
};
