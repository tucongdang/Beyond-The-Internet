import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export type ResponsiveModalMaxWidth = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl' | '5xl';

const MAX_WIDTH_CLASS_MAP: Record<ResponsiveModalMaxWidth, string> = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-md',
  lg: 'sm:max-w-lg',
  xl: 'sm:max-w-xl',
  '2xl': 'sm:max-w-2xl',
  '4xl': 'sm:max-w-4xl',
  '5xl': 'sm:max-w-5xl',
};

export interface ResponsiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: ResponsiveModalMaxWidth;
  closeOnEscape?: boolean;
  closeOnBackdrop?: boolean;
  lockBodyScroll?: boolean;
  showMobileHandle?: boolean;
  hideCloseButton?: boolean;
  closeButtonTitle?: string;
  language?: 'vi' | 'en';
  zIndexClass?: string;
  panelClassName?: string;
  bodyClassName?: string;
  ariaLabelledBy?: string;
  onMouseMove?: React.MouseEventHandler<HTMLDivElement>;
  onTouchStart?: React.TouchEventHandler<HTMLDivElement>;
  onPanelClick?: React.MouseEventHandler<HTMLDivElement>;
  children?: React.ReactNode;
}

export const ResponsiveModal: React.FC<ResponsiveModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  headerRight,
  footer,
  maxWidth = '2xl',
  closeOnEscape = true,
  closeOnBackdrop = true,
  lockBodyScroll = true,
  showMobileHandle = true,
  hideCloseButton = false,
  closeButtonTitle,
  language = 'vi',
  zIndexClass = 'z-50',
  panelClassName = '',
  bodyClassName = '',
  ariaLabelledBy,
  onMouseMove,
  onTouchStart,
  onPanelClick,
  children,
}) => {
  useEffect(() => {
    if (!isOpen || !closeOnEscape) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeOnEscape, onClose]);

  useEffect(() => {
    if (!isOpen || !lockBodyScroll || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, lockBodyScroll]);

  if (!isOpen) return null;

  const resolvedCloseButtonTitle =
    closeButtonTitle ?? (language === 'en' ? 'Close dialog (ESC)' : 'Đóng cửa sổ (ESC)');

  const modalMarkup = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      className={`fixed inset-0 ${zIndexClass} flex items-end sm:items-center justify-center bg-[#0D0420]/75 backdrop-blur-[24px] p-0 sm:p-4 md:p-6 animate-fadeIn`}
      onMouseMove={onMouseMove}
      onTouchStart={onTouchStart}
      onClick={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={`w-full ${MAX_WIDTH_CLASS_MAP[maxWidth]} fluent-acrylic-panel border border-white/15 bg-[#12062A]/88 backdrop-blur-[24px] saturate-150 text-[#F5EFF9] rounded-t-[4px] sm:rounded-[4px] flex flex-col max-h-[92dvh] sm:max-h-[90vh] overflow-hidden animate-slideUp sm:animate-fadeIn ${panelClassName}`}
        onClick={(e) => {
          e.stopPropagation();
          onPanelClick?.(e);
        }}
      >
        {showMobileHandle && (
          <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
            <span className="w-10 h-1 rounded-[2px] bg-white/30" />
          </div>
        )}

        {(title || icon || headerRight || !hideCloseButton) && (
          <div className="fluent-acrylic-subpanel !rounded-none flex items-center justify-between gap-2 px-4 sm:px-6 py-3 min-h-[54px] border-b border-white/10 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              {icon && <div className="shrink-0">{icon}</div>}
              <div className="min-w-0 text-left">
                {title && (
                  <div
                    id={ariaLabelledBy}
                    className="text-sm sm:text-base font-bold text-white truncate"
                  >
                    {title}
                  </div>
                )}
                {subtitle && (
                  <div className="text-[11px] sm:text-xs text-[#B6A6D8] font-mono truncate">
                    {subtitle}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {headerRight}
              {!hideCloseButton && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={resolvedCloseButtonTitle}
                  title={resolvedCloseButtonTitle}
                  className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-[3px] text-[#B6A6D8] hover:text-white hover:bg-white/10 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9]"
                >
                  <X className="w-4 h-4 stroke-[2.25]" />
                </button>
              )}
            </div>
          </div>
        )}

        <div className={`flex-1 overflow-y-auto px-4 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom,1rem))] sm:pb-5 ${bodyClassName}`}>
          {children}
        </div>

        {footer && (
          <div className="fluent-acrylic-subpanel !rounded-none px-4 sm:px-6 py-3 border-t border-white/10 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom,0.75rem))] sm:pb-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  const canPortal =
    typeof document !== 'undefined' &&
    typeof HTMLElement !== 'undefined' &&
    document.body instanceof HTMLElement;

  if (canPortal) {
    return createPortal(modalMarkup, document.body);
  }
  return modalMarkup;
};

