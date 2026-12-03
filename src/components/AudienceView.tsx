import { useLanguage } from '../hooks/useLanguage';
import { useAudienceData } from '../hooks/useAudienceData';
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { GameState, LeaderboardSummaryDoc, SurvivalStats, UserInfo, UserResponse, QuestionTranslation } from '../types';
import { translationService, SUPPORTED_TRANSLATION_LANGUAGES } from '../services/translationService';
import { syncService } from '../services/syncService';
import { workerComputeService, type AudienceStatsWorkerResult } from '../services/workerComputeService';
import { soundFx } from '../services/audioEffects';

import {
  normalizeRoundKey,
  normalizeConfidenceMultiplier
} from '../services/audienceScoringService';
import {
  vibrateSubmit,
  vibrateWarning,
  vibrateTap,
  vibrateNewQuestion,
  vibrateRoundEnd,
  vibrateCountdownCritical,
  vibrateCorrect,
  vibrateWrong,
  vibrateLifeline,
  vibrateSelection
} from '../utils/hapticUtils';
import {
  Radio,
  Sparkles,
  BarChart3,
  ArrowLeft,
  Lock,
  ChevronRight,
  Flame,
  Trophy,
  QrCode,
  Heart,
  MessageSquare,
  Megaphone,
  MoreHorizontal,
  Info,
} from 'lucide-react';
import { t } from '../utils/i18n';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { MatchBreakAudienceOverlay } from './MatchBreakAudienceOverlay';
import { NextQuestionCountdown } from './NextQuestionCountdown';
import confetti from '../utils/confetti';
import { aiExplanationService } from '../services/aiExplanationService';
import { useScreenWakeLock } from '../hooks/useScreenWakeLock';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

import { ScoreDisplay } from './ScoreDisplay';
import { EmergencyPollAudience } from './EmergencyPollAudience';
import { AudienceShoutMarquee } from './AudienceShoutMarquee';
import { EventWaitingRoom } from './EventWaitingRoom';
import { EventConcludedView } from './EventConcludedView';
import { shouldShowQuestionSkeleton } from '../utils/questionSkeletonUtils';
import { QuickTips } from './QuickTips';
import { AudienceStandbyView } from './audience/AudienceStandbyView';
import { AudienceLockedView } from './audience/AudienceLockedView';
import { AudienceMobileChrome } from './audience/AudienceMobileChrome';
import { AudienceOverlayModals } from './audience/AudienceOverlayModals';
import { AudienceVcnvView } from './audience/AudienceVcnvView';
import { AudienceRevealView } from './audience/AudienceRevealView';
import { AudienceActiveView } from './audience/AudienceActiveView';

const ShareGameModal = lazyWithRetry(() => import('./ShareGameModal').then(m => ({ default: m.ShareGameModal })), 'ShareGameModal');
const Leaderboard = lazyWithRetry(() => import('./Leaderboard').then(m => ({ default: m.Leaderboard })), 'Leaderboard');
const LuckyDrawAudience = lazyWithRetry(() => import('./LuckyDrawAudience').then(m => ({ default: m.LuckyDrawAudience })), 'LuckyDrawAudience');
const PostMatchCardModal = lazyWithRetry(() => import('./PostMatchCardModal').then(m => ({ default: m.PostMatchCardModal })), 'PostMatchCardModal');
const AudienceSurveyModal = lazyWithRetry(() => import('./AudienceSurveyModal').then(m => ({ default: m.AudienceSurveyModal })), 'AudienceSurveyModal');
const ClientLandingPage = lazyWithRetry(() => import('./ClientLandingPage').then(m => ({ default: m.ClientLandingPage })), 'ClientLandingPage');

interface AudienceViewProps {
  gameState: GameState;
  user: UserInfo | null;
  responses?: Record<string, UserResponse>;
  allResponses?: Record<string, Record<string, UserResponse>>;
  leaderboardSummary?: LeaderboardSummaryDoc | null;
  onUserSynced?: (updatedUser: UserInfo) => void;
  onOpenRegister: () => void;
  onOpenProfile: () => void;
  onOpenLogModal?: () => void;
  onOpenShareModal?: () => void;
  onOpenQAModal?: () => void;
  onOpenPostMatchModal?: () => void;
  onOpenLeaderboard?: () => void;
  onOpenRulesModal?: () => void;
  isHighContrast?: boolean;
  onToggleHighContrast?: () => void;
  isStageFocus?: boolean;
  onToggleStageFocus?: () => void;
  isWakeLockLocked?: boolean;
  isWakeLockSupported?: boolean;
  onToggleWakeLock?: () => void;
}

