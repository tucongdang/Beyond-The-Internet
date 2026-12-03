import React, { useState, useEffect, useMemo } from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { UserInfo, GameState, UserResponse } from '../types';
import { computeAudienceScoreFromResponses, normalizeRoundKey } from '../services/audienceScoringService';
import { getFirestore, doc, setDoc, collection, getDocs } from 'firebase/firestore';
import { getApps } from 'firebase/app';
import { removeUndefined } from '../firebase';
import firebaseConfig from '../../firebase-applet-config.json';
import { INITIAL_QUESTION_BANK } from '../data/questionBank';
import { soundFx, SoundPackTheme, SOUND_PACKS } from '../services/audioEffects';
import { aiExplanationService } from '../services/aiExplanationService';
import { SUPPORTED_TRANSLATION_LANGUAGES } from '../services/translationService';
import { t } from '../utils/i18n';
import { generate12DigitUID, getUserDisplayUid } from '../utils/uidUtils';
import { getSecureRandomId } from '../utils/cryptoUtils';
import {
  vibrateTap,
  vibrateSubmit,
  vibrateSuccess,
  vibrateError,
  vibrateSelection,
  isVibrationSupported,
  getHapticPreference,
  setHapticPreference,
  getHapticIntensity,
  setHapticIntensity,
  subscribeHapticPreference,
  HapticIntensity
} from '../utils/hapticUtils';
import {
  User,
  Globe,
  Edit3,
  Save,
  Activity,
  Camera,
  Smartphone,
  Vibrate,
  Check,
  Sliders,
  Sparkles,
  Contrast,
  Volume2,
  VolumeX,
  Play,
  Square,
  Music,
  RotateCcw,
  Mic,
  ShieldCheck,
  Trash2,
  FileText,
  Scale,
  ExternalLink,
  Cookie,
  History,
  Clock,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import { ambientNoiseService } from '../services/ambientNoiseService';
import { syncService } from '../services/syncService';
import { useOfflineSyncState } from '../utils/offlineModeUtils';
import { OfflineModePanel } from './OfflineModePanel';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';
import { TermsOfServiceModal } from './TermsOfServiceModal';
import { PDPD_CONSENT_VERSION } from '../utils/vnLawCompliance';
import { ResponsiveModal } from './ui/ResponsiveModal';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserInfo;
  onUpdateUser: (user: UserInfo) => void;
  allResponses?: Record<string, Record<string, UserResponse>>;
  gameState: GameState;
  initialTab?: 'stats' | 'edit' | 'settings' | 'history';
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpdateUser,
  allResponses: propAllResponses,
  gameState,
  initialTab
}) => {
  const allResponses = useMemo(
    () => propAllResponses ?? syncService.getAllResponses(),
    [propAllResponses, isOpen]
  );
  const { localLanguage, selectLanguage } = useLanguage();
  
  const isWaitingRoom = Boolean(
    gameState.event_schedule?.enabled && gameState.event_schedule.status === 'SCHEDULED'
  );
  
  const [tab, setTab] = useState<'stats' | 'edit' | 'settings' | 'history'>(initialTab || (isWaitingRoom ? 'edit' : 'stats'));
  
  // Edit state
  const [name, setName] = useState(user.name);
  const [mssv, setMssv] = useState(user.mssv);
  const [teamName, setTeamName] = useState(user.teamName || '');
  const [gender, setGender] = useState(user.gender || '');
  const [birthYear, setBirthYear] = useState(user.birthYear || '');
  const [avatarSeed, setAvatarSeed] = useState(user.avatarSeed || user.uid);
  const [isSaving, setIsSaving] = useState(false);

  // Sub-tab selection inside Settings
  const [settingsSubTab, setSettingsSubTab] = useState<'visual' | 'audio' | 'voice' | 'offline' | 'privacy'>('visual');
  const offlineSyncState = useOfflineSyncState();
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showErasureConfirm, setShowErasureConfirm] = useState(false);
  const [erasureLoading, setErasureLoading] = useState(false);
  const [erasureSuccess, setErasureSuccess] = useState(false);

  // Haptic feedback preference state
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(getHapticPreference);
  const [hapticIntensity, setHapticIntensityState] = useState<HapticIntensity>(() => {
    return user.hapticIntensity || getHapticIntensity();
  });
  const hapticsSupported = isVibrationSupported();

  // High contrast mode preference state
  const [highContrastEnabled, setHighContrastEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bti_audience_high_contrast') === 'true';
    } catch {
      return false;
    }
  });

  // Audio settings state
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(() => soundFx.isEnabled());
  const [sfxVolume, setSfxVolume] = useState<number>(() => soundFx.getVolume());
  const [selectedSoundPack, setSelectedSoundPack] = useState<SoundPackTheme>(() => user.soundPack || soundFx.getSoundPack());
  const [ttsVolume, setTtsVolume] = useState<number>(() => aiExplanationService.getTtsVolume());
  const [ttsPitch, setTtsPitch] = useState<number>(() => aiExplanationService.getTtsPitch());
  const [useGeminiTts, setUseGeminiTts] = useState<boolean>(() => aiExplanationService.isGeminiTtsEnabled());
  const [geminiVoice, setGeminiVoice] = useState<string>(() => aiExplanationService.getGeminiVoice());
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>(() => aiExplanationService.getSelectedVoiceURI());
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [autoSpeakAnswer, setAutoSpeakAnswer] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('bti_auto_speak_answer');
      if (saved !== null) return saved === 'true';
    }
    return true;
  });
  const [isTestingTts, setIsTestingTts] = useState<boolean>(false);
  const [subtitlesEnabled, setSubtitlesEnabled] = useState<boolean>(() => ambientNoiseService.isSubtitlesEnabled());
  const [ambientListenerEnabled, setAmbientListenerEnabled] = useState<boolean>(() => ambientNoiseService.isListenerEnabled());

  useEffect(() => {
    const updateVoices = () => {
      setAvailableVoices(aiExplanationService.getAvailableVoices());
    };
    updateVoices();

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }

    const unsubSfx = soundFx.subscribeVolume((vol) => setSfxVolume(vol));
    const unsubSoundPack = soundFx.subscribeSoundPack((pack) => setSelectedSoundPack(pack));
    const unsubTts = aiExplanationService.subscribeTtsVolume((vol) => setTtsVolume(vol));
    const unsubPitch = aiExplanationService.subscribeTtsPitch((pitch) => setTtsPitch(pitch));
    const unsubGeminiTts = aiExplanationService.subscribeGeminiTts((val) => setUseGeminiTts(val));
    const unsubGeminiVoice = aiExplanationService.subscribeGeminiVoice((v) => setGeminiVoice(v));
    const unsubVoice = aiExplanationService.subscribeSelectedVoice((uri) => setSelectedVoiceURI(uri));
    const unsubSpeech = aiExplanationService.subscribeSpeechState((st) => setIsTestingTts(st.active));
    const unsubSubs = ambientNoiseService.subscribeSubtitles((enabled) => setSubtitlesEnabled(enabled));

    return () => {
      unsubSfx();
      unsubSoundPack();
      unsubTts();
      unsubPitch();
      unsubGeminiTts();
      unsubGeminiVoice();
      unsubVoice();
      unsubSpeech();
      unsubSubs();
    };
  }, []);

  const handleSelectSoundPack = async (pack: SoundPackTheme) => {
    setSelectedSoundPack(pack);
    soundFx.setSoundPack(pack);
    soundFx.playClick();
    vibrateTap();

    if (user?.uid) {
      try {
        const updatedUser: UserInfo = {
          ...user,
          soundPack: pack
        };
        onUpdateUser(updatedUser);
        await syncService.saveUserProfile(updatedUser);
      } catch (e) {
        console.warn("Notice saving sound pack:", e);
      }
    }
  };

  const handleToggleSubtitles = () => {
    const next = !subtitlesEnabled;
    setSubtitlesEnabled(next);
    ambientNoiseService.setSubtitlesEnabled(next);
    soundFx.playClick();
    vibrateTap();
  };

  const handleToggleAmbientListener = () => {
    const next = !ambientListenerEnabled;
    setAmbientListenerEnabled(next);
    ambientNoiseService.setListenerEnabled(next);
    soundFx.playClick();
    vibrateTap();
  };

  const handleSfxVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setSfxVolume(val);
    soundFx.setVolume(val);
    if (!sfxEnabled && val > 0) {
      setSfxEnabled(true);
      soundFx.setEnabled(true);
    }
  };

  const handleToggleSfx = () => {
    const next = !sfxEnabled;
    setSfxEnabled(next);
    soundFx.setEnabled(next);
    vibrateTap();
    if (next) soundFx.playClick();
  };

  const handleTtsVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setTtsVolume(val);
    aiExplanationService.setTtsVolume(val);
  };

  const handleTtsPitchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setTtsPitch(val);
    aiExplanationService.setTtsPitch(val);
  };

  const handleSetPitchPreset = (val: number) => {
    setTtsPitch(val);
    aiExplanationService.setTtsPitch(val);
    soundFx.playClick();
    vibrateTap();
  };

  const handleVoiceSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedVoiceURI(val);
    aiExplanationService.setSelectedVoiceURI(val);
    soundFx.playClick();
    vibrateTap();
  };

  const handleToggleAutoSpeak = () => {
    const next = !autoSpeakAnswer;
    setAutoSpeakAnswer(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('bti_auto_speak_answer', String(next));
    }
    soundFx.playClick();
    vibrateTap();
  };

  const handleTestSfx = () => {
    vibrateSelection();
    soundFx.playTing();
  };

  const handleTestTts = () => {
    if (isTestingTts) {
      aiExplanationService.stopSpeech();
      setIsTestingTts(false);
      return;
    }
    setIsTestingTts(true);
    const testPhrase = localLanguage === 'en'
      ? 'Virtual MC voice is ready to accompany you!'
      : 'Giọng đọc MC ảo đã sẵn sàng đồng hành cùng bạn!';
    aiExplanationService.speakQuestionText(
      testPhrase,
      localLanguage,
      () => setIsTestingTts(false),
      () => setIsTestingTts(false)
    );
  };

  const handleToggleHighContrast = () => {
    const nextVal = !highContrastEnabled;
    setHighContrastEnabled(nextVal);
    soundFx.playClick();
    vibrateTap();
    try {
      localStorage.setItem('bti_audience_high_contrast', String(nextVal));
      window.dispatchEvent(new Event('storage'));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    return subscribeHapticPreference((enabled, intensity) => {
      setHapticsEnabled(enabled);
      setHapticIntensityState(intensity);
    });
  }, []);

  useEffect(() => {
    if (isOpen) {
      setName(user.name);
      setMssv(user.mssv);
      setGender(user.gender || '');
      setBirthYear(user.birthYear || '');
      setTeamName(user.teamName || '');
      setAvatarSeed(user.avatarSeed || user.uid);
      if (user.soundPack) {
        setSelectedSoundPack(user.soundPack);
        soundFx.setSoundPack(user.soundPack);
      }
      if (user.hapticIntensity) {
        setHapticIntensityState(user.hapticIntensity);
        setHapticIntensity(user.hapticIntensity);
      } else {
        setHapticIntensityState(getHapticIntensity());
      }
      setTab(initialTab || (isWaitingRoom ? 'edit' : 'stats'));
    }
  }, [isOpen, user, isWaitingRoom, initialTab]);

  const scoreState = useMemo(() => {
    return computeAudienceScoreFromResponses(allResponses, user.uid, user.mssv, undefined, gameState);
  }, [allResponses, user, gameState]);

  // --- FIRESTORE ROUND HISTORY STATES & LOADER ---
  const [firestoreHistoryLoading, setFirestoreHistoryLoading] = useState<boolean>(false);
  const [firestoreLastSync, setFirestoreLastSync] = useState<number | null>(null);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [directFirestoreResponses, setDirectFirestoreResponses] = useState<Record<string, any>>({});
  const [expandedRoundKey, setExpandedRoundKey] = useState<string | null>(null);
  const [roundFilter, setRoundFilter] = useState<'ALL' | 'round1' | 'round2' | 'round3' | 'round4' | 'poll'>('ALL');

  // Firebase skill diagnostic error logger
  const handleFirestoreError = (error: unknown, operationType: string, path: string | null) => {
    const errInfo = {
      error: error instanceof Error ? error.message : String(error),
      authInfo: {
        userId: user?.uid,
        email: user?.email,
        emailVerified: user?.emailVerified,
        isAnonymous: false,
        providerInfo: []
      },
      operationType,
      path
    };
    console.error('Firestore Error: ', JSON.stringify(errInfo));
  };

  const fetchFirestoreRoundHistory = async () => {
    if (!user?.uid) return;
    if (!syncService.getIsFirebaseConnected()) {
      setFirestoreError(null);
      setFirestoreHistoryLoading(false);
      setFirestoreLastSync(Date.now());
      return;
    }
    setFirestoreHistoryLoading(true);
    setFirestoreError(null);
    const pathForGetDocs = 'responses';
    try {
      const app = getApps()[0];
      const db = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId || '(default)');
      const snap = await getDocs(collection(db, pathForGetDocs));
      
      const userResps: Record<string, any> = {};
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        const docId = docSnap.id;
        const isUserMatch = 
          data.uid === user.uid ||
          data.response?.uid === user.uid ||
          data.response?.user_info?.uid === user.uid ||
          docId.endsWith(`_${user.uid}`) ||
          (user.mssv && data.response?.mssv && data.response.mssv.trim().toLowerCase() === user.mssv.trim().toLowerCase()) ||
          (user.mssv && data.response?.user_info?.mssv && data.response.user_info.mssv.trim().toLowerCase() === user.mssv.trim().toLowerCase());

        if (isUserMatch) {
          const qId = data.questionId || docId.split(`_${user.uid}`)[0];
          const respData = data.response || data;
          if (qId && respData) {
            userResps[qId] = {
              ...respData,
              question_id: qId,
              timestamp: respData.timestamp || data.timestamp || Date.now()
            };
          }
        }
      });

      setDirectFirestoreResponses(userResps);
      setFirestoreLastSync(Date.now());
    } catch (err) {
      handleFirestoreError(err, 'get', pathForGetDocs);
      setFirestoreError(localLanguage !== 'vi' ? 'Reloading your match history, hang tight!' : 'Đang tải lại lịch sử thi đấu, bạn đợi chút nhé!');
    } finally {
      setFirestoreHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchFirestoreRoundHistory();
    }
  }, [isOpen, user.uid]);

  const participatedRoundsList = useMemo(() => {
    // 1. Merge direct Firestore responses with allResponses prop
    const mergedUserResponses: Record<string, any> = { ...directFirestoreResponses };

    if (allResponses) {
      Object.entries(allResponses).forEach(([qId, qResponses]) => {
        if (qResponses) {
          const resp = qResponses[user.uid] ||
            Object.values(qResponses).find(r =>
              r?.user_info?.uid === user.uid ||
              r?.user_info?.anonymizedUid === user.uid ||
              (user.mssv && r?.user_info?.mssv && r.user_info.mssv.trim().toLowerCase() === user.mssv.trim().toLowerCase())
            );
          if (resp) {
            mergedUserResponses[qId] = {
              ...(mergedUserResponses[qId] || {}),
              ...resp,
              question_id: qId
            };
          }
        }
      });
    }

    const qMap = new Map(INITIAL_QUESTION_BANK.map(q => [q.id, q]));
    const scoreHistoryMap = new Map<string, any>((scoreState?.history || []).map((h: any) => [h.questionId, h]));

    // Structure raw responses into rich items
    const rawItems: Array<{
      questionId: string;
      roundKey: 'round1' | 'round2' | 'round3' | 'round4' | 'poll';
      roundName: string;
      questionText?: string;
      category?: string;
      userChoice: string;
      correctKey?: string;
      isCorrect: boolean;
      pointsEarned: number;
      latencySec: number;
      completedAt: number;
      formattedTime: string;
    }> = [];

    Object.entries(mergedUserResponses).forEach(([qId, resp]) => {
      const qBankItem = qMap.get(qId);
      const scoreHist = scoreHistoryMap.get(qId);
      
      const roundKey = qBankItem ? normalizeRoundKey(qBankItem.round_type) : normalizeRoundKey(qId);
      
      let roundName = qBankItem?.round_name;
      if (!roundName) {
        if (roundKey === 'round1') roundName = localLanguage !== 'vi' ? 'Round 1: Warm-up (KD)' : 'Vòng 1: Khởi Động (KD)';
        else if (roundKey === 'round2') roundName = localLanguage !== 'vi' ? 'Round 2: Obstacle Course (VCNV)' : 'Vòng 2: Vượt Chướng Ngại Vật (VCNV)';
        else if (roundKey === 'round3') roundName = localLanguage !== 'vi' ? 'Round 3: Acceleration (TT)' : 'Vòng 3: Tăng Tốc (TT)';
        else if (roundKey === 'round4') roundName = localLanguage !== 'vi' ? 'Round 4: Finish Line (VD)' : 'Vòng 4: Về Đích (VD)';
        else roundName = localLanguage !== 'vi' ? 'Emergency Poll' : 'Tình Huống / Khảo Sát Khẩn Cấp';
      }

      const completedAt = resp.timestamp || Date.now();
      const dateObj = new Date(completedAt);
      const formattedTime = dateObj.toLocaleTimeString(localLanguage === 'vi' ? 'vi-VN' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      }) + ' • ' + dateObj.toLocaleDateString(localLanguage === 'vi' ? 'vi-VN' : 'en-US', {
        day: '2-digit',
        month: '2-digit'
      });

      let isCorrect = Boolean(resp.is_correct);
      let pointsEarned = typeof resp.points === 'number' ? resp.points : 0;

      if (scoreHist) {
        isCorrect = Boolean(scoreHist.isCorrect);
        pointsEarned = typeof scoreHist.pointsEarned === 'number' ? scoreHist.pointsEarned : 0;
      } else if (qBankItem && resp.choice) {
        const uChoice = (resp.choice || '').trim().toUpperCase();
        const cKey = (qBankItem.correct_key || '').trim().toUpperCase();
        if (uChoice === cKey || (qBankItem.round_type === 'SHORT_ANSWER' && uChoice.includes(cKey))) {
          isCorrect = true;
          if (roundKey === 'round1') pointsEarned = (resp.latency_sec && resp.latency_sec < 3) ? 15 : 10;
          else if (roundKey === 'round3') pointsEarned = (resp.latency_sec && resp.latency_sec <= 5) ? 40 : (resp.latency_sec && resp.latency_sec <= 10) ? 30 : 20;
          else if (roundKey === 'round4') pointsEarned = 40;
          else pointsEarned = 10;
        }
      }

      rawItems.push({
        questionId: qId,
        roundKey: roundKey as any,
        roundName,
        questionText: qBankItem?.question_text,
        category: qBankItem?.category,
        userChoice: resp.choice || '',
        correctKey: qBankItem?.correct_key,
        isCorrect,
        pointsEarned,
        latencySec: resp.latency_sec ? Number(resp.latency_sec.toFixed(2)) : 0,
        completedAt,
        formattedTime
      });
    });

    // Group items by roundKey
    const roundGroups: Record<string, {
      roundKey: 'round1' | 'round2' | 'round3' | 'round4' | 'poll';
      roundName: string;
      roundBadge: string;
      items: typeof rawItems;
      totalPoints: number;
      correctCount: number;
      lastSubmissionAt: number;
      formattedLastCompleted: string;
      avgLatencySec: number;
    }> = {};

    const standardRounds = [
      { key: 'round1', name: localLanguage !== 'vi' ? 'Round 1: Warm-up (KD)' : 'Vòng 1: Khởi Động (KD)', badge: 'KD' },
      { key: 'round2', name: localLanguage !== 'vi' ? 'Round 2: Obstacle Course (VCNV)' : 'Vòng 2: Vượt Chướng Ngại Vật (VCNV)', badge: 'VCNV' },
      { key: 'round3', name: localLanguage !== 'vi' ? 'Round 3: Acceleration (TT)' : 'Vòng 3: Tăng Tốc (TT)', badge: 'TT' },
      { key: 'round4', name: localLanguage !== 'vi' ? 'Round 4: Finish Line (VD)' : 'Vòng 4: Về Đích (VD)', badge: 'VD' },
      { key: 'poll', name: localLanguage !== 'vi' ? 'Emergency Polls & Voting' : 'Khảo Sát & Tình Huống Khẩn Cấp', badge: 'POLL' },
    ];

    standardRounds.forEach(r => {
      roundGroups[r.key] = {
        roundKey: r.key as any,
        roundName: r.name,
        roundBadge: r.badge,
        items: [],
        totalPoints: 0,
        correctCount: 0,
        lastSubmissionAt: 0,
        formattedLastCompleted: '',
        avgLatencySec: 0
      };
    });

    rawItems.forEach(item => {
      const g = roundGroups[item.roundKey] || roundGroups['round1'];
      g.items.push(item);
      g.totalPoints += item.pointsEarned;
      if (item.isCorrect) g.correctCount += 1;
      if (item.completedAt > g.lastSubmissionAt) {
        g.lastSubmissionAt = item.completedAt;
        g.formattedLastCompleted = item.formattedTime;
      }
    });

    return Object.values(roundGroups)
      .filter(g => g.items.length > 0)
      .map(g => {
        g.items.sort((a, b) => a.completedAt - b.completedAt);
        const totalLatency = g.items.reduce((sum, it) => sum + it.latencySec, 0);
        g.avgLatencySec = g.items.length > 0 ? Number((totalLatency / g.items.length).toFixed(2)) : 0;
        return g;
      });
  }, [directFirestoreResponses, allResponses, scoreState, user.uid, user.mssv, localLanguage]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    soundFx.playClick();
    vibrateSubmit();
    setIsSaving(true);
    try {
      const anonymizedUid = user.anonymizedUid || generate12DigitUID(name, mssv, gender, birthYear);
      const updatedUser: UserInfo = {
        ...user,
        name: name.trim(),
        mssv: mssv.trim(),
        gender,
        birthYear,
        teamName: teamName.trim() || undefined,
        anonymizedUid,
        avatarSeed,
        soundPack: selectedSoundPack,
        hapticIntensity
      };
      
      await syncService.saveUserProfile(updatedUser);
      
      onUpdateUser(updatedUser);
      vibrateSuccess();
      soundFx.playTing();
      if (!isWaitingRoom) {
        setTab('stats');
      } else {
        onClose();
      }
    } catch (err) {
      console.error(err);
      soundFx.playError();
      vibrateError();
    } finally {
      setIsSaving(false);
    }
  };

  const handleSelectHapticIntensity = async (intensity: HapticIntensity) => {
    setHapticIntensityState(intensity);
    setHapticIntensity(intensity);
    soundFx.playClick();
    vibrateSubmit();

    if (user?.uid) {
      try {
        const updatedUser: UserInfo = {
          ...user,
          hapticIntensity: intensity
        };
        onUpdateUser(updatedUser);
        await syncService.saveUserProfile(updatedUser);
      } catch (e) {
        console.warn("Notice saving haptic intensity:", e);
      }
    }
  };

  const generateNewAvatar = () => {
    soundFx.playClick();
    vibrateTap();
    setAvatarSeed(getSecureRandomId('', 8));
  };

  const handleToggleHaptics = () => {
    const next = !hapticsEnabled;
    setHapticsEnabled(next);
    setHapticPreference(next);
    soundFx.playClick();
  };

  const handleTestVibrate = () => {
    soundFx.playClick();
    vibrateSubmit();
  };

  const handleExecuteDataErasure = async () => {
    setErasureLoading(true);
    try {
      const anonymizedUser: UserInfo = {
        ...user,
        name: localLanguage !== 'vi' ? 'Anonymous User (Deleted)' : 'Khán Giả Ẩn Danh (Đã Xóa Dữ Liệu)',
        mssv: 'ANON_' + user.uid.substring(Math.max(0, user.uid.length - 4)),
        teamName: undefined,
        email: undefined
      };
      onUpdateUser(anonymizedUser);

      // Save anonymized record to Firestore
      try {
        const app = getApps()[0];
        const db = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId || '(default)');
        await setDoc(doc(db, 'users', user.uid), removeUndefined({
          ...anonymizedUser,
          isDeletedByPDPD: true,
          deletedAt: Date.now()
        }), { merge: true });
      } catch (fbErr) {
        console.warn('Firestore erasure sync warning:', fbErr);
      }

      setErasureSuccess(true);
      setShowErasureConfirm(false);
      soundFx.playPacingChime('complete');
      vibrateSuccess();
    } catch (e) {
      soundFx.playError();
      vibrateError();
    } finally {
      setErasureLoading(false);
    }
  };

  return (
    <>
      <ResponsiveModal
        isOpen={isOpen}
        onClose={() => {
          vibrateTap();
          onClose();
        }}
        title={
          isWaitingRoom
            ? (localLanguage !== 'vi' ? 'Your Contestant Profile' : 'Hồ Sơ Chiến Binh Của Bạn')
            : t('prof_title', localLanguage)
        }
        icon={<User className="w-5 h-5 text-[#F7CAC9]" />}
        maxWidth="4xl"
        zIndexClass="z-[60]"
        language={localLanguage === 'vi' ? 'vi' : 'en'}
        ariaLabelledBy="profile-modal-title"
        bodyClassName="p-0"
      >
        {/* Avatar Section */}
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-white/10 bg-[#100526]">
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            <div className="relative group shrink-0">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-[2px] bg-[#160832] border border-white/15 flex items-center justify-center overflow-hidden">
                <img
                  src={`https://api.dicebear.com/7.x/bottts/svg?seed=${avatarSeed}&backgroundColor=transparent`}
                  alt="Avatar"
                  className="w-14 h-14 sm:w-16 sm:h-16"
                />
              </div>
              {(tab === 'edit' || isWaitingRoom) && (
                <button
                  type="button"
                  onClick={generateNewAvatar}
                  className="absolute -bottom-1.5 -right-1.5 min-w-[28px] min-h-[28px] p-1.5 bg-[#F7CAC9] text-[#190839] hover:bg-[#FDE2E1] rounded-[2px] transition cursor-pointer border border-[#0D0420] flex items-center justify-center"
                  title={localLanguage !== 'vi' ? 'Change avatar' : 'Đổi ảnh đại diện'}
                  aria-label={localLanguage !== 'vi' ? 'Change avatar' : 'Đổi ảnh đại diện'}
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white leading-tight">{user.name}</h3>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 sm:gap-2 mt-1.5 tabular-nums">
                <span className="px-2.5 py-0.5 rounded-[2px] text-[10px] sm:text-xs font-mono font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  MSSV: {user.mssv}
                </span>
                <span className="px-2.5 py-0.5 rounded-[2px] text-[10px] sm:text-xs font-mono font-semibold bg-[#160832] text-[#B6A6D8] border border-white/15">
                  UID: {getUserDisplayUid(user)}
                </span>
                {user.teamName && (
                  <span className="px-2.5 py-0.5 rounded-[2px] text-[10px] sm:text-xs font-mono font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    {user.teamName}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quick Stats Summary on Desktop Header */}
          {!isWaitingRoom && (
            <div className="hidden md:flex items-center gap-4 shrink-0 bg-[#160832] border border-white/10 p-2.5 px-4 rounded-[2px] font-mono tabular-nums">
              <div className="text-right">
                <div className="text-[10px] text-[#B6A6D8] uppercase font-bold tracking-wider">{t("profile_total_score", localLanguage)}</div>
                <div className="text-lg font-black text-[#F7CAC9]">{scoreState.totalScore}</div>
              </div>
              <div className="w-px h-8 bg-white/10" />
              <div>
                <div className="text-[10px] text-[#B6A6D8] uppercase font-bold tracking-wider">{t("profile_correct_answers", localLanguage)}</div>
                <div className="text-lg font-black text-emerald-400">
                  {scoreState.correctAnswersCount}
                  <span className="text-xs text-emerald-400/60">/{scoreState.totalAnswered}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="flex px-4 sm:px-6 pt-2.5 gap-1.5 border-b border-white/10 bg-[#0D0420] overflow-x-auto custom-scrollbar">
          {!isWaitingRoom && (
            <button
              type="button"
              id="tab-profile-stats-btn"
              onClick={() => {
                soundFx.playClick();
                vibrateTap();
                setTab('stats');
              }}
              className={`min-h-[40px] px-3.5 py-2 rounded-t-[2px] text-xs font-bold font-mono uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer shrink-0 border-b-2 ${
                tab === 'stats'
                  ? 'bg-[#160832] text-[#F7CAC9] border-[#F7CAC9]'
                  : 'border-transparent text-[#B6A6D8] hover:bg-white/5 hover:text-white'
              }`}
            >
              <Activity className="w-4 h-4 shrink-0" />
              <span>{t("prof_stats", localLanguage)}</span>
            </button>
          )}
          {!isWaitingRoom && (
            <button
              type="button"
              id="tab-profile-history-btn"
              onClick={() => {
                soundFx.playClick();
                vibrateTap();
                setTab('history');
              }}
              className={`min-h-[40px] px-3.5 py-2 rounded-t-[2px] text-xs font-bold font-mono uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer shrink-0 border-b-2 ${
                tab === 'history'
                  ? 'bg-[#160832] text-[#F7CAC9] border-[#F7CAC9]'
                  : 'border-transparent text-[#B6A6D8] hover:bg-white/5 hover:text-white'
              }`}
            >
              <History className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{localLanguage !== 'vi' ? 'Match Journey' : 'Hành Trình Thi'}</span>
              {participatedRoundsList.length > 0 && (
                <span className="ml-1 px-1.5 py-0.5 rounded-[2px] text-[10px] bg-emerald-500/15 text-emerald-300 font-mono font-bold border border-emerald-500/30 tabular-nums">
                  {participatedRoundsList.length}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              vibrateTap();
              setTab('edit');
            }}
            className={`min-h-[40px] px-3.5 py-2 rounded-t-[2px] text-xs font-bold font-mono uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer shrink-0 border-b-2 ${
              tab === 'edit'
                ? 'bg-[#160832] text-[#F7CAC9] border-[#F7CAC9]'
                : 'border-transparent text-[#B6A6D8] hover:bg-white/5 hover:text-white'
            }`}
          >
            <Edit3 className="w-4 h-4 shrink-0" />
            <span>{isWaitingRoom ? (localLanguage !== 'vi' ? 'Profile Details' : 'Thông Tin Cá Nhân') : t("prof_update", localLanguage)}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              vibrateTap();
              setTab('settings');
            }}
            className={`min-h-[40px] px-3.5 py-2 rounded-t-[2px] text-xs font-bold font-mono uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer shrink-0 border-b-2 ${
              tab === 'settings'
                ? 'bg-[#160832] text-[#F7CAC9] border-[#F7CAC9]'
                : 'border-transparent text-[#B6A6D8] hover:bg-white/5 hover:text-white'
            }`}
          >
            <Sliders className="w-4 h-4 shrink-0" />
            <span>{isWaitingRoom ? (localLanguage !== 'vi' ? 'Device & Audio' : 'Cài Đặt & Thiết Bị') : t("profile_settings_tab", localLanguage)}</span>
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 space-y-5">
          {!isWaitingRoom && tab === 'stats' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 tabular-nums">
                <div className="bg-[#100526] border border-[#F7CAC9]/30 rounded-[2px] p-4 text-center">
                  <div className="text-[#F7CAC9] text-[10px] sm:text-xs font-mono font-bold uppercase tracking-wider mb-1">{t("profile_total_score", localLanguage)}</div>
                  <div className="text-3xl sm:text-4xl font-black text-white font-mono">{scoreState.totalScore}</div>
                </div>
                <div className="bg-[#100526] border border-emerald-500/30 rounded-[2px] p-4 text-center">
                  <div className="text-emerald-400 text-[10px] sm:text-xs font-mono font-bold uppercase tracking-wider mb-1">{t("profile_correct_answers", localLanguage)}</div>
                  <div className="text-3xl sm:text-4xl font-black text-white font-mono">
                    {scoreState.correctAnswersCount}
                    <span className="text-sm text-emerald-400/60">/{scoreState.totalAnswered}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <h4 className="text-xs font-bold text-[#B6A6D8] uppercase tracking-widest font-mono">{t("profile_score_breakdown", localLanguage)}</h4>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                  <div className="p-3.5 bg-[#100526] rounded-[2px] border border-white/10 text-center space-y-1">
                    <span className="text-xs text-[#B6A6D8] font-medium block truncate">{t("prof_stat_kd", localLanguage)}</span>
                    <span className="text-base sm:text-lg font-bold text-[#F7CAC9] font-mono block">+{scoreState.scoreBreakdown.round1}</span>
                  </div>

                  <div className="p-3.5 bg-[#100526] rounded-[2px] border border-white/10 text-center space-y-1">
                    <span className="text-xs text-[#B6A6D8] font-medium block truncate">{t("prof_stat_vcnv", localLanguage)}</span>
                    <span className="text-base sm:text-lg font-bold text-[#F7CAC9] font-mono block">+{scoreState.scoreBreakdown.round2}</span>
                  </div>

                  <div className="p-3.5 bg-[#100526] rounded-[2px] border border-white/10 text-center space-y-1">
                    <span className="text-xs text-[#B6A6D8] font-medium block truncate">{t("prof_stat_tt", localLanguage)}</span>
                    <span className="text-base sm:text-lg font-bold text-[#F7CAC9] font-mono block">+{scoreState.scoreBreakdown.round3}</span>
                  </div>

                  <div className="p-3.5 bg-[#100526] rounded-[2px] border border-white/10 text-center space-y-1">
                    <span className="text-xs text-[#B6A6D8] font-medium block truncate">{t("prof_stat_vd", localLanguage)}</span>
                    <span className="text-base sm:text-lg font-bold text-[#F7CAC9] font-mono block">+{scoreState.scoreBreakdown.round4}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab: Lịch Sử Tham Gia Vòng Thi (Stored in Firestore) */}
          {!isWaitingRoom && tab === 'history' && (
            <div className="space-y-4 animate-fadeIn">
              {/* Summary Header Card */}
              <div className="p-4 sm:p-5 rounded-[2px] bg-[#100526] border border-[#F7CAC9]/30">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2 py-0.5 rounded-[2px] bg-emerald-500/15 text-emerald-300 font-mono text-[10px] font-bold border border-emerald-500/30 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        <span>{localLanguage !== 'vi' ? 'Scores Safely Saved' : 'Đã lưu điểm an toàn'}</span>
                      </span>
                      {firestoreLastSync && (
                        <span className="text-[10px] font-mono text-[#B6A6D8] tabular-nums">
                          {new Date(firestoreLastSync).toLocaleTimeString(localLanguage === 'vi' ? 'vi-VN' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base sm:text-lg font-black text-white font-mono uppercase tracking-wide flex items-center gap-2">
                      <History className="w-5 h-5 text-[#F7CAC9]" />
                      <span>{localLanguage !== 'vi' ? 'Your Round Conquest Journey' : 'Hành Trình Chinh Phục Các Vòng Thi'}</span>
                    </h3>
                    <p className="text-xs text-[#B6A6D8] mt-0.5">
                      {localLanguage !== 'vi'
                        ? 'All your scores and reaction speeds across every round are safely preserved right here.'
                        : 'Toàn bộ điểm số và tốc độ trả lời của bạn qua từng vòng thi đều được lưu giữ trọn vẹn tại đây.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      vibrateTap();
                      fetchFirestoreRoundHistory();
                    }}
                    disabled={firestoreHistoryLoading}
                    className="self-start sm:self-auto min-h-[36px] px-3 py-1.5 rounded-[2px] bg-[#160832] hover:bg-white/10 text-white font-mono text-xs font-bold transition border border-white/15 cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                    title={localLanguage !== 'vi' ? 'Refresh latest scoreboard' : 'Cập nhật lại bảng điểm mới nhất'}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${firestoreHistoryLoading ? 'animate-spin text-sky-300' : 'text-[#F7CAC9]'}`} />
                    <span>{localLanguage !== 'vi' ? 'Refresh' : 'Làm Mới'}</span>
                  </button>
                </div>

                {/* Aggregate Stats Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4 pt-3 border-t border-white/10 tabular-nums">
                  <div className="p-2.5 rounded-[2px] bg-[#160832] border border-white/10 text-center">
                    <div className="text-[10px] font-mono text-[#B6A6D8] uppercase">{localLanguage !== 'vi' ? 'Rounds' : 'Vòng Thi'}</div>
                    <div className="text-xl font-black text-[#F7CAC9] font-mono">{participatedRoundsList.length}</div>
                  </div>
                  <div className="p-2.5 rounded-[2px] bg-[#160832] border border-white/10 text-center">
                    <div className="text-[10px] font-mono text-[#B6A6D8] uppercase">{localLanguage !== 'vi' ? 'Answered' : 'Câu Đã Nộp'}</div>
                    <div className="text-xl font-black text-sky-300 font-mono">
                      {participatedRoundsList.reduce((acc, r) => acc + r.items.length, 0)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-[2px] bg-[#160832] border border-white/10 text-center">
                    <div className="text-[10px] font-mono text-[#B6A6D8] uppercase">{localLanguage !== 'vi' ? 'Total Points' : 'Tổng Điểm Vòng'}</div>
                    <div className="text-xl font-black text-emerald-400 font-mono">
                      +{participatedRoundsList.reduce((acc, r) => acc + r.totalPoints, 0)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-[2px] bg-[#160832] border border-white/10 text-center">
                    <div className="text-[10px] font-mono text-[#B6A6D8] uppercase">{localLanguage !== 'vi' ? 'Avg Speed' : 'Tốc Độ TB'}</div>
                    <div className="text-xl font-black text-white font-mono">
                      {participatedRoundsList.length > 0
                        ? `${(participatedRoundsList.reduce((acc, r) => acc + r.avgLatencySec, 0) / participatedRoundsList.length).toFixed(1)}s`
                        : '0s'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Firestore Error Notice */}
              {firestoreError && (
                <div className="p-3 rounded-[2px] bg-rose-950/40 border border-rose-500/40 text-rose-200 text-xs font-mono flex items-center justify-between gap-2">
                  <span>{firestoreError}</span>
                  <button
                    type="button"
                    onClick={() => fetchFirestoreRoundHistory()}
                    className="px-2.5 py-1 bg-rose-500/30 hover:bg-rose-500/50 text-white rounded-[2px] cursor-pointer"
                  >
                    Thử lại
                  </button>
                </div>
              )}

              {/* Filter Chips */}
              {participatedRoundsList.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar text-xs font-mono">
                  <span className="text-[#B6A6D8] text-[11px] mr-1 shrink-0">{localLanguage !== 'vi' ? 'Filter:' : 'Lọc:'}</span>
                  {(['ALL', 'round1', 'round2', 'round3', 'round4', 'poll'] as const).map((rKey) => {
                    const count = rKey === 'ALL'
                      ? participatedRoundsList.length
                      : (participatedRoundsList.find(r => r.roundKey === rKey)?.items.length || 0);
                    if (rKey !== 'ALL' && count === 0) return null;
                    return (
                      <button
                        key={rKey}
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          vibrateTap();
                          setRoundFilter(rKey);
                        }}
                        className={`min-h-[34px] px-2.5 py-1 rounded-[2px] transition cursor-pointer shrink-0 font-bold tabular-nums ${
                          roundFilter === rKey
                            ? 'bg-[#F7CAC9] text-[#190839]'
                            : 'bg-[#100526] hover:bg-white/10 text-[#B6A6D8] hover:text-white border border-white/10'
                        }`}
                      >
                        {rKey === 'ALL' ? (localLanguage !== 'vi' ? 'All Rounds' : 'Tất Cả') :
                         rKey === 'round1' ? 'Vòng 1: Khởi Động' :
                         rKey === 'round2' ? 'Vòng 2: VCNV' :
                         rKey === 'round3' ? 'Vòng 3: Tăng Tốc' :
                         rKey === 'round4' ? 'Vòng 4: Về Đích' : 'Khảo Sát Khẩn Cấp'}
                        <span className="ml-1 opacity-70">({count})</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Loading Indicator */}
              {firestoreHistoryLoading && participatedRoundsList.length === 0 && (
                <div className="p-8 text-center bg-[#100526] border border-white/10 rounded-[2px] font-mono text-xs text-[#B6A6D8] space-y-2">
                  <div className="w-6 h-6 border-2 border-[#F7CAC9] border-t-transparent rounded-full animate-spin mx-auto" />
                  <p>{localLanguage !== 'vi' ? 'Loading your match journey...' : 'Đang tải lại hành trình thi đấu của bạn...'}</p>
                </div>
              )}

              {/* Empty State */}
              {!firestoreHistoryLoading && participatedRoundsList.length === 0 && (
                <div className="p-8 text-center bg-[#100526] border border-white/10 rounded-[2px] space-y-3">
                  <div className="w-12 h-12 rounded-[2px] bg-[#160832] border border-white/15 flex items-center justify-center mx-auto text-[#B6A6D8]">
                    <History className="w-6 h-6" />
                  </div>
                  <div className="max-w-md mx-auto">
                    <h4 className="text-sm font-bold text-white mb-1 font-mono">
                      {localLanguage !== 'vi' ? 'Your Journey Awaits Kickoff!' : 'Hành Trình Đang Chờ Bạn Mở Màn!'}
                    </h4>
                    <p className="text-xs text-[#B6A6D8] leading-relaxed">
                      {localLanguage !== 'vi'
                        ? 'You have not locked in any answers yet. As soon as you join a live question with the MC, your scores and reaction speed will show up right here!'
                        : 'Bạn chưa chốt đáp án ở câu hỏi nào. Ngay khi bạn nhập cuộc cùng MC, điểm số và tốc độ phản xạ sẽ hiện ngay tại đây nhé!'}
                    </p>
                  </div>
                </div>
              )}

              {/* List of Participated Rounds */}
              <div className="space-y-3">
                {participatedRoundsList
                  .filter(r => roundFilter === 'ALL' || r.roundKey === roundFilter)
                  .map(round => {
                    const isExpanded = expandedRoundKey === round.roundKey;
                    return (
                      <div
                        key={round.roundKey}
                        className="rounded-[2px] bg-[#100526] border border-white/10 hover:border-white/20 transition overflow-hidden"
                      >
                        {/* Round Summary Header (Accessible Accordion Trigger) */}
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => {
                            soundFx.playClick();
                            vibrateTap();
                            setExpandedRoundKey(isExpanded ? null : round.roundKey);
                          }}
                          className="w-full text-left p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-white/[0.03] transition"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-[2px] bg-[#160832] border border-[#F7CAC9]/30 flex items-center justify-center font-mono font-black text-xs text-[#F7CAC9] shrink-0 tabular-nums">
                              {round.roundBadge}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-sm font-bold text-white font-mono">
                                  {round.roundName}
                                </h4>
                                <span className="px-1.5 py-0.5 rounded-[2px] text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 tabular-nums">
                                  +{round.totalPoints}đ
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#B6A6D8] mt-0.5 tabular-nums">
                                <span>{localLanguage !== 'vi' ? `${round.correctCount}/${round.items.length} correct` : `${round.correctCount}/${round.items.length} câu đúng`}</span>
                                <span className="text-white/20">•</span>
                                <span className="flex items-center gap-1 text-sky-300">
                                  <Clock className="w-3 h-3 text-sky-400" />
                                  <span>{localLanguage !== 'vi' ? 'Last completed:' : 'Hoàn thành:'} {round.formattedLastCompleted}</span>
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 self-end sm:self-auto">
                            <div className="text-right font-mono hidden sm:block tabular-nums">
                              <div className="text-xs font-bold text-[#F7CAC9]">
                                +{round.totalPoints} {localLanguage !== 'vi' ? 'pts' : 'điểm'}
                              </div>
                              <div className="text-[10px] text-[#B6A6D8]">
                                {localLanguage !== 'vi' ? 'Reaction speed:' : 'Tốc độ phản xạ:'} {round.avgLatencySec}s
                              </div>
                            </div>
                            <span
                              className="p-1.5 rounded-[2px] bg-[#160832] border border-white/10 text-[#B6A6D8]"
                              aria-hidden="true"
                            >
                              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </span>
                          </div>
                        </button>

                        {/* Collapsible Questions Detail List */}
                        {isExpanded && (
                          <div className="border-t border-white/10 p-3 sm:p-4 bg-[#0D0420] space-y-2.5">
                            <div className="text-[11px] font-mono uppercase tracking-wider text-[#B6A6D8] font-bold mb-2">
                              {localLanguage !== 'vi' ? 'Round Questions Detail' : 'Chi Tiết Từng Câu Hỏi Trong Vòng:'}
                            </div>
                            {round.items.map((it, idx) => (
                              <div
                                key={it.questionId || idx}
                                className="p-3 rounded-[2px] bg-[#160832] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs font-mono tabular-nums"
                              >
                                <div className="space-y-1 flex-1">
                                  <div className="flex items-center gap-2">
                                    <span className="px-1.5 py-0.5 rounded-[2px] bg-[#100526] text-[#F7CAC9] border border-white/15 font-bold text-[10px]">
                                      {it.questionId}
                                    </span>
                                    {it.isCorrect ? (
                                      <span className="text-emerald-400 font-bold flex items-center gap-1 text-[11px]">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>{localLanguage !== 'vi' ? 'Correct' : 'Chính Xác'}</span>
                                      </span>
                                    ) : (
                                      <span className="text-rose-400 font-bold flex items-center gap-1 text-[11px]">
                                        <XCircle className="w-3.5 h-3.5" />
                                        <span>{localLanguage !== 'vi' ? 'Incorrect' : 'Chưa Đúng'}</span>
                                      </span>
                                    )}
                                    <span className="text-[10px] text-white/40">
                                      {it.formattedTime}
                                    </span>
                                  </div>
                                  {it.questionText && (
                                    <p className="text-xs text-white/85 font-sans line-clamp-2">
                                      {it.questionText}
                                    </p>
                                  )}
                                  <div className="flex flex-wrap items-center gap-2 text-[11px] pt-0.5">
                                    <span className="text-[#B6A6D8]">
                                      {localLanguage !== 'vi' ? 'Your choice:' : 'Lựa chọn của bạn:'} <strong className="text-amber-300 font-bold">{it.userChoice || '—'}</strong>
                                    </span>
                                    {it.correctKey && (
                                      <>
                                        <span className="text-white/20">•</span>
                                        <span className="text-[#B6A6D8]">
                                          {localLanguage !== 'vi' ? 'Correct:' : 'Đáp án chuẩn:'} <strong className="text-emerald-300 font-bold">{it.correctKey}</strong>
                                        </span>
                                      </>
                                    )}
                                    {it.latencySec > 0 && (
                                      <>
                                        <span className="text-white/20">•</span>
                                        <span className="text-sky-300/90">
                                          {localLanguage !== 'vi' ? 'Speed:' : 'Phản hồi:'} {it.latencySec}s
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>

                                <div className="text-left sm:text-right shrink-0">
                                  <span className={`px-2 py-0.5 rounded-[2px] font-bold text-xs ${
                                    it.pointsEarned > 0 ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-[#100526] text-white/45 border border-white/10'
                                  }`}>
                                    {it.pointsEarned > 0 ? `+${it.pointsEarned}đ` : '0đ'}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {tab === 'edit' && (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="bg-[#100526] border border-[#F7CAC9]/30 rounded-[2px] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-[#F7CAC9] uppercase tracking-wider flex items-center gap-1.5 font-mono">
                    <span>{t("prof_uid", localLanguage)}</span>
                    <span className="px-1.5 py-0.5 rounded-[2px] bg-[#160832] border border-white/15 text-[10px] text-[#B6A6D8]">
                      {localLanguage !== 'vi' ? 'Fixed' : 'Cố Định'}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(getUserDisplayUid(user));
                      soundFx.playClick();
                      vibrateTap();
                    }}
                    className="min-h-[32px] px-2.5 py-1 bg-[#F7CAC9] hover:bg-[#FDE2E1] text-[#190839] rounded-[2px] text-[11px] font-bold font-mono transition cursor-pointer"
                  >
                    {localLanguage !== 'vi' ? 'Copy Code' : 'Sao Chép Mã'}
                  </button>
                </div>
                <div className="text-sm font-mono font-bold text-white bg-[#160832] border border-white/10 px-3 py-2 rounded-[2px] tracking-wider select-all tabular-nums">
                  {getUserDisplayUid(user)}
                </div>
                <p className="text-[11px] text-[#B6A6D8] leading-tight">
                  {localLanguage !== 'vi' ? 'Mã định danh 12 ký tự riêng của bạn trên Bảng Vàng và vòng Quay Số May Mắn.' : 'Mã định danh 12 ký tự riêng của bạn trên Bảng Vàng và vòng Quay Số May Mắn.'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#B6A6D8] mb-1.5 font-mono">{t("profile_fullname", localLanguage)}</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#100526] border border-white/15 focus:border-[#F7CAC9] rounded-[2px] text-sm text-white outline-none transition"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#B6A6D8] mb-1.5 font-mono">{t("prof_mssv", localLanguage)}</label>
                  <input
                    type="text"
                    value={mssv}
                    onChange={(e) => setMssv(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#100526] border border-white/15 focus:border-[#F7CAC9] rounded-[2px] text-sm text-white font-mono outline-none transition tabular-nums"
                    required
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-[#B6A6D8] mb-1.5 font-mono">
                    {localLanguage !== 'vi' ? 'Cheering Contestant (Optional)' : 'Thí Sinh Cổ Vũ (Tùy chọn)'}
                  </label>
                  <input
                    type="text"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder={localLanguage !== 'vi' ? 'e.g. Contestant 1, Minh Anh...' : 'VD: Thí sinh 1, Minh Anh...'}
                    className="w-full px-3 py-2.5 bg-[#100526] border border-white/15 focus:border-[#F7CAC9] rounded-[2px] text-sm text-white font-mono outline-none transition placeholder:text-white/35"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#B6A6D8] mb-1.5 font-mono">{t("profile_gender", localLanguage)}</label>
                  <select
                    value={gender}
                    onChange={(e) => {
                      vibrateSelection();
                      setGender(e.target.value);
                    }}
                    className="w-full px-3 py-2.5 bg-[#100526] border border-white/15 focus:border-[#F7CAC9] rounded-[2px] text-sm text-white outline-none transition cursor-pointer"
                  >
                    <option value="" disabled>{t("prof_gender_select", localLanguage)}</option>
                    <option value="1">Nam (1)</option>
                    <option value="2">{t("prof_gender_f", localLanguage)}</option>
                    <option value="0">{t("prof_gender_o", localLanguage)}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#B6A6D8] mb-1.5 font-mono">{t("profile_birthyear", localLanguage)}</label>
                  <input
                    type="text"
                    maxLength={4}
                    value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value.replace(/\D/g, ''))}
                    className="w-full px-3 py-2.5 bg-[#100526] border border-white/15 focus:border-[#F7CAC9] rounded-[2px] text-sm text-white font-mono outline-none transition tabular-nums"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full min-h-[44px] mt-4 bg-[#F7CAC9] hover:bg-[#FDE2E1] text-[#190839] font-bold py-3 px-4 rounded-[2px] uppercase text-xs font-mono tracking-wider flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-50"
              >
                {isSaving ? (
                  <div className="w-4 h-4 border-2 border-[#190839]/30 border-t-[#190839] rounded-full animate-spin" />
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>{t("prof_btn_update", localLanguage)}</span>
                  </>
                )}
              </button>
            </form>
          )}

          {tab === 'settings' && (
            <div className="space-y-4">
              {/* Settings Sub-Tab Navigation Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1.5 bg-[#100526] rounded-[2px] border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    vibrateTap();
                    setSettingsSubTab('visual');
                  }}
                  className={`min-h-[38px] py-2 px-2 rounded-[2px] text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    settingsSubTab === 'visual'
                      ? 'bg-[#F7CAC9] text-[#190839]'
                      : 'text-[#B6A6D8] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{localLanguage !== 'vi' ? 'Visual' : 'Giao Diện'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    vibrateTap();
                    setSettingsSubTab('audio');
                  }}
                  className={`min-h-[38px] py-2 px-2 rounded-[2px] text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    settingsSubTab === 'audio'
                      ? 'bg-[#F7CAC9] text-[#190839]'
                      : 'text-[#B6A6D8] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{localLanguage !== 'vi' ? 'Audio' : 'Âm Thanh'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    vibrateTap();
                    setSettingsSubTab('voice');
                  }}
                  className={`min-h-[38px] py-2 px-2 rounded-[2px] text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    settingsSubTab === 'voice'
                      ? 'bg-[#F7CAC9] text-[#190839]'
                      : 'text-[#B6A6D8] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{localLanguage !== 'vi' ? 'Voice Guide' : 'Giọng Đọc MC'}</span>
                </button>

                <button
                  id="btn-settings-subtab-offline"
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    vibrateTap();
                    setSettingsSubTab('offline');
                  }}
                  className={`min-h-[38px] py-2 px-2 rounded-[2px] text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    settingsSubTab === 'offline'
                      ? 'bg-[#F7CAC9] text-[#190839]'
                      : 'text-[#B6A6D8] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <WifiOff className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{localLanguage !== 'vi' ? 'Offline Mode' : 'Ngoại Tuyến'}</span>
                  {(offlineSyncState.isOfflineMode || offlineSyncState.pendingCount > 0) && (
                    <span className={`px-1.5 py-0.5 rounded-[2px] text-[9px] font-black shrink-0 tabular-nums ${
                      settingsSubTab === 'offline'
                        ? 'bg-[#190839] text-[#F7CAC9]'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    }`}>
                      {offlineSyncState.pendingCount > 0 ? offlineSyncState.pendingCount : 'ON'}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    vibrateTap();
                    setSettingsSubTab('privacy');
                  }}
                  className={`col-span-2 sm:col-span-1 min-h-[38px] py-2 px-2 rounded-[2px] text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    settingsSubTab === 'privacy'
                      ? 'bg-[#F7CAC9] text-[#190839]'
                      : 'text-[#B6A6D8] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{localLanguage !== 'vi' ? 'Privacy & Rules' : 'Quyền Riêng Tư'}</span>
                </button>
              </div>

              {/* Sub-Tab 1: Visual & Haptics */}
              {settingsSubTab === 'visual' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                  {/* Language Settings Card */}
                  <div className="p-3.5 rounded-[2px] bg-[#100526] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-[2px] bg-[#160832] text-sky-300 border border-white/15 flex items-center justify-center shrink-0">
                        <Globe className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span>{t("profile_language_settings", localLanguage)}</span>
                        </h4>
                        <p className="text-[10px] text-[#B6A6D8]">
                          {localLanguage === "vi" ? "Tiếng Việt (Gốc)" : (SUPPORTED_TRANSLATION_LANGUAGES.find(l => l.code === localLanguage)?.nativeLabel || localLanguage.toUpperCase())}
                        </p>
                      </div>
                    </div>

                    <select
                      value={localLanguage}
                      onChange={(e) => {
                        selectLanguage(e.target.value);
                        soundFx.playClick();
                        vibrateTap();
                      }}
                      className="min-h-[36px] text-xs font-mono py-1.5 px-2.5 rounded-[2px] bg-[#160832] text-white border border-white/15 cursor-pointer focus:outline-none focus:border-[#F7CAC9]"
                    >
                      <option value="vi">🇻🇳 Tiếng Việt (VI)</option>
                      {SUPPORTED_TRANSLATION_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.flag} {l.nativeLabel} ({l.code.toUpperCase()})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* High Contrast / Pure Black Mode Settings Card */}
                  <div className="p-3.5 rounded-[2px] bg-[#100526] border border-white/10 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-[2px] bg-[#160832] text-amber-300 border border-white/15 flex items-center justify-center shrink-0">
                          <Contrast className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                            <span>{t("prof_dark_mode", localLanguage)}</span>
                            <span className="px-1.5 py-0.5 rounded-[2px] bg-amber-500/15 border border-amber-500/30 text-[10px] font-mono text-amber-300">
                              {localLanguage !== 'vi' ? 'Optimal' : 'Tối Ưu'}
                            </span>
                          </h4>
                          <p className="text-[10px] text-[#B6A6D8]">
                            {localLanguage !== 'vi' ? 'Switch entire background to deep black #000000 while preserving vibrant game colors for readability and eye comfort.' : 'Chuyển toàn bộ nền sang đen sâu #000000 và giữ nguyên màu sắc sống động của game để nhìn rõ, đỡ mỏi mắt.'}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={highContrastEnabled}
                        aria-label="Chế độ tương phản cao"
                        onClick={handleToggleHighContrast}
                        className={`w-11 h-6 flex items-center rounded-[2px] p-1 transition cursor-pointer shrink-0 ${
                          highContrastEnabled ? 'bg-[#F7CAC9] justify-end' : 'bg-white/15 justify-start'
                        }`}
                        title={highContrastEnabled ? t("prof_dark_off", localLanguage) : t("prof_dark_on", localLanguage)}
                      >
                        <div className={`w-4 h-4 rounded-[2px] transition ${highContrastEnabled ? 'bg-[#190839]' : 'bg-white'}`} />
                      </button>
                    </div>
                  </div>

                  {/* Haptic Vibration Settings Card */}
                  <div className="md:col-span-2 p-3.5 rounded-[2px] bg-[#100526] border border-white/10 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-[2px] bg-[#160832] text-[#F7CAC9] border border-white/15 flex items-center justify-center shrink-0">
                          <Smartphone className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                            <span>{t("profile_haptic_title", localLanguage)}</span>
                            {hapticsSupported ? (
                              <span className="px-1.5 py-0.5 rounded-[2px] bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono text-emerald-300">
                                {localLanguage !== 'vi' ? 'Ready' : 'Sẵn Sàng'}
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded-[2px] bg-amber-500/15 border border-amber-500/30 text-[10px] font-mono text-amber-300">
                                {localLanguage !== 'vi' ? 'Not Supported' : 'Không hỗ trợ'}
                              </span>
                            )}
                          </h4>
                          <p className="text-[10px] text-[#B6A6D8]">
                            {localLanguage !== 'vi' ? 'Provides physical haptic feedback when selecting answers, submitting, and locking time.' : 'Tạo cảm giác rung chạm vật lý khi chọn đáp án, nộp bài, khóa giờ.'}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={hapticsEnabled}
                        aria-label="Phản hồi xúc giác"
                        onClick={handleToggleHaptics}
                        className={`w-11 h-6 flex items-center rounded-[2px] p-1 transition cursor-pointer shrink-0 ${
                          hapticsEnabled ? 'bg-[#F7CAC9] justify-end' : 'bg-white/15 justify-start'
                        }`}
                        title={hapticsEnabled ? t("prof_haptic_off", localLanguage) : t("prof_haptic_on", localLanguage)}
                      >
                        <div className={`w-4 h-4 rounded-[2px] transition ${hapticsEnabled ? 'bg-[#190839]' : 'bg-white'}`} />
                      </button>
                    </div>

                    {hapticsSupported && hapticsEnabled && (
                      <div className="pt-2.5 border-t border-white/10 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 font-mono text-white font-bold text-[11px]">
                            <Vibrate className="w-3.5 h-3.5 text-[#F7CAC9]" />
                            <span>{localLanguage !== 'vi' ? 'Touch Vibration Feel' : 'Độ Rung Phản Hồi Khi Bấm'}</span>
                          </div>
                          <span className="text-[10px] font-mono font-bold text-[#F7CAC9] px-2 py-0.5 bg-[#160832] rounded-[2px] border border-[#F7CAC9]/30 tabular-nums">
                            {hapticIntensity === 'Soft'
                              ? (localLanguage !== 'vi' ? 'Soft (55%)' : 'Soft (Dịu Nhẹ)')
                              : hapticIntensity === 'Strong'
                              ? (localLanguage !== 'vi' ? 'Strong (155%)' : 'Strong (Mạnh Mẽ)')
                              : (localLanguage !== 'vi' ? 'Medium (100%)' : 'Medium (Vừa Phải)')}
                          </span>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono text-[#B6A6D8] shrink-0">Soft</span>
                            <input
                              type="range"
                              min="0"
                              max="2"
                              step="1"
                              value={hapticIntensity === 'Soft' ? 0 : hapticIntensity === 'Strong' ? 2 : 1}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10);
                                const level: HapticIntensity = val === 0 ? 'Soft' : val === 2 ? 'Strong' : 'Medium';
                                handleSelectHapticIntensity(level);
                              }}
                              className="w-full h-2 bg-white/10 rounded-[2px] appearance-none cursor-pointer accent-[#F7CAC9]"
                            />
                            <span className="text-[10px] font-mono text-[#B6A6D8] shrink-0">Strong</span>
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            {(['Soft', 'Medium', 'Strong'] as HapticIntensity[]).map((level) => {
                              const isSelected = hapticIntensity === level;
                              const label = level === 'Soft'
                                ? (localLanguage !== 'vi' ? 'Soft' : 'Dịu Nhẹ')
                                : level === 'Strong'
                                ? (localLanguage !== 'vi' ? 'Strong' : 'Mạnh Mẽ')
                                : (localLanguage !== 'vi' ? 'Medium' : 'Vừa Phải');

                              return (
                                <button
                                  key={level}
                                  type="button"
                                  onClick={() => handleSelectHapticIntensity(level)}
                                  className={`min-h-[36px] py-1.5 px-2 rounded-[2px] border text-xs font-mono font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                                    isSelected
                                      ? 'bg-[#F7CAC9] text-[#190839] border-[#F7CAC9]'
                                      : 'bg-[#160832] hover:bg-white/10 text-[#B6A6D8] hover:text-white border-white/10'
                                  }`}
                                >
                                  <Vibrate className={`w-3 h-3 ${isSelected ? 'text-[#190839]' : 'text-white/45'}`} />
                                  <span>{label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                          <span className="text-[10px] text-[#B6A6D8]">
                            {localLanguage !== 'vi' ? 'Test vibration pattern on device:' : 'Kiểm tra độ rung trên thiết bị:'}
                          </span>
                          <button
                            type="button"
                            onClick={handleTestVibrate}
                            className="min-h-[34px] px-3 py-1.5 rounded-[2px] bg-[#160832] hover:bg-white/10 border border-[#F7CAC9]/40 text-[#F7CAC9] text-xs font-bold font-mono flex items-center gap-1.5 transition cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{t("profile_haptic_test", localLanguage)}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Sub-Tab 2: Audio & Sound Pack */}
              {settingsSubTab === 'audio' && (
                <div className="space-y-4">
                  {/* Sound FX Volume Card */}
                  <div className="p-3.5 rounded-[2px] bg-[#100526] border border-white/10 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        {sfxEnabled && sfxVolume > 0 ? (
                          <Volume2 className="w-4 h-4 text-[#F7CAC9]" />
                        ) : (
                          <VolumeX className="w-4 h-4 text-white/40" />
                        )}
                        <span className="font-mono text-white font-bold">{t("audio_sfx_title", localLanguage)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-[#F7CAC9] px-1.5 py-0.5 bg-[#160832] rounded-[2px] border border-white/15 tabular-nums">
                          {sfxEnabled ? `${Math.round(sfxVolume * 100)}%` : 'MUTE'}
                        </span>
                        <button
                          type="button"
                          onClick={handleToggleSfx}
                          className="min-h-[28px] text-[10px] font-mono px-2.5 py-0.5 rounded-[2px] border border-white/15 bg-[#160832] hover:bg-white/10 text-white transition cursor-pointer"
                        >
                          {sfxEnabled ? 'Tắt' : 'Bật'}
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.01"
                        disabled={!sfxEnabled}
                        value={sfxEnabled ? sfxVolume : 0}
                        onChange={handleSfxVolumeChange}
                        className="w-full h-2 bg-white/10 rounded-[2px] appearance-none cursor-pointer accent-[#F7CAC9] disabled:opacity-40"
                      />
                      <button
                        type="button"
                        onClick={handleTestSfx}
                        disabled={!sfxEnabled || sfxVolume === 0}
                        className="shrink-0 min-h-[34px] px-2.5 py-1 text-xs font-mono rounded-[2px] bg-[#160832] hover:bg-white/10 border border-white/15 text-white flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Play className="w-3 h-3 text-[#F7CAC9]" />
                        <span>Thử</span>
                      </button>
                    </div>
                  </div>

                  {/* Sound Pack Card */}
                  <div className="p-3.5 rounded-[2px] bg-[#100526] border border-white/10 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-mono text-white font-bold text-xs">
                        <Music className="w-4 h-4 text-[#F7CAC9]" />
                        <span>{t("sound_pack_title", localLanguage)}</span>
                      </div>
                      <span className="text-[10px] font-mono text-[#F7CAC9] px-2 py-0.5 bg-[#160832] rounded-[2px] border border-[#F7CAC9]/30">
                        {SOUND_PACKS.find(p => p.id === selectedSoundPack)?.iconEmoji} {localLanguage !== 'vi' ? SOUND_PACKS.find(p => p.id === selectedSoundPack)?.nameEn : SOUND_PACKS.find(p => p.id === selectedSoundPack)?.nameVi}
                      </span>
                    </div>

                    <p className="text-[10px] text-[#B6A6D8]">
                      {t("sound_pack_desc", localLanguage)}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      {SOUND_PACKS.map((pack) => {
                        const isSelected = selectedSoundPack === pack.id;
                        return (
                          <div
                            key={pack.id}
                            onClick={() => handleSelectSoundPack(pack.id)}
                            className={`relative p-3 rounded-[2px] border transition cursor-pointer flex flex-col justify-between select-none ${
                              isSelected
                                ? 'bg-[#160832] border-[#F7CAC9]'
                                : 'bg-[#0D0420] hover:bg-[#160832] border-white/10 hover:border-white/20'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <div className="flex items-center gap-2">
                                <span className="text-xl shrink-0">{pack.iconEmoji}</span>
                                <div>
                                  <p className="text-xs font-bold font-mono text-white flex items-center gap-1">
                                    <span>{localLanguage !== 'vi' ? pack.nameEn : pack.nameVi}</span>
                                  </p>
                                  <p className="text-[10px] text-[#B6A6D8] line-clamp-1 leading-tight">
                                    {localLanguage !== 'vi' ? pack.descEn : pack.descVi}
                                  </p>
                                </div>
                              </div>
                              {isSelected && (
                                <div className="w-4 h-4 rounded-[2px] bg-[#F7CAC9] text-[#190839] flex items-center justify-center shrink-0">
                                  <Check className="w-3 h-3" />
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-2 pt-2 border-t border-white/10 mt-auto">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  soundFx.previewSoundPack(pack.id, true);
                                  vibrateSuccess();
                                }}
                                className="flex-1 min-h-[32px] py-1.5 px-2 rounded-[2px] bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono flex items-center justify-center gap-1 transition cursor-pointer"
                                title={localLanguage !== 'vi' ? 'Preview correct answer sound' : 'Nghe thử âm thanh câu đúng'}
                              >
                                <Play className="w-3 h-3 text-emerald-400 shrink-0" />
                                <span>{t("sound_pack_test_correct", localLanguage)}</span>
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  soundFx.previewSoundPack(pack.id, false);
                                  vibrateError();
                                }}
                                className="flex-1 min-h-[32px] py-1.5 px-2 rounded-[2px] bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-[10px] font-mono flex items-center justify-center gap-1 transition cursor-pointer"
                                title={localLanguage !== 'vi' ? 'Preview incorrect answer sound' : 'Nghe thử âm thanh câu chưa đúng'}
                              >
                                <Play className="w-3 h-3 text-rose-400 shrink-0" />
                                <span>{t("sound_pack_test_incorrect", localLanguage)}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Sub-Tab 3: AI Voice & Subtitles */}
              {settingsSubTab === 'voice' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                  {/* Left: AI Voice Volume, Pitch & Engine */}
                  <div className="p-3.5 rounded-[2px] bg-[#100526] border border-white/10 space-y-3.5">
                    {/* Volume Slider */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          {ttsVolume > 0 ? (
                            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <VolumeX className="w-3.5 h-3.5 text-white/40" />
                          )}
                          <span className="font-mono text-white font-bold">{t("audio_tts_title", localLanguage)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono text-emerald-300 px-1.5 py-0.5 bg-emerald-500/15 rounded-[2px] border border-emerald-500/30 tabular-nums">
                            {ttsVolume > 0 ? `${Math.round(ttsVolume * 100)}%` : 'MUTE'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const nextVal = ttsVolume > 0 ? 0 : 1.0;
                              setTtsVolume(nextVal);
                              aiExplanationService.setTtsVolume(nextVal);
                              vibrateTap();
                            }}
                            className="min-h-[28px] text-[10px] font-mono px-2.5 py-0.5 rounded-[2px] border border-white/15 bg-[#160832] hover:bg-white/10 text-white transition cursor-pointer"
                          >
                            {ttsVolume > 0 ? 'Tắt' : 'Bật'}
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.01"
                          value={ttsVolume}
                          onChange={handleTtsVolumeChange}
                          className="w-full h-2 bg-white/10 rounded-[2px] appearance-none cursor-pointer accent-[#F7CAC9]"
                        />
                        <button
                          type="button"
                          onClick={handleTestTts}
                          disabled={ttsVolume === 0}
                          className={`shrink-0 min-h-[34px] px-2.5 py-1 text-[10px] font-mono rounded-[2px] border flex items-center gap-1 cursor-pointer ${
                            isTestingTts ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' : 'bg-[#160832] hover:bg-white/10 border-white/15 text-white'
                          } disabled:opacity-40`}
                        >
                          {isTestingTts ? <Square className="w-2.5 h-2.5 text-emerald-300" /> : <Play className="w-2.5 h-2.5 text-emerald-400" />}
                          <span>{isTestingTts ? 'Dừng' : 'Thử'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Pitch Slider */}
                    <div className="pt-2.5 border-t border-white/10 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5 font-mono text-white font-bold text-[11px]">
                          <Music className="w-3 h-3 text-[#F7CAC9]" />
                          <span>{t("audio_pitch_title", localLanguage)}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] font-mono text-[#F7CAC9] px-1.5 py-0.5 bg-[#160832] rounded-[2px] border border-white/15 tabular-nums">
                            {ttsPitch < 0.85
                              ? `${t('audio_pitch_deep', localLanguage)} (${ttsPitch.toFixed(2)}x)`
                              : ttsPitch > 1.15
                              ? `${t('audio_pitch_high', localLanguage)} (${ttsPitch.toFixed(2)}x)`
                              : `${t('audio_pitch_normal', localLanguage)} (${ttsPitch.toFixed(2)}x)`}
                          </span>
                          {ttsPitch !== 1.0 && (
                            <button
                              type="button"
                              onClick={() => handleSetPitchPreset(1.0)}
                              title={t('audio_pitch_reset', localLanguage)}
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] bg-[#160832] hover:bg-white/10 text-white border border-white/15 flex items-center gap-0.5 cursor-pointer tabular-nums"
                            >
                              <RotateCcw className="w-2.5 h-2.5" />
                              <span>1.0x</span>
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-[#B6A6D8] tabular-nums">0.5x</span>
                        <input
                          type="range"
                          min="0.5"
                          max="2.0"
                          step="0.05"
                          value={ttsPitch}
                          onChange={handleTtsPitchChange}
                          className="w-full h-2 bg-white/10 rounded-[2px] appearance-none cursor-pointer accent-[#F7CAC9]"
                        />
                        <span className="text-[10px] font-mono text-[#B6A6D8] tabular-nums">2.0x</span>
                      </div>
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleSetPitchPreset(0.7)}
                          className={`flex-1 min-h-[30px] py-1 text-[10px] font-mono rounded-[2px] border transition cursor-pointer ${
                            Math.abs(ttsPitch - 0.7) < 0.08
                              ? 'bg-[#F7CAC9] text-[#190839] border-[#F7CAC9] font-bold'
                              : 'bg-[#160832] hover:bg-white/10 text-[#B6A6D8] border-white/10'
                          }`}
                        >
                          {t('audio_pitch_deep', localLanguage)}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSetPitchPreset(1.0)}
                          className={`flex-1 min-h-[30px] py-1 text-[10px] font-mono rounded-[2px] border transition cursor-pointer ${
                            Math.abs(ttsPitch - 1.0) < 0.08
                              ? 'bg-[#F7CAC9] text-[#190839] border-[#F7CAC9] font-bold'
                              : 'bg-[#160832] hover:bg-white/10 text-[#B6A6D8] border-white/10'
                          }`}
                        >
                          {t('audio_pitch_normal', localLanguage)}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSetPitchPreset(1.3)}
                          className={`flex-1 min-h-[30px] py-1 text-[10px] font-mono rounded-[2px] border transition cursor-pointer ${
                            Math.abs(ttsPitch - 1.3) < 0.08
                              ? 'bg-[#F7CAC9] text-[#190839] border-[#F7CAC9] font-bold'
                              : 'bg-[#160832] hover:bg-white/10 text-[#B6A6D8] border-white/10'
                          }`}
                        >
                          {t('audio_pitch_high', localLanguage)}
                        </button>
                      </div>
                    </div>

                    {/* Voice Engine Select */}
                    <div className="pt-2.5 border-t border-white/10 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 font-mono text-white font-bold text-[11px]">
                          <Sparkles className="w-3 h-3 text-[#F7CAC9]" />
                          <span>Công nghệ Giọng đọc</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const next = !useGeminiTts;
                            setUseGeminiTts(next);
                            aiExplanationService.setGeminiTtsEnabled(next);
                            soundFx.playClick();
                            vibrateTap();
                          }}
                          className={`min-h-[28px] text-[10px] font-mono px-2 py-0.5 rounded-[2px] border transition cursor-pointer flex items-center gap-1 font-bold ${
                            useGeminiTts
                              ? 'bg-[#F7CAC9] text-[#190839] border-[#F7CAC9]'
                              : 'bg-[#160832] text-[#B6A6D8] border-white/15'
                          }`}
                        >
                          <span>{useGeminiTts ? 'Phát Thanh Viên Số' : 'Mặc định'}</span>
                        </button>
                      </div>

                      {useGeminiTts ? (
                        <div className="space-y-1.5">
                          <label htmlFor="profile-gemini-voice-select" className="text-[10px] font-mono text-emerald-300 flex items-center gap-1">
                            <Mic className="w-3 h-3 text-emerald-400" />
                            <span>Kênh giọng đọc truyền thanh số (Chuẩn Studio)</span>
                          </label>
                          <div className="relative">
                            <select
                              id="profile-gemini-voice-select"
                              value={geminiVoice}
                              onChange={(e) => {
                                const v = e.target.value;
                                setGeminiVoice(v);
                                aiExplanationService.setGeminiVoice(v);
                                soundFx.playClick();
                                vibrateTap();
                              }}
                              className="w-full min-h-[36px] text-xs font-mono bg-[#160832] border border-white/15 rounded-[2px] pl-2.5 pr-8 py-1.5 text-white focus:outline-none focus:border-[#F7CAC9] cursor-pointer appearance-none"
                            >
                              <option value="Kore" className="bg-[#100526] text-white">Kore (Nữ - Cân bằng, truyền cảm)</option>
                              <option value="Puck" className="bg-[#100526] text-white">Puck (Nam - Trầm ấm, tự nhiên)</option>
                              <option value="Charon" className="bg-[#100526] text-white">Charon (Nam - Uy quyền, phát thanh)</option>
                              <option value="Fenrir" className="bg-[#100526] text-white">Fenrir (Nam - Năng động, sôi nổi)</option>
                              <option value="Zephyr" className="bg-[#100526] text-white">Zephyr (Nữ - Nhẹ nhàng, mượt mà)</option>
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-[#F7CAC9] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[10px] font-mono text-[#B6A6D8]">{t("audio_voice_select_title", localLanguage)}</span>
                            <span className="text-[10px] font-mono text-white/50 tabular-nums">
                              {availableVoices.length > 0 ? `${availableVoices.length} voices` : ''}
                            </span>
                          </div>
                          <div className="relative">
                            <select
                              value={selectedVoiceURI}
                              onChange={handleVoiceSelectChange}
                              className="w-full min-h-[36px] text-xs font-mono bg-[#160832] border border-white/15 rounded-[2px] pl-2.5 pr-8 py-1.5 text-white focus:outline-none focus:border-[#F7CAC9] cursor-pointer appearance-none"
                            >
                              <option value="auto" className="bg-[#100526] text-white">
                                {t('audio_voice_auto', localLanguage)}
                              </option>
                              {availableVoices.length === 0 ? (
                                <option value="" disabled className="bg-[#100526] text-white/50">
                                  {t('audio_voice_no_voices', localLanguage)}
                                </option>
                              ) : (
                                availableVoices.map((voice) => (
                                  <option
                                    key={voice.voiceURI || voice.name}
                                    value={voice.voiceURI || voice.name}
                                    className="bg-[#100526] text-white"
                                  >
                                    {voice.name} ({voice.lang}){voice.default ? ' ★' : ''}
                                  </option>
                                ))
                              )}
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-[#F7CAC9] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: Subtitles, Smart Audio, Auto Read Toggles */}
                  <div className="p-3.5 rounded-[2px] bg-[#100526] border border-white/10 space-y-3.5">
                    {/* Live Subtitles */}
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono font-bold text-white">{t("audio_subtitles_title", localLanguage)}</p>
                        <p className="text-[10px] text-[#B6A6D8]">{t("audio_subtitles_desc", localLanguage)}</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={subtitlesEnabled}
                        aria-label="Phụ đề trực tiếp"
                        onClick={handleToggleSubtitles}
                        className={`w-11 h-6 flex items-center rounded-[2px] p-1 transition cursor-pointer shrink-0 ${
                          subtitlesEnabled ? 'bg-[#F7CAC9] justify-end' : 'bg-white/15 justify-start'
                        }`}
                      >
                        <div className={`w-4 h-4 rounded-[2px] transition ${subtitlesEnabled ? 'bg-[#190839]' : 'bg-white'}`} />
                      </button>
                    </div>

                    {/* Ambient Noise Detection */}
                    <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono font-bold text-white">{t("audio_ambient_title", localLanguage)}</p>
                        <p className="text-[10px] text-[#B6A6D8]">{t("audio_ambient_desc", localLanguage)}</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={ambientListenerEnabled}
                        aria-label="Cảnh báo tiếng ồn môi trường"
                        onClick={handleToggleAmbientListener}
                        className={`w-11 h-6 flex items-center rounded-[2px] p-1 transition cursor-pointer shrink-0 ${
                          ambientListenerEnabled ? 'bg-[#F7CAC9] justify-end' : 'bg-white/15 justify-start'
                        }`}
                      >
                        <div className={`w-4 h-4 rounded-[2px] transition ${ambientListenerEnabled ? 'bg-[#190839]' : 'bg-white'}`} />
                      </button>
                    </div>

                    {/* Auto Read Answers */}
                    <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono font-bold text-white">{t("audio_auto_read_title", localLanguage)}</p>
                        <p className="text-[10px] text-[#B6A6D8]">{t("audio_auto_read_desc", localLanguage)}</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={autoSpeakAnswer}
                        aria-label="Tự động đọc đáp án"
                        onClick={handleToggleAutoSpeak}
                        className={`w-11 h-6 flex items-center rounded-[2px] p-1 transition cursor-pointer shrink-0 ${
                          autoSpeakAnswer ? 'bg-[#F7CAC9] justify-end' : 'bg-white/15 justify-start'
                        }`}
                      >
                        <div className={`w-4 h-4 rounded-[2px] transition ${autoSpeakAnswer ? 'bg-[#190839]' : 'bg-white'}`} />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Sub-Tab 4: Offline Mode & Local Quiz Progress Sync */}
              {settingsSubTab === 'offline' && (
                <OfflineModePanel user={user} />
              )}

              {/* Sub-Tab 5: PDPD Privacy & Legal Compliance */}
              {settingsSubTab === 'privacy' && (
                <div className="space-y-4 text-left">
                  {/* Status Banner */}
                  <div className="p-3.5 rounded-[2px] border border-emerald-500/30 bg-emerald-950/20 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-[2px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center justify-center shrink-0 mt-0.5">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-white flex flex-wrap items-center gap-2">
                        <span>{localLanguage !== 'vi' ? 'Personal Data Protection Law 91/2025 & Decree 356/2025' : 'Bảo Vệ Dữ Liệu Cá Nhân (Luật 91/2025 & NĐ 356/2025)'}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 rounded-[2px] tabular-nums">
                          {PDPD_CONSENT_VERSION}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#B6A6D8] leading-relaxed font-sans">
                        {localLanguage !== 'vi'
                          ? 'Your account data is processed in full compliance with Vietnamese personal data protection laws. You retain full control over your data subject rights.'
                          : 'Dữ liệu tài khoản của bạn được bảo vệ theo các nguyên tắc minh bạch, mã hóa và an toàn mạng của Việt Nam. Bạn có toàn quyền thực thi quyền của chủ thể dữ liệu.'}
                      </p>
                    </div>
                  </div>

                  {/* Actions Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* View Privacy Policy Card */}
                    <div className="p-3.5 rounded-[2px] bg-[#100526] border border-white/10 space-y-2.5">
                      <div className="flex items-center gap-2 text-white font-bold text-xs font-mono">
                        <FileText className="w-4 h-4 text-[#F7CAC9]" />
                        <span>{localLanguage !== 'vi' ? 'Privacy Policy' : 'Chính Sách Bảo Mật'}</span>
                      </div>
                      <p className="text-[11px] text-[#B6A6D8] leading-normal">
                        {localLanguage !== 'vi'
                          ? 'Detailed breakdown of collected data, storage duration, and third-party services.'
                          : 'Xem toàn văn các điều khoản thu thập, thời hạn lưu trữ và bên thứ ba xử lý dữ liệu.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          vibrateTap();
                          setShowPrivacyModal(true);
                        }}
                        className="w-full min-h-[38px] py-2 px-3 rounded-[2px] bg-[#160832] hover:bg-[#F7CAC9] hover:text-[#190839] border border-[#F7CAC9]/40 text-[#F7CAC9] font-mono text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{localLanguage !== 'vi' ? 'View Privacy Policy' : 'Xem Chính Sách Quyền Riêng Tư'}</span>
                      </button>
                    </div>

                    {/* View Terms of Service Card */}
                    <div className="p-3.5 rounded-[2px] bg-[#100526] border border-white/10 space-y-2.5">
                      <div className="flex items-center gap-2 text-white font-bold text-xs font-mono">
                        <Scale className="w-4 h-4 text-[#F7CAC9]" />
                        <span>{localLanguage !== 'vi' ? 'Contest Terms & Integrity' : 'Điều Lệ & Quy Chế Thi Đấu'}</span>
                      </div>
                      <p className="text-[11px] text-[#B6A6D8] leading-normal">
                        {localLanguage !== 'vi'
                          ? 'Academic integrity, fair play regulations, and automated advisory boundaries.'
                          : 'Quy chế liêm chính học thuật, phòng chống gian lận và nguyên tắc vận hành hệ thống cố vấn tự động.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          vibrateTap();
                          setShowTermsModal(true);
                        }}
                        className="w-full min-h-[38px] py-2 px-3 rounded-[2px] bg-[#160832] hover:bg-[#F7CAC9] hover:text-[#190839] border border-[#F7CAC9]/40 text-[#F7CAC9] font-mono text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Scale className="w-3.5 h-3.5" />
                        <span>{localLanguage !== 'vi' ? 'View Contest Terms' : 'Xem Điều Lệ Thi Đấu'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Open Standalone Policy Page */}
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[2px] bg-[#100526] border border-white/10 text-xs font-mono">
                    <span className="text-[#B6A6D8]">Trang tra cứu văn bản pháp lý chính thức:</span>
                    <a
                      href="/policy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#F7CAC9] hover:text-[#FDE2E1] underline flex items-center gap-1 font-bold"
                    >
                      <span>Mở Trang Policy Riêng</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  {/* EU GDPR Cookie Settings Button */}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-[2px] bg-[#100526] border border-sky-500/30 text-xs font-mono">
                    <div className="flex items-center gap-2.5">
                      <Cookie className="w-4 h-4 text-sky-300 shrink-0" />
                      <div>
                        <span className="font-bold text-white block">
                          {localLanguage !== 'vi' ? 'EU Cookie Preferences (GDPR)' : 'Tùy Chọn Cookie (Chuẩn GDPR Châu Âu)'}
                        </span>
                        <span className="text-[10px] text-[#B6A6D8]">
                          {localLanguage !== 'vi' ? 'Directive 2002/58/EC & GDPR Art. 7' : 'Chỉ thị 2002/58/EC & GDPR Điều 7'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        vibrateTap();
                        window.dispatchEvent(new CustomEvent('bti-open-cookie-settings'));
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-[2px] bg-[#160832] hover:bg-sky-500/20 border border-sky-500/40 text-sky-200 text-xs font-bold transition cursor-pointer"
                    >
                      {localLanguage !== 'vi' ? 'Configure' : 'Cài Đặt Cookie'}
                    </button>
                  </div>

                  {/* Right to Erasure / Data Deletion Box (Article 4 Law 91/2025 & Article 5 Decree 356/2025) */}
                  <div className="p-3.5 rounded-[2px] border border-rose-500/30 bg-rose-950/20 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-rose-300 font-bold text-xs font-mono">
                        <Trash2 className="w-4 h-4 text-rose-400" />
                        <span>{localLanguage !== 'vi' ? 'Right to Erasure (Law 91/2025 & Decree 356/2025)' : 'Quyền Xóa & Ẩn Danh Dữ Liệu (Luật 91/2025 & NĐ 356)'}</span>
                      </div>
                      <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 bg-rose-500/15 text-rose-300 border border-rose-500/30 rounded-[2px]">
                        Right to be forgotten
                      </span>
                    </div>

                    <p className="text-[11px] text-rose-200/85 leading-relaxed font-sans">
                      {localLanguage !== 'vi'
                        ? 'Under Law 91/2025/QH15 and Decree 356/2025/ND-CP, you have the right to request erasure and anonymization of your personal data (Full Name, Student ID, Email) from the active live leaderboard.'
                        : 'Theo quy định tại khoản 1 Điều 4 Luật 91/2025/QH15 và Điều 5 Nghị định 356/2025/NĐ-CP, bạn có quyền yêu cầu xóa hoặc ẩn danh hóa toàn bộ thông tin cá nhân (Họ tên thật, MSSV, Email) trên bảng xếp hạng.'}
                    </p>

                    {erasureSuccess ? (
                      <div className="p-2.5 rounded-[2px] bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-mono flex items-center gap-2">
                        <Check className="w-4 h-4 shrink-0" />
                        <span>
                          {localLanguage !== 'vi'
                            ? 'Your personal data has been anonymized and marked for erasure in accordance with Law 91/2025.'
                            : 'Dữ liệu cá nhân của bạn đã được ẩn danh hóa và ghi nhận xóa theo chuẩn Luật 91/2025 & NĐ 356/2025.'}
                        </span>
                      </div>
                    ) : showErasureConfirm ? (
                      <div className="p-3 rounded-[2px] bg-[#0D0420] border border-rose-500/40 space-y-2.5">
                        <p className="text-xs text-rose-300 font-mono font-bold">
                          {localLanguage !== 'vi'
                            ? 'Are you sure? Your display name and MSSV will be converted to anonymous status.'
                            : 'Bạn có chắc chắn? Họ tên thật và MSSV sẽ được chuyển thành ẩn danh vĩnh viễn trên Bảng Vàng.'}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleExecuteDataErasure}
                            disabled={erasureLoading}
                            className="flex-1 min-h-[38px] py-1.5 px-3 rounded-[2px] bg-rose-600 hover:bg-rose-500 text-white font-mono text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                          >
                            {erasureLoading ? (
                              <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            ) : (
                              <>
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{localLanguage !== 'vi' ? 'Confirm Deletion' : 'Xác Nhận Xóa Dữ Liệu'}</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowErasureConfirm(false)}
                            className="min-h-[38px] py-1.5 px-3 rounded-[2px] bg-[#160832] hover:bg-white/10 border border-white/15 text-[#B6A6D8] hover:text-white font-mono text-xs transition cursor-pointer"
                          >
                            {localLanguage !== 'vi' ? 'Cancel' : 'Hủy Bỏ'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playClick();
                          vibrateTap();
                          setShowErasureConfirm(true);
                        }}
                        className="min-h-[38px] py-2 px-3 rounded-[2px] bg-[#100526] hover:bg-rose-950/50 border border-rose-500/40 text-rose-300 font-mono text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{localLanguage !== 'vi' ? 'Request Data Deletion (Right to be Forgotten)' : 'Yêu Cầu Xóa / Ẩn Danh Hóa Dữ Liệu Cá Nhân'}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </ResponsiveModal>

      <PrivacyPolicyModal
        isOpen={showPrivacyModal}
        onClose={() => setShowPrivacyModal(false)}
        onRequestDataDeletion={() => {
          setSettingsSubTab('privacy');
          setShowErasureConfirm(true);
        }}
      />
      <TermsOfServiceModal
        isOpen={showTermsModal}
        onClose={() => setShowTermsModal(false)}
      />
    </>
  );
};

