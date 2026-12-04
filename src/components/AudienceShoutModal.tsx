import React from 'react';
import { UserInfo } from '../types';
import { AudienceReactionModal } from './AudienceReactionModal';

interface AudienceShoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserInfo | null;
  onOpenRegister?: () => void;
  isAdmin?: boolean;
}

export const AudienceShoutModal: React.FC<AudienceShoutModalProps> = ({
  isOpen,
  onClose,
  user,
  onOpenRegister,
  isAdmin = false
}) => {
  return (
    <AudienceReactionModal
      isOpen={isOpen}
      onClose={onClose}
      user={user}
      initialMode="shout"
      onOpenRegister={onOpenRegister}
      isAdmin={isAdmin}
    />
  );
};

