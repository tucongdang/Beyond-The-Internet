import React from 'react';
import { LegalTrustModal } from './LegalTrustModal';

interface TermsOfServiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenFullPolicy?: () => void;
}

export const TermsOfServiceModal: React.FC<TermsOfServiceModalProps> = ({
  isOpen,
  onClose,
  onOpenFullPolicy
}) => {
  return (
    <LegalTrustModal
      isOpen={isOpen}
      onClose={onClose}
      initialTab="TERMS"
      onOpenFullPage={onOpenFullPolicy}
    />
  );
};