const AudienceViewContent: React.FC<AudienceViewProps> = React.memo(({
  gameState,
  user,
  responses = {},
  allResponses,
  leaderboardSummary,
  onOpenRegister,
  onOpenProfile,
  onOpenLogModal,
  onOpenShareModal,
  onOpenQAModal,
  onOpenPostMatchModal,
  onOpenLeaderboard,
  onOpenRulesModal,
  isHighContrast,
  onToggleHighContrast,
  isStageFocus,
  onToggleStageFocus,
  isWakeLockLocked,
  isWakeLockSupported,
  onToggleWakeLock
}) => {
  const [localLanguage, setLocalLanguage] = useState<string>(() => {
    return localStorage.getItem('bti_lang') || 'vi';
  });

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = localLanguage || 'vi';
    }
  }, [localLanguage]);

  useEffect(() => {
    const handleStorageChange = () => {
      setLocalLanguage(localStorage.getItem('bti_lang') || 'vi');
    };
    const handleCustomChange = (e: any) => {
      if (e.detail) setLocalLanguage(e.detail);
    };
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('languageChange', handleCustomChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('languageChange', handleCustomChange);
    };
  }, []);

  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const [showConcludedLeaderboard, setShowConcludedLeaderboard] = useState<boolean>(false);
  const [lastKeyPressed, setLastKeyPressed] = useState<string>('');
  const isLongQuestion = useMemo(() => (gameState?.question_text || '').length > 180, [gameState?.question_text]);
  const handleChangeLanguage = useCallback((langCode: string) => {
    setLocalLanguage(langCode);
    if (typeof window !== 'undefined') {
      localStorage.setItem('bti_lang', langCode);
      window.dispatchEvent(new Event('storage'));
      window.dispatchEvent(new CustomEvent('languageChange', { detail: langCode }));
    }
  }, []);
  const handleOpenLocalShareModal = useCallback(() => setIsShareModalOpen(true), []);
  const handleCloseLocalShareModal = useCallback(() => setIsShareModalOpen(false), []);
  const handleCloseConcludedLeaderboard = useCallback(() => setShowConcludedLeaderboard(false), []);
  const [selectedChoice, setSelectedChoice] = useState<string>('');
  const networkStatus = useNetworkStatus();
  const [shortAnswerText, setShortAnswerText] = useState<string>('');
  const [isConfirmingShortAnswer, setIsConfirmingShortAnswer] = useState<boolean>(false);
  const [vcnvPrediction, setVcnvPrediction] = useState<string>('');
  const [isEditingVcnv, setIsEditingVcnv] = useState<boolean>(false);
  const [hasVotedThisQuestion, setHasVotedThisQuestion] = useState<boolean>(false);
  const [isPendingSync, setIsPendingSync] = useState<boolean>(false);
  const [submitToast, setSubmitToast] = useState<boolean>(false);
  const [autoSubmitToast, setAutoSubmitToast] = useState<boolean>(false);
  const hasAutoSubmittedRef = useRef<boolean>(false);
  const autoSubmitFnRef = useRef<() => void>(() => {});
  const [isTimeExpired, setIsTimeExpired] = useState<boolean>(false);
  const prevStatusRef = useRef<string>(gameState.status);

  // Risk Box States
  const [riskAnswerText, setRiskAnswerText] = useState<string>('');
  const [riskCnvText, setRiskCnvText] = useState<string>('');
  const [hasSubmittedRisk, setHasSubmittedRisk] = useState<boolean>(false);
  const [isEditingRisk, setIsEditingRisk] = useState<boolean>(false);

  // True / False 4 Sub-questions state
  const [tfChoices, setTfChoices] = useState<Record<string, 'Đ' | 'S'>>({});

  // Sequencing items state & Drag and Drop
  const [seqItems, setSeqItems] = useState<string[]>([]);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);

  // Toast Warning Notification state
  const [seqToast, setSeqToast] = useState<{
    id: string;
    title: string;
    message: string;
    type: 'warning' | 'error' | 'info';
  } | null>(null);


    // Mini-Tip Quick Guide state
  const [showMiniTip, setShowMiniTip] = useState<boolean>(false);
  const [tipQuestionId, setTipQuestionId] = useState<string>('');

  // Round 4 Double Down / All-In Risk state
  const [isDoubleDownActive, setIsDoubleDownActive] = useState<boolean>(false);

  // Participant Confidence Multiplier (1.0x - 3.0x)
  const [confidenceMultiplier, setConfidenceMultiplier] = useState<number>(1.0);
  const [isSyncingMultiplier, setIsSyncingMultiplier] = useState<boolean>(false);
  const multiplierSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restoredMultiplierQIdRef = useRef<string>('');

  // AI Voice TTS state
  const [isSpeakingQuestion, setIsSpeakingQuestion] = useState<boolean>(false);
  const [autoSpeakAnswer, setAutoSpeakAnswer] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('bti_auto_speak_answer');
      if (saved !== null) return saved === 'true';
    }
    return true; // Auto read out correct answer by default
  });
  const lastSpokenCorrectAnswerQIdRef = useRef<string | null>(null);
  const autoSpeakTimeoutRef = useRef<any>(null);
  const autoSpeakAnswerRef = useRef<boolean>(autoSpeakAnswer);

  useEffect(() => {
    autoSpeakAnswerRef.current = autoSpeakAnswer;
  }, [autoSpeakAnswer]);

  useEffect(() => {
    const unsub = aiExplanationService.subscribeSpeechState(state => {
      setIsSpeakingQuestion(state.active);
    });
    return () => {
      unsub();
      if (autoSpeakTimeoutRef.current) {
        clearTimeout(autoSpeakTimeoutRef.current);
      }
    };
  }, []);

  // AI Instant Explanation state ("Hỏi Nhanh Vì Sao")
  const [aiExplanation, setAiExplanation] = useState<string>('');
  const [isAiExplaining, setIsAiExplaining] = useState<boolean>(false);

  // Tab switch / focus departure detection state
  const [tabSwitchCount, setTabSwitchCount] = useState<number>(0);
  const tabSwitchCountRef = useRef<number>(0);
  const [showTabSwitchWarning, setShowTabSwitchWarning] = useState<boolean>(false);

  // Offline queue notice
  const [offlineNotice, setOfflineNotice] = useState<string | null>(null);

  // Post-match infographic card modal state
  const [isPostMatchModalOpen, setIsPostMatchModalOpen] = useState<boolean>(false);

  // Multilingual Question Translation State & Resolver
  const [localTranslation, setLocalTranslation] = useState<QuestionTranslation | null>(null);
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [isLanguageMenuOpen, setIsLanguageMenuOpen] = useState<boolean>(false);
  const [shortAnswerTranslation, setShortAnswerTranslation] = useState<{ text: string; lang: string }>({ text: '', lang: '' });
  const [isTranslatingShortAnswer, setIsTranslatingShortAnswer] = useState<boolean>(false);
  const [revealShortAnswerTranslation, setRevealShortAnswerTranslation] = useState<{ text: string; lang: string; flag: string }>({ text: '', lang: '', flag: '' });

  const getLangFlag = (code: string) => {
    if (code === 'vi') return '🇻🇳';
    const found = SUPPORTED_TRANSLATION_LANGUAGES.find(l => l.code === code);
    return found?.flag || '🌐';
  };

  // Synchronize translation:
  // When in Vietnamese ('vi'), clear translation and never translate
  // When in any foreign language (en, zh, ja, ko, fr, es, de, th, lo, km, ru, etc.), resolve translation
  useEffect(() => {
    if (localLanguage === 'vi') {
      setLocalTranslation(null);
      return;
    }

    const targetLang = localLanguage;
    const fromBroadcast = gameState.translations?.[targetLang];
    if (fromBroadcast) {
      setLocalTranslation(fromBroadcast);
      return;
    }
    const cached = translationService.getCachedTranslation(gameState.question_id, targetLang);
    if (cached) {
      setLocalTranslation(cached);
      return;
    }

    // Automatically translate question & answer options to target language
    if (gameState.question_text && gameState.question_id) {
      let isCancelled = false;
      setIsTranslating(true);
      translationService.translateQuestion(
        {
          id: gameState.question_id,
          question_text: gameState.question_text,
          options: gameState.options,
          explanation: gameState.explanation
        },
        targetLang
      ).then((trans) => {
        if (!isCancelled) {
          setLocalTranslation(trans);
          setIsTranslating(false);
        }
      }).catch((err) => {
        if (!isCancelled) {
          console.warn(`Auto translate question to ${targetLang} error:`, err);
          setIsTranslating(false);
        }
      });

      return () => {
        isCancelled = true;
      };
    }

    setLocalTranslation(null);
  }, [gameState.question_id, gameState.question_text, gameState.options, gameState.explanation, gameState.translations, localLanguage]);

  // Auto translate correct short answer to player's target language during REVEAL
  useEffect(() => {
    const isShort = gameState.round_type === 'SHORT_ANSWER' || gameState.round_type === 'FILL_IN_BLANK' || gameState.round_type === 'VCNV';
    if (gameState.status === 'REVEAL' && isShort && gameState.correct_key) {
      let isCancelled = false;
      const targetLang = localLanguage !== 'vi' ? localLanguage : 'vi';
      translationService.translateShortAnswer(gameState.correct_key, targetLang)
        .then((translated) => {
          if (!isCancelled && translated && translated.trim().toLowerCase() !== gameState.correct_key.trim().toLowerCase()) {
            setRevealShortAnswerTranslation({
              text: translated,
              lang: targetLang,
              flag: getLangFlag(targetLang)
            });
          }
        })
        .catch(() => {});
      return () => {
        isCancelled = true;
      };
    } else {
      setRevealShortAnswerTranslation({ text: '', lang: '', flag: '' });
    }
  }, [gameState.status, gameState.round_type, gameState.correct_key, localLanguage]);

  const handleTranslateShortAnswer = async (targetLang?: string) => {
    if (!shortAnswerText.trim() || isTranslatingShortAnswer) return;
    setIsTranslatingShortAnswer(true);
    const langToUse = targetLang || (localLanguage !== 'vi' ? localLanguage : 'en');
    try {
      const translated = await translationService.translateShortAnswer(shortAnswerText.trim(), langToUse);
      setShortAnswerTranslation({ text: translated, lang: langToUse });
      soundFx.playTing();
      vibrateTap();
    } catch (err) {
      console.warn('Translate short answer error:', err);
    } finally {
      setIsTranslatingShortAnswer(false);
    }
  };

  const handleRequestTranslate = async () => {
    if (isTranslating || localLanguage === 'vi') return;
    setIsTranslating(true);
    try {
      const trans = await translationService.translateQuestion(
        {
          id: gameState.question_id,
          question_text: gameState.question_text,
          options: gameState.options,
          explanation: gameState.explanation
        },
        localLanguage
      );
      setLocalTranslation(trans);
      soundFx.playTing();
      vibrateTap();
    } catch {
      soundFx.playAlarm();
    } finally {
      setIsTranslating(false);
    }
  };

  const activeQuestionText = (localLanguage !== 'vi' && localTranslation?.question_text)
    ? localTranslation.question_text
    : gameState.question_text;
  const activeOptions = (localLanguage !== 'vi' && localTranslation?.options)
    ? localTranslation.options
    : gameState.options;
  const activeExplanation = (localLanguage !== 'vi' && localTranslation?.explanation)
    ? localTranslation.explanation
    : gameState.explanation;

  // Helper to detect CJK / East Asian / Non-Latin characters for typography breathing room
  const isCjk = (text?: unknown, lang?: string): boolean => {
    if (lang && ['ko', 'zh', 'ja', 'th', 'lo', 'km'].includes(lang)) return true;
    if (!text) return false;
    return /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff66-\uff9f\uac00-\ud7af\u0e00-\u0e7f\u0e80-\u0eff\u1780-\u17ff]/.test(String(text));
  };
  const isCjkQuestion = isCjk(activeQuestionText, localLanguage);

  // Helper to detect Korean (Hangul) specifically for NEXON Lv1 Gothic question font
  const isKorean = (text?: unknown, lang?: string): boolean => {
    if (lang === 'ko') return true;
    if (!text) return false;
    return /[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/.test(String(text));
  };
  const isKoreanQuestion = isKorean(activeQuestionText, localLanguage);

  // Auto-dismiss notification toast
  useEffect(() => {
    if (!seqToast) return;
    const timer = setTimeout(() => {
      setSeqToast(null);
    }, 4500);
    return () => clearTimeout(timer);
  }, [seqToast]);

  // Handle Mini-Tip display logic
  useEffect(() => {
    if (gameState.status === "ACTIVE" && gameState.question_id && gameState.question_id !== tipQuestionId && !hasVotedThisQuestion) {
      setShowMiniTip(true);
      setTipQuestionId(gameState.question_id);
      
      const timer = setTimeout(() => {
        setShowMiniTip(false);
      }, 8000);
      
      return () => clearTimeout(timer);
    } else if (gameState.status !== "ACTIVE" || hasVotedThisQuestion) {
      setShowMiniTip(false);
    }
  }, [gameState.status, gameState.question_id, tipQuestionId, hasVotedThisQuestion]);

  useEffect(() => {
    if (gameState.options) {
      const keys = Object.keys(gameState.options);
      setSeqItems(keys);
    } else {
      setSeqItems([]);
    }
  }, [gameState.question_id, gameState.options]);

  const moveSeqItemUp = (idx: number) => {
    if (idx <= 0) return;
    soundFx.playClick();
    vibrateTap();
    setSeqItems(prev => {
      const updated = [...prev];
      const temp = updated[idx];
      updated[idx] = updated[idx - 1];
      updated[idx - 1] = temp;
      return updated;
    });
  };

  const moveSeqItemDown = (idx: number) => {
    if (idx >= seqItems.length - 1) return;
    soundFx.playClick();
    vibrateTap();
    setSeqItems(prev => {
      const updated = [...prev];
      const temp = updated[idx];
      updated[idx] = updated[idx + 1];
      updated[idx + 1] = temp;
      return updated;
    });
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    setDraggedIdx(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, dropIndex: number) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === dropIndex) return;
    soundFx.playClick();
    vibrateTap();
    setSeqItems(prev => {
      const updated = [...prev];
      const [movedItem] = updated.splice(draggedIdx, 1);
      updated.splice(dropIndex, 0, movedItem);
      return updated;
    });
    setDraggedIdx(null);
  };

  const showSeqWarningToast = (title: string, message: string, type: 'warning' | 'error' = 'warning') => {
    vibrateWarning();
    try {
      soundFx.playClick();
    } catch (e) {}
    setSeqToast({
      id: Date.now().toString(),
      title,
      message,
      type
    });
  };

  const handleSequencingSubmit = () => {
    const expectedKeys = Object.keys(gameState.options || {});
    const expectedCount = expectedKeys.length;

    // 1. Check if user is registered
    if (!user) {
      showSeqWarningToast(
        t("view_sort_err_login", localLanguage),
        t("view_sort_req_name", localLanguage),
        'warning'
      );
      onOpenRegister();
      return;
    }

    // 2. Check if question options exist
    if (expectedCount === 0) {
      showSeqWarningToast(
        t("view_sort_err_nodata", localLanguage),
        t("view_sort_no_options", localLanguage),
        'warning'
      );
      return;
    }

    // 3. Check if game status is ACTIVE
    if (gameState.status !== 'ACTIVE') {
      showSeqWarningToast(
        t("view_sort_err_timeout", localLanguage),
        t("view_sort_timeout", localLanguage),
        'warning'
      );
      return;
    }

    // 4. Check if answer is incomplete (< expectedCount)
    if (!seqItems || seqItems.length === 0 || seqItems.length < expectedCount) {
      const currentCount = seqItems ? seqItems.length : 0;
      showSeqWarningToast(
        t("view_sort_err_incomplete", localLanguage),
        t("view_sort_incomplete", localLanguage)
          .replaceAll("{expected}", String(expectedCount))
          .replaceAll("{current}", String(currentCount)),
        'warning'
      );
      return;
    }

    // 5. Check missing or duplicate keys
    const missingKeys = expectedKeys.filter(k => !seqItems.includes(k));
    const hasDuplicates = new Set(seqItems).size !== seqItems.length;
    if (missingKeys.length > 0 || hasDuplicates) {
      showSeqWarningToast(
        t("view_sort_err_invalid", localLanguage),
        missingKeys.length > 0
          ? t("view_sort_missing", localLanguage).replace("{missing}", missingKeys.join(", "))
          : t("view_sort_duplicate", localLanguage),
        'error'
      );
      return;
    }

    // 6. Check empty option texts
    const emptyKey = seqItems.find(k => !gameState.options?.[k] || !gameState.options[k].trim());
    if (emptyKey) {
      showSeqWarningToast(
        t("view_sort_err_empty", localLanguage),
        t("view_sort_invalid", localLanguage).replace("{key}", emptyKey),
        'error'
      );
      return;
    }

    // All validation passed!
    soundFx.playClick();
    vibrateSubmit();
    setSeqToast(null);
    const formattedChoice = seqItems.join('-');
    handleOptionSelect(formattedChoice);
  };

  const handleToggleTf = (subKey: string, value: 'Đ' | 'S') => {
    if (!user) {
      onOpenRegister();
      return;
    }
    if (gameState.status !== 'ACTIVE' || isTimeExpired) return;
    soundFx.playClick();
    vibrateTap();
    const updated = { ...tfChoices, [subKey]: value };
    setTfChoices(updated);
  };

  const handleSubmitTf = async () => {
    if (!user) {
      onOpenRegister();
      return;
    }
    if (gameState.status !== 'ACTIVE' || isTimeExpired) return;
    soundFx.playClick();
    vibrateSubmit();

    const sortedKeys = Object.keys(tfChoices).sort();
    const formatted = sortedKeys.map(k => `${k}:${tfChoices[k]}`).join(',');
    setSelectedChoice(formatted);
    setHasVotedThisQuestion(true);

    const now = Date.now();
    const latency = gameState.server_start_time
      ? Math.max(0.1, (now - gameState.server_start_time) / 1000)
      : 1.0;

    const payload: UserResponse = {
      choice: formatted,
      timestamp: now,
      latency_sec: Number(latency.toFixed(2)),
      confidenceMultiplier: normalizeConfidenceMultiplier(confidenceMultiplier),
      isDoubleDown: isVeDichRound ? isDoubleDownActive : undefined,
      tabSwitchCount: tabSwitchCountRef.current > 0 ? tabSwitchCountRef.current : undefined,
      user_info: {
        name: user.name,
        mssv: user.mssv,
        uid: user.uid,
        anonymizedUid: user.anonymizedUid || user.uid
      }
    };

    showSavedLocallyNoticeIfOffline();
    setIsPendingSync(true);
    try {
      await syncService.submitResponse(gameState.question_id, user.uid, payload);
    } catch (err) {
      console.warn('TF submit failed:', err);
      if (!syncService.isOfflineModeEnabled()) {
        setHasVotedThisQuestion(false);
        setSelectedChoice('');
        soundFx.playError();
      }
      showSavedLocallyNoticeIfOffline(true);
    } finally {
      setIsPendingSync(false);
    }
  };

  const audienceMediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);

  useEffect(() => {
    if (gameState.status === 'ACTIVE' && gameState.media_autoplay && audienceMediaRef.current) {
      audienceMediaRef.current.play().catch(err => {
        console.warn('Autoplay prevented by browser:', err);
      });
    }
  }, [gameState.status, gameState.question_id, gameState.media_autoplay, gameState.server_start_time]);

  // Derive user's response for Risk Box from allResponses or local state
  const userRiskResponse = user?.uid ? allResponses?.['VCNV_RISK']?.[user.uid] : undefined;

  useEffect(() => {
    if (userRiskResponse?.choice && !isEditingRisk) {
      setRiskAnswerText(userRiskResponse.choice);
      setHasSubmittedRisk(true);
    }
  }, [userRiskResponse, isEditingRisk]);

  const handleRiskAnswerSubmit = async () => {
    if (!user) {
      onOpenRegister();
      return;
    }
    if (!riskAnswerText.trim() && !riskCnvText.trim()) return;

    setIsPendingSync(true);
    soundFx.playClick();
    vibrateSubmit();
    setHasSubmittedRisk(true);
    setIsEditingRisk(false);
    const latency = Number(((syncService.getSynchronizedNow() - (gameState.vcnv_risk_start_time || syncService.getSynchronizedNow())) / 1000).toFixed(2));
    showSavedLocallyNoticeIfOffline();

    try {
      // 1. Submit prediction for Risk Box (VCNV_RISK)
      if (riskAnswerText.trim()) {
        await syncService.submitResponse('VCNV_RISK', user.uid, {
          choice: riskAnswerText.trim().toUpperCase(),
          timestamp: syncService.getSynchronizedNow(),
          latency_sec: latency,
          confidenceMultiplier: normalizeConfidenceMultiplier(confidenceMultiplier),
          user_info: { name: user.name, mssv: user.mssv, uid: user.uid, anonymizedUid: user.anonymizedUid || user.uid }
        });
      }

      // 2. Submit prediction for CNV Keyword (VCNV_01)
      if (riskCnvText.trim()) {
        await syncService.submitResponse(gameState.question_id || 'VCNV_01', user.uid, {
          choice: riskCnvText.trim().toUpperCase(),
          timestamp: syncService.getSynchronizedNow(),
          latency_sec: latency,
          confidenceMultiplier: normalizeConfidenceMultiplier(confidenceMultiplier),
          user_info: { name: user.name, mssv: user.mssv, uid: user.uid, anonymizedUid: user.anonymizedUid || user.uid }
        });
      }
    } catch (err) {
      console.warn('Risk answer submit failed:', err);
      if (!syncService.isOfflineModeEnabled()) {
        setHasSubmittedRisk(false);
        soundFx.playError();
      }
      showSavedLocallyNoticeIfOffline(true);
    } finally {
      setIsPendingSync(false);
    }
  };

  // Compute live user stats, survival stats, and score breakdown off the main thread via Web Worker
  const [workerAudienceStats, setWorkerAudienceStats] = useState<AudienceStatsWorkerResult | null>(null);

  // Isolate scoring-relevant GameState fields so UI/telemetry updates (likes, QR scans, timer pause, overlays)
  // never trigger redundant Web Worker score & leaderboard recalculations.
  const scoringGameState = useMemo(() => ({
    ...gameState,
  }), [
    gameState.question_id,
    gameState.status,
    gameState.correct_key,
    gameState.vcnv_risk_status,
    gameState.vcnv_status,
    gameState.vcnv_risk_branch,
    gameState.vcnv_keyword,
    gameState.vcnv_risk_answer,
  ]);

  useEffect(() => {
    if (!user?.uid || !allResponses) {
      setWorkerAudienceStats(null);
      return;
    }

    let cancelled = false;
    const hasResponses = Object.keys(allResponses).length > 0;
    workerComputeService
      .computeAudienceStatsAsync({
        allResponses,
        uid: user.uid,
        mssv: user.mssv,
        gameState: scoringGameState,
        includeLeaderboard: hasResponses
      })
      .then(result => {
        if (!cancelled) {
          setWorkerAudienceStats(result);
        }
      })
      .catch(err => {
        console.warn('AudienceView worker stats error:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [allResponses, user?.uid, user?.mssv, scoringGameState]);

  const matchedSummaryEntry = useMemo(() => {
    if (!user || !leaderboardSummary?.entries?.length) return null;
    const normMssv = (user.mssv || '').trim().toUpperCase();
    return (
      leaderboardSummary.entries.find(
        (entry) =>
          entry.uid === user.uid ||
          (normMssv && entry.mssv && entry.mssv.trim().toUpperCase() === normMssv)
      ) || null
    );
  }, [leaderboardSummary, user]);

  const userPerformance = useMemo(() => {
    const summaryTotalPlayers = leaderboardSummary?.totalPlayers || 0;
    if (!workerAudienceStats && !matchedSummaryEntry && !leaderboardSummary) return null;
    const hasLocalStats = Boolean(workerAudienceStats && workerAudienceStats.totalAnswered > 0);
    if (hasLocalStats && workerAudienceStats) {
      return {
        totalScore: workerAudienceStats.totalScore,
        scoreBreakdown: workerAudienceStats.scoreBreakdown,
        rank: matchedSummaryEntry?.rank ?? workerAudienceStats.rank,
        accuracyRate: workerAudienceStats.accuracyRate,
        correctCount: workerAudienceStats.correctCount,
        totalAnswered: workerAudienceStats.totalAnswered,
        avgLatency: workerAudienceStats.avgLatency,
        totalPlayers: Math.max(workerAudienceStats.totalPlayers, summaryTotalPlayers)
      };
    }
    if (matchedSummaryEntry) {
      return {
        totalScore: matchedSummaryEntry.totalScore,
        scoreBreakdown: matchedSummaryEntry.roundScores || { round1: 0, round2: 0, round3: 0, round4: 0 },
        rank: matchedSummaryEntry.rank,
        accuracyRate: matchedSummaryEntry.accuracyRate,
        correctCount: matchedSummaryEntry.correctAnswersCount,
        totalAnswered: matchedSummaryEntry.totalAnswered,
        avgLatency: matchedSummaryEntry.avgLatency,
        totalPlayers: Math.max(summaryTotalPlayers, workerAudienceStats?.totalPlayers || 0)
      };
    }
    if (workerAudienceStats) {
      return {
        ...workerAudienceStats,
        totalPlayers: Math.max(workerAudienceStats.totalPlayers, summaryTotalPlayers)
      };
    }
    return null;
  }, [workerAudienceStats, matchedSummaryEntry, leaderboardSummary]);

  // Round 4 (Về đích) detection for Double Down / All-In Risk
  const isVeDichRound = useMemo(() => {
    const roundKey = normalizeRoundKey(gameState.round_name || gameState.question_id || '');
    return roundKey === 'round4';
  }, [gameState.round_name, gameState.question_id]);

  // Battle Royale survival statistics (undefeated players with 100% accuracy)
  const survivalStats: SurvivalStats = useMemo(() => {
    const localStats = workerAudienceStats?.survivalStats;
    const summaryTotal = leaderboardSummary?.totalPlayers || 0;
    const summarySurvivors = leaderboardSummary?.survivorsCount;
    const summaryRate = leaderboardSummary?.survivalRate;

    if (localStats && localStats.totalContestants > 0) {
      return {
        ...localStats,
        totalContestants: Math.max(localStats.totalContestants, summaryTotal),
      };
    }
    if (summaryTotal > 0) {
      return {
        survivorsCount: typeof summarySurvivors === 'number' ? summarySurvivors : summaryTotal,
        totalContestants: summaryTotal,
        isUserAlive: localStats?.isUserAlive ?? true,
        survivalRate: typeof summaryRate === 'number' ? summaryRate : 100,
      };
    }
    return localStats || {
      survivorsCount: 0,
      totalContestants: 0,
      isUserAlive: true,
      survivalRate: 100
    };
  }, [workerAudienceStats, leaderboardSummary]);

  // Streak calculations (strictly NO point multiplier, purely gamification & combo sound)
  const streakStats = useMemo(() => {
    const history = workerAudienceStats?.history || [];
    let currentStreak = 0;
    let maxStreak = 0;
    let temp = 0;
    for (const item of history) {
      if (item.isCorrect) {
        temp++;
        if (temp > maxStreak) maxStreak = temp;
      } else {
        temp = 0;
      }
    }
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].isCorrect) {
        currentStreak++;
      } else {
        break;
      }
    }
    return { currentStreak, maxStreak };
  }, [workerAudienceStats?.history]);

  const offlineNoticeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showSavedLocallyNoticeIfOffline = useCallback((forceFallback = false) => {
    const isOfflineBackupOn = syncService.isOfflineModeEnabled();
    const isDisconnected = !syncService.getIsFirebaseConnected() || !navigator.onLine;
    if (!forceFallback && !isDisconnected) return;

    const msg = isOfflineBackupOn
      ? (localLanguage !== 'vi'
          ? '📶 WiFi/4G disconnected! Offline Mode saved your answer locally — will auto-sync on reconnect.'
          : '📶 Mất kết nối mạng! Chế độ Ngoại tuyến đã lưu đáp án cục bộ, sẽ tự đồng bộ khi có WiFi/4G lại.')
      : (localLanguage !== 'vi'
          ? '⚠️ Network lost & Offline Mode is OFF — answer not saved. Enable Offline Mode in Settings.'
          : '⚠️ Mất mạng và Chế độ Ngoại tuyến đang TẮT — không thể lưu đáp án. Hãy bật trong Cài đặt.');

    setOfflineNotice(msg);
    if (offlineNoticeTimeoutRef.current) clearTimeout(offlineNoticeTimeoutRef.current);
    offlineNoticeTimeoutRef.current = setTimeout(() => setOfflineNotice(null), 7500);
  }, [localLanguage]);

  // Listen for sync completion notifications emitted by syncService
  useEffect(() => {
    const handleOfflineSyncCompleted = (e: Event) => {
      const detail = (e as CustomEvent<{ syncedCount?: number; remainingCount?: number }>).detail;
      const syncedCount = detail?.syncedCount || 0;
      if (syncedCount > 0) {
        const msg = localLanguage !== 'vi'
          ? `✅ Synced ${syncedCount} offline quiz item(s) to Firebase!`
          : `✅ Đã tự động đồng bộ ${syncedCount} mục tiến trình ngoại tuyến lên Firebase!`;
        setOfflineNotice(msg);
        soundFx.playTing();
        if (offlineNoticeTimeoutRef.current) clearTimeout(offlineNoticeTimeoutRef.current);
        offlineNoticeTimeoutRef.current = setTimeout(() => setOfflineNotice(null), 4500);
      }
    };

    window.addEventListener('bti_offline_sync_completed', handleOfflineSyncCompleted);
    return () => {
      window.removeEventListener('bti_offline_sync_completed', handleOfflineSyncCompleted);
      if (offlineNoticeTimeoutRef.current) clearTimeout(offlineNoticeTimeoutRef.current);
    };
  }, [localLanguage]);

  // Tab-switch / focus departure detection during active question
  useEffect(() => {
    if (gameState.status !== 'ACTIVE' || hasVotedThisQuestion) return;

    const handleVisibilityOrBlur = () => {
      if (document.hidden && gameState.status === 'ACTIVE' && !hasVotedThisQuestion) {
        tabSwitchCountRef.current += 1;
        setTabSwitchCount(tabSwitchCountRef.current);
        setShowTabSwitchWarning(true);
        soundFx.playAlarm();
        vibrateWarning();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrBlur);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrBlur);
    };
  }, [gameState.status, hasVotedThisQuestion]);

  useEffect(() => {
    if (!showTabSwitchWarning) return;
    const timer = setTimeout(() => {
      setShowTabSwitchWarning(false);
    }, 4500);
    return () => clearTimeout(timer);
  }, [showTabSwitchWarning]);

  // AI Voice TTS toggle
  const handleToggleSpeakQuestion = () => {
    if (isSpeakingQuestion) {
      aiExplanationService.stopSpeech();
      setIsSpeakingQuestion(false);
    } else {
      setIsSpeakingQuestion(true);
      aiExplanationService.speakQuestionText(
        activeQuestionText,
        localLanguage,
        () => setIsSpeakingQuestion(false),
        () => setIsSpeakingQuestion(false),
        {
          options: activeOptions || gameState.options,
          roundType: gameState.round_type,
          eliminatedOptions: gameState.eliminated_options,
          correctKey: gameState.correct_key,
          explanation: activeExplanation,
          isReveal: gameState.status === 'REVEAL'
        }
      );
    }
  };

  // Unified handler: Toggles AI Answer reading ON/OFF and controls active playback
  const handleToggleSpeakAnswer = useCallback(() => {
    soundFx.playClick();
    vibrateTap();

    const isActuallySpeaking = isSpeakingQuestion || (typeof window !== 'undefined' && Boolean(window.speechSynthesis?.speaking));

    if (isActuallySpeaking || autoSpeakAnswer) {
      // 1. Cancel any pending delayed playback timeout
      if (autoSpeakTimeoutRef.current) {
        clearTimeout(autoSpeakTimeoutRef.current);
        autoSpeakTimeoutRef.current = null;
      }

      // 2. Stop speech immediately and unconditionally
      aiExplanationService.stopSpeech();
      setIsSpeakingQuestion(false);

      // 3. Turn OFF auto speak state & localStorage
      setAutoSpeakAnswer(false);
      autoSpeakAnswerRef.current = false;
      if (typeof window !== 'undefined') {
        localStorage.setItem('bti_auto_speak_answer', 'false');
      }
    } else {
      // Currently OFF and NOT speaking -> Turn ON & speak current answer if on REVEAL screen
      setAutoSpeakAnswer(true);
      autoSpeakAnswerRef.current = true;
      if (typeof window !== 'undefined') {
        localStorage.setItem('bti_auto_speak_answer', 'true');
      }
      if (gameState.status === 'REVEAL' && gameState.correct_key) {
        lastSpokenCorrectAnswerQIdRef.current = gameState.question_id;
        if (autoSpeakTimeoutRef.current) {
          clearTimeout(autoSpeakTimeoutRef.current);
          autoSpeakTimeoutRef.current = null;
        }
        setIsSpeakingQuestion(true);
        aiExplanationService.speakCorrectAnswer(
          {
            options: activeOptions || gameState.options,
            roundType: gameState.round_type,
            correctKey: gameState.correct_key,
            explanation: activeExplanation || gameState.explanation
          },
          localLanguage,
          () => setIsSpeakingQuestion(false),
          () => setIsSpeakingQuestion(false)
        );
      }
    }
  }, [
    autoSpeakAnswer,
    isSpeakingQuestion,
    gameState.status,
    gameState.question_id,
    gameState.correct_key,
    gameState.options,
    gameState.round_type,
    gameState.explanation,
    activeOptions,
    activeExplanation,
    localLanguage
  ]);

  const handleToggleAutoSpeakAnswer = handleToggleSpeakAnswer;

  // Automatically trigger reading of correct answer after timer expires or when revealed by Admin
  const triggerAutoSpeakCorrectAnswer = useCallback(() => {
    if (!autoSpeakAnswerRef.current) return;
    const qId = gameState.question_id;
    if (!qId || !gameState.correct_key) return;
    if (lastSpokenCorrectAnswerQIdRef.current === qId) return;

    lastSpokenCorrectAnswerQIdRef.current = qId;

    if (autoSpeakTimeoutRef.current) {
      clearTimeout(autoSpeakTimeoutRef.current);
    }

    // Allow reveal chime / fanfare sound effects to lead before AI voice begins
    autoSpeakTimeoutRef.current = setTimeout(() => {
      if (!autoSpeakAnswerRef.current) return;
      setIsSpeakingQuestion(true);
      aiExplanationService.speakCorrectAnswer(
        {
          options: activeOptions || gameState.options,
          roundType: gameState.round_type,
          correctKey: gameState.correct_key,
          explanation: activeExplanation || gameState.explanation
        },
        localLanguage,
        () => setIsSpeakingQuestion(false),
        () => setIsSpeakingQuestion(false)
      );
    }, 450);
  }, [gameState.question_id, gameState.correct_key, gameState.options, gameState.round_type, gameState.explanation, activeOptions, activeExplanation, localLanguage]);

  // Automatic Answer TTS Effect: Triggers after timer expiration or when Admin reveals answer
  useEffect(() => {
    if (gameState.status === 'ACTIVE') {
      lastSpokenCorrectAnswerQIdRef.current = null;
      if (autoSpeakTimeoutRef.current) {
        clearTimeout(autoSpeakTimeoutRef.current);
        autoSpeakTimeoutRef.current = null;
      }
      return;
    }

    const isTimerExpired = isTimeExpired && gameState.status === 'LOCKED';
    const isRevealed = gameState.status === 'REVEAL';

    if ((isRevealed || isTimerExpired) && gameState.correct_key) {
      triggerAutoSpeakCorrectAnswer();
    }
  }, [gameState.status, gameState.correct_key, isTimeExpired, gameState.question_id, triggerAutoSpeakCorrectAnswer]);

  // AI Instant Explanation trigger
  const handleRequestAiExplanation = async () => {
    if (isAiExplaining) return;
    setIsAiExplaining(true);
    try {
      const text = await aiExplanationService.getInstantExplanation({
        id: gameState.question_id,
        question_text: gameState.question_text,
        options: gameState.options,
        correct_key: gameState.correct_key,
        explanation: gameState.explanation
      }, localLanguage);
      setAiExplanation(text);
      soundFx.playTing();
      vibrateTap();
    } catch (err: any) {
      setAiExplanation(err?.message || 'Không thể tạo giải thích AI lúc này.');
      soundFx.playAlarm();
    } finally {
      setIsAiExplaining(false);
    }
  };

  // Derive user's current response for this question
  const userResponse = user ? responses[user.uid] : undefined;

  const prevQuestionIdRef = useRef<string>(gameState.question_id);
  const prevEliminatedCountRef = useRef<number>(gameState.eliminated_options?.length || 0);
  const lastTickTimeRef = useRef<number>(0);

  // SyncService question loading skeleton state
  const [isSyncingFromService, setIsSyncingFromService] = useState<boolean>(() =>
    syncService.getIsSyncingQuestion()
  );
  const [isTransitioningQuestion, setIsTransitioningQuestion] = useState<boolean>(false);
  const [waitTimerTick, setWaitTimerTick] = useState<number>(0);

  useEffect(() => {
    const unsub = syncService.subscribeToQuestionSync((syncing) => {
      setIsSyncingFromService(syncing);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const limit = Number(gameState?.next_question_wait_limit) || 0;
    const start = Number(gameState?.next_question_wait_start) || 0;
    if (limit <= 0 || start <= 0) return;
    const remainingMs = (start + limit * 1000) - syncService.getSynchronizedNow();
    if (remainingMs <= 0) return;
    const timeoutId = setTimeout(() => {
      setWaitTimerTick(Date.now());
    }, Math.min(remainingMs + 25, 2147483647));
    return () => clearTimeout(timeoutId);
  }, [gameState?.next_question_wait_limit, gameState?.next_question_wait_start]);

  const showQuestionSkeleton = useMemo(() => {
    return shouldShowQuestionSkeleton({
      gameState,
      isSyncingFromService:
        isSyncingFromService || (localLanguage !== 'vi' && isTranslating && !localTranslation),
      isTransitioningQuestion,
      nowMs: syncService.getSynchronizedNow()
    });
  }, [
    gameState,
    isSyncingFromService,
    localLanguage,
    isTranslating,
    localTranslation,
    isTransitioningQuestion,
    waitTimerTick
  ]);

  // Initialize or restore user choice for current question
  useEffect(() => {
    if (user?.uid && responses[user.uid]) {
      setSelectedChoice(responses[user.uid].choice);
      setShortAnswerText(responses[user.uid].choice);
      setHasVotedThisQuestion(true);
      if (responses[user.uid].isDoubleDown) {
        setIsDoubleDownActive(true);
      }
      if (restoredMultiplierQIdRef.current !== gameState.question_id) {
        setConfidenceMultiplier(normalizeConfidenceMultiplier(responses[user.uid].confidenceMultiplier));
        restoredMultiplierQIdRef.current = gameState.question_id;
      }
    } else if (prevQuestionIdRef.current !== gameState.question_id) {
      // Trigger brief skeleton transition while new question data settles from syncService
      setIsTransitioningQuestion(true);
      const skeletonTimer = setTimeout(() => {
        setIsTransitioningQuestion(false);
      }, 360);

      // Distinct long-pulse haptic feedback upon receiving a new question
      vibrateNewQuestion();
      setSelectedChoice('');
      setShortAnswerText('');
      setVcnvPrediction('');
      setIsEditingVcnv(false);
      setHasVotedThisQuestion(false);
      hasAutoSubmittedRef.current = false;
      setTfChoices({});
      setIsDoubleDownActive(false);
      setConfidenceMultiplier(1.0);
      setIsSyncingMultiplier(false);
      restoredMultiplierQIdRef.current = '';
      if (multiplierSyncTimerRef.current) {
        clearTimeout(multiplierSyncTimerRef.current);
        multiplierSyncTimerRef.current = null;
      }
      aiExplanationService.stopSpeech();
      setIsSpeakingQuestion(false);
      setAiExplanation('');
      setTabSwitchCount(0);
      tabSwitchCountRef.current = 0;
      setShowTabSwitchWarning(false);
      prevQuestionIdRef.current = gameState.question_id;
      return () => clearTimeout(skeletonTimer);
    }
  }, [gameState.question_id, responses, user?.uid]);

  // Clean up speech synthesis & multiplier debounce timer on component unmount
  useEffect(() => {
    return () => {
      aiExplanationService.stopSpeech();
      if (multiplierSyncTimerRef.current) {
        clearTimeout(multiplierSyncTimerRef.current);
      }
    };
  }, []);

  // Tactile feedback on 50:50 option elimination
  useEffect(() => {
    const currCount = gameState.eliminated_options?.length || 0;
    if (currCount > prevEliminatedCountRef.current) {
      vibrateLifeline();
    }
    prevEliminatedCountRef.current = currCount;
  }, [gameState.eliminated_options]);

  // Synchronized countdown timer watcher: only flips isTimeExpired boolean at boundary
  // so 1Hz visual countdown updates stay completely isolated inside CountdownTimer.
  useEffect(() => {
    if (gameState.status !== 'ACTIVE') {
      setIsTimeExpired(false);
      return;
    }

    const computeTime = () => {
      if (gameState.is_timer_paused) {
        return typeof gameState.paused_remaining_seconds === 'number'
          ? Math.max(0, gameState.paused_remaining_seconds)
          : gameState.time_limit;
      }
      if (!gameState.server_start_time) {
        return gameState.time_limit;
      }
      const now = syncService.getSynchronizedNow();
      const elapsedSec = Math.floor((now - gameState.server_start_time) / 1000);
      const remaining = Math.max(0, gameState.time_limit - elapsedSec);
      return remaining;
    };

    const initialRem = computeTime();
    setIsTimeExpired(initialRem <= 0);

    if (gameState.is_timer_paused) {
      return;
    }

    const interval = setInterval(() => {
      const remaining = computeTime();
      const expired = remaining <= 0;
      setIsTimeExpired(prev => (prev === expired ? prev : expired));

      // Play tick sounds & tactile countdown tick
      if (remaining > 0 && remaining <= 5 && Date.now() - lastTickTimeRef.current >= 950) {
        lastTickTimeRef.current = Date.now();
        soundFx.playTick(true);
        if (remaining <= 3) {
          vibrateCountdownCritical();
        }
      } else if (remaining > 5 && Date.now() - lastTickTimeRef.current >= 950) {
        lastTickTimeRef.current = Date.now();
        soundFx.playTick(false);
      }

      if (remaining === 0 && prevStatusRef.current === 'ACTIVE') {
        soundFx.playLock();
        vibrateRoundEnd();
        autoSubmitFnRef.current();
      }
    }, 250);

    return () => clearInterval(interval);
  }, [gameState.status, gameState.server_start_time, gameState.time_limit, gameState.is_timer_paused, gameState.paused_remaining_seconds]);

  // Handle status transition audio, haptics & confetti
  useEffect(() => {
    if (prevStatusRef.current !== gameState.status) {
      if (gameState.status === 'ACTIVE') {
        soundFx.playStartRound();
        vibrateNewQuestion();
      } else if (gameState.status === 'LOCKED') {
        soundFx.playLock();
        // Short-staccato pulse pattern when a round ends / locks
        vibrateRoundEnd();
        autoSubmitFnRef.current();
      } else if (gameState.status === 'REVEAL') {
        autoSubmitFnRef.current();
        const hasAnswered = Boolean(user?.uid && responses[user.uid]?.choice);
        const isUserCorrect = user?.uid && (responses[user.uid]?.choice || '').trim().toUpperCase() === (gameState.correct_key || '').trim().toUpperCase();
        soundFx.playReveal(Boolean(isUserCorrect));
        if (isUserCorrect) {
          vibrateCorrect();
          // Combo FX audio when on a winning streak (strictly NO point multiplier)
          if (streakStats.currentStreak >= 2) {
            soundFx.playStreakCombo(streakStats.currentStreak);
          }
          try {
            confetti({
              particleCount: 80,
              spread: 70,
              origin: { y: 0.6 }
            });
          } catch {}
        } else if (hasAnswered) {
          vibrateWrong();
        }
      }
      prevStatusRef.current = gameState.status;
    }
  }, [gameState.status, gameState.correct_key, user?.uid, responses]);

  const isSingleSubmitRound = useMemo(() => {
    return ['TRUE_FALSE', 'IMAGE_POLL', 'TRUE_FALSE_4', 'SEQUENCING', 'SHORT_ANSWER', 'FILL_IN_BLANK'].includes(
      gameState.round_type
    );
  }, [gameState.round_type]);

  const handleConfidenceMultiplierChange = useCallback(
    (nextMultiplier: number) => {
      const normalized = normalizeConfidenceMultiplier(nextMultiplier);
      setConfidenceMultiplier(normalized);

      if (
        hasVotedThisQuestion &&
        selectedChoice &&
        !isSingleSubmitRound &&
        gameState.status === 'ACTIVE' &&
        !isTimeExpired &&
        user?.uid
      ) {
        if (multiplierSyncTimerRef.current) {
          clearTimeout(multiplierSyncTimerRef.current);
        }
        setIsSyncingMultiplier(true);
        multiplierSyncTimerRef.current = setTimeout(async () => {
          const now = Date.now();
          const existingLatency = responses?.[user.uid]?.latency_sec;
          const computedLatency = gameState.server_start_time
            ? Number(Math.max(0.1, (now - gameState.server_start_time) / 1000).toFixed(2))
            : 1.0;

          const updatedPayload: UserResponse = {
            choice: selectedChoice,
            timestamp: now,
            latency_sec: existingLatency ?? computedLatency,
            confidenceMultiplier: normalized,
            isDoubleDown: isVeDichRound ? isDoubleDownActive : undefined,
            tabSwitchCount: tabSwitchCountRef.current > 0 ? tabSwitchCountRef.current : undefined,
            user_info: {
              name: user.name,
              mssv: user.mssv,
              uid: user.uid,
              anonymizedUid: user.anonymizedUid || user.uid
            }
          };

          try {
            await syncService.submitResponse(gameState.question_id, user.uid, updatedPayload);
          } catch (err) {
            console.warn('Sync updated confidence multiplier failed:', err);
          } finally {
            setIsSyncingMultiplier(false);
          }
        }, 300);
      }
    },
    [
      hasVotedThisQuestion,
      selectedChoice,
      isSingleSubmitRound,
      gameState.status,
      gameState.question_id,
      gameState.server_start_time,
      isTimeExpired,
      user,
      responses,
      isVeDichRound,
      isDoubleDownActive
    ]
  );

  const handleActivateDoubleDown = useCallback(() => {
    if (isDoubleDownActive || hasVotedThisQuestion) return;
    setIsDoubleDownActive(true);
    setConfidenceMultiplier(prev => Math.max(normalizeConfidenceMultiplier(prev), 2.0));
    soundFx.playAllInActivation();
    vibrateLifeline();
  }, [isDoubleDownActive, hasVotedThisQuestion]);

  // Handle Option Tap
  const handleOptionSelect = async (optionKey: string) => {
    if (!user) {
      onOpenRegister();
      return;
    }

    if (gameState.status !== 'ACTIVE' || isTimeExpired) return;

    // Check if option was eliminated in Round 3
    if (gameState.eliminated_options?.includes(optionKey)) return;

    // Tactile vibration feedback confirmation
    vibrateSubmit();

    soundFx.playClick();
    setSelectedChoice(optionKey);
    setHasVotedThisQuestion(true);
    setSubmitToast(true);
    setTimeout(() => setSubmitToast(false), 2500);

    const now = Date.now();
    const latency = gameState.server_start_time
      ? Math.max(0.1, (now - gameState.server_start_time) / 1000)
      : 1.0;

    const responsePayload: UserResponse = {
      choice: optionKey,
      timestamp: now,
      latency_sec: Number(latency.toFixed(2)),
      confidenceMultiplier: normalizeConfidenceMultiplier(confidenceMultiplier),
      isDoubleDown: isVeDichRound ? isDoubleDownActive : undefined,
      tabSwitchCount: tabSwitchCountRef.current > 0 ? tabSwitchCountRef.current : undefined,
      user_info: {
        name: user.name,
        mssv: user.mssv,
        uid: user.uid,
        anonymizedUid: user.anonymizedUid || user.uid
      }
    };

    showSavedLocallyNoticeIfOffline();
    setIsPendingSync(true);
    try {
      await syncService.submitResponse(gameState.question_id, user.uid, responsePayload);
    } catch (err) {
      console.warn('Submit response failed:', err);
      if (!syncService.isOfflineModeEnabled()) {
        setHasVotedThisQuestion(false);
        setSelectedChoice('');
        setSubmitToast(false);
        soundFx.playError();
      }
      showSavedLocallyNoticeIfOffline(true);
    } finally {
      setIsPendingSync(false);
    }
  };

  // Handle Short text submit

  const handleVcnvSubmit = async () => {
    if (!vcnvPrediction.trim() || gameState.vcnv_summary_active) return;
    if (!user) {
      onOpenRegister();
      return;
    }
    setIsPendingSync(true);
    soundFx.playClick();
    vibrateSubmit();
    showSavedLocallyNoticeIfOffline();

    const now = Date.now();
    const latency = gameState.server_start_time
      ? Math.max(0.1, (now - gameState.server_start_time) / 1000)
      : 1.0;

    try {
      await syncService.submitResponse(gameState.question_id || 'VCNV_01', user.uid, {
        choice: vcnvPrediction.trim().toUpperCase(),
        timestamp: now,
        latency_sec: Number(latency.toFixed(2)),
        confidenceMultiplier: normalizeConfidenceMultiplier(confidenceMultiplier),
        user_info: { name: user.name, mssv: user.mssv, uid: user.uid, anonymizedUid: user.anonymizedUid || user.uid }
      });
      setIsEditingVcnv(false);
    } catch (err) {
      console.warn('VCNV submit failed:', err);
      if (!syncService.isOfflineModeEnabled()) {
        soundFx.playError();
      }
      showSavedLocallyNoticeIfOffline(true);
    } finally {
      setIsPendingSync(false);
    }
  };

  const handleShortAnswerSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user) {
      onOpenRegister();
      return;
    }
    if (!shortAnswerText.trim() || gameState.status !== 'ACTIVE' || isTimeExpired) return;
    
    // Yêu cầu xác nhận thay vì gửi ngay
    setIsConfirmingShortAnswer(true);
  };

  const confirmShortAnswerSubmit = () => {
    setIsConfirmingShortAnswer(false);
    handleOptionSelect(shortAnswerText.trim().toUpperCase());
  };

  const cancelShortAnswerSubmit = () => {
    setIsConfirmingShortAnswer(false);
  };

  // Auto-submit answer when time expires across all rounds
  const autoSubmitCurrentAnswer = useCallback(async () => {
    if (!user || hasVotedThisQuestion || hasAutoSubmittedRef.current) return;
    if (responses?.[user.uid]?.choice) return;

    let candidateChoice = '';
    const roundType = gameState.round_type;

    if (roundType === 'TRUE_FALSE_4') {
      const activeKeys = Object.keys(tfChoices);
      if (activeKeys.length > 0) {
        candidateChoice = activeKeys.sort().map(k => `${k}:${tfChoices[k]}`).join(',');
      }
    } else if (roundType === 'SEQUENCING') {
      if (seqItems && seqItems.length > 0) {
        candidateChoice = seqItems.join('-');
      }
    } else if (roundType === 'SHORT_ANSWER' || roundType === 'FILL_IN_BLANK') {
      if (shortAnswerText.trim()) {
        candidateChoice = shortAnswerText.trim().toUpperCase();
      }
    } else if (roundType === 'VCNV') {
      if (shortAnswerText.trim()) {
        candidateChoice = shortAnswerText.trim().toUpperCase();
      } else if (selectedChoice) {
        candidateChoice = selectedChoice;
      }
    } else {
      // MULTIPLE_CHOICE, BLIND_POLL, IMAGE_POLL, TRUE_FALSE, ELIMINATION_6, etc.
      if (selectedChoice && !gameState.eliminated_options?.includes(selectedChoice)) {
        candidateChoice = selectedChoice;
      }
    }

    let didSubmitAny = false;

    // 1. Submit main question answer if candidateChoice is available
    if (candidateChoice) {
      hasAutoSubmittedRef.current = true;
      didSubmitAny = true;
      setSelectedChoice(candidateChoice);
      setHasVotedThisQuestion(true);
      setIsConfirmingShortAnswer(false);

      const now = Date.now();
      const latency = gameState.server_start_time
        ? Math.max(0.1, (now - gameState.server_start_time) / 1000)
        : Number(gameState.time_limit || 15);

      const responsePayload: UserResponse = {
        choice: candidateChoice,
        timestamp: now,
        latency_sec: Number(latency.toFixed(2)),
        confidenceMultiplier: normalizeConfidenceMultiplier(confidenceMultiplier),
        isDoubleDown: isVeDichRound ? isDoubleDownActive : undefined,
        tabSwitchCount: tabSwitchCountRef.current > 0 ? tabSwitchCountRef.current : undefined,
        user_info: {
          name: user.name,
          mssv: user.mssv,
          uid: user.uid,
          anonymizedUid: user.anonymizedUid || user.uid
        }
      };

      showSavedLocallyNoticeIfOffline();
      setIsPendingSync(true);
      try {
        await syncService.submitResponse(gameState.question_id, user.uid, responsePayload);
      } catch (err) {
        console.warn('Auto submit response failed:', err);
        if (!syncService.isOfflineModeEnabled()) {
          setHasVotedThisQuestion(false);
          setSelectedChoice('');
        }
        showSavedLocallyNoticeIfOffline(true);
      } finally {
        setIsPendingSync(false);
      }
    }

    // 2. Also handle VCNV Keyword Prediction if typed and pending
    if (roundType === 'VCNV' && vcnvPrediction.trim() && !gameState.vcnv_summary_active) {
      hasAutoSubmittedRef.current = true;
      didSubmitAny = true;
      setIsEditingVcnv(false);
      const now = Date.now();
      const latency = gameState.server_start_time
        ? Math.max(0.1, (now - gameState.server_start_time) / 1000)
        : 1.0;
      try {
        await syncService.submitResponse(gameState.question_id || 'VCNV_01', user.uid, {
          choice: vcnvPrediction.trim().toUpperCase(),
          timestamp: now,
          latency_sec: Number(latency.toFixed(2)),
          confidenceMultiplier: normalizeConfidenceMultiplier(confidenceMultiplier),
          user_info: { name: user.name, mssv: user.mssv, uid: user.uid, anonymizedUid: user.anonymizedUid || user.uid }
        });
      } catch (err) {
        console.warn('Auto submit VCNV prediction failed:', err);
      }
    }

    // 3. Also handle VCNV Risk Box prediction if typed and not submitted
    if (roundType === 'VCNV' && !hasSubmittedRisk && (riskAnswerText.trim() || riskCnvText.trim())) {
      hasAutoSubmittedRef.current = true;
      didSubmitAny = true;
      setHasSubmittedRisk(true);
      setIsEditingRisk(false);
      const syncNow = syncService.getSynchronizedNow();
      const latency = Number(((syncNow - (gameState.vcnv_risk_start_time || syncNow)) / 1000).toFixed(2));
      if (riskAnswerText.trim()) {
        try {
          await syncService.submitResponse('VCNV_RISK', user.uid, {
            choice: riskAnswerText.trim().toUpperCase(),
            timestamp: syncNow,
            latency_sec: latency,
            confidenceMultiplier: normalizeConfidenceMultiplier(confidenceMultiplier),
            user_info: { name: user.name, mssv: user.mssv, uid: user.uid, anonymizedUid: user.anonymizedUid || user.uid }
          });
        } catch (err) {
          console.warn('Auto submit VCNV risk answer failed:', err);
        }
      }
      if (riskCnvText.trim()) {
        try {
          await syncService.submitResponse(gameState.question_id || 'VCNV_01', user.uid, {
            choice: riskCnvText.trim().toUpperCase(),
            timestamp: syncNow,
            latency_sec: latency,
            confidenceMultiplier: normalizeConfidenceMultiplier(confidenceMultiplier),
            user_info: { name: user.name, mssv: user.mssv, uid: user.uid, anonymizedUid: user.anonymizedUid || user.uid }
          });
        } catch (err) {
          console.warn('Auto submit VCNV risk keyword failed:', err);
        }
      }
    }

    if (didSubmitAny) {
      soundFx.playClick();
      vibrateSubmit();
      setAutoSubmitToast(true);
      setTimeout(() => setAutoSubmitToast(false), 4000);
    }
  }, [
    user,
    hasVotedThisQuestion,
    responses,
    gameState,
    selectedChoice,
    shortAnswerText,
    seqItems,
    tfChoices,
    vcnvPrediction,
    riskAnswerText,
    riskCnvText,
    hasSubmittedRisk,
    isDoubleDownActive,
    isVeDichRound,
    confidenceMultiplier
  ]);

  useEffect(() => {
    autoSubmitFnRef.current = autoSubmitCurrentAnswer;
  });

  // Calculate vote statistics for Reveal state
  const tfStats = useMemo(() => {
    if (gameState.round_type !== 'TRUE_FALSE_4') return null;
    const counts: Record<string, { D: number; S: number; total: number }> = {};
    Object.keys(gameState.options || {}).forEach(k => {
      counts[k] = { D: 0, S: 0, total: 0 };
    });

    (Object.values(responses || {}) as UserResponse[]).forEach(r => {
      if (!r.choice) return;
      const parts = r.choice.split(',');
      parts.forEach(part => {
        const [k, v] = part.split(':');
        if (k && counts[k]) {
          const val = v ? v.trim().toUpperCase() : '';
          if (val === 'Đ' || val === 'T') {
            counts[k].D += 1;
            counts[k].total += 1;
          } else if (val === 'S' || val === 'F') {
            counts[k].S += 1;
            counts[k].total += 1;
          }
        }
      });
    });
    return counts;
  }, [gameState.round_type, responses, gameState.options]);

  const shortStats = useMemo(() => {
    const isShort = gameState.round_type === 'SHORT_ANSWER' || gameState.round_type === 'FILL_IN_BLANK' || gameState.round_type === 'SEQUENCING';
    const isVcnv = gameState.round_type === 'VCNV' || gameState.question_id?.startsWith('VCNV');
    if (!isShort && !isVcnv) return null;
    const groups: Record<string, { count: number; raw: string }> = {};
    let totalValid = 0;
    (Object.values(responses || {}) as UserResponse[]).forEach(r => {
      if (!r.choice) return;
      const val = r.choice.trim().toUpperCase();
      if (!val) return;
      if (!groups[val]) groups[val] = { count: 0, raw: val };
      groups[val].count += 1;
      totalValid += 1;
    });

    const list = Object.values(groups).sort((a, b) => b.count - a.count).slice(0, 10);
    return { list, total: totalValid };
  }, [gameState.round_type, responses]);

  const voteStats = useMemo(() => {
    const totalVotes = Object.keys(responses).length;
    const counts: Record<string, number> = {};

    (Object.values(responses) as UserResponse[]).forEach(r => {
      const c = (r.choice || '').toUpperCase();
      counts[c] = (counts[c] || 0) + 1;
    });

    return { totalVotes, counts };
  }, [responses]);

  const pollStats = useMemo(() => {
    if (!allResponses || !gameState.question_id) return { total: 0, percentages: {} };
    const responsesForQ = allResponses[gameState.question_id] || {};
    const total = Object.keys(responsesForQ).length;
    const counts: Record<string, number> = {};
    Object.values(responsesForQ).forEach((r: any) => {
      const val = (r.choice || '').trim().toUpperCase();
      if (val) counts[val] = (counts[val] || 0) + 1;
    });
    const percentages: Record<string, number> = {};
    Object.keys(gameState.options || {}).forEach(k => {
      percentages[k] = total > 0 ? Math.round(((counts[k.toUpperCase()] || 0) / total) * 100) : 0;
    });
    return { total, percentages };
  }, [allResponses, gameState.question_id, gameState.options]);



  // Keyboard shortcut support for rapid voting and global PC desktop hotkeys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const rawKey = e.key;
      const keyUpper = rawKey.toUpperCase();

      // Track key press for visual keyboard animation in desktop sidebar
      setLastKeyPressed(keyUpper);
      const timer = setTimeout(() => {
        setLastKeyPressed('');
      }, 350);

      // Global PC hotkeys:
      if (keyUpper === 'F') {
        e.preventDefault();
        soundFx.playClick();
        vibrateTap();
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
        return () => clearTimeout(timer);
          }

      // Disable in-game shortcuts in Waiting Room
      if (gameState.event_schedule?.enabled && gameState.event_schedule.status === 'SCHEDULED') {
        return () => clearTimeout(timer);
      }

      if (keyUpper === 'M') {
        e.preventDefault();
        const nextState = !soundFx.isEnabled();
        soundFx.setEnabled(nextState);
        if (nextState) soundFx.playClick();
        return () => clearTimeout(timer);
          }

      if (keyUpper === 'T' && onToggleHighContrast) {
        e.preventDefault();
        soundFx.playClick();
        vibrateTap();
        onToggleHighContrast();
        return () => clearTimeout(timer);
      }

      if (keyUpper === 'V' && onToggleStageFocus) {
        e.preventDefault();
        soundFx.playClick();
        vibrateTap();
        onToggleStageFocus();
        return () => clearTimeout(timer);
      }

      if (keyUpper === 'Q' && onOpenQAModal) {
        e.preventDefault();
        soundFx.playClick();
        vibrateTap();
        onOpenQAModal();
        return () => clearTimeout(timer);
          }

      if (keyUpper === 'B' && onOpenLeaderboard) {
        e.preventDefault();
        soundFx.playClick();
        vibrateTap();
        onOpenLeaderboard();
        return () => clearTimeout(timer);
      }

      if (keyUpper === 'L' && onOpenLogModal) {
        e.preventDefault();
        soundFx.playClick();
        vibrateTap();
        onOpenLogModal();
        return () => clearTimeout(timer);
      }

      if (keyUpper === 'S') {
        e.preventDefault();
        soundFx.playClick();
        setIsShareModalOpen(true);
        return () => clearTimeout(timer);
          }

      if (keyUpper === 'P' && onOpenProfile) {
        e.preventDefault();
        soundFx.playClick();
        onOpenProfile();
        return () => clearTimeout(timer);
          }

      // Voting / Answer Selection when ACTIVE
      if (gameState.status === 'ACTIVE' && !isTimeExpired) {
        // Enter key submission for True/False 4 or Sequencing
        if (rawKey === 'Enter') {
          if (gameState.round_type === 'TRUE_FALSE_4') {
            e.preventDefault();
            handleSubmitTf();
            return () => clearTimeout(timer);
          }
          if (gameState.round_type === 'SEQUENCING') {
            e.preventDefault();
            handleSequencingSubmit();
            return () => clearTimeout(timer);
          }
          if (gameState.round_type === 'SHORT_ANSWER') {
            e.preventDefault();
            handleShortAnswerSubmit();
            return () => clearTimeout(timer);
          }
        }

        if (gameState.options) {
          const optionKeys = Object.keys(gameState.options);
          if (optionKeys.length > 0) {
            // 1. Dynamic Number Keys '1'..'9': map to option at visual slot index (0-based)
            if (/^[1-9]$/.test(rawKey)) {
              const slotIdx = parseInt(rawKey, 10) - 1;
              if (slotIdx >= 0 && slotIdx < optionKeys.length) {
                e.preventDefault();
                handleOptionSelect(optionKeys[slotIdx]);
                return () => clearTimeout(timer);
          }
            }

            // 2. Direct Letter Keys (e.g. 'A', 'B', 'C', 'D'): select option key if present
            if (gameState.options[keyUpper]) {
              e.preventDefault();
              handleOptionSelect(keyUpper);
              return () => clearTimeout(timer);
          }
          }
        }
      }

      return () => clearTimeout(timer);
          }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState.status, isTimeExpired, gameState.options, gameState.round_type, user, onToggleHighContrast, onToggleStageFocus, onOpenQAModal, onOpenLogModal, onOpenProfile]);

  const streakBadgeElement = useMemo(() => {
    if (streakStats.currentStreak < 2) return null;
    return (
      <div
        className="flex items-center gap-1 px-2.5 py-0.5 rounded-[2px] text-xs font-mono font-black bg-amber-500/20 text-amber-300 border border-amber-400/40 animate-pulse"
        title={`Chuỗi thắng: ${streakStats.currentStreak} câu liên tiếp!`}
      >
        <Flame className="w-3.5 h-3.5 text-amber-400" />
        <span>x{streakStats.currentStreak}</span>
      </div>
    );
  }, [streakStats.currentStreak]);

  
  const renderContent = () => {

  // ==========================================
  // EVENT LIFECYCLE: PRE-EVENT SCHEDULE GATE (ANTI-LEAK WAITING ROOM)
  // Protects contest content from leaking before official start
  // ==========================================
  if (gameState.event_schedule?.enabled && gameState.event_schedule.status === 'SCHEDULED') {
    return (
      <div className="relative w-full">
        <EventWaitingRoom
          gameState={gameState}
          user={user}
          activeCount={survivalStats?.totalContestants || 1}
          onOpenRegister={onOpenRegister}
          onOpenProfile={onOpenProfile}
          isWakeLockSupported={isWakeLockSupported}
          isWakeLockLocked={isWakeLockLocked}
          onToggleWakeLock={onToggleWakeLock}
        />
        <React.Suspense fallback={null}>
          <AudienceSurveyModal
            gameState={gameState}
            user={user}
          />
        </React.Suspense>
      </div>
    );
  }

  // ==========================================
  // EVENT LIFECYCLE: CONCLUDED STAGE (POST-EVENT SUMMARY & SURVEY)
  // ==========================================
  if (gameState.event_schedule?.enabled && gameState.event_schedule.status === 'CONCLUDED') {
    if (showConcludedLeaderboard) {
      return (
        <div className="relative w-full min-h-[calc(100dvh-5rem)] flex flex-col z-50 animate-fadeIn">
          {/* Top Return Navigation Bar */}
          <div className="sticky top-0 z-30 flex items-center justify-between p-3.5 bg-slate-950/90 backdrop-blur-md border-b border-amber-500/20 shadow-lg">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-[2px] bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-white font-mono uppercase tracking-wider">
                  Bảng Xếp Hạng Chung Cuộc
                </h3>
                <p className="text-[10px] text-amber-200/60 font-mono">
                  Beyond The Internet 2027
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                vibrateTap();
                setShowConcludedLeaderboard(false);
              }}
              className="px-3 py-1.5 rounded-[2px] bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-bold font-mono flex items-center gap-1.5 transition cursor-pointer shadow active:scale-95"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay Lại Tổng Kết</span>
            </button>
          </div>

          <div className="flex-1 w-full p-2 sm:p-4">
            <React.Suspense fallback={null}>
              <Leaderboard
                allResponses={allResponses || {}}
                leaderboardSummary={leaderboardSummary}
                gameState={gameState}
                activeCount={1}
                isAudienceView={true}
                onClose={() => setShowConcludedLeaderboard(false)}
              />
            </React.Suspense>
          </div>
        </div>
      );
    }

    return (
      <div className="relative w-full">
        <EventConcludedView
          gameState={gameState}
          user={user}
          userScore={userPerformance?.totalScore || 0}
          userRank={typeof userPerformance?.rank === 'number' ? userPerformance.rank : undefined}
          correctCount={userPerformance?.correctCount || 0}
          totalAnswered={userPerformance?.totalAnswered || 0}
          onOpenLeaderboard={() => {
            soundFx.playClick();
            vibrateTap();
            setShowConcludedLeaderboard(true);
          }}
          onOpenAchievementCard={() => {
            soundFx.playClick();
            vibrateTap();
            setIsPostMatchModalOpen(true);
          }}
          onOpenSurvey={() => {
            if (typeof window !== 'undefined') {
              localStorage.setItem('BTI_SURVEY_FORCE_PREVIEW', 'true');
              window.dispatchEvent(new Event('storage'));
              window.dispatchEvent(new CustomEvent('bti_open_survey'));
            }
          }}
        />
        <React.Suspense fallback={null}>
          <AudienceSurveyModal
            gameState={gameState}
            user={user}
          />
        </React.Suspense>
      </div>
    );
  }

  if (gameState.match_break?.active) {
    return (
      <div className="relative w-full min-h-[calc(100dvh-5rem)] flex flex-col justify-center items-center p-3 sm:p-6 animate-fadeIn">
        <MatchBreakAudienceOverlay
          gameState={gameState}
          activeCount={survivalStats?.totalContestants || 1}
        />
        <React.Suspense fallback={null}>
          <AudienceSurveyModal
            gameState={gameState}
            user={user}
          />
        </React.Suspense>
      </div>
    );
  }

  if (gameState.panic_mode) {
    return (
      <React.Suspense fallback={null}>
        <ClientLandingPage gameState={gameState} isPanic={true} />
      </React.Suspense>
    );
  }
  const isPredictorDraw = Boolean(
    gameState.lucky_draw &&
    gameState.lucky_draw.status !== 'IDLE' &&
    (gameState.lucky_draw.is_predictor_draw || gameState.lucky_draw.filter_mode === 'CORRECT_PREDICTION')
  );

  if (!isPredictorDraw && (gameState.active_module === 'LUCKY_DRAW' || (gameState.lucky_draw && gameState.lucky_draw.status !== 'IDLE'))) {
    return (
      <React.Suspense fallback={null}>
        <LuckyDrawAudience gameState={gameState} currentUserInfo={user} />
      </React.Suspense>
    );
  }

  if (gameState.show_summary) {
    return (
      <div className="flex-1 w-full h-full relative z-50">
        <React.Suspense fallback={null}>
          <Leaderboard
            allResponses={allResponses || {}}
            leaderboardSummary={leaderboardSummary}
            gameState={gameState}
            activeCount={1}
            isAudienceView={true}
          />
        </React.Suspense>
      </div>
    );
  }

  // If user is not yet registered, show prompt
  if (!user) {
    return (
      <div
        id="audience-unregistered-banner"
        className="min-h-[calc(100dvh-10rem)] flex items-center justify-center p-4 pb-8"
      >
        <div className="max-w-md w-full fluent-box rounded-[4px] p-6 sm:p-8 text-center text-white shadow-2xl relative overflow-hidden">
          <div className="w-16 h-16 rounded-[4px] bg-[#F7CAC9] flex items-center justify-center mx-auto mb-4 shadow-lg shadow-[#F7CAC9]/30">
            <Radio className="w-8 h-8 text-[#0D0420]" />
          </div>
          <h2 className="text-2xl font-black mb-2 tracking-tight">Beyond The Internet 2027</h2>
          <p className="text-[#B6A6D8] text-sm mb-6 leading-relaxed">
            {gameState.lobby_locked
              ? t("view_wait_mc", localLanguage)
              : t("view_welcome_reg", localLanguage)}
          </p>

          <div className="space-y-3">
            {gameState.lobby_locked ? (
              <div 
                id="audience-lobby-locked-notice"
                className="w-full bg-rose-950/80 border border-rose-500/50 text-rose-200 font-bold py-3.5 px-6 rounded-[2px] shadow-lg flex items-center justify-center gap-2 text-sm"
              >
                <Lock className="w-4 h-4 text-rose-400" />
                <span>{t("view_closed_gate", localLanguage)}</span>
              </div>
            ) : (
              <button
                id="btn-audience-start-onboarding"
                type="button"
                aria-label={t("view_reg_now", localLanguage)}
                onClick={onOpenRegister}
                className="w-full bg-gradient-to-r from-[#F7CAC9] to-[#F7CAC9] hover:from-[#F7CAC9] text-[#0D0420] font-bold py-3.5 px-6 rounded-[2px] shadow-lg shadow-[#F7CAC9]/25 flex items-center justify-center gap-2 text-sm transition hover-effect cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {t("view_reg_now", localLanguage)} <ChevronRight className="w-4 h-4" />
              </button>
            )}

            <button
              id="btn-audience-share-unregistered"
              type="button"
              aria-label={t("view_share_qr", localLanguage)}
              onClick={() => {
                soundFx.playClick();
                setIsShareModalOpen(true);
              }}
              className="w-full py-3 px-4 rounded-[2px] fluent-box hover-effect text-[#FCEEEC] border border-[#F7CAC9]/30 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9]"
            >
              <QrCode className="w-4 h-4 text-[#F7CAC9]" />
              <span>{t("view_share_qr", localLanguage)}</span>
            </button>

            {onOpenRulesModal && (
              <button
                id="btn-audience-rules-unregistered"
                type="button"
                aria-label={localLanguage !== 'vi' ? 'Game Rules Guide' : 'Cẩm Nang Luật Chơi BTI 2027'}
                onClick={() => {
                  soundFx.playClick();
                  vibrateTap();
                  onOpenRulesModal();
                }}
                className="w-full py-3 px-4 rounded-[2px] fluent-box-nested hover:bg-white/10 text-[#F7CAC9] border border-white/15 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9]"
              >
                <Info className="w-4 h-4 text-[#F7CAC9]" />
                <span>{localLanguage !== 'vi' ? 'BTI 2027 Game Rules Guide' : 'Xem Cẩm Nang Luật Chơi BTI 2027'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Floating Quick Share Button */}

        
        <ShareGameModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          gameTitle="Beyond The Internet 2027"
          roundName={gameState.round_name || gameState.category}
        />
      </div>
    );
  }



  // ==========================================
  // STATE: EMERGENCY AD-HOC POLL OVERRIDE
  // Real-time Yes/No & Sentiment poll injected by host
  // ==========================================
  if (gameState.emergency_poll && gameState.emergency_poll.status !== 'DISMISSED') {
    return (
      <div className="min-h-[calc(100dvh-4rem)] p-3 sm:p-4 md:p-6 flex flex-col items-center justify-center">
        <EmergencyPollAudience
          gameState={gameState}
          user={user}
          allResponses={allResponses}
          onOpenRegister={onOpenRegister}
        />
      </div>
    );
  }

  // ==========================================
  // STATE: VCNV PREDICTION MODULE (ROUND 2)
  // Intercepts all other states for VCNV.
  // ==========================================
  const isVcnvRound =
    gameState.round_type === 'VCNV' ||
    Boolean(gameState.round_name?.includes('Vượt Chướng Ngại Vật')) ||
    Boolean(gameState.question_id?.startsWith('VCNV'));

  if (isVcnvRound) {
    return (
      <AudienceVcnvView
        gameState={gameState}
        user={user}
        localLanguage={localLanguage}
        isHighContrast={isHighContrast}
        onToggleHighContrast={onToggleHighContrast}
        isStageFocus={isStageFocus}
        onToggleStageFocus={onToggleStageFocus}
        isWakeLockLocked={isWakeLockLocked}
        isWakeLockSupported={isWakeLockSupported}
        onToggleWakeLock={onToggleWakeLock}
        showQuestionSkeleton={showQuestionSkeleton}
        isPendingSync={isPendingSync}
        userResponse={userResponse}
        userRiskResponse={userRiskResponse}
        riskAnswerText={riskAnswerText}
        onChangeRiskAnswerText={setRiskAnswerText}
        riskCnvText={riskCnvText}
        onChangeRiskCnvText={setRiskCnvText}
        hasSubmittedRisk={hasSubmittedRisk}
        isEditingRisk={isEditingRisk}
        onSetIsEditingRisk={setIsEditingRisk}
        onSubmitRiskAnswer={handleRiskAnswerSubmit}
        vcnvPrediction={vcnvPrediction}
        onChangeVcnvPrediction={setVcnvPrediction}
        isEditingVcnv={isEditingVcnv}
        onSetIsEditingVcnv={setIsEditingVcnv}
        onSubmitVcnv={handleVcnvSubmit}
        confidenceMultiplier={confidenceMultiplier}
        onChangeConfidenceMultiplier={setConfidenceMultiplier}
        userPerformance={userPerformance}
        selectedChoice={selectedChoice}
        hasVotedThisQuestion={hasVotedThisQuestion}
        isTimeExpired={isTimeExpired}
        lastKeyPressed={lastKeyPressed}
        isShareModalOpen={isShareModalOpen}
        onOpenShareModal={handleOpenLocalShareModal}
        onCloseShareModal={handleCloseLocalShareModal}
        onOpenProfile={onOpenProfile}
        onOpenLogModal={onOpenLogModal}
        onOpenQAModal={onOpenQAModal}
        onOpenLeaderboard={onOpenLeaderboard}
      />
    );
  }


  // ==========================================
  // STATE 1: STANDBY
  // ==========================================
  if (gameState.status === 'STANDBY') {
    return (
      <AudienceStandbyView
        gameState={gameState}
        user={user}
        localLanguage={localLanguage}
        isHighContrast={isHighContrast}
        onToggleHighContrast={onToggleHighContrast}
        isStageFocus={isStageFocus}
        onToggleStageFocus={onToggleStageFocus}
        isWakeLockLocked={isWakeLockLocked}
        isWakeLockSupported={isWakeLockSupported}
        onToggleWakeLock={onToggleWakeLock}
        userPerformance={userPerformance}
        selectedChoice={selectedChoice}
        hasVotedThisQuestion={hasVotedThisQuestion}
        isTimeExpired={isTimeExpired}
        lastKeyPressed={lastKeyPressed}
        isShareModalOpen={isShareModalOpen}
        onOpenShareModal={handleOpenLocalShareModal}
        onCloseShareModal={handleCloseLocalShareModal}
        onOpenProfile={onOpenProfile}
        onOpenLogModal={onOpenLogModal}
        onOpenQAModal={onOpenQAModal}
        onOpenLeaderboard={onOpenLeaderboard}
      />
    );
  }


  // ==========================================
  // STATE 2: ACTIVE
  // ==========================================  // ==========================================
  // STATE 2: ACTIVE
  // ==========================================
  if (gameState.status === 'ACTIVE') {
    return (
      <AudienceActiveView
        gameState={gameState}
        user={user}
        localLanguage={localLanguage}
        onChangeLanguage={handleChangeLanguage}
        activeQuestionText={activeQuestionText}
        activeOptions={activeOptions}
        isCjkQuestion={isCjkQuestion}
        isKoreanQuestion={isKoreanQuestion}
        isCjkText={isCjk}
        getLangFlag={getLangFlag}
        isLongQuestion={isLongQuestion}
        showQuestionSkeleton={showQuestionSkeleton}
        submitToast={submitToast}
        autoSubmitToast={autoSubmitToast}
        showMiniTip={showMiniTip}
        onDismissMiniTip={() => setShowMiniTip(false)}
        seqToast={seqToast}
        onDismissSeqToast={() => setSeqToast(null)}
        showTabSwitchWarning={showTabSwitchWarning}
        tabSwitchCount={tabSwitchCount}
        onDismissTabSwitchWarning={() => setShowTabSwitchWarning(false)}
        offlineNotice={offlineNotice}
        onDismissOfflineNotice={() => setOfflineNotice(null)}
        hasVotedThisQuestion={hasVotedThisQuestion}
        isPendingSync={isPendingSync}
        selectedChoice={selectedChoice}
        isTimeExpired={isTimeExpired}
        streakBadgeElement={streakBadgeElement}
        isLanguageMenuOpen={isLanguageMenuOpen}
        setIsLanguageMenuOpen={setIsLanguageMenuOpen}
        isTranslating={isTranslating}
        onRequestTranslate={handleRequestTranslate}
        isSpeakingQuestion={isSpeakingQuestion}
        onToggleSpeakQuestion={handleToggleSpeakQuestion}
        autoSpeakAnswer={autoSpeakAnswer}
        onToggleAutoSpeakAnswer={handleToggleAutoSpeakAnswer}
        audienceMediaRef={audienceMediaRef}
        confidenceMultiplier={confidenceMultiplier}
        onConfidenceMultiplierChange={handleConfidenceMultiplierChange}
        isSingleSubmitRound={isSingleSubmitRound}
        isVeDichRound={isVeDichRound}
        isDoubleDownActive={isDoubleDownActive}
        onActivateDoubleDown={handleActivateDoubleDown}
        isSyncingMultiplier={isSyncingMultiplier}
        isHighContrast={isHighContrast}
        onToggleHighContrast={onToggleHighContrast}
        isStageFocus={isStageFocus}
        onToggleStageFocus={onToggleStageFocus}
        isWakeLockLocked={isWakeLockLocked}
        isWakeLockSupported={isWakeLockSupported}
        onToggleWakeLock={onToggleWakeLock}
        tfChoices={tfChoices}
        onToggleTf={handleToggleTf}
        onSubmitTf={handleSubmitTf}
        seqItems={seqItems}
        draggedIdx={draggedIdx}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onMoveSeqItemUp={moveSeqItemUp}
        onMoveSeqItemDown={moveSeqItemDown}
        onSequencingSubmit={handleSequencingSubmit}
        shortAnswerText={shortAnswerText}
        onChangeShortAnswerText={setShortAnswerText}
        shortAnswerTranslation={shortAnswerTranslation}
        onClearShortAnswerTranslation={() => setShortAnswerTranslation({ text: '', lang: '' })}
        isTranslatingShortAnswer={isTranslatingShortAnswer}
        onTranslateShortAnswer={handleTranslateShortAnswer}
        onShortAnswerSubmit={handleShortAnswerSubmit}
        isConfirmingShortAnswer={isConfirmingShortAnswer}
        onConfirmShortAnswerSubmit={confirmShortAnswerSubmit}
        onCancelShortAnswerSubmit={cancelShortAnswerSubmit}
        onOptionSelect={handleOptionSelect}
        pollStats={pollStats}
        userPerformance={userPerformance}
        lastKeyPressed={lastKeyPressed}
        isShareModalOpen={isShareModalOpen}
        onOpenShareModal={handleOpenLocalShareModal}
        onCloseShareModal={handleCloseLocalShareModal}
        onOpenProfile={onOpenProfile}
        onOpenLogModal={onOpenLogModal}
        onOpenQAModal={onOpenQAModal}
        onOpenLeaderboard={onOpenLeaderboard}
      />
    );
  }

  // ==========================================
  // STATE 3: LOCKED
  // CRITICAL SECURITY: NO GREEN/RED, NO ANSWERS REVEALED
  // ==========================================
  if (gameState.status === 'LOCKED') {
    return (
      <AudienceLockedView
        gameState={gameState}
        user={user}
        responses={responses}
        localLanguage={localLanguage}
        autoSubmitToast={autoSubmitToast}
        selectedChoice={selectedChoice}
        confidenceMultiplier={confidenceMultiplier}
        isVeDichRound={isVeDichRound}
        userPerformance={userPerformance}
        isHighContrast={isHighContrast}
        onToggleHighContrast={onToggleHighContrast}
        isStageFocus={isStageFocus}
        onToggleStageFocus={onToggleStageFocus}
        isWakeLockLocked={isWakeLockLocked}
        isWakeLockSupported={isWakeLockSupported}
        onToggleWakeLock={onToggleWakeLock}
        isShareModalOpen={isShareModalOpen}
        onOpenShareModal={handleOpenLocalShareModal}
        onCloseShareModal={handleCloseLocalShareModal}
        onOpenProfile={onOpenProfile}
        onOpenLogModal={onOpenLogModal}
        onOpenQAModal={onOpenQAModal}
        onOpenLeaderboard={onOpenLeaderboard}
        hasVotedThisQuestion={hasVotedThisQuestion}
        isTimeExpired={isTimeExpired}
        lastKeyPressed={lastKeyPressed}
      />
    );
  }

  // ==========================================
  // STATE 4: REVEAL
  // Show correctness, theoretical explanation & vote percentage bars
  // ==========================================
  if (gameState.status === 'REVEAL') {
    return (
      <AudienceRevealView
        gameState={gameState}
        user={user}
        responses={responses}
        selectedChoice={selectedChoice}
        localLanguage={localLanguage}
        autoSubmitToast={autoSubmitToast}
        activeQuestionText={activeQuestionText}
        activeOptions={activeOptions}
        activeExplanation={activeExplanation}
        isCjkQuestion={isCjkQuestion}
        isKoreanQuestion={isKoreanQuestion}
        isCjkText={isCjk}
        revealShortAnswerTranslation={revealShortAnswerTranslation}
        isVeDichRound={isVeDichRound}
        isDoubleDownActive={isDoubleDownActive}
        confidenceMultiplier={confidenceMultiplier}
        isSpeakingQuestion={isSpeakingQuestion}
        autoSpeakAnswer={autoSpeakAnswer}
        onToggleSpeakAnswer={handleToggleSpeakAnswer}
        onToggleSpeakQuestion={handleToggleSpeakQuestion}
        aiExplanation={aiExplanation}
        isAiExplaining={isAiExplaining}
        onRequestAiExplanation={handleRequestAiExplanation}
        tfStats={tfStats}
        shortStats={shortStats}
        voteStats={voteStats}
        userPerformance={userPerformance}
        isHighContrast={isHighContrast}
        onToggleHighContrast={onToggleHighContrast}
        isStageFocus={isStageFocus}
        onToggleStageFocus={onToggleStageFocus}
        isWakeLockLocked={isWakeLockLocked}
        isWakeLockSupported={isWakeLockSupported}
        onToggleWakeLock={onToggleWakeLock}
        isShareModalOpen={isShareModalOpen}
        onOpenShareModal={handleOpenLocalShareModal}
        onCloseShareModal={handleCloseLocalShareModal}
        onOpenProfile={onOpenProfile}
        onOpenLogModal={onOpenLogModal}
        onOpenQAModal={onOpenQAModal}
        hasVotedThisQuestion={hasVotedThisQuestion}
        isTimeExpired={isTimeExpired}
        lastKeyPressed={lastKeyPressed}
      />
    );
  }

  return null;
  };
  return (
    <>
      {renderContent()}

      {/* Post-Match Infographic Achievement Card (Nhóm 4) */}
      {isPostMatchModalOpen && (
        <React.Suspense fallback={null}>
          <PostMatchCardModal
            isOpen={isPostMatchModalOpen}
            onClose={() => setIsPostMatchModalOpen(false)}
            user={user}
            totalScore={userPerformance?.totalScore || 0}
            rank={typeof userPerformance?.rank === 'number' ? userPerformance.rank : 1}
            totalContestants={survivalStats.totalContestants || userPerformance?.totalPlayers || 1}
            accuracyRate={userPerformance?.accuracyRate || 0}
            maxStreak={streakStats.maxStreak}
            isSurvivor={survivalStats.isUserAlive}
          />
        </React.Suspense>
      )}
    </>
  );
}, (prev, next) => {
  if (
    prev.responses !== next.responses ||
    prev.allResponses !== next.allResponses ||
    prev.leaderboardSummary !== next.leaderboardSummary ||
    prev.isHighContrast !== next.isHighContrast ||
    prev.isStageFocus !== next.isStageFocus ||
    prev.isWakeLockLocked !== next.isWakeLockLocked ||
    prev.isWakeLockSupported !== next.isWakeLockSupported ||
    prev.onOpenRegister !== next.onOpenRegister ||
    prev.onOpenProfile !== next.onOpenProfile ||
    prev.onOpenLogModal !== next.onOpenLogModal ||
    prev.onOpenShareModal !== next.onOpenShareModal ||
    prev.onOpenQAModal !== next.onOpenQAModal ||
    prev.onOpenPostMatchModal !== next.onOpenPostMatchModal ||
    prev.onOpenLeaderboard !== next.onOpenLeaderboard ||
    prev.onOpenRulesModal !== next.onOpenRulesModal ||
    prev.onToggleHighContrast !== next.onToggleHighContrast ||
    prev.onToggleStageFocus !== next.onToggleStageFocus ||
    prev.onToggleWakeLock !== next.onToggleWakeLock
  ) {
    return false;
  }
  if (
    prev.user?.uid !== next.user?.uid ||
    prev.user?.name !== next.user?.name ||
    prev.user?.mssv !== next.user?.mssv ||
    prev.user?.anonymizedUid !== next.user?.anonymizedUid
  ) {
    return false;
  }

  const pg = prev.gameState;
  const ng = next.gameState;
  if (pg === ng) return true;
  return (
    pg.status === ng.status &&
    pg.question_id === ng.question_id &&
    pg.question_text === ng.question_text &&
    pg.round_name === ng.round_name &&
    pg.round_type === ng.round_type &&
    pg.category === ng.category &&
    pg.options === ng.options &&
    pg.option_images === ng.option_images &&
    pg.eliminated_options === ng.eliminated_options &&
    pg.correct_key === ng.correct_key &&
    pg.explanation === ng.explanation &&
    pg.translations === ng.translations &&
    pg.time_limit === ng.time_limit &&
    pg.server_start_time === ng.server_start_time &&
    pg.is_timer_paused === ng.is_timer_paused &&
    pg.paused_remaining_seconds === ng.paused_remaining_seconds &&
    pg.media_type === ng.media_type &&
    pg.media_url === ng.media_url &&
    pg.media_autoplay === ng.media_autoplay &&
    pg.lobby_locked === ng.lobby_locked &&
    pg.panic_mode === ng.panic_mode &&
    pg.show_summary === ng.show_summary &&
    pg.active_module === ng.active_module &&
    pg.event_schedule === ng.event_schedule &&
    pg.match_break === ng.match_break &&
    pg.emergency_poll === ng.emergency_poll &&
    pg.lucky_draw === ng.lucky_draw &&
    pg.audience_survey === ng.audience_survey &&
    pg.teams === ng.teams &&
    pg.team_mode_active === ng.team_mode_active &&
    pg.team_scores === ng.team_scores &&
    pg.stage_winning_contestants === ng.stage_winning_contestants &&
    pg.confidence_staking_open === ng.confidence_staking_open &&
    pg.confidence_staking_cutoff_notice === ng.confidence_staking_cutoff_notice &&
    pg.champion_vote_open === ng.champion_vote_open &&
    pg.champion_contestant_id === ng.champion_contestant_id &&
    pg.question_likes === ng.question_likes &&
    pg.question_likes_uids === ng.question_likes_uids &&
    pg.vcnv_clues === ng.vcnv_clues &&
    pg.vcnv_clue_texts === ng.vcnv_clue_texts &&
    pg.vcnv_center_status === ng.vcnv_center_status &&
    pg.vcnv_center_visible === ng.vcnv_center_visible &&
    pg.vcnv_center_text === ng.vcnv_center_text &&
    pg.vcnv_keyword === ng.vcnv_keyword &&
    pg.vcnv_status === ng.vcnv_status &&
    pg.vcnv_summary_active === ng.vcnv_summary_active &&
    pg.vcnv_risk_status === ng.vcnv_risk_status &&
    pg.vcnv_risk_branch === ng.vcnv_risk_branch &&
    pg.vcnv_risk_question === ng.vcnv_risk_question &&
    pg.vcnv_risk_answer === ng.vcnv_risk_answer &&
    pg.vcnv_risk_start_time === ng.vcnv_risk_start_time &&
    pg.vcnv_risk_claimed_by === ng.vcnv_risk_claimed_by
  );
});

