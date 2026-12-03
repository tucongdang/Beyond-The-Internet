import React from 'react';
import { AlertTriangle, HelpCircle, ShieldAlert } from 'lucide-react';
import { ResponsiveModal, ResponsiveModalMaxWidth } from './ResponsiveModal';

export type ConfirmDialogTone = 'neutral' | 'warning' | 'danger';

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  tone?: ConfirmDialogTone;
  confirmLabel?: string;
  cancelLabel?: string;
  language?: 'vi' | 'en';
  maxWidth?: ResponsiveModalMaxWidth;
  zIndexClass?: string;
  isConfirmDisabled?: boolean;
  isConfirmLoading?: boolean;
  hideCloseButton?: boolean;
  icon?: React.ReactNode;
  children?: React.ReactNode;
}

const TONE_STYLES: Record<
  ConfirmDialogTone,
  {
    panelBorder: string;
    titleColor: string;
    iconBg: string;
    confirmBtn: string;
  }
> = {
  neutral: {
    panelBorder: 'border-white/20',
    titleColor: 'text-white',
    iconBg: 'bg-white/10 border-white/15 text-purple-200',
    confirmBtn: 'bg-purple-600 hover:bg-purple-500 text-white border border-purple-400/40',
  },
  warning: {
    panelBorder: 'border-amber-500/35',
    titleColor: 'text-amber-200',
    iconBg: 'bg-amber-500/15 border-amber-500/30 text-amber-300',
    confirmBtn: 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold border border-amber-300/60',
  },
  danger: {
    panelBorder: 'border-rose-500/40',
    titleColor: 'text-rose-200',
    iconBg: 'bg-rose-500/15 border-rose-500/30 text-rose-300',
    confirmBtn: 'bg-rose-600 hover:bg-rose-500 text-white border border-rose-400/40',
  },
};

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  tone = 'neutral',
  confirmLabel,
  cancelLabel,
  language = 'vi',
  maxWidth = 'md',
  zIndexClass = 'z-[90]',
  isConfirmDisabled = false,
  isConfirmLoading = false,
  hideCloseButton = false,
  icon,
  children,
}) => {
  const styles = TONE_STYLES[tone];
  const isEn = language === 'en';
  const resolvedCancelLabel = cancelLabel || (isEn ? 'Cancel' : 'Hủy');
  const resolvedConfirmLabel = confirmLabel || (isEn ? 'Confirm' : 'Xác nhận');

  const defaultIcon =
    tone === 'danger' ? (
      <ShieldAlert className="w-5 h-5" />
    ) : tone === 'warning' ? (
      <AlertTriangle className="w-5 h-5" />
    ) : (
      <HelpCircle className="w-5 h-5" />
    );

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth={maxWidth}
      zIndexClass={zIndexClass}
      language={language}
      hideCloseButton={hideCloseButton}
      showMobileHandle={false}
      panelClassName={styles.panelBorder}
      icon={
        <div
          className={`w-9 h-9 rounded-[2px] border flex items-center justify-center ${styles.iconBg}`}
        >
          {icon || defaultIcon}
        </div>
      }
      title={<span className={`font-bold text-base ${styles.titleColor}`}>{title}</span>}
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-[2px] border border-white/15 bg-white/5 hover:bg-white/10 text-white/85 font-semibold text-sm transition cursor-pointer"
          >
            {resolvedCancelLabel}
          </button>
          <button
            type="button"
            disabled={isConfirmDisabled || isConfirmLoading}
            onClick={onConfirm}
            className={`min-h-[44px] sm:min-h-[38px] px-5 py-2 rounded-[2px] font-bold text-sm transition ${
              isConfirmDisabled || isConfirmLoading
                ? 'bg-white/10 text-white/30 border border-white/10 cursor-not-allowed'
                : `${styles.confirmBtn} cursor-pointer`
            }`}
          >
            {resolvedConfirmLabel}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        {description && (
          <p className="text-sm text-white/80 leading-relaxed whitespace-pre-line">
            {description}
          </p>
        )}
        {children}
      </div>
    </ResponsiveModal>
  );
};
