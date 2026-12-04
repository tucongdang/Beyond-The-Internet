import React from 'react';
import { LegalTrustModal } from './LegalTrustModal';

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRequestDataDeletion?: () => void;
  onOpenFullPolicy?: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({
  isOpen,
  onClose,
  onRequestDataDeletion,
  onOpenFullPolicy
}) => {
  return (
    <LegalTrustModal
      isOpen={isOpen}
      onClose={onClose}
      initialTab="PRIVACY"
      onRequestDataDeletion={onRequestDataDeletion}
      onOpenFullPage={onOpenFullPolicy}
    />
  );
};


