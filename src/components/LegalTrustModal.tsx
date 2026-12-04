import React from 'react';
import { ResponsiveModal } from './ui/ResponsiveModal';
import { PolicyPage, PolicyTab } from './PolicyPage';
import { UserInfo } from '../types';

export interface LegalTrustModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: PolicyTab;
  currentUser?: UserInfo | null;
  onRequestDataDeletion?: () => void;
  onOpenFullPage?: () => void;
}

export const LegalTrustModal: React.FC<LegalTrustModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'TERMS',
  currentUser,
  onRequestDataDeletion
}) => {
  if (!isOpen) return null;

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="5xl"
      zIndexClass="z-[130]"
      panelClassName="sm:max-w-5xl !p-0 overflow-hidden border border-white/20 shadow-2xl bg-[#0D0420] rounded-[4px]"
      bodyClassName="!p-0 overflow-hidden"
      ariaLabelledBy="legal-trust-modal-title"
      closeButtonTitle="Đóng"
    >
      <div className="w-full flex flex-col">
        <PolicyPage
          onBack={onClose}
          currentUser={currentUser}
          onRequestDataDeletion={onRequestDataDeletion}
          initialTab={initialTab}
          asModal={true}
          previousViewName="Trận Đấu"
        />
      </div>
    </ResponsiveModal>
  );
};