export const AudienceView: React.FC<AudienceViewProps> = React.memo((props) => {
  const { localLanguage } = useLanguage();
  const { responses: syncedResponses, allResponses: syncedAllResponses } = useAudienceData({
    user: props.user,
    enabled: props.responses === undefined && props.allResponses === undefined,
    onUserSynced: props.onUserSynced
  });
  const resolvedAllResponses = props.allResponses ?? syncedAllResponses;
  const resolvedResponses = useMemo(
    () => props.responses ?? (resolvedAllResponses[props.gameState.question_id] || syncedResponses || {}),
    [props.responses, resolvedAllResponses, props.gameState.question_id, syncedResponses]
  );

  const [leaderboardSummary, setLeaderboardSummary] = useState<LeaderboardSummaryDoc | null>(() =>
    syncService.getLeaderboardSummary()
  );

  useEffect(() => {
    let mounted = true;
    const initialSummary = syncService.getLeaderboardSummary();
    if (mounted && initialSummary) {
      setLeaderboardSummary(initialSummary);
    }
    const unsub = syncService.subscribeToLeaderboardSummary((summary) => {
      if (mounted) {
        setLeaderboardSummary(summary);
      }
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isRealtimeLeaderboardOpen, setIsRealtimeLeaderboardOpen] = useState(false);
  
  const [isCheerModalOpen, setIsCheerModalOpen] = useState(false);
  const [isQAModalOpen, setIsQAModalOpen] = useState(false);
  const [isShoutModalOpen, setIsShoutModalOpen] = useState(false);
  const [isPostMatchModalOpen, setIsPostMatchModalOpen] = useState(false);
  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const [isChampionVoteModalOpen, setIsChampionVoteModalOpen] = useState(false);
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState(false);
  const [isPredictorOverlayMinimized, setIsPredictorOverlayMinimized] = useState(false);

  useEffect(() => {
    if (!isMobileMoreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileMoreOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobileMoreOpen]);
  const lastDrawSeedRef = useRef<number | undefined>(props.gameState.lucky_draw?.seed);

  useEffect(() => {
    if (props.gameState.lucky_draw?.seed && props.gameState.lucky_draw.seed !== lastDrawSeedRef.current) {
      lastDrawSeedRef.current = props.gameState.lucky_draw.seed;
      setIsPredictorOverlayMinimized(false);
    }
  }, [props.gameState.lucky_draw?.seed]);

  const isPredictorDrawActive = Boolean(
    props.gameState.lucky_draw &&
    props.gameState.lucky_draw.status !== 'IDLE' &&
    (props.gameState.lucky_draw.is_predictor_draw || props.gameState.lucky_draw.filter_mode === 'CORRECT_PREDICTION')
  );

  const [qaModalInitialTab, setQaModalInitialTab] = useState<'ASK' | 'MY_QUESTIONS' | 'COMMUNITY'>('ASK');
  const handleOpenLogModal = useCallback(() => {
    if (props.onOpenLogModal) {
      props.onOpenLogModal();
    } else {
      setIsLogModalOpen(true);
    }
  }, [props.onOpenLogModal]);
  const handleOpenShareModal = useCallback(() => {
    if (props.onOpenShareModal) {
      props.onOpenShareModal();
    } else {
      setIsShareModalOpen(true);
    }
  }, [props.onOpenShareModal]);
  const handleOpenLeaderboard = useCallback(() => {
    if (props.onOpenLeaderboard) {
      props.onOpenLeaderboard();
    } else {
      setIsRealtimeLeaderboardOpen(true);
    }
  }, [props.onOpenLeaderboard]);
  const handleOpenRulesModal = useCallback(() => {
    if (props.onOpenRulesModal) {
      props.onOpenRulesModal();
    } else {
      setIsRulesModalOpen(true);
    }
  }, [props.onOpenRulesModal]);
  const handleOpenShoutModal = useCallback(() => setIsShoutModalOpen(true), []);
  const handleOpenPostMatchModal = useCallback(() => setIsPostMatchModalOpen(true), []);
  const handleOpenQAModal = useCallback((tab: 'ASK' | 'MY_QUESTIONS' | 'COMMUNITY' = 'ASK') => {
    setQaModalInitialTab(tab);
    setIsQAModalOpen(true);
  }, []);
  const handleOpenQACommunityModal = useCallback(() => handleOpenQAModal('COMMUNITY'), [handleOpenQAModal]);

  const handleCloseShoutModal = useCallback(() => setIsShoutModalOpen(false), []);
  const handleCloseCheerModal = useCallback(() => setIsCheerModalOpen(false), []);
  const handleCloseChampionVoteModal = useCallback(() => setIsChampionVoteModalOpen(false), []);
  const handleMinimizePredictorOverlay = useCallback(() => setIsPredictorOverlayMinimized(true), []);
  const handleRestorePredictorOverlay = useCallback(() => setIsPredictorOverlayMinimized(false), []);
  const handleCloseQAModal = useCallback(() => setIsQAModalOpen(false), []);
  const handleCloseLogModal = useCallback(() => setIsLogModalOpen(false), []);
  const handleCloseRealtimeLeaderboard = useCallback(() => setIsRealtimeLeaderboardOpen(false), []);
  const handleCloseShareModal = useCallback(() => setIsShareModalOpen(false), []);
  const handleClosePostMatchModal = useCallback(() => setIsPostMatchModalOpen(false), []);
  const handleCloseRulesModal = useCallback(() => setIsRulesModalOpen(false), []);

  const [isAudienceMoreToolsOpen, setIsAudienceMoreToolsOpen] = useState(false);
  const audienceMoreToolsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isAudienceMoreToolsOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (audienceMoreToolsRef.current && !audienceMoreToolsRef.current.contains(e.target as Node)) {
        setIsAudienceMoreToolsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsAudienceMoreToolsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isAudienceMoreToolsOpen]);

  const hasAnnouncer = Boolean(props.gameState.announcer_overlay?.active && props.gameState.announcer_overlay?.text?.trim());
  const isHighContrast = Boolean(props.isHighContrast);
  const [internalStageFocus, setInternalStageFocus] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && localStorage.getItem('bti_audience_stage_focus_v1') === 'true';
    } catch {
      return false;
    }
  });
  const isStageFocus = props.isStageFocus ?? internalStageFocus;
  const handleToggleStageFocus = useCallback(() => {
    if (props.onToggleStageFocus) {
      props.onToggleStageFocus();
      return;
    }
    setInternalStageFocus((prev) => {
      const next = !prev;
      try {
        if (typeof window !== 'undefined') {
          localStorage.setItem('bti_audience_stage_focus_v1', String(next));
        }
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, [props.onToggleStageFocus]);
  const { isSupported: isWakeLockSupported, isLocked: isWakeLockLocked, toggleLock: toggleWakeLock } = useScreenWakeLock(true);

  const postMatchScoringGameState = useMemo(() => ({
    ...props.gameState,
  }), [
    props.gameState.question_id,
    props.gameState.status,
    props.gameState.correct_key,
    props.gameState.vcnv_risk_status,
    props.gameState.vcnv_status,
    props.gameState.vcnv_risk_branch,
    props.gameState.vcnv_keyword,
    props.gameState.vcnv_risk_answer,
  ]);

  // Compute live user score & stats off the main thread only when the post-match card modal is open
  const [postMatchStats, setPostMatchStats] = useState<AudienceStatsWorkerResult | null>(null);

  useEffect(() => {
    if (!isPostMatchModalOpen || !props.user?.uid) {
      if (!isPostMatchModalOpen) setPostMatchStats(null);
      return;
    }

    let cancelled = false;
    workerComputeService
      .computeAudienceStatsAsync({
        allResponses: resolvedAllResponses,
        uid: props.user.uid,
        mssv: props.user.mssv,
        gameState: postMatchScoringGameState,
        includeLeaderboard: true
      })
      .then(result => {
        if (!cancelled) {
          setPostMatchStats(result);
        }
      })
      .catch(err => {
        console.warn('AudienceView post-match worker stats error:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [isPostMatchModalOpen, resolvedAllResponses, props.user?.uid, props.user?.mssv, postMatchScoringGameState]);

  const streakStats = useMemo(() => {
    if (!isPostMatchModalOpen || !postMatchStats) {
      return { currentStreak: 0, maxStreak: 0 };
    }
    const history = postMatchStats.history || [];
    let currentStreak = 0;
    let maxStreak = 0;
    let temp = 0;
    for (const item of history) {
      if (item.isCorrect) {
        temp++;
        if (temp > maxStreak) maxStreak = temp;
      } else {
        temp = 0;
      }
    }
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].isCorrect) {
        currentStreak++;
      } else {
        break;
      }
    }
    return { currentStreak, maxStreak };
  }, [isPostMatchModalOpen, postMatchStats]);

  if (props.gameState.panic_mode) {
    return (
      <React.Suspense fallback={null}>
        <ClientLandingPage gameState={props.gameState} isPanic={true} />
      </React.Suspense>
    );
  }

  const isWaitingRoom = Boolean(
    props.gameState.event_schedule?.enabled && props.gameState.event_schedule.status === 'SCHEDULED'
  );
  const isConcluded = Boolean(
    props.gameState.event_schedule?.enabled && props.gameState.event_schedule.status === 'CONCLUDED'
  );
  const isEventSpecialStage = isWaitingRoom || isConcluded;

  const quickTipsLeftSlot = useMemo(() => (
    <div ref={audienceMoreToolsRef} className="relative flex items-center gap-1.5">
      <div className="fluent-action-group">
        <button
          id="btn-audience-leaderboard-floating"
          type="button"
          aria-label={localLanguage !== 'vi' ? 'Live Audience Leaderboard' : 'Bảng Xếp Hạng Khán Giả Thời Gian Thực'}
          onClick={() => {
            vibrateSelection();
            soundFx.playTing();
            handleOpenLeaderboard();
          }}
          className="fluent-action-btn text-[#FCEEEC] bg-[#160832] hover:bg-[#241148] border-white/15 hover:border-[#F7CAC9]/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          title={localLanguage !== 'vi' ? 'Live Leaderboard' : 'Bảng Xếp Hạng Khán Giả Thời Gian Thực'}
        >
          <Trophy className="w-3 h-3 text-amber-400 shrink-0" />
          <span className="font-bold tracking-wide">{localLanguage !== 'vi' ? 'Ranks' : 'BXH Live'}</span>
        </button>

        <button
          id="btn-audience-cheer-floating"
          type="button"
          aria-label={t('view_nav_cheer', localLanguage)}
          onClick={() => {
            vibrateSelection();
            soundFx.playTing();
            setIsCheerModalOpen(true);
          }}
          className="fluent-action-btn text-[#FCEEEC] bg-[#160832] hover:bg-[#241148] border-white/15 hover:border-[#F7CAC9]/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
          title={t('view_nav_cheer', localLanguage)}
        >
          <Heart className="w-3 h-3 fill-current text-rose-400 shrink-0" />
          <span className="font-bold tracking-wide">{t('view_cheer', localLanguage)}</span>
        </button>

        <button
          id="btn-audience-qa-floating"
          type="button"
          aria-label={t('view_nav_qa', localLanguage)}
          onClick={() => {
            vibrateSelection();
            soundFx.playTing();
            setIsQAModalOpen(true);
          }}
          className="fluent-action-btn text-[#FCEEEC] bg-[#160832] hover:bg-[#241148] border-white/15 hover:border-[#F7CAC9]/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          title={t('view_nav_qa', localLanguage)}
        >
          <MessageSquare className="w-3 h-3 text-sky-400 shrink-0" />
          <span className="font-bold tracking-wide">{t('view_qna', localLanguage)}</span>
        </button>

        <button
          id="btn-audience-more-tools"
          type="button"
          aria-expanded={isAudienceMoreToolsOpen}
          aria-haspopup="menu"
          aria-label={localLanguage !== 'vi' ? 'More audience tools' : 'Công cụ tương tác khác'}
          onClick={() => {
            vibrateTap();
            setIsAudienceMoreToolsOpen((prev) => !prev);
          }}
          className="fluent-action-btn text-white/85 bg-[#160832] hover:bg-[#241148] border-white/15 hover:border-white/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
        >
          <MoreHorizontal className="w-3.5 h-3.5 text-purple-300 shrink-0" />
          <span className="font-semibold">{localLanguage !== 'vi' ? 'More' : 'Khác'}</span>
        </button>
      </div>

      {isAudienceMoreToolsOpen && (
        <div
          id="audience-more-tools-popover"
          role="menu"
          className="absolute left-0 top-full mt-1.5 w-56 rounded-[2px] border border-white/15 bg-[#140827]/98 backdrop-blur-2xl shadow-2xl p-1.5 z-50 space-y-0.5 text-xs animate-fadeIn"
        >
          <button
            id="btn-audience-shout-floating"
            type="button"
            role="menuitem"
            onClick={() => {
              vibrateSelection();
              soundFx.playTing();
              setIsShoutModalOpen(true);
              setIsAudienceMoreToolsOpen(false);
            }}
            className="w-full min-h-[38px] px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 text-left flex items-center gap-2 text-[#FCEEEC] cursor-pointer"
          >
            <Megaphone className="w-3.5 h-3.5 text-pink-400 shrink-0" />
            <span>{t('view_shout', localLanguage)}</span>
          </button>

          <button
            id="btn-audience-champion-vote-floating"
            type="button"
            role="menuitem"
            onClick={() => {
              vibrateSelection();
              soundFx.playTing();
              setIsChampionVoteModalOpen(true);
              setIsAudienceMoreToolsOpen(false);
            }}
            className="w-full min-h-[38px] px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 text-left flex items-center gap-2 text-[#FCEEEC] cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>{localLanguage !== 'vi' ? 'Vote Champion' : 'Bình chọn Quán quân'}</span>
          </button>

          <button
            id="btn-audience-postmatch-floating"
            type="button"
            role="menuitem"
            onClick={() => {
              vibrateSelection();
              soundFx.playTing();
              handleOpenPostMatchModal();
              setIsAudienceMoreToolsOpen(false);
            }}
            className="w-full min-h-[38px] px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 text-left flex items-center gap-2 text-[#FCEEEC] cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>{localLanguage !== 'vi' ? 'Achievement Card' : 'Thẻ Thành Tích'}</span>
          </button>

          <button
            id="btn-audience-rules-floating"
            type="button"
            role="menuitem"
            onClick={() => {
              vibrateTap();
              soundFx.playClick();
              handleOpenRulesModal();
              setIsAudienceMoreToolsOpen(false);
            }}
            className="w-full min-h-[38px] px-2.5 py-1.5 rounded-[2px] hover:bg-white/10 text-left flex items-center gap-2 text-[#F7CAC9] cursor-pointer border-t border-white/10 mt-1 pt-1.5"
          >
            <Info className="w-3.5 h-3.5 text-[#F7CAC9] shrink-0" />
            <span>{localLanguage !== 'vi' ? 'Game Rules' : 'Luật Chơi BTI 2027'}</span>
          </button>
        </div>
      )}
    </div>
  ), [localLanguage, isAudienceMoreToolsOpen, handleOpenLeaderboard, handleOpenPostMatchModal, handleOpenRulesModal]);

  return (
    <div className={`flex flex-col h-full relative transition-all duration-300 ${isStageFocus ? 'audience-stage-focus bg-black' : isHighContrast ? 'audience-high-contrast bg-black/50 backdrop-blur-[24px] saturate-150' : ''}`}>
      {!isEventSpecialStage && (
        <ScoreDisplay 
          user={props.user} 
          allResponses={resolvedAllResponses} 
          leaderboardSummary={leaderboardSummary}
          gameState={props.gameState} 
          isHighContrast={isHighContrast}
          onToggleHighContrast={props.onToggleHighContrast}
          isStageFocus={isStageFocus}
          onToggleStageFocus={handleToggleStageFocus}
          isWakeLockLocked={isWakeLockLocked}
          isWakeLockSupported={isWakeLockSupported}
          onToggleWakeLock={toggleWakeLock}
          onOpenLogModal={handleOpenLogModal}
          onOpenPostMatchModal={handleOpenPostMatchModal}
          onOpenRulesModal={handleOpenRulesModal}
        />
      )}

      {/* Real-time Audience Shout Marquee Bar (Hidden in waiting room, conclusion, Stage-Focus mode, and < sm during ACTIVE) */}
      {!isEventSpecialStage && !isStageFocus && (
        <div className={props.gameState.status === 'ACTIVE' ? 'hidden sm:block' : ''}>
          <AudienceShoutMarquee
            user={props.user}
            onOpenShoutModal={handleOpenShoutModal}
            variant="audience"
            isHighContrast={isHighContrast}
          />
        </div>
      )}

      {!isEventSpecialStage && !isStageFocus && (
        <QuickTips
          gameState={props.gameState}
          user={props.user}
          isHighContrast={isHighContrast}
          onOpenRulesModal={handleOpenRulesModal}
          leftSlot={quickTipsLeftSlot}
        />
      )}

      {!isEventSpecialStage && (
        <div className={`px-2.5 sm:px-6 ${isStageFocus ? 'pt-1.5 max-w-full 2xl:max-w-[106rem]' : 'pt-2 max-w-7xl 2xl:max-w-[104rem]'} mx-auto w-full z-40 relative`}>
          <NextQuestionCountdown gameState={props.gameState} compact={false} />
        </div>
      )}

      <div className={`flex-1 overflow-x-hidden ${isEventSpecialStage ? 'pb-4' : hasAnnouncer ? 'pb-44 sm:pb-28' : 'pb-[calc(76px+env(safe-area-inset-bottom,0px))] sm:pb-24'}`}>
        <AudienceViewContent 
          {...props} 
          responses={resolvedResponses}
          allResponses={resolvedAllResponses}
          leaderboardSummary={leaderboardSummary}
          isStageFocus={isStageFocus}
          onToggleStageFocus={handleToggleStageFocus}
          onOpenLogModal={handleOpenLogModal}
          onOpenShareModal={handleOpenShareModal}
          onOpenQAModal={handleOpenQAModal}
          onOpenPostMatchModal={handleOpenPostMatchModal}
          onOpenLeaderboard={handleOpenLeaderboard}
          onOpenRulesModal={handleOpenRulesModal}
          isWakeLockLocked={isWakeLockLocked}
          isWakeLockSupported={isWakeLockSupported}
          onToggleWakeLock={toggleWakeLock}
        />
      </div>

      {/* Mobile Bottom Navigation Bar - Hidden in waiting room & conclusion */}
      {!isEventSpecialStage && (
        <AudienceMobileChrome
          localLanguage={localLanguage}
          isHighContrast={isHighContrast}
          isStageFocus={isStageFocus}
          onToggleStageFocus={handleToggleStageFocus}
          isMobileMoreOpen={isMobileMoreOpen}
          setIsMobileMoreOpen={setIsMobileMoreOpen}
          onOpenLeaderboard={handleOpenLeaderboard}
          onOpenCheerModal={() => setIsCheerModalOpen(true)}
          onOpenQAModal={() => setIsQAModalOpen(true)}
          onOpenShoutModal={handleOpenShoutModal}
          onOpenShareModal={handleOpenShareModal}
          onOpenLogModal={handleOpenLogModal}
          onOpenRulesModal={handleOpenRulesModal}
          onOpenProfile={props.onOpenProfile}
        />
      )}

      <AudienceOverlayModals
        gameState={props.gameState}
        user={props.user}
        resolvedAllResponses={resolvedAllResponses}
        leaderboardSummary={leaderboardSummary}
        isHighContrast={isHighContrast}
        onOpenRegister={props.onOpenRegister}
        isShoutModalOpen={isShoutModalOpen}
        onCloseShoutModal={handleCloseShoutModal}
        isCheerModalOpen={isCheerModalOpen}
        onCloseCheerModal={handleCloseCheerModal}
        isChampionVoteModalOpen={isChampionVoteModalOpen}
        onCloseChampionVoteModal={handleCloseChampionVoteModal}
        isPredictorDrawActive={isPredictorDrawActive}
        isPredictorOverlayMinimized={isPredictorOverlayMinimized}
        onMinimizePredictorOverlay={handleMinimizePredictorOverlay}
        onRestorePredictorOverlay={handleRestorePredictorOverlay}
        isQAModalOpen={isQAModalOpen}
        qaModalInitialTab={qaModalInitialTab}
        onCloseQAModal={handleCloseQAModal}
        onOpenQACommunityModal={handleOpenQACommunityModal}
        isLogModalOpen={isLogModalOpen}
        onCloseLogModal={handleCloseLogModal}
        isRealtimeLeaderboardOpen={isRealtimeLeaderboardOpen}
        onCloseRealtimeLeaderboard={handleCloseRealtimeLeaderboard}
        isShareModalOpen={isShareModalOpen}
        onOpenShareModal={handleOpenShareModal}
        onCloseShareModal={handleCloseShareModal}
        isPostMatchModalOpen={isPostMatchModalOpen}
        postMatchStats={postMatchStats}
        maxStreak={streakStats.maxStreak}
        onOpenPostMatchModal={handleOpenPostMatchModal}
        onClosePostMatchModal={handleClosePostMatchModal}
        isRulesModalOpen={isRulesModalOpen}
        onCloseRulesModal={handleCloseRulesModal}
      />
    </div>
  );
});
