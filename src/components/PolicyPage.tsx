import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  ShieldCheck, 
  ArrowLeft, 
  Printer, 
  FileText, 
  Share2, 
  Check, 
  Search, 
  Lock, 
  Bot, 
  Trash2, 
  Mail, 
  ExternalLink, 
  CheckCircle2, 
  AlertTriangle,
  Scale,
  Award,
  HelpCircle,
  Sparkles,
  Copy,
  ChevronRight,
  BookOpen,
  Filter,
  Clock,
  X,
  Bookmark,
  BookmarkCheck,
  ArrowUp,
  Cookie,
  SlidersHorizontal,
  RefreshCw,
  Database
} from 'lucide-react';
import { soundFx } from '../services/audioEffects';
import { vibrateTap, vibrateSuccess, vibrateCopy } from '../utils/hapticUtils';
import { PDPD_CONSENT_VERSION, PDPD_LAW_REFERENCE } from '../utils/vnLawCompliance';
import { useLanguage } from '../hooks/useLanguage';
import { UserInfo } from '../types';
import { 
  TERMS_OF_SERVICE_DATA, 
  PRIVACY_POLICY_DATA, 
  DATA_POLICY_DATA, 
  PolicyDocument 
} from '../utils/policyData';
import {
  COOKIE_INVENTORY,
  CookieConsentState,
  CookieCategory,
  getCookieConsent,
  setCookieConsent,
  createAcceptAllConsent,
  createRejectNonEssentialConsent,
  resetCookieConsent,
  estimateStorageUsage,
  StorageUsageReport,
  GDPR_COOKIE_VERSION
} from '../utils/cookieConsentUtils';
import { BrandLogo } from './BrandLogo';

interface PolicyPageProps {
  onBack: () => void;
  currentUser?: UserInfo | null;
  onRequestDataDeletion?: () => void;
  previousViewName?: string;
  initialTab?: PolicyTab;
  asModal?: boolean;
}

export type PolicyTab = 'TERMS' | 'PRIVACY' | 'COOKIES' | 'DATA' | 'SUBJECT_RIGHTS' | 'TERMS_AI';

interface PolicyBookmark {
  tab: PolicyTab;
  scrollProgress: number;
  scrollTop: number;
  url: string;
  timestamp: number;
  formattedDate: string;
  isAutoSave?: boolean;
}

