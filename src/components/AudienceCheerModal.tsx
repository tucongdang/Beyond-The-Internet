import React from 'react';
import { UserInfo } from '../types';
import { AudienceReactionModal } from './AudienceReactionModal';

interface AudienceCheerModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserInfo | null;
  isHighContrast?: boolean;
}

export const AudienceCheerModal: React.FC<AudienceCheerModalProps> = ({
  isOpen,
  onClose,
  user,
  isHighContrast = false
}) => {
  return (
    <AudienceReactionModal
      isOpen={isOpen}
      onClose={onClose}
      user={user}
      initialMode="cheer"
      isHighContrast={isHighContrast}
    />
  );
};

