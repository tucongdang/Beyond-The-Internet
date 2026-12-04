import React from 'react';
import { UserInfo } from '../types';
import { AudienceCommunityHubModal } from './AudienceCommunityHubModal';

export interface AudienceQAModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserInfo | null;
  isHighContrast?: boolean;
  initialTab?: 'ASK' | 'MY_QUESTIONS' | 'COMMUNITY';
  onOpenRegister?: () => void;
}

export const AudienceQAModal: React.FC<AudienceQAModalProps> = React.memo(({
  isOpen,
  onClose,
  user,
  isHighContrast,
  initialTab,
  onOpenRegister
}) => {
  return (
    <AudienceCommunityHubModal
      isOpen={isOpen}
      onClose={onClose}
      user={user}
      initialTab="qa"
      initialQaSubTab={initialTab}
      isHighContrast={isHighContrast}
      onOpenRegister={onOpenRegister}
    />
  );
});

AudienceQAModal.displayName = 'AudienceQAModal';
