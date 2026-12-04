import React from 'react';
import { createPortal } from 'react-dom';
import {
  Home,
  Trophy,
  Heart,
  MessageSquare,
  MoreHorizontal,
  X,
  Megaphone,
  QrCode,
  History,
  Info,
  User,
  Focus,
} from 'lucide-react';
import { t } from '../../utils/i18n';
import { soundFx } from '../../services/audioEffects';
import { vibrateTap, vibrateSelection } from '../../utils/hapticUtils';

export interface AudienceMobileChromeProps {
  localLanguage: string;
  isHighContrast: boolean;
  isStageFocus?: boolean;
  onToggleStageFocus?: () => void;
  isMobileMoreOpen: boolean;
  setIsMobileMoreOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onOpenLeaderboard: () => void;
  onOpenCheerModal: () => void;
  onOpenQAModal: () => void;
  onOpenShoutModal: () => void;
  onOpenShareModal: () => void;
  onOpenLogModal: () => void;
  onOpenRulesModal: () => void;
  onOpenProfile: () => void;
}

export const AudienceMobileChrome: React.FC<AudienceMobileChromeProps> = React.memo(({
  localLanguage,
  isHighContrast,
  isStageFocus = false,
  onToggleStageFocus,
  isMobileMoreOpen,
  setIsMobileMoreOpen,
  onOpenLeaderboard,
  onOpenCheerModal,
  onOpenQAModal,
  onOpenShoutModal,
  onOpenShareModal,
  onOpenLogModal,
  onOpenRulesModal,
  onOpenProfile,
}) => {
  if (typeof document === 'undefined' || !document.body) return null;

  return createPortal(
    <>
      {isMobileMoreOpen && (
        <>
          <div
            className="sm:hidden fixed inset-0 z-[54] bg-black/65 backdrop-blur-[24px]"
            onClick={() => setIsMobileMoreOpen(false)}
            aria-hidden="true"
          />
          <div
            id="audience-mobile-more-sheet"
            role="menu"
            aria-label={localLanguage !== 'vi' ? 'More options' : 'Tính năng mở rộng'}
            className={`sm:hidden fixed bottom-[calc(60px+env(safe-area-inset-bottom,0px))] right-2.5 z-[55] w-60 rounded-[4px] border p-1.5 shadow-2xl animate-slideUp ${
              isHighContrast || isStageFocus
                ? 'bg-black border-white/50 text-white'
                : 'fluent-acrylic-panel backdrop-blur-[24px] saturate-150 border-[#F7CAC9]/30 text-[#F5EFF9]'
            }`}
          >
            {onToggleStageFocus && (
              <button
                id="btn-audience-mobile-stage-focus"
                type="button"
                role="menuitemcheckbox"
                aria-checked={isStageFocus}
                onClick={() => {
                  vibrateTap();
                  soundFx.playClick();
                  setIsMobileMoreOpen(false);
                  onToggleStageFocus();
                }}
                className={`w-full min-h-[44px] px-3 py-2 rounded-[2px] flex items-center justify-between gap-2 text-xs font-bold hover:bg-white/10 active:scale-[0.98] transition cursor-pointer ${
                  isStageFocus ? 'text-[#F7CAC9] bg-white/10' : 'text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Focus className="w-4 h-4 text-[#F7CAC9] shrink-0" />
                  <span>{localLanguage !== 'vi' ? 'Stage-Focus Mode' : 'Chế độ Stage-Focus'}</span>
                </span>
                <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] ${isStageFocus ? 'bg-[#F7CAC9] text-[#0D0420]' : 'bg-white/10 text-white/70'}`}>
                  {isStageFocus ? 'ON' : 'OFF'}
                </span>
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                vibrateSelection();
                soundFx.playTing();
                setIsMobileMoreOpen(false);
                onOpenShoutModal();
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-[2px] flex items-center gap-2.5 text-xs font-bold hover:bg-white/10 active:scale-[0.98] transition text-pink-300 cursor-pointer"
            >
              <Megaphone className="w-4 h-4 shrink-0" />
              <span>{t('view_shout', localLanguage)}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                vibrateTap();
                soundFx.playClick();
                setIsMobileMoreOpen(false);
                onOpenShareModal();
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-[2px] flex items-center gap-2.5 text-xs font-bold hover:bg-white/10 active:scale-[0.98] transition text-[#FCEEEC] cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-[#F7CAC9] shrink-0" />
              <span>{t('view_invite', localLanguage)}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                vibrateTap();
                soundFx.playClick();
                setIsMobileMoreOpen(false);
                onOpenLogModal();
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-[2px] flex items-center gap-2.5 text-xs font-bold hover:bg-white/10 active:scale-[0.98] transition text-[#FCEEEC] cursor-pointer"
            >
              <History className="w-4 h-4 text-[#F7CAC9] shrink-0" />
              <span>{t('view_log', localLanguage)}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                vibrateTap();
                soundFx.playClick();
                setIsMobileMoreOpen(false);
                onOpenRulesModal();
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-[2px] flex items-center gap-2.5 text-xs font-bold hover:bg-white/10 active:scale-[0.98] transition text-sky-200 cursor-pointer"
            >
              <Info className="w-4 h-4 text-sky-400 shrink-0" />
              <span>{localLanguage !== 'vi' ? 'Game Rules' : 'Luật chơi'}</span>
            </button>
            <div className="my-1 border-t border-white/10" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                vibrateTap();
                setIsMobileMoreOpen(false);
                onOpenProfile();
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-[2px] flex items-center gap-2.5 text-xs font-bold hover:bg-white/10 active:scale-[0.98] transition text-white/90 cursor-pointer"
            >
              <User className="w-4 h-4 text-[#92A8D1] shrink-0" />
              <span>{t('view_profile', localLanguage)}</span>
            </button>
          </div>
        </>
      )}

      <nav
        id="audience-mobile-bottom-nav"
        aria-label={t('view_nav_audience', localLanguage)}
        className={`sm:hidden fixed bottom-0 left-0 right-0 min-h-[52px] h-[calc(52px+env(safe-area-inset-bottom,0px))] ${
          isHighContrast || isStageFocus
            ? 'bg-black border-t-2 border-white/40 text-white'
            : 'bg-[#0D0420]/85 backdrop-blur-[24px] saturate-150 border-t border-white/15 shadow-[0_-8px_24px_rgba(0,0,0,0.6)]'
        } z-50 grid grid-cols-5 items-center px-1 pb-[env(safe-area-inset-bottom,4px)] pt-0.5`}
      >
        <button
          type="button"
          aria-label={t('view_nav_contest', localLanguage)}
          onClick={() => {
            vibrateTap();
            soundFx.playClick();
            setIsMobileMoreOpen(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-[44px] min-h-[44px] w-full h-full active:scale-95 transition-transform cursor-pointer ${
            isHighContrast ? 'text-white font-bold' : 'text-[#F7CAC9]'
          }`}
        >
          <Home className="w-5 h-5 stroke-[2.25] drop-shadow-[0_0_8px_rgba(247,202,201,0.5)]" />
          <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">{t('view_contest', localLanguage)}</span>
          <span className="w-4 h-[2px] rounded-[2px] bg-[#F7CAC9]" />
        </button>

        <button
          type="button"
          aria-label={localLanguage !== 'vi' ? 'Live Leaderboard' : 'Bảng Xếp Hạng Live'}
          onClick={() => {
            vibrateSelection();
            soundFx.playTing();
            setIsMobileMoreOpen(false);
            onOpenLeaderboard();
          }}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-[44px] min-h-[44px] w-full h-full active:scale-95 transition-transform cursor-pointer ${
            isHighContrast ? 'text-amber-300 font-bold' : 'text-amber-400 hover:text-amber-300'
          }`}
        >
          <Trophy className="w-5 h-5 stroke-[2.25] text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]" />
          <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">{localLanguage !== 'vi' ? 'Ranks' : 'BXH Live'}</span>
        </button>

        <button
          type="button"
          aria-label={t('view_nav_cheering', localLanguage)}
          onClick={() => {
            vibrateSelection();
            soundFx.playTing();
            setIsMobileMoreOpen(false);
            onOpenCheerModal();
          }}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-[44px] min-h-[44px] w-full h-full active:scale-95 transition-transform cursor-pointer ${
            isHighContrast ? 'text-rose-400 font-bold' : 'text-rose-400 hover:text-rose-300'
          }`}
        >
          <Heart className="w-5 h-5 stroke-[2.25] fill-current text-rose-400 drop-shadow-[0_0_8px_rgba(251,113,133,0.5)]" />
          <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">{t('view_cheer', localLanguage)}</span>
        </button>

        <button
          type="button"
          aria-label={t('view_nav_qna', localLanguage)}
          onClick={() => {
            vibrateSelection();
            soundFx.playTing();
            setIsMobileMoreOpen(false);
            onOpenQAModal();
          }}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-[44px] min-h-[44px] w-full h-full active:scale-95 transition-transform cursor-pointer ${
            isHighContrast ? 'text-sky-400 font-bold' : 'text-sky-300 hover:text-sky-200'
          }`}
        >
          <MessageSquare className="w-5 h-5 stroke-[2.25] text-sky-400 drop-shadow-[0_0_8px_rgba(56,189,248,0.5)]" />
          <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">{t('view_qna', localLanguage)}</span>
        </button>

        <button
          type="button"
          aria-expanded={isMobileMoreOpen}
          aria-controls="audience-mobile-more-sheet"
          aria-label={localLanguage !== 'vi' ? 'More features' : 'Thêm tính năng'}
          onClick={() => {
            vibrateTap();
            soundFx.playClick();
            setIsMobileMoreOpen((prev) => !prev);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 min-w-[44px] min-h-[44px] w-full h-full active:scale-95 transition-transform cursor-pointer ${
            isMobileMoreOpen
              ? 'text-[#F7CAC9] font-bold'
              : isHighContrast
              ? 'text-white/90 hover:text-white'
              : 'text-white/75 hover:text-white'
          }`}
        >
          {isMobileMoreOpen ? <X className="w-5 h-5 stroke-[2.25]" /> : <MoreHorizontal className="w-5 h-5 stroke-[2.25]" />}
          <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">{localLanguage !== 'vi' ? 'More' : 'Thêm'}</span>
        </button>
      </nav>
    </>,
    document.body
  );
});