export const PolicyPage: React.FC<PolicyPageProps> = ({
  onBack,
  currentUser,
  onRequestDataDeletion,
  previousViewName,
  initialTab,
  asModal = false
}) => {
  const { localLanguage, toggleLanguage } = useLanguage();
  
  // Initialize active tab from initialTab or URL query param if present
  const [activeTab, setActiveTab] = useState<PolicyTab>(() => {
    if (initialTab) return initialTab;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab')?.toLowerCase();
      if (tabParam === 'terms' || tabParam === 'ai' || tabParam === 'terms_ai') return 'TERMS';
      if (tabParam === 'privacy') return 'PRIVACY';
      if (tabParam === 'cookies' || tabParam === 'cookie') return 'COOKIES';
      if (tabParam === 'data') return 'DATA';
      if (tabParam === 'rights' || tabParam === 'dpo' || tabParam === 'subject_rights') return 'SUBJECT_RIGHTS';
    }
    return 'TERMS';
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [dpoFormSent, setDpoFormSent] = useState(false);
  const [dpoMessage, setDpoMessage] = useState('');
  const [activeArticleIndex, setActiveArticleIndex] = useState<number | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const lastAutosavedRef = useRef<{ tab: PolicyTab; scrollTop: number; scrollProgress: number } | null>(null);
  const [lastAutosaveBadge, setLastAutosaveBadge] = useState<boolean>(false);

  // Bookmark state: checks manual bookmark first, falls back to autosaved position
  const [savedBookmark, setSavedBookmark] = useState<PolicyBookmark | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const storedManual = localStorage.getItem('bti_policy_bookmark');
      if (storedManual) return { ...JSON.parse(storedManual), isAutoSave: false };
      const storedAuto = localStorage.getItem('bti_policy_autosave');
      if (storedAuto) return { ...JSON.parse(storedAuto), isAutoSave: true };
    } catch (e) {
      return null;
    }
    return null;
  });
  const [bookmarkToast, setBookmarkToast] = useState<string | null>(null);

  // --- Cookies Management State ---
  const [cookieConsent, setLocalCookieConsent] = useState<CookieConsentState>(() => {
    return getCookieConsent() || {
      necessary: true,
      preferences: true,
      analytics: true,
      marketing: true,
      timestamp: new Date().toISOString(),
      version: GDPR_COOKIE_VERSION,
      source: 'accept_all'
    };
  });
  const [cookiePreferences, setCookiePreferences] = useState({
    preferences: cookieConsent.preferences,
    analytics: cookieConsent.analytics,
    marketing: cookieConsent.marketing
  });
  const [cookieSavedToast, setCookieSavedToast] = useState<string | null>(null);
  const [storageUsage, setStorageUsage] = useState<StorageUsageReport>(() => estimateStorageUsage());
  const [cookieCategoryFilter, setCookieCategoryFilter] = useState<'all' | CookieCategory>('all');
  const [cookieTableSearch, setCookieTableSearch] = useState('');

  // Update preferences state if consent changes externally
  useEffect(() => {
    const handleConsentChanged = (e: Event) => {
      const customEvent = e as CustomEvent<CookieConsentState | null>;
      if (customEvent.detail) {
        setLocalCookieConsent(customEvent.detail);
        setCookiePreferences({
          preferences: customEvent.detail.preferences,
          analytics: customEvent.detail.analytics,
          marketing: customEvent.detail.marketing
        });
      }
      setStorageUsage(estimateStorageUsage());
    };
    window.addEventListener('bti-cookie-consent-changed', handleConsentChanged);
    return () => window.removeEventListener('bti-cookie-consent-changed', handleConsentChanged);
  }, []);

  const handleSaveCookiePreferences = () => {
    soundFx.playClick();
    vibrateSuccess();
    const updated: CookieConsentState = {
      necessary: true,
      preferences: cookiePreferences.preferences,
      analytics: cookiePreferences.analytics,
      marketing: cookiePreferences.marketing,
      timestamp: new Date().toISOString(),
      version: GDPR_COOKIE_VERSION,
      source: 'customized'
    };
    setCookieConsent(updated);
    setLocalCookieConsent(updated);
    setStorageUsage(estimateStorageUsage());
    setCookieSavedToast(localLanguage !== 'vi' ? 'Preferences saved successfully!' : 'Đã lưu tùy chọn cookie thành công!');
    setTimeout(() => setCookieSavedToast(null), 3000);
  };

  const handleAcceptAllCookiesAction = () => {
    soundFx.playClick();
    vibrateSuccess();
    const all = createAcceptAllConsent();
    setCookieConsent(all);
    setLocalCookieConsent(all);
    setCookiePreferences({ preferences: true, analytics: true, marketing: true });
    setStorageUsage(estimateStorageUsage());
    setCookieSavedToast(localLanguage !== 'vi' ? 'All cookies accepted!' : 'Đã chấp nhận tất cả cookie!');
    setTimeout(() => setCookieSavedToast(null), 3000);
  };

  const handleRejectNonEssentialAction = () => {
    soundFx.playClick();
    vibrateTap();
    const min = createRejectNonEssentialConsent();
    setCookieConsent(min);
    setLocalCookieConsent(min);
    setCookiePreferences({ preferences: false, analytics: false, marketing: false });
    setStorageUsage(estimateStorageUsage());
    setCookieSavedToast(localLanguage !== 'vi' ? 'Only strictly necessary cookies kept!' : 'Đã từ chối các cookie không cần thiết!');
    setTimeout(() => setCookieSavedToast(null), 3000);
  };

  const handleResetCookieConsentAction = () => {
    soundFx.playClick();
    vibrateTap();
    resetCookieConsent();
    setStorageUsage(estimateStorageUsage());
    setCookieSavedToast(localLanguage !== 'vi' ? 'Consent state reset to defaults.' : 'Đã thiết lập lại cài đặt cookie.');
    setTimeout(() => setCookieSavedToast(null), 3000);
  };

  const filteredCookies = useMemo(() => {
    return COOKIE_INVENTORY.filter(item => {
      const matchCategory = cookieCategoryFilter === 'all' || item.category === cookieCategoryFilter;
      if (!matchCategory) return false;
      if (!cookieTableSearch.trim()) return true;
      const q = cookieTableSearch.toLowerCase().trim();
      return (
        item.name.toLowerCase().includes(q) ||
        item.provider.toLowerCase().includes(q) ||
        item.purposeVi.toLowerCase().includes(q) ||
        item.purposeEn.toLowerCase().includes(q)
      );
    });
  }, [cookieCategoryFilter, cookieTableSearch]);

  // Track window/container scroll progress and Back to Top threshold (> 400px)
  useEffect(() => {
    const handleScroll = () => {
      if (typeof window === 'undefined') return;
      
      const mainEl = document.querySelector('main');
      const scrollTop = mainEl && mainEl.scrollTop > 0 ? mainEl.scrollTop : (window.scrollY || document.documentElement.scrollTop || 0);
      const scrollHeight = mainEl && mainEl.scrollHeight > mainEl.clientHeight
        ? (mainEl.scrollHeight - mainEl.clientHeight)
        : ((document.documentElement.scrollHeight || 1) - window.innerHeight);
      
      setShowBackToTop(scrollTop > 400);

      if (scrollHeight > 0) {
        const progress = Math.min(100, Math.max(0, Math.round((scrollTop / scrollHeight) * 100)));
        setScrollProgress(progress);
      } else {
        setScrollProgress(100);
      }
    };

    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.addEventListener('scroll', handleScroll, { passive: true });
    }
    window.addEventListener('scroll', handleScroll, { passive: true });

    handleScroll();
    return () => {
      if (mainEl) {
        mainEl.removeEventListener('scroll', handleScroll);
      }
      window.removeEventListener('scroll', handleScroll);
    };
  }, [activeTab]);

  const handleScrollToTop = () => {
    soundFx.playClick();
    vibrateTap();
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.scrollTo({ top: 0, behavior: 'smooth' });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Automated 5-second scroll position autosave to LocalStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const intervalId = setInterval(() => {
      const mainEl = document.querySelector('main');
      const currentScrollTop = mainEl && mainEl.scrollTop > 0 ? mainEl.scrollTop : (window.scrollY || document.documentElement.scrollTop || 0);
      
      const scrollHeight = mainEl && mainEl.scrollHeight > mainEl.clientHeight
        ? (mainEl.scrollHeight - mainEl.clientHeight)
        : ((document.documentElement.scrollHeight || 1) - window.innerHeight);
      const currentProgress = scrollHeight > 0 
        ? Math.min(100, Math.max(0, Math.round((currentScrollTop / scrollHeight) * 100))) 
        : 100;

      // Skip autosave if user has not scrolled down yet
      if (currentScrollTop < 10 && currentProgress === 0) return;

      const last = lastAutosavedRef.current;
      if (last && last.tab === activeTab && Math.abs(last.scrollTop - currentScrollTop) < 15) {
        // Skip redundant write if scroll position hasn't changed significantly
        return;
      }

      const currentUrl = `${window.location.origin}${window.location.pathname}?view=policy&tab=${activeTab.toLowerCase()}`;
      const dateObj = new Date();
      const formattedDate = dateObj.toLocaleDateString(localLanguage === 'vi' ? 'vi-VN' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit'
      });

      const autoBookmark: PolicyBookmark = {
        tab: activeTab,
        scrollProgress: currentProgress,
        scrollTop: currentScrollTop,
        url: currentUrl,
        timestamp: Date.now(),
        formattedDate,
        isAutoSave: true
      };

      try {
        localStorage.setItem('bti_policy_autosave', JSON.stringify(autoBookmark));
        lastAutosavedRef.current = { tab: activeTab, scrollTop: currentScrollTop, scrollProgress: currentProgress };
        
        // Brief visual indicator badge in header
        setLastAutosaveBadge(true);
        setTimeout(() => setLastAutosaveBadge(false), 1800);

        // Update active prompt banner if no manual bookmark is set
        setSavedBookmark((prev) => {
          if (!prev || prev.isAutoSave) {
            return autoBookmark;
          }
          return prev;
        });
      } catch (e) {
        console.error('Failed to autosave scroll position:', e);
      }
    }, 5000);

    return () => clearInterval(intervalId);
  }, [activeTab, localLanguage]);

  // Sync tab changes to URL search param without reload
  const handleTabChange = (tab: PolicyTab) => {
    soundFx.playClick();
    vibrateTap();
    setActiveTab(tab);
    if (typeof window !== 'undefined' && window.history) {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab.toLowerCase());
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleCopyPolicyUrl = () => {
    soundFx.playClick();
    vibrateCopy();
    if (typeof window !== 'undefined') {
      const url = `${window.location.origin}${window.location.pathname}?view=policy&tab=${activeTab.toLowerCase()}`;
      navigator.clipboard?.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  // Bookmark current position and URL
  const handleSaveBookmark = () => {
    soundFx.playClick();
    vibrateSuccess();

    const mainEl = document.querySelector('main');
    const currentScrollTop = mainEl && mainEl.scrollTop > 0 ? mainEl.scrollTop : (window.scrollY || document.documentElement.scrollTop || 0);

    const currentUrl = typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?view=policy&tab=${activeTab.toLowerCase()}`
      : '';

    const dateObj = new Date();
    const formattedDate = dateObj.toLocaleDateString(localLanguage === 'vi' ? 'vi-VN' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit'
    });

    const newBookmark: PolicyBookmark = {
      tab: activeTab,
      scrollProgress,
      scrollTop: currentScrollTop,
      url: currentUrl,
      timestamp: Date.now(),
      formattedDate,
      isAutoSave: false
    };

    try {
      localStorage.setItem('bti_policy_bookmark', JSON.stringify(newBookmark));
      setSavedBookmark(newBookmark);

      if (typeof window !== 'undefined' && window.history) {
        window.history.replaceState({}, '', currentUrl);
      }

      const msg = localLanguage !== 'vi'
        ? `Saved bookmark at ${scrollProgress}% reading progress!`
        : `Đã lưu dấu trang tại vị trí ${scrollProgress}%!`;
      setBookmarkToast(msg);
      setTimeout(() => setBookmarkToast(null), 3500);
    } catch (e) {
      console.error('Failed to save policy bookmark:', e);
    }
  };

  const handleRestoreBookmark = () => {
    if (!savedBookmark) return;
    soundFx.playClick();
    vibrateTap();

    if (savedBookmark.tab && savedBookmark.tab !== activeTab) {
      setActiveTab(savedBookmark.tab);
      if (typeof window !== 'undefined' && window.history) {
        const url = new URL(window.location.href);
        url.searchParams.set('tab', savedBookmark.tab.toLowerCase());
        window.history.replaceState({}, '', url.toString());
      }
    }

    setTimeout(() => {
      if (typeof window === 'undefined') return;
      const mainEl = document.querySelector('main');

      if (savedBookmark.scrollTop > 0) {
        if (mainEl) {
          mainEl.scrollTo({ top: savedBookmark.scrollTop, behavior: 'smooth' });
        }
        window.scrollTo({ top: savedBookmark.scrollTop, behavior: 'smooth' });
      } else if (savedBookmark.scrollProgress > 0) {
        const scrollHeight = mainEl && mainEl.scrollHeight > mainEl.clientHeight
          ? (mainEl.scrollHeight - mainEl.clientHeight)
          : ((document.documentElement.scrollHeight || 1) - window.innerHeight);
        const targetY = Math.round((savedBookmark.scrollProgress / 100) * scrollHeight);
        if (mainEl) {
          mainEl.scrollTo({ top: targetY, behavior: 'smooth' });
        }
        window.scrollTo({ top: targetY, behavior: 'smooth' });
      }
    }, 100);

    const isAuto = savedBookmark.isAutoSave;
    const msg = localLanguage !== 'vi'
      ? `Resumed from ${isAuto ? 'auto-saved' : 'saved'} position (${savedBookmark.scrollProgress}%)`
      : `Đã quay lại vị trí ${isAuto ? 'tự động lưu' : 'dấu trang'} (${savedBookmark.scrollProgress}%)`;
    setBookmarkToast(msg);
    setTimeout(() => setBookmarkToast(null), 3000);
  };

  const handleClearBookmark = () => {
    soundFx.playClick();
    vibrateTap();
    try {
      localStorage.removeItem('bti_policy_bookmark');
      localStorage.removeItem('bti_policy_autosave');
      lastAutosavedRef.current = null;
      setSavedBookmark(null);
      const msg = localLanguage !== 'vi' ? 'Bookmark cleared' : 'Đã xóa vị trí lưu';
      setBookmarkToast(msg);
      setTimeout(() => setBookmarkToast(null), 2500);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCopyArticleLink = (artId: string, artTitle: string) => {
    soundFx.playClick();
    vibrateCopy();
    if (typeof window !== 'undefined') {
      const url = `${window.location.origin}${window.location.pathname}?view=policy&tab=${activeTab.toLowerCase()}#${artId}`;
      navigator.clipboard?.writeText(url);
      const msg = localLanguage !== 'vi' ? `Copied link to ${artTitle}` : `Đã chép link: ${artTitle}`;
      setBookmarkToast(msg);
      setTimeout(() => setBookmarkToast(null), 2500);
    }
  };

  const handlePrint = () => {
    soundFx.playClick();
    vibrateTap();
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const returnLabel = useMemo(() => {
    if (asModal) {
      return localLanguage !== 'vi' ? 'Close Dialog' : 'Đóng Cửa Sổ';
    }
    if (previousViewName) {
      return localLanguage !== 'vi' ? `Back to ${previousViewName}` : `Quay Lại ${previousViewName}`;
    }
    return localLanguage !== 'vi' ? 'Back' : 'Quay Lại';
  }, [asModal, previousViewName, localLanguage]);

  interface ArticleClause {
    id: string;
    num: number;
    title: string;
    intro: string;
    items: Array<{
      label?: string;
      text: string;
    }>;
    note?: string;
  }

  const currentPolicyDoc: PolicyDocument | null = useMemo(() => {
    if (activeTab === 'TERMS' || activeTab === 'TERMS_AI') return TERMS_OF_SERVICE_DATA;
    if (activeTab === 'PRIVACY') return PRIVACY_POLICY_DATA;
    if (activeTab === 'DATA') return DATA_POLICY_DATA;
    return null;
  }, [activeTab]);

  // Articles data dynamically mapped from policyData.ts
  const articles: ArticleClause[] = useMemo(() => {
    if (!currentPolicyDoc) return [];

    return currentPolicyDoc.sections.map((sec, idx) => {
      const intro = sec.content[0] || '';
      const items = sec.content.slice(1).map(txt => {
        const colonIdx = txt.indexOf(':');
        if (colonIdx > 0 && colonIdx < 50 && !txt.startsWith('•')) {
          return {
            label: txt.substring(0, colonIdx).trim(),
            text: txt.substring(colonIdx + 1).trim()
          };
        }
        return { text: txt };
      });

      return {
        id: sec.id,
        num: idx + 1,
        title: sec.title.replace(/^[0-9.]+\s*/, ''),
        intro,
        items: items.length > 0 ? items : [{ text: intro }],
        note: `Căn cứ ${currentPolicyDoc.nameVi} - Beyond The Internet 2027`
      };
    });
  }, [currentPolicyDoc]);

  const filteredArticles = useMemo(() => {
    if (!searchQuery.trim()) return articles;
    const q = searchQuery.toLowerCase().trim();
    return articles.filter(a => 
      a.title.toLowerCase().includes(q) || 
      a.intro.toLowerCase().includes(q) ||
      a.items.some(it => it.text.toLowerCase().includes(q) || (it.label && it.label.toLowerCase().includes(q))) ||
      (a.note && a.note.toLowerCase().includes(q)) ||
      `điều ${a.num}`.includes(q)
    );
  }, [articles, searchQuery]);

  // Estimated reading time based on active tab content (assuming average reading speed of 200 wpm)
  const readingTimeEstimate = useMemo(() => {
    let wordCount = 0;
    if (activeTab === 'PRIVACY') {
      wordCount = articles.reduce((acc, art) => {
        const itemsWords = art.items.reduce((sum, item) => sum + (item.label ? item.label.split(/\s+/).length : 0) + item.text.split(/\s+/).length, 0);
        return acc + art.title.split(/\s+/).length + art.intro.split(/\s+/).length + itemsWords + (art.note ? art.note.split(/\s+/).length : 0);
      }, 0);
    } else if (activeTab === 'COOKIES') {
      wordCount = 500;
    } else if (activeTab === 'TERMS_AI') {
      wordCount = 650; // Estimated words for Terms & AI tab
    } else {
      wordCount = 450; // Estimated words for Subject Rights tab
    }
    const minutes = Math.max(1, Math.ceil(wordCount / 200));
    return {
      minutes,
      labelVi: `~${minutes} phút đọc`,
      labelEn: `~${minutes} min read`
    };
  }, [activeTab, articles]);

  return (
    <div className={`w-full bg-[#0D0420] text-[#F5EFF9] flex flex-col font-sans select-text ${asModal ? 'max-h-[85vh] overflow-y-auto custom-scrollbar' : 'h-max grow min-h-full'}`}>
      
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-40 bg-[#160832] border-b border-white/10 px-4 sm:px-6 py-3 print:hidden">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          
          {/* Back button with explicit previous view label */}
          <button
            type="button"
            id="policy-page-header-back-btn"
            onClick={() => {
              soundFx.playClick();
              vibrateTap();
              onBack();
            }}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-[#100526] hover:bg-white/10 text-white font-mono text-xs font-bold transition border border-white/15 cursor-pointer group"
            title={localLanguage !== 'vi' ? 'Return to previous view' : 'Quay lại giao diện đang xem trước đó'}
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span className="truncate max-w-[200px] sm:max-w-none">{returnLabel}</span>
          </button>

          {/* Center Brand Logo & Reading Time Badge */}
          <div className="flex items-center gap-2.5">
            <BrandLogo variant="square" size="xs" />
            <span 
              id="policy-reading-time-header-badge"
              className="px-2 py-0.5 rounded-[2px] bg-[#100526] border border-sky-400/35 text-sky-300 font-mono text-[10px] font-semibold hidden md:flex items-center gap-1 tabular-nums"
              title={localLanguage !== 'vi' ? 'Estimated time to read this section' : 'Thời gian ước tính để đọc hết mục này'}
            >
              <Clock className="w-2.5 h-2.5 text-sky-400" />
              <span>{localLanguage !== 'vi' ? readingTimeEstimate.labelEn : readingTimeEstimate.labelVi}</span>
            </span>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            
            {/* Bookmark for later button */}
            <button
              type="button"
              id="policy-bookmark-for-later-btn"
              onClick={handleSaveBookmark}
              className={`min-h-[38px] p-1.5 sm:px-2.5 sm:py-1.5 rounded-[2px] font-mono text-xs flex items-center gap-1.5 border transition cursor-pointer ${
                savedBookmark && savedBookmark.scrollProgress === scrollProgress && savedBookmark.tab === activeTab
                  ? 'bg-amber-950/60 text-amber-200 border-amber-400/45 font-bold'
                  : 'bg-[#100526] hover:bg-white/10 text-white/85 hover:text-white border-white/15'
              }`}
              title={localLanguage !== 'vi' ? 'Save reading position and URL to local storage for later' : 'Lưu vị trí đọc và đường dẫn vào bộ nhớ máy để đọc tiếp sau'}
            >
              {savedBookmark && savedBookmark.scrollProgress === scrollProgress && savedBookmark.tab === activeTab ? (
                <BookmarkCheck className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Bookmark className="w-3.5 h-3.5 text-amber-300" />
              )}
              <span className="hidden sm:inline">
                {localLanguage !== 'vi' ? 'Bookmark' : 'Lưu Dấu Trang'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleCopyPolicyUrl}
              className="min-h-[38px] p-1.5 sm:px-2.5 sm:py-1.5 rounded-[2px] bg-[#100526] hover:bg-white/10 text-white/85 hover:text-white font-mono text-xs flex items-center gap-1 border border-white/15 cursor-pointer transition"
              title="Sao chép link chính sách"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden md:inline">{copiedLink ? (localLanguage !== 'vi' ? 'Copied' : 'Đã Chép') : (localLanguage !== 'vi' ? 'Share Link' : 'Chia Sẻ Link')}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[38px] p-1.5 sm:px-2.5 sm:py-1.5 rounded-[2px] bg-[#100526] hover:bg-white/10 text-white/85 hover:text-white font-mono text-xs flex items-center gap-1 border border-white/15 cursor-pointer transition"
              title="In hoặc xuất PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{localLanguage !== 'vi' ? 'Print / PDF' : 'In / Lưu PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                toggleLanguage();
              }}
              className="min-h-[38px] px-2.5 py-1.5 rounded-[2px] bg-[#100526] hover:bg-white/10 text-[#F7CAC9] border border-[#F7CAC9]/35 font-mono text-xs font-bold uppercase cursor-pointer transition"
            >
              {localLanguage.toUpperCase()}
            </button>
          </div>

        </div>

        {/* Legal Reading Scroll Progress Bar */}
        <div className="mt-2.5 pt-1.5 border-t border-white/10 flex items-center justify-between gap-3 text-[10px] font-mono">
          <div className="flex items-center gap-1.5 text-white/75">
            <BookOpen className="w-3.5 h-3.5 text-[#F7CAC9] shrink-0" />
            <span className="hidden sm:inline">
              {localLanguage !== 'vi' ? 'Legal Reading Progress:' : 'Tiến độ đọc văn bản pháp lý:'}
            </span>
            <span className="sm:hidden">
              {localLanguage !== 'vi' ? 'Progress:' : 'Tiến độ:'}
            </span>
            <strong className={`font-bold tabular-nums ${scrollProgress >= 100 ? 'text-emerald-400' : 'text-[#F7CAC9]'}`}>
              {scrollProgress}% {scrollProgress >= 100 && (localLanguage !== 'vi' ? '✓ Read Complete' : '✓ Đã đọc xong')}
            </strong>
            {lastAutosaveBadge && (
              <span className="text-[10px] text-amber-300 font-mono flex items-center gap-1 ml-1.5">
                <span className="w-1.5 h-1.5 rounded-[2px] bg-amber-400" />
                <span>{localLanguage !== 'vi' ? 'Auto-saved' : 'Tự động lưu'}</span>
              </span>
            )}
          </div>

          <div className="flex-1 max-w-[200px] sm:max-w-xs h-1.5 bg-[#100526] border border-white/10 rounded-[2px] overflow-hidden">
            <div 
              className={`h-full transition-all duration-150 ${
                scrollProgress >= 100 
                  ? 'bg-emerald-400' 
                  : 'bg-[#F7CAC9]'
              }`}
              style={{ width: `${scrollProgress}%` }}
            />
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        
        {/* Saved Bookmark / Auto-saved Prompt Bar if saved position exists */}
        {savedBookmark && (
          <div className="p-3 sm:p-3.5 rounded-[2px] bg-[#160832] border border-amber-500/45 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200 font-mono print:hidden animate-fadeIn">
            <div className="flex items-center gap-2.5 overflow-hidden min-w-[240px] flex-1">
              <div className="w-7 h-7 rounded-[2px] bg-amber-950/60 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                <BookmarkCheck className="w-4 h-4" />
              </div>
              <div className="truncate">
                <div className="flex items-center gap-1.5 font-bold text-white">
                  <span>
                    {savedBookmark.isAutoSave 
                      ? (localLanguage !== 'vi' ? 'Auto-Saved Reading Position (5s)' : 'Vị Trí Tự Động Lưu (5s)') 
                      : (localLanguage !== 'vi' ? 'Saved Reading Bookmark' : 'Dấu Trang Đã Lưu')}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-[2px] bg-amber-950/60 border border-amber-400/35 text-amber-200 text-[10px] tabular-nums">
                    {savedBookmark.scrollProgress}%
                  </span>
                </div>
                <p className="text-[11px] text-amber-200/80 truncate">
                  {savedBookmark.tab === 'TERMS' || savedBookmark.tab === 'TERMS_AI' ? (localLanguage !== 'vi' ? '1. Terms of Service' : 'Mục 1. Điều khoản sử dụng') :
                   savedBookmark.tab === 'PRIVACY' ? (localLanguage !== 'vi' ? '2. Privacy Policy' : 'Mục 2. Chính sách bảo mật') :
                   savedBookmark.tab === 'COOKIES' ? (localLanguage !== 'vi' ? '3. Cookie Management' : 'Mục 3. Quản lý Cookies & Bộ nhớ') :
                   savedBookmark.tab === 'DATA' ? (localLanguage !== 'vi' ? '4. Data Policy' : 'Mục 4. Chính sách dữ liệu') :
                   (localLanguage !== 'vi' ? '5. Subject Rights' : 'Mục 5. Quyền chủ thể')}
                  <span className="hidden sm:inline"> • {savedBookmark.formattedDate}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                id="policy-restore-bookmark-btn"
                onClick={handleRestoreBookmark}
                className="min-h-[38px] px-3 py-1.5 rounded-[2px] bg-[#F7CAC9] hover:bg-[#FDE2E1] text-[#190839] font-black text-xs font-mono uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5"
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{localLanguage !== 'vi' ? 'Resume Reading' : 'Đọc Tiếp Từ Đây'}</span>
              </button>

              <button
                type="button"
                onClick={handleClearBookmark}
                className="min-w-[38px] min-h-[38px] p-1.5 rounded-[2px] bg-[#100526] hover:bg-rose-950/60 hover:text-rose-300 text-amber-300/75 transition cursor-pointer border border-white/10 hover:border-rose-400/35 flex items-center justify-center"
                title={localLanguage !== 'vi' ? 'Clear saved bookmark' : 'Xóa dấu trang'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Banner Section */}
        <div className="p-5 sm:p-6 rounded-[2px] bg-[#160832] border border-white/15">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2 text-left">
              {/* Zero-Pill Unboxed Metadata with Typographic Separators */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-white/80">
                <span className="flex items-center gap-1.5 text-emerald-300 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{PDPD_LAW_REFERENCE}</span>
                </span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className="flex items-center gap-1 text-sky-300 tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-sky-400" />
                  <span>{localLanguage !== 'vi' ? readingTimeEstimate.labelEn : readingTimeEstimate.labelVi}</span>
                </span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className="text-[#F7CAC9]">
                  {localLanguage !== 'vi' ? `Version ${PDPD_CONSENT_VERSION}` : `Phiên bản ${PDPD_CONSENT_VERSION}`}
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-black text-white tracking-wide uppercase font-mono">
                {localLanguage !== 'vi' ? 'Legal Framework & Privacy Policy' : 'Quy Chế Pháp Lý & Chính Sách Bảo Mật'}
              </h2>
              <p className="text-xs sm:text-sm text-[#F7CAC9]/90 max-w-2xl font-sans leading-relaxed">
                {localLanguage !== 'vi'
                  ? 'Official transparency statement of the Beyond The Internet 2027 Academic Competition regarding personal data protection, anti-cheat regulations, and ethical AI utilization.'
                  : 'Văn bản công khai chính thức của Cuộc thi Học thuật Beyond The Internet 2027 về bảo vệ dữ liệu cá nhân, quy chế thi đấu liêm chính và nguyên tắc sử dụng Trí tuệ Nhân tạo có trách nhiệm.'}
              </p>
            </div>

            <div className="shrink-0 text-left sm:text-right font-mono text-xs text-white/65 space-y-1">
              <div>Hiệu lực: <strong className="text-white">Mùa giải 2027</strong></div>
              <div className="text-[10px] text-emerald-400 font-semibold">Trạng thái: Đang áp dụng chính thức</div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs (5 Comprehensive Tabs) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5 p-1 bg-[#100526] border border-white/10 rounded-[2px] font-mono text-xs font-bold select-none print:hidden">
          <button
            type="button"
            id="tab-terms-btn"
            onClick={() => handleTabChange('TERMS')}
            className={`min-h-[42px] py-2 px-2 rounded-[2px] transition flex items-center justify-center gap-1.5 cursor-pointer text-center ${
              activeTab === 'TERMS' || activeTab === 'TERMS_AI'
                ? 'bg-[#F7CAC9] text-[#190839] font-black' 
                : 'text-white/75 hover:text-white hover:bg-white/5'
            }`}
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">1. {localLanguage !== 'vi' ? 'Terms' : 'Điều Khoản'}</span>
          </button>

          <button
            type="button"
            id="tab-privacy-btn"
            onClick={() => handleTabChange('PRIVACY')}
            className={`min-h-[42px] py-2 px-2 rounded-[2px] transition flex items-center justify-center gap-1.5 cursor-pointer text-center ${
              activeTab === 'PRIVACY' 
                ? 'bg-[#F7CAC9] text-[#190839] font-black' 
                : 'text-white/75 hover:text-white hover:bg-white/5'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">2. {localLanguage !== 'vi' ? 'Privacy' : 'Bảo Mật'}</span>
          </button>

          <button
            type="button"
            id="tab-cookies-btn"
            onClick={() => handleTabChange('COOKIES')}
            className={`min-h-[42px] py-2 px-2 rounded-[2px] transition flex items-center justify-center gap-1.5 cursor-pointer text-center ${
              activeTab === 'COOKIES' 
                ? 'bg-[#F7CAC9] text-[#190839] font-black' 
                : 'text-white/75 hover:text-white hover:bg-white/5'
            }`}
          >
            <Cookie className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">3. {localLanguage !== 'vi' ? 'Cookies' : 'Cookies & Bộ Nhớ'}</span>
          </button>

          <button
            type="button"
            id="tab-data-btn"
            onClick={() => handleTabChange('DATA')}
            className={`min-h-[42px] py-2 px-2 rounded-[2px] transition flex items-center justify-center gap-1.5 cursor-pointer text-center ${
              activeTab === 'DATA' 
                ? 'bg-[#F7CAC9] text-[#190839] font-black' 
                : 'text-white/75 hover:text-white hover:bg-white/5'
            }`}
          >
            <Scale className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">4. {localLanguage !== 'vi' ? 'Data Policy' : 'Chính Sách Dữ Liệu'}</span>
          </button>

          <button
            type="button"
            id="tab-subject-rights-btn"
            onClick={() => handleTabChange('SUBJECT_RIGHTS')}
            className={`min-h-[42px] py-2 px-2 rounded-[2px] transition flex items-center justify-center gap-1.5 cursor-pointer text-center ${
              activeTab === 'SUBJECT_RIGHTS' 
                ? 'bg-[#F7CAC9] text-[#190839] font-black' 
                : 'text-white/75 hover:text-white hover:bg-white/5'
            }`}
          >
            <Award className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">5. {localLanguage !== 'vi' ? 'Rights' : 'Quyền Chủ Thể'}</span>
          </button>
        </div>

        {/* Content Tabs 1, 2, 4: TERMS, PRIVACY, DATA */}
        {(activeTab === 'TERMS' || activeTab === 'PRIVACY' || activeTab === 'DATA' || activeTab === 'TERMS_AI') && (
          <div className="space-y-6 text-left leading-relaxed animate-fadeIn">
            
            {/* Quick in-page Search & Jump Filter */}
            <div className="p-3 sm:p-4 rounded-[2px] bg-[#160832] border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 print:hidden">
              <div className="relative w-full sm:w-80">
                <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={localLanguage !== 'vi' ? 'Search legal articles...' : 'Tìm kiếm điều khoản trong mục này...'}
                  className="w-full min-h-[38px] pl-8 pr-7 py-1.5 bg-[#100526] border border-white/15 focus:border-[#F7CAC9] rounded-[2px] text-xs text-white placeholder:text-white/35 font-mono outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-white/40 hover:text-white p-0.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {searchQuery && (
                <span className="text-[11px] font-mono text-[#F7CAC9] font-semibold shrink-0 tabular-nums">
                  {localLanguage !== 'vi' ? `Found ${filteredArticles.length} matching clause(s)` : `Tìm thấy ${filteredArticles.length} điều khoản`}
                </span>
              )}

              {/* Table of Contents jump badges */}
              <div className="flex items-center gap-1 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 custom-scrollbar text-[10px] font-mono">
                <span className="text-white/45 shrink-0 mr-1 flex items-center gap-0.5">
                  <Filter className="w-3 h-3" />
                  <span>Xem nhanh:</span>
                </span>
                {articles.map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => {
                      const el = document.getElementById(art.id);
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      setActiveArticleIndex(art.num);
                      setTimeout(() => setActiveArticleIndex(null), 2000);
                    }}
                    className="min-h-[28px] px-2 py-0.5 rounded-[2px] bg-[#100526] hover:bg-white/10 border border-white/10 text-white/75 hover:text-[#F7CAC9] transition cursor-pointer shrink-0 tabular-nums"
                  >
                    Đ.{art.num}
                  </button>
                ))}
              </div>
            </div>

            {/* Document Introduction Box */}
            <div className="p-4 rounded-[2px] bg-[#160832] border border-sky-500/35 text-sky-200 text-xs flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-bold text-white mb-0.5 uppercase font-mono">
                  {currentPolicyDoc?.nameVi} • Beyond The Internet 2027
                </strong>
                {currentPolicyDoc?.shortDescriptionVi} Áp dụng chính thức theo quy định của Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15, Nghị định 356/2025/NĐ-CP và Luật An ninh mạng 116/2025/QH15.
              </div>
            </div>

            {/* Rendered Articles (Filtered or All) */}
            <div className="space-y-4">
              {filteredArticles.length === 0 ? (
                <div className="p-6 text-center text-white/55 bg-[#160832] border border-white/10 rounded-[2px] font-mono text-xs">
                  Không tìm thấy điều khoản nào khớp với từ khóa "{searchQuery}".
                </div>
              ) : (
                filteredArticles.map((art) => (
                  <section 
                    key={art.id} 
                    id={art.id}
                    className={`p-4 sm:p-5 rounded-[2px] border transition ${
                      activeArticleIndex === art.num 
                        ? 'bg-[#160832] border-[#F7CAC9]' 
                        : 'bg-[#160832] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h3 className="text-sm sm:text-base font-bold text-[#F7CAC9] flex items-center gap-2 font-mono">
                        <span className="px-2 py-0.5 rounded-[2px] bg-[#100526] border border-[#F7CAC9]/30 text-[#F7CAC9] text-xs font-black tabular-nums shrink-0">
                          Điều {art.num}
                        </span>
                        <span>{art.title}</span>
                      </h3>

                      <button
                        type="button"
                        onClick={() => handleCopyArticleLink(art.id, art.title)}
                        className="min-h-[32px] p-1 px-2.5 rounded-[2px] bg-[#100526] hover:bg-white/10 text-white/70 hover:text-[#F7CAC9] transition cursor-pointer text-[11px] font-mono flex items-center gap-1 shrink-0 border border-white/15"
                        title={localLanguage !== 'vi' ? 'Copy link to this clause' : 'Sao chép đường dẫn trực tiếp điều khoản này'}
                      >
                        <Copy className="w-3 h-3" />
                        <span className="hidden sm:inline">{localLanguage !== 'vi' ? 'Copy Link' : 'Sao Chép Link'}</span>
                      </button>
                    </div>

                    {/* Introductory lead paragraph */}
                    <p className="text-xs sm:text-sm text-white/90 pl-2 sm:pl-7 leading-relaxed font-sans mb-3 font-medium">
                      {art.intro}
                    </p>

                    {/* Bulleted list of clauses */}
                    <ul className="pl-2 sm:pl-7 space-y-2 text-xs sm:text-sm text-white/80 list-none">
                      {art.items.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                          <span className="text-[#F7CAC9] font-bold select-none shrink-0 mt-0.5">•</span>
                          <span className="flex-1">
                            {item.label && (
                              <strong className="text-sky-200 font-semibold mr-1.5 font-mono">
                                {item.label}:
                              </strong>
                            )}
                            <span className="text-white/85">{item.text}</span>
                          </span>
                        </li>
                      ))}
                    </ul>

                    {/* Statutory reference footer note */}
                    {art.note && (
                      <div className="mt-3.5 pl-2 sm:pl-7 pt-2.5 border-t border-white/10 text-[11px] font-mono text-[#F7CAC9]/80 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{art.note}</span>
                      </div>
                    )}

                    {/* Interactive European GDPR Cookie Settings trigger for Article 5 */}
                    {art.id === 'data-sec-5' && (
                      <div className="mt-4 sm:ml-7 p-3.5 rounded-[2px] bg-[#100526] border border-blue-500/40 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-base" aria-hidden="true">🇪🇺</span>
                            <span className="font-bold text-white font-mono text-xs">
                              {localLanguage !== 'vi' ? 'EU GDPR & ePrivacy Compliance Dashboard' : 'Trung Tâm Tùy Chọn Cookie Theo Chuẩn Châu Âu (GDPR)'}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-blue-300 bg-[#160832] px-2 py-0.5 rounded-[2px] border border-blue-500/35 w-fit">
                            Directive 2002/58/EC & GDPR Art. 7
                          </span>
                        </div>
                        <p className="text-[11px] text-white/80 leading-relaxed font-sans">
                          {localLanguage !== 'vi'
                            ? 'You have the right to withdraw or modify your cookie consent at any time without affecting contest participation.'
                            : 'Bạn có quyền rút lại hoặc điều chỉnh danh mục cookie & lưu trữ cục bộ bất cứ lúc nào mà không làm ảnh hưởng đến tính công bằng của trận đấu.'}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playClick();
                              vibrateTap();
                              handleTabChange('COOKIES');
                            }}
                            className="min-h-[38px] px-3.5 py-1.5 rounded-[2px] bg-[#F7CAC9] hover:bg-[#FDE2E1] text-[#190839] font-mono text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
                          >
                            <Cookie className="w-3.5 h-3.5" />
                            <span>{localLanguage !== 'vi' ? 'Open Cookie & Storage Settings' : 'Mở Cài Đặt Cookie & Bộ Nhớ'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                ))
              )}
            </div>

            {/* AI Transparency & Anti-cheat special addendum for Terms tab */}
            {(activeTab === 'TERMS' || activeTab === 'TERMS_AI') && (
              <div className="pt-4 space-y-4">
                <div className="p-4 rounded-[2px] bg-[#160832] border border-purple-500/35 text-purple-200 text-xs flex items-start gap-3">
                  <Bot className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block font-bold text-white mb-0.5 uppercase font-mono">
                      Phụ lục: Minh Bạch Hệ Thống Hỗ Trợ Tự Động & Chuẩn Mực Đấu Trường (Điều 11 Luật 134/2025/QH15)
                    </strong>
                    Hệ thống Cố vấn Học thuật BTI 2027 được vận hành nhằm mục đích tra cứu thể lệ và giải thích kiến thức sau giờ thi đấu, hoàn toàn độc lập với Hội đồng Giám khảo. Hệ thống không can thiệp vào quá trình tính điểm, bảng xếp hạng hay dữ liệu khảo thí thời gian thực.
                  </div>
                </div>
              </div>
            )}

          </div>
        )}

        {/* Tab 3: Cookies & Local Storage Management Center (GDPR / ePrivacy) */}
        {activeTab === 'COOKIES' && (
          <div className="space-y-6 text-left leading-relaxed animate-fadeIn">
            
            {/* Header & Compliance Overview */}
            <div className="p-5 sm:p-6 rounded-[2px] bg-[#160832] border border-white/15 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-white/80">
                    <span className="flex items-center gap-1.5 text-amber-300 font-semibold">
                      <Cookie className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>{localLanguage !== 'vi' ? 'GDPR (EU) 2016/679 & ePrivacy 2002/58/EC' : 'Chuẩn GDPR (EU) 2016/679 & Chỉ thị ePrivacy'}</span>
                    </span>
                    <span aria-hidden="true" className="text-white/30">·</span>
                    <span className="text-sky-300">
                      {localLanguage !== 'vi' ? 'PDPD Decree 356/2025/ND-CP' : 'Nghị định 356/2025/NĐ-CP Điều 5'}
                    </span>
                    <span aria-hidden="true" className="text-white/30">·</span>
                    <span className="text-[#F7CAC9] font-mono">
                      v{GDPR_COOKIE_VERSION}
                    </span>
                  </div>

                  <h3 className="text-lg sm:text-xl font-black text-white font-mono uppercase tracking-wide flex items-center gap-2">
                    <span>{localLanguage !== 'vi' ? 'Cookie & Storage Management Center' : 'Trung Tâm Quản Lý Cookie & Bộ Nhớ Cục Bộ'}</span>
                  </h3>

                  <p className="text-xs sm:text-sm text-white/85 font-sans leading-relaxed max-w-3xl">
                    {localLanguage !== 'vi'
                      ? 'Beyond The Internet 2027 is committed to strict privacy standards. We only mandate storage keys essential for competition integrity, synchronized NTP timers, and participant authentication. You have full control over non-essential preference and telemetry cookies.'
                      : 'Đấu trường BTI 2027 tôn trọng tuyệt đối quyền kiểm soát dữ liệu của thí sinh và khán giả. Hệ thống chỉ bắt buộc lưu các khóa kỹ thuật phục vụ định danh thi đấu, đồng bộ NTP mili-giây và ghi nhận bảo mật. Bạn hoàn toàn có thể tự do bật/tắt các danh mục tùy chọn bên dưới.'}
                  </p>
                </div>

                {/* Storage Telemetry Meter */}
                <div className="p-3 sm:p-3.5 rounded-[2px] bg-[#100526] border border-white/10 font-mono text-xs space-y-2 shrink-0 sm:min-w-[240px]">
                  <div className="flex items-center justify-between text-white/60 text-[11px] pb-1.5 border-b border-white/10">
                    <span className="flex items-center gap-1.5 font-bold text-white">
                      <Database className="w-3.5 h-3.5 text-sky-400" />
                      <span>{localLanguage !== 'vi' ? 'Client Storage Audit' : 'Kiểm Toán Bộ Nhớ Máy Khách'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleResetCookieConsentAction}
                      className="text-amber-300 hover:text-amber-200 text-[10px] flex items-center gap-1 cursor-pointer transition"
                      title={localLanguage !== 'vi' ? 'Reset consent' : 'Đặt lại đồng thuận'}
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  </div>

                  <div className="space-y-1 text-[11px]">
                    <div className="flex items-center justify-between text-white/75">
                      <span>LocalStorage:</span>
                      <strong className="text-white tabular-nums">{storageUsage.localStorageKeys} keys ({Math.round(storageUsage.localStorageBytes / 1024 * 10) / 10} KB)</strong>
                    </div>
                    <div className="flex items-center justify-between text-white/75">
                      <span>SessionStorage:</span>
                      <strong className="text-white tabular-nums">{storageUsage.sessionStorageKeys} keys ({Math.round(storageUsage.sessionStorageBytes / 1024 * 10) / 10} KB)</strong>
                    </div>
                    <div className="flex items-center justify-between text-white/75 pt-1 border-t border-white/10">
                      <span>{localLanguage !== 'vi' ? 'Total Footprint:' : 'Tổng Dung Lượng:'}</span>
                      <strong className="text-[#F7CAC9] tabular-nums">{storageUsage.totalKB} KB</strong>
                    </div>
                  </div>

                  <div className="pt-1.5 border-t border-white/10 flex items-center justify-between text-[10px]">
                    <span className="text-white/50">{localLanguage !== 'vi' ? 'Current State:' : 'Trạng thái:'}</span>
                    <span className="px-1.5 py-0.5 rounded-[2px] bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 font-bold uppercase">
                      {cookieConsent.source === 'accept_all' 
                        ? (localLanguage !== 'vi' ? 'Accept All' : 'Đồng Ý Tất Cả')
                        : cookieConsent.source === 'reject_non_essential'
                        ? (localLanguage !== 'vi' ? 'Essential Only' : 'Chỉ Thiết Yếu')
                        : (localLanguage !== 'vi' ? 'Customized' : 'Đã Tùy Chỉnh')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Toast confirmation */}
              {cookieSavedToast && (
                <div className="p-3 rounded-[2px] bg-emerald-950/70 border border-emerald-500/50 text-emerald-300 font-mono text-xs flex items-center gap-2 animate-fadeIn">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>{cookieSavedToast}</span>
                </div>
              )}
            </div>

            {/* Category Control Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              {/* Category 1: Strictly Necessary */}
              <div className="p-4 sm:p-5 rounded-[2px] bg-[#160832] border border-emerald-500/35 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-emerald-300 font-mono font-bold text-sm">
                      <Lock className="w-4 h-4 text-emerald-400" />
                      <span>1. {localLanguage !== 'vi' ? 'Strictly Necessary' : 'Cookies Thiết Yếu'}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-[2px] bg-emerald-950/80 border border-emerald-400/40 text-emerald-300 text-[10px] font-mono font-bold uppercase">
                      {localLanguage !== 'vi' ? 'Mandatory (Always Active)' : 'Bắt Buộc (Luôn Bật)'}
                    </span>
                  </div>
                  <p className="text-xs text-white/80 font-sans leading-relaxed">
                    {localLanguage !== 'vi'
                      ? 'Essential for security, participant 12-digit UID persistence, PDPD law audit logs, and NTP millisecond clock drift offset. Cannot be disabled.'
                      : 'Bắt buộc để duy trì phiên thi đấu, định danh thí sinh (UID 12 chữ số), bằng chứng đồng thuận pháp lý PDPD và đồng bộ thời gian NTP mili-giây. Không thể vô hiệu hóa.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs font-mono text-white/60">
                  <span>{COOKIE_INVENTORY.filter(c => c.category === 'necessary').length} {localLanguage !== 'vi' ? 'items active' : 'khóa đang hoạt động'}</span>
                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>{localLanguage !== 'vi' ? 'Locked On' : 'Đã Khóa'}</span>
                  </span>
                </div>
              </div>

              {/* Category 2: Preferences */}
              <div className="p-4 sm:p-5 rounded-[2px] bg-[#160832] border border-white/15 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sky-300 font-mono font-bold text-sm">
                      <SlidersHorizontal className="w-4 h-4 text-sky-400" />
                      <span>2. {localLanguage !== 'vi' ? 'Preferences & Audio' : 'Tùy Chọn & Cá Nhân Hóa'}</span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cookiePreferences.preferences}
                        onChange={(e) => setCookiePreferences(prev => ({ ...prev, preferences: e.target.checked }))}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-[#100526] border border-white/20 peer-focus:outline-none rounded-[2px] peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-white after:border after:rounded-[2px] after:h-4 after:w-4 after:transition-all peer-checked:bg-sky-500 peer-checked:border-sky-400"></div>
                    </label>
                  </div>
                  <p className="text-xs text-white/80 font-sans leading-relaxed">
                    {localLanguage !== 'vi'
                      ? 'Remembers your sound FX, arena ambient music, custom QR color palette, language (VI/EN), and battery saver shader mode.'
                      : 'Ghi nhớ cài đặt âm thanh sound FX, nhạc nền đấu trường, bảng màu QR cá nhân, ngôn ngữ hiển thị (VI/EN) và chế độ tiết kiệm pin.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs font-mono text-white/60">
                  <span>{COOKIE_INVENTORY.filter(c => c.category === 'preferences').length} {localLanguage !== 'vi' ? 'items' : 'khóa cấu hình'}</span>
                  <span className={`font-bold ${cookiePreferences.preferences ? 'text-sky-400' : 'text-white/40'}`}>
                    {cookiePreferences.preferences ? (localLanguage !== 'vi' ? 'Enabled' : 'Đang Bật') : (localLanguage !== 'vi' ? 'Disabled' : 'Đã Tắt')}
                  </span>
                </div>
              </div>

              {/* Category 3: Analytics */}
              <div className="p-4 sm:p-5 rounded-[2px] bg-[#160832] border border-white/15 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-purple-300 font-mono font-bold text-sm">
                      <Sparkles className="w-4 h-4 text-purple-400" />
                      <span>3. {localLanguage !== 'vi' ? 'Analytics & Telemetry' : 'Thống Kê & Hiệu Năng'}</span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cookiePreferences.analytics}
                        onChange={(e) => setCookiePreferences(prev => ({ ...prev, analytics: e.target.checked }))}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-[#100526] border border-white/20 peer-focus:outline-none rounded-[2px] peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-white after:border after:rounded-[2px] after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-500 peer-checked:border-purple-400"></div>
                    </label>
                  </div>
                  <p className="text-xs text-white/80 font-sans leading-relaxed">
                    {localLanguage !== 'vi'
                      ? 'Measures network latency (ping) to Firestore and WebSocket packet jitter to optimize live countdown timing.'
                      : 'Đo lường độ trễ mạng (ping ms) tới máy chủ Firebase Firestore và biến động jitter WebSocket nhằm tối ưu thuật toán Time Estimator.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs font-mono text-white/60">
                  <span>{COOKIE_INVENTORY.filter(c => c.category === 'analytics').length} {localLanguage !== 'vi' ? 'telemetry items' : 'khóa đo lường'}</span>
                  <span className={`font-bold ${cookiePreferences.analytics ? 'text-purple-400' : 'text-white/40'}`}>
                    {cookiePreferences.analytics ? (localLanguage !== 'vi' ? 'Enabled' : 'Đang Bật') : (localLanguage !== 'vi' ? 'Disabled' : 'Đã Tắt')}
                  </span>
                </div>
              </div>

              {/* Category 4: Marketing */}
              <div className="p-4 sm:p-5 rounded-[2px] bg-[#160832] border border-white/15 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-amber-300 font-mono font-bold text-sm">
                      <Share2 className="w-4 h-4 text-amber-400" />
                      <span>4. {localLanguage !== 'vi' ? 'Media & Campaigns' : 'Tiếp Thị & Truyền Thông'}</span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cookiePreferences.marketing}
                        onChange={(e) => setCookiePreferences(prev => ({ ...prev, marketing: e.target.checked }))}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-[#100526] border border-white/20 peer-focus:outline-none rounded-[2px] peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-white after:border after:rounded-[2px] after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-500 peer-checked:border-amber-400"></div>
                    </label>
                  </div>
                  <p className="text-xs text-white/80 font-sans leading-relaxed">
                    {localLanguage !== 'vi'
                      ? 'Tracks public campaign referral sources to evaluate tournament reach across academic social networks.'
                      : 'Ghi nhận nguồn giới thiệu từ các chiến dịch truyền thông đại chúng để đánh giá sức lan tỏa của giải đấu Beyond The Internet 2027.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs font-mono text-white/60">
                  <span>{COOKIE_INVENTORY.filter(c => c.category === 'marketing').length} {localLanguage !== 'vi' ? 'campaign item' : 'khóa chiến dịch'}</span>
                  <span className={`font-bold ${cookiePreferences.marketing ? 'text-amber-400' : 'text-white/40'}`}>
                    {cookiePreferences.marketing ? (localLanguage !== 'vi' ? 'Enabled' : 'Đang Bật') : (localLanguage !== 'vi' ? 'Disabled' : 'Đã Tắt')}
                  </span>
                </div>
              </div>

            </div>

            {/* Batch Action Buttons Bar */}
            <div className="p-4 rounded-[2px] bg-[#160832] border border-white/15 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-mono text-white/70">
                {localLanguage !== 'vi' ? 'Select and apply choices across this device:' : 'Áp dụng tùy chọn cookie cho trình duyệt này:'}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  id="btn-save-cookie-preferences"
                  onClick={handleSaveCookiePreferences}
                  className="min-h-[40px] px-4 py-2 rounded-[2px] bg-[#F7CAC9] hover:bg-[#FDE2E1] text-[#190839] font-mono font-bold text-xs uppercase tracking-wider transition cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{localLanguage !== 'vi' ? 'Save Preferences' : 'Lưu Tùy Chọn'}</span>
                </button>

                <button
                  type="button"
                  id="btn-accept-all-cookies"
                  onClick={handleAcceptAllCookiesAction}
                  className="min-h-[40px] px-4 py-2 rounded-[2px] bg-white/10 hover:bg-white/15 text-white font-mono font-bold text-xs uppercase tracking-wider transition cursor-pointer border border-white/15"
                >
                  {localLanguage !== 'vi' ? 'Accept All' : 'Chấp Nhận Tất Cả'}
                </button>

                <button
                  type="button"
                  id="btn-reject-non-essential-cookies"
                  onClick={handleRejectNonEssentialAction}
                  className="min-h-[40px] px-4 py-2 rounded-[2px] bg-[#100526] hover:bg-white/5 text-white/75 hover:text-white font-mono text-xs uppercase tracking-wider transition cursor-pointer border border-white/15"
                >
                  {localLanguage !== 'vi' ? 'Reject Non-Essential' : 'Chỉ Giữ Thiết Yếu'}
                </button>
              </div>
            </div>

            {/* Technical Inventory Explorer */}
            <div className="space-y-4 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-white font-mono uppercase tracking-wide flex items-center gap-2">
                    <Database className="w-4 h-4 text-[#F7CAC9]" />
                    <span>{localLanguage !== 'vi' ? 'Technical Cookie & Storage Inventory' : 'Danh Mục Kỹ Thuật Khóa Lưu Trữ & Cookie'}</span>
                  </h4>
                  <p className="text-[11px] text-white/60 font-sans">
                    {localLanguage !== 'vi'
                      ? 'Detailed breakdown of keys, storage mechanisms, providers, and retention durations.'
                      : 'Bảng minh bạch kỹ thuật toàn bộ các khóa, cơ chế lưu trữ, nhà cung cấp và thời hạn lưu giữ.'}
                  </p>
                </div>

                {/* Filter pills */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
                  {(['all', 'necessary', 'preferences', 'analytics', 'marketing'] as const).map(cat => {
                    const count = cat === 'all' 
                      ? COOKIE_INVENTORY.length 
                      : COOKIE_INVENTORY.filter(c => c.category === cat).length;
                    const labels = {
                      all: localLanguage !== 'vi' ? 'All' : 'Tất Cả',
                      necessary: localLanguage !== 'vi' ? 'Necessary' : 'Thiết Yếu',
                      preferences: localLanguage !== 'vi' ? 'Preferences' : 'Tùy Chọn',
                      analytics: localLanguage !== 'vi' ? 'Analytics' : 'Thống Kê',
                      marketing: localLanguage !== 'vi' ? 'Marketing' : 'Tiếp Thị'
                    };
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          setCookieCategoryFilter(cat);
                        }}
                        className={`min-h-[30px] px-2.5 py-1 rounded-[2px] transition cursor-pointer ${
                          cookieCategoryFilter === cat
                            ? 'bg-[#F7CAC9] text-[#190839] font-bold'
                            : 'bg-[#100526] hover:bg-white/10 text-white/70 border border-white/10'
                        }`}
                      >
                        {labels[cat]} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Search bar inside inventory */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={cookieTableSearch}
                  onChange={(e) => setCookieTableSearch(e.target.value)}
                  placeholder={localLanguage !== 'vi' ? 'Search storage key or provider...' : 'Tìm kiếm theo tên khóa hoặc nhà cung cấp...'}
                  className="w-full min-h-[38px] pl-8 pr-7 py-1.5 bg-[#100526] border border-white/15 focus:border-[#F7CAC9] rounded-[2px] text-xs text-white placeholder:text-white/35 font-mono outline-none"
                />
                {cookieTableSearch && (
                  <button
                    type="button"
                    onClick={() => setCookieTableSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-white/40 hover:text-white p-0.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Inventory Table / Cards */}
              <div className="space-y-2">
                {filteredCookies.length === 0 ? (
                  <div className="p-8 text-center text-white/40 font-mono text-xs rounded-[2px] bg-[#160832] border border-white/10">
                    {localLanguage !== 'vi' ? 'No storage keys found matching your criteria.' : 'Không tìm thấy khóa lưu trữ nào phù hợp.'}
                  </div>
                ) : (
                  filteredCookies.map((item) => {
                    const categoryColors = {
                      necessary: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/40',
                      preferences: 'text-sky-300 border-sky-500/40 bg-sky-950/40',
                      analytics: 'text-purple-300 border-purple-500/40 bg-purple-950/40',
                      marketing: 'text-amber-300 border-amber-500/40 bg-amber-950/40'
                    };
                    const categoryLabels = {
                      necessary: localLanguage !== 'vi' ? 'Strictly Necessary' : 'Thiết Yếu',
                      preferences: localLanguage !== 'vi' ? 'Preferences' : 'Tùy Chọn',
                      analytics: localLanguage !== 'vi' ? 'Analytics' : 'Thống Kê',
                      marketing: localLanguage !== 'vi' ? 'Marketing' : 'Tiếp Thị'
                    };

                    return (
                      <div
                        key={item.name}
                        className="p-3.5 sm:p-4 rounded-[2px] bg-[#160832] border border-white/10 hover:border-white/20 transition space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-xs sm:text-sm text-white">
                              {item.name}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded-[2px] border text-[10px] font-mono font-semibold ${categoryColors[item.category]}`}>
                              {categoryLabels[item.category]}
                            </span>
                            <span className="px-1.5 py-0.5 rounded-[2px] bg-[#100526] border border-white/10 text-white/60 text-[10px] font-mono">
                              {item.type}
                            </span>
                          </div>

                          <div className="text-[11px] font-mono text-white/50">
                            <span>{localLanguage !== 'vi' ? 'Provider:' : 'Nguồn:'} </span>
                            <strong className="text-white/80">{item.provider}</strong>
                          </div>
                        </div>

                        <p className="text-xs text-white/85 font-sans leading-relaxed">
                          {localLanguage !== 'vi' ? item.purposeEn : item.purposeVi}
                        </p>

                        <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-white/60">
                          <div>
                            <span>{localLanguage !== 'vi' ? 'Retention:' : 'Thời hạn:'} </span>
                            <strong className="text-white/85">{localLanguage !== 'vi' ? item.durationEn : item.durationVi}</strong>
                          </div>
                          <div className="text-white/45">
                            {localLanguage !== 'vi' ? item.descriptionEn : item.descriptionVi}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

          </div>
        )}

        {/* Tab 3: Data Subject Rights & DPO Contact */}
        {activeTab === 'SUBJECT_RIGHTS' && (
          <div className="space-y-6 text-left leading-relaxed animate-fadeIn">
            
            <div className="p-4 rounded-[2px] bg-[#160832] border border-emerald-500/35 text-emerald-200 text-xs flex items-start gap-3">
              <Scale className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-bold text-white mb-0.5 uppercase font-mono">
                  Hướng Dẫn Thực Thi Quyền Của Chủ Thể Dữ Liệu (Điều 4 Luật 91/2025/QH15 & Điều 5 Nghị định 356/2025/NĐ-CP)
                </strong>
                Chủ thể dữ liệu có toàn quyền yêu cầu được biết, rút lại sự đồng ý (Điều 10 Luật 91/2025/QH15), xem, chỉnh sửa, hạn chế xử lý, phản đối xử lý hoặc yêu cầu xóa dữ liệu của mình.
              </div>
            </div>

            {/* Self-service data deletion */}
            <div className="p-5 rounded-[2px] bg-[#160832] border border-rose-500/40 space-y-3">
              <div className="flex items-center gap-2 text-rose-300 font-bold font-mono text-sm">
                <Trash2 className="w-4 h-4 text-rose-400" />
                <span>Kích Hoạt Quyền Xóa Dữ Liệu Cá Nhân Trực Tiếp</span>
              </div>
              <p className="text-xs text-rose-200/90">
                Nếu bạn đã đăng nhập tài khoản khán giả trên thiết bị này, bạn có thể gửi yêu cầu xóa dữ liệu và ẩn danh hóa tài khoản ngay lập tức. Toàn bộ Họ tên, Email và MSSV của bạn sẽ được chuyển thành mã băm ẩn danh, không thể khôi phục danh tính.
              </p>

              {currentUser ? (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (onRequestDataDeletion) {
                        onRequestDataDeletion();
                      } else if (typeof window !== 'undefined') {
                        window.dispatchEvent(new CustomEvent('bti_system_notice', {
                          detail: { message: 'Vui lòng mở mục Cài Đặt Hồ Sơ (Profile) để thực hiện xóa tài khoản an toàn.' }
                        }));
                      }
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-[2px] bg-rose-600 hover:bg-rose-500 text-white font-mono text-xs font-bold transition flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Yêu Cầu Xóa Dữ Liệu Cho Tài Khoản: {currentUser.mssv || currentUser.name}</span>
                  </button>
                </div>
              ) : (
                <div className="p-2.5 rounded-[2px] bg-[#100526] border border-white/10 text-xs text-white/75 font-mono">
                  Trạng thái hiện tại: Bạn chưa đăng nhập. Dữ liệu trên trình duyệt này chỉ bao gồm trạng thái phiên làm việc và cài đặt giao diện cục bộ. Bạn có thể xóa bất cứ lúc nào qua tính năng Xóa dữ liệu duyệt web của trình duyệt.
                </div>
              )}
            </div>

            {/* DPO Contact Info & Statutory Timelines under Article 5 Decree 356/2025/ND-CP */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              <div className="p-5 rounded-[2px] bg-[#160832] border border-white/10 space-y-3">
                <h4 className="text-sm font-bold text-white font-mono flex items-center gap-2">
                  <Mail className="w-4 h-4 text-sky-400" />
                  Kênh Tiếp Nhận & Thời Hạn Xử Lý (Điều 5 NĐ 356/2025)
                </h4>
                <div className="space-y-2 text-xs text-white/80 font-mono">
                  <div>
                    <span className="text-white/50 block text-[10px]">Bộ phận phụ trách bảo vệ dữ liệu (Điều 33 Luật 91/2025):</span>
                    <strong className="text-sky-300">Bộ phận Kỹ Thuật & Pháp chế BTI 2027</strong>
                  </div>
                  <div>
                    <span className="text-white/50 block text-[10px]">Email tiếp nhận yêu cầu chủ thể dữ liệu:</span>
                    <a href="mailto:dpo-bti2027@domain.edu.vn" className="text-[#F7CAC9] underline font-bold">
                      dpo-bti2027@domain.edu.vn
                    </a>
                  </div>
                  <div className="space-y-1 pt-1 border-t border-white/10">
                    <span className="text-white/50 block text-[10px]">Thời hạn xử lý yêu cầu theo Điều 5 Nghị định 356/2025/NĐ-CP:</span>
                    <ul className="list-disc list-inside text-[11px] text-white/85 space-y-0.5 font-sans">
                      <li><strong>Phản hồi & hướng dẫn thủ tục:</strong> tối đa <strong>02 ngày làm việc</strong>.</li>
                      <li><strong>Xem, chỉnh sửa, cung cấp dữ liệu:</strong> <strong>10 ngày</strong> (15 ngày nếu cần bên xử lý/bên thứ ba; gia hạn tối đa 1 lần 10 ngày).</li>
                      <li><strong>Rút đồng ý, hạn chế, phản đối xử lý:</strong> <strong>15 ngày</strong> (20 ngày nếu cần bên xử lý/bên thứ ba; gia hạn tối đa 1 lần 15 ngày).</li>
                      <li><strong>Xóa dữ liệu:</strong> <strong>20 ngày</strong> (30 ngày nếu cần bên xử lý/bên thứ ba; gia hạn tối đa 1 lần 20 ngày).</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-[2px] bg-[#160832] border border-white/10 space-y-3">
                <h4 className="text-sm font-bold text-white font-mono flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-400" />
                  Gửi Yêu Cầu Trực Tuyến Tới Ban Tổ Chức
                </h4>
                {dpoFormSent ? (
                  <div className="p-3 bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs rounded-[2px] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Yêu cầu của bạn đã được ghi nhận. Ban Thư ký sẽ liên hệ xác minh qua email trong 24-48 giờ.</span>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      soundFx.playClick();
                      vibrateSuccess();
                      setDpoFormSent(true);
                    }}
                    className="space-y-2.5 text-left"
                  >
                    <textarea
                      required
                      rows={3}
                      value={dpoMessage}
                      onChange={(e) => setDpoMessage(e.target.value)}
                      placeholder="Mô tả nội dung yêu cầu (VD: Yêu cầu trích xuất lịch sử điểm, hủy tài khoản MSSV...)"
                      className="w-full p-2.5 bg-[#100526] border border-white/15 focus:border-[#F7CAC9] text-xs text-white rounded-[2px] outline-none font-mono placeholder:text-white/35"
                    />
                    <button
                      type="submit"
                      className="min-h-[40px] w-full py-2 px-3 bg-[#F7CAC9] hover:bg-[#FDE2E1] text-[#190839] font-mono font-bold text-xs uppercase tracking-wider rounded-[2px] transition cursor-pointer"
                    >
                      Gửi Yêu Cầu Tới DPO
                    </button>
                  </form>
                )}
              </div>

            </div>

          </div>
        )}

        {/* Bottom Return Bar for easy 1-click exit back to previous state */}
        <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 print:hidden">
          <div className="text-left text-xs font-mono text-white/55">
            <span>Bạn đang xem chính sách tại: </span>
            <strong className="text-white">{PDPD_CONSENT_VERSION}</strong>
          </div>

          <button
            type="button"
            id="policy-page-bottom-back-btn"
            onClick={() => {
              soundFx.playClick();
              vibrateTap();
              onBack();
            }}
            className="min-h-[44px] w-full sm:w-auto px-6 py-2.5 rounded-[2px] bg-[#F7CAC9] text-[#190839] hover:bg-[#FDE2E1] font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{returnLabel}</span>
          </button>
        </div>

      </div>

      {/* Footer (omitted when rendered inside modal) */}
      {!asModal && (
        <footer className="mt-auto border-t border-white/10 bg-[#100526] px-4 py-6 text-center text-xs font-mono text-white/55 space-y-2 print:border-none">
          <p>BEYOND THE INTERNET 2027 • HỆ THỐNG ĐẤU TRƯỜNG TƯƠNG TÁC THỜI GIAN THỰC</p>
          <p className="text-[11px] text-white/45">
            Căn cứ Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15, Nghị định 356/2025/NĐ-CP, Luật An ninh mạng 116/2025/QH15 & Luật Trí tuệ nhân tạo 134/2025/QH15.
          </p>
        </footer>
      )}

      {/* Floating Bookmark Toast */}
      {bookmarkToast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-[2px] bg-[#160832] border border-amber-400/50 text-amber-100 font-mono text-xs flex items-center gap-2.5 animate-fadeIn print:hidden">
          <BookmarkCheck className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{bookmarkToast}</span>
        </div>
      )}

      {/* Smooth Back to Top Floating Button */}
      {showBackToTop && (
        <button
          type="button"
          id="btn-policy-back-to-top"
          onClick={handleScrollToTop}
          className="fixed bottom-20 right-5 sm:bottom-8 sm:right-8 z-50 min-w-[44px] min-h-[44px] p-3 rounded-[2px] bg-[#160832] hover:bg-[#F7CAC9] text-[#F7CAC9] hover:text-[#190839] border border-[#F7CAC9]/40 transition flex items-center justify-center cursor-pointer group print:hidden"
          title={localLanguage !== 'vi' ? 'Scroll smoothly back to top' : 'Cuộn mượt về đầu trang'}
          aria-label="Back to top"
        >
          <ArrowUp className="w-5 h-5 group-hover:-translate-y-0.5 transition-transform" />
        </button>
      )}

    </div>
  );
};
