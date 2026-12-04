import React, { useState, useEffect, useMemo } from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { 
  GameState, 
  UserInfo, 
  UserResponse, 
  QuestionItem, 
  AudienceQAQuestion, 
  QAQuestionCategory, 
  QASettings,
  ChampionVote
} from '../types';
import { ResponsiveModal } from './ui/ResponsiveModal';
import { soundFx } from '../services/audioEffects';
import { 
  vibrateTap, 
  vibrateSuccess, 
  vibrateWarning, 
  vibrateSelection 
} from '../utils/hapticUtils';
import { checkContentCompliance } from '../utils/vnLawCompliance';
import { qaService, QA_CATEGORIES } from '../services/qaService';
import { syncService } from '../services/syncService';
import { INITIAL_QUESTION_BANK } from '../data/questionBank';
import { evaluateUserChoice } from '../services/audienceScoringService';
import { 
  isUserSelectedForSurvey, 
  buildGoogleFormUrl, 
  generateSurveyVoucherCode, 
  DEFAULT_SURVEY_CONFIG 
} from '../utils/surveyUtils';
import { QuestionLikeButton } from './QuestionLikeButton';
import {
  MessageSquare,
  Trophy,
  History,
  ClipboardList,
  Send,
  Heart,
  User,
  Sparkles,
  CheckCircle2,
  Clock,
  Flame,
  AlertCircle,
  EyeOff,
  Radio,
  Lock,
  Search,
  XCircle,
  Gift,
  ExternalLink,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  Loader2,
  Ticket
} from 'lucide-react';

export type AudienceCommunityTab = 'qa' | 'vote' | 'log' | 'survey';

export interface AudienceCommunityHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserInfo | null;
  gameState?: GameState;
  initialTab?: AudienceCommunityTab;
  initialQaSubTab?: 'ASK' | 'COMMUNITY' | 'MY_QUESTIONS';
  allResponses?: Record<string, Record<string, UserResponse>>;
  questionBank?: QuestionItem[];
  isHighContrast?: boolean;
  onOpenRegister?: () => void;
}

const DEFAULT_CONTESTANTS = [
  { id: 'team_alpha', name: 'Thí sinh Alpha', color: '#38bdf8' },
  { id: 'team_beta', name: 'Thí sinh Beta', color: '#f43f5e' },
  { id: 'team_gamma', name: 'Thí sinh Gamma', color: '#10b981' },
  { id: 'team_delta', name: 'Thí sinh Delta', color: '#f59e0b' },
];

export const AudienceCommunityHubModal: React.FC<AudienceCommunityHubModalProps> = ({
  isOpen,
  onClose,
  user,
  gameState = {} as GameState,
  initialTab = 'qa',
  initialQaSubTab = 'COMMUNITY',
  allResponses = {},
  questionBank = INITIAL_QUESTION_BANK,
  isHighContrast = false,
  onOpenRegister
}) => {
  const { localLanguage } = useLanguage();
  const isVi = localLanguage === 'vi';

  const [activeTab, setActiveTab] = useState<AudienceCommunityTab>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      if (initialQaSubTab) {
        setQaSubTab(initialQaSubTab);
      }
    }
  }, [isOpen, initialTab, initialQaSubTab]);

  // ==========================================
  // TAB 1: Q&A Forum State
  // ==========================================
  const [qaSubTab, setQaSubTab] = useState<'ASK' | 'COMMUNITY' | 'MY_QUESTIONS'>(initialQaSubTab);
  const [qaQuestions, setQaQuestions] = useState<AudienceQAQuestion[]>([]);
  const [qaSettings, setQaSettings] = useState<QASettings>(qaService.getSettings());
  const [qaText, setQaText] = useState('');
  const [qaCategory, setQaCategory] = useState<QAQuestionCategory>('GENERAL');
  const [qaAnonymous, setQaAnonymous] = useState(false);
  const [qaSubmitting, setQaSubmitting] = useState(false);
  const [qaError, setQaError] = useState('');
  const [qaSuccess, setQaSuccess] = useState(false);
  const [qaCooldown, setQaCooldown] = useState(0);
  const [qaFilterCategory, setQaFilterCategory] = useState<string>('ALL');

  useEffect(() => {
    if (!isOpen || activeTab !== 'qa') return;
    const unsubQ = qaService.subscribe((updated) => {
      setQaQuestions(updated);
    });
    const unsubS = qaService.subscribeToSettings(setQaSettings);
    return () => {
      unsubQ();
      unsubS();
    };
  }, [isOpen, activeTab]);

  useEffect(() => {
    if (qaCooldown <= 0) return;
    const timer = setInterval(() => {
      setQaCooldown(prev => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [qaCooldown]);

  const handleSendQA = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user) {
      if (onOpenRegister) onOpenRegister();
      return;
    }
    const trimmed = qaText.trim();
    if (!trimmed) {
      setQaError(isVi ? 'Vui lòng nhập nội dung câu hỏi!' : 'Please enter your question!');
      vibrateWarning();
      return;
    }
    const compliance = checkContentCompliance(trimmed, 'QA');
    if (!compliance.isSafe || compliance.severity === 'BLOCKED') {
      setQaError(compliance.reasonVi || (isVi ? 'Nội dung chưa chuẩn mực.' : 'Content violates safety rules.'));
      vibrateWarning();
      return;
    }

    setQaSubmitting(true);
    setQaError('');
    try {
      const res = await qaService.submitQuestion(
        compliance.sanitizedText || trimmed,
        user,
        qaAnonymous,
        qaCategory
      );
      if (res.success) {
        vibrateSuccess();
        soundFx.playSuccess();
        setQaText('');
        setQaSuccess(true);
        setQaCooldown(qaSettings.slow_mode_sec || 15);
        setTimeout(() => setQaSuccess(false), 2500);
        setQaSubTab('COMMUNITY');
      } else {
        setQaError(res.error || (isVi ? 'Không thể gửi câu hỏi' : 'Failed to submit'));
        vibrateWarning();
      }
    } catch {
      setQaError(isVi ? 'Lỗi kết nối máy chủ' : 'Server error');
      vibrateWarning();
    } finally {
      setQaSubmitting(false);
    }
  };

  const handleToggleLikeQA = async (qId: string) => {
    if (!user?.uid) {
      if (onOpenRegister) onOpenRegister();
      return;
    }
    vibrateTap();
    await qaService.toggleUpvote(qId, user.uid);
  };

  const filteredQAQuestions = useMemo(() => {
    let list = qaQuestions;
    if (qaSubTab === 'MY_QUESTIONS') {
      list = list.filter(q => user?.uid && q.uid === user.uid);
    }
    if (qaFilterCategory !== 'ALL') {
      list = list.filter(q => q.category === qaFilterCategory);
    }
    return list;
  }, [qaQuestions, qaSubTab, user?.uid, qaFilterCategory]);

  // ==========================================
  // TAB 2: Champion Vote State
  // ==========================================
  const isVoteOpen = gameState.champion_vote_open !== false;
  const [votesMap, setVotesMap] = useState<Record<string, ChampionVote>>(() => syncService.getChampionVotes());

  useEffect(() => {
    if (!isOpen || activeTab !== 'vote') return;
    return syncService.subscribeToChampionVotes((votes) => {
      setVotesMap(votes);
    });
  }, [isOpen, activeTab]);

  const contestants = useMemo(() => {
    if (Array.isArray(gameState.teams) && gameState.teams.length > 0) {
      return gameState.teams.map((t, idx) => ({
        id: t.id || `contestant_${idx + 1}`,
        name: t.name || (isVi ? `Thí sinh ${idx + 1}` : `Contestant ${idx + 1}`),
        color: t.color || DEFAULT_CONTESTANTS[idx % DEFAULT_CONTESTANTS.length].color,
      }));
    }
    return DEFAULT_CONTESTANTS;
  }, [gameState.teams, isVi]);

  const myUid = user?.uid || (typeof window !== 'undefined' ? localStorage.getItem('BTI_ANON_UID') || '' : '');
  const myVote = myUid ? votesMap[myUid] : null;

  const totalVotesCount = Object.keys(votesMap).length;
  const voteStats = useMemo(() => {
    const counts: Record<string, number> = {};
    contestants.forEach(c => { counts[c.id] = 0; });
    Object.values(votesMap).forEach(v => {
      const cId = v.contestantId || (v as any).contestant_id;
      if (cId && counts[cId] !== undefined) {
        counts[cId] += 1;
      }
    });
    return contestants.map(c => {
      const count = counts[c.id] || 0;
      const pct = totalVotesCount > 0 ? Math.round((count / totalVotesCount) * 100) : 0;
      return { ...c, count, pct };
    });
  }, [contestants, votesMap, totalVotesCount]);

  const handleCastVote = async (contestantId: string, contestantName: string) => {
    if (!isVoteOpen) return;
    if (!user) {
      if (onOpenRegister) onOpenRegister();
      return;
    }
    soundFx.playClick();
    vibrateSelection();
    try {
      await syncService.submitChampionVote({
        uid: user.uid,
        name: user.name || (isVi ? 'Khán giả' : 'Audience'),
        mssv: user.mssv || '',
        contestantId: contestantId,
        contestantName: contestantName,
        timestamp: Date.now()
      });
      vibrateSuccess();
    } catch (e) {
      console.error(e);
    }
  };

  // ==========================================
  // TAB 3: Question Log State
  // ==========================================
  const [logSearch, setLogSearch] = useState('');
  const [logFilterRound, setLogFilterRound] = useState<string>('ALL');

  const questionLogEntries = useMemo(() => {
    const list = questionBank || [];

    return list.map(q => {
      const qResponses = allResponses[q.id] || {};
      const resp = user?.uid ? qResponses[user.uid] : undefined;
      const hasAnswered = Boolean(resp && resp.choice);
      const evalRes = resp ? evaluateUserChoice(resp.choice, q.correct_key, q.round_type, q.id, resp.latency_sec) : null;
      const isCorrect = Boolean(evalRes?.isCorrect);
      const pointsEarned = evalRes?.pointsEarned || 0;
      return {
        ...q,
        hasAnswered,
        userChoice: resp?.choice || '',
        isCorrect,
        pointsEarned,
        explanation: q.explanation || (isVi ? 'Không có giải thích chi tiết.' : 'No detailed explanation.')
      };
    });
  }, [questionBank, user?.uid, allResponses, isVi]);

  const filteredLog = useMemo(() => {
    return questionLogEntries.filter(entry => {
      if (logFilterRound !== 'ALL' && entry.round_type !== logFilterRound) return false;
      if (!logSearch.trim()) return true;
      const q = logSearch.toLowerCase().trim();
      return (
        (entry.question_text && entry.question_text.toLowerCase().includes(q)) ||
        (entry.round_name && entry.round_name.toLowerCase().includes(q)) ||
        (entry.explanation && entry.explanation.toLowerCase().includes(q))
      );
    });
  }, [questionLogEntries, logFilterRound, logSearch]);

  // ==========================================
  // TAB 4: Audience Survey State
  // ==========================================
  const surveyConfig = gameState.audience_survey || DEFAULT_SURVEY_CONFIG;
  const [voucherCopied, setVoucherCopied] = useState(false);
  const voucherCode = useMemo(() => generateSurveyVoucherCode(user?.uid || 'guest'), [user?.uid]);

  const handleCopyVoucher = () => {
    soundFx.playClick();
    vibrateSuccess();
    if (typeof window !== 'undefined') {
      navigator.clipboard?.writeText(voucherCode);
      setVoucherCopied(true);
      setTimeout(() => setVoucherCopied(false), 2500);
    }
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="4xl"
      zIndexClass="z-[100]"
      panelClassName="!p-0 overflow-hidden border border-white/20 shadow-2xl bg-[#0D0420] rounded-[4px]"
      bodyClassName="!p-0 overflow-hidden flex flex-col"
      ariaLabelledBy="audience-community-hub-title"
      closeButtonTitle={isVi ? 'Đóng' : 'Close'}
    >
      {/* Top Header */}
      <div className="p-4 sm:p-5 border-b border-white/10 bg-[#160832]/95 backdrop-blur-[24px] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-[2px] bg-gradient-to-tr from-purple-600 to-pink-600 flex items-center justify-center text-white shrink-0 shadow-md">
            <Sparkles className="w-5 h-5 stroke-[2.25]" />
          </div>
          <div className="min-w-0">
            <h2 id="audience-community-hub-title" className="text-base sm:text-lg font-black text-white font-mono uppercase tracking-wide truncate">
              {isVi ? 'Trung Tâm Tương Tác & Cộng Đồng Khán Giả' : 'Audience Community & Interaction Hub'}
            </h2>
            <p className="text-xs text-white/60 font-mono truncate">
              {isVi ? 'Hỏi đáp cố vấn, bình chọn quán quân, nhật ký khảo thí và khảo sát nhận quà' : 'Advisor Q&A, champion vote, match log, and feedback surveys'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            onClose();
          }}
          className="min-w-[36px] min-h-[36px] p-2 rounded-[2px] hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer flex items-center justify-center shrink-0"
        >
          <XCircle className="w-5 h-5 stroke-[2.25]" />
        </button>
      </div>

      {/* 4-Tab Master Segmented Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 p-1.5 bg-[#100526] border-b border-white/10 gap-1 font-mono text-xs font-bold select-none shrink-0">
        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            setActiveTab('qa');
          }}
          className={`min-h-[40px] py-2 px-2.5 rounded-[3px] flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'qa'
              ? 'bg-[#F7CAC9] text-[#190839] font-black shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5 stroke-[2.25]" />
          <span className="truncate">1. {isVi ? 'Hỏi Đáp Cố Vấn' : 'Advisor Q&A'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            setActiveTab('vote');
          }}
          className={`min-h-[40px] py-2 px-2.5 rounded-[3px] flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'vote'
              ? 'bg-[#F7CAC9] text-[#190839] font-black shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
        >
          <Trophy className="w-3.5 h-3.5 stroke-[2.25]" />
          <span className="truncate">2. {isVi ? 'Bình Chọn Quán Quân' : 'Champion Vote'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            setActiveTab('log');
          }}
          className={`min-h-[40px] py-2 px-2.5 rounded-[3px] flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'log'
              ? 'bg-[#F7CAC9] text-[#190839] font-black shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
        >
          <History className="w-3.5 h-3.5 stroke-[2.25]" />
          <span className="truncate">3. {isVi ? 'Nhật Ký Câu Hỏi' : 'Question Log'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            setActiveTab('survey');
          }}
          className={`min-h-[40px] py-2 px-2.5 rounded-[3px] flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeTab === 'survey'
              ? 'bg-[#F7CAC9] text-[#190839] font-black shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
        >
          <ClipboardList className="w-3.5 h-3.5 stroke-[2.25]" />
          <span className="truncate">4. {isVi ? 'Khảo Sát & Quà' : 'Survey & Gift'}</span>
        </button>
      </div>

      {/* Main Body View */}
      <div className="flex-1 overflow-y-auto max-h-[70vh] p-4 sm:p-6 custom-scrollbar text-[#F5EFF9]">

        {/* ======================================================== */}
        {/* TAB 1: Q&A Forum */}
        {/* ======================================================== */}
        {activeTab === 'qa' && (
          <div className="space-y-4 animate-fadeIn">
            {/* QA Sub-nav */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10 font-mono text-xs">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setQaSubTab('COMMUNITY')}
                  className={`px-3 py-1.5 rounded-[2px] transition cursor-pointer ${
                    qaSubTab === 'COMMUNITY'
                      ? 'bg-white/20 text-white font-bold border border-white/30'
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  {isVi ? 'Cộng Đồng' : 'Community'} ({qaQuestions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setQaSubTab('MY_QUESTIONS')}
                  className={`px-3 py-1.5 rounded-[2px] transition cursor-pointer ${
                    qaSubTab === 'MY_QUESTIONS'
                      ? 'bg-white/20 text-white font-bold border border-white/30'
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  {isVi ? 'Câu Hỏi Của Tôi' : 'My Questions'}
                </button>
                <button
                  type="button"
                  onClick={() => setQaSubTab('ASK')}
                  className={`px-3 py-1.5 rounded-[2px] transition cursor-pointer ${
                    qaSubTab === 'ASK'
                      ? 'bg-[#F7CAC9] text-[#190839] font-bold'
                      : 'bg-white/10 text-[#F7CAC9] hover:bg-white/15'
                  }`}
                >
                  + {isVi ? 'Đặt Câu Hỏi' : 'Ask Question'}
                </button>
              </div>

              {qaSubTab !== 'ASK' && (
                <div className="flex items-center gap-1.5">
                  <select
                    value={qaFilterCategory}
                    onChange={(e) => setQaFilterCategory(e.target.value)}
                    className="bg-[#100526] border border-white/15 text-white/80 rounded-[2px] px-2 py-1 text-xs outline-none"
                  >
                    <option value="ALL">{isVi ? 'Tất cả danh mục' : 'All Categories'}</option>
                    {Object.entries(QA_CATEGORIES).map(([key, config]) => (
                      <option key={key} value={key}>{config.label}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* QA Sub-tab 1: Ask Form */}
            {qaSubTab === 'ASK' && (
              <form onSubmit={handleSendQA} className="p-4 rounded-[3px] bg-[#160832] border border-white/15 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono font-bold text-white flex items-center justify-between">
                    <span>{isVi ? 'Nội dung câu hỏi gửi tới Ban Cố vấn & Diễn đàn:' : 'Question for Advisors & Community:'}</span>
                    <span className="text-[10px] text-white/50">{qaText.length}/250</span>
                  </label>
                  <textarea
                    rows={3}
                    maxLength={250}
                    value={qaText}
                    onChange={(e) => setQaText(e.target.value)}
                    placeholder={isVi ? 'Nhập câu hỏi học thuật, thể lệ hoặc thắc mắc của bạn...' : 'Type your question...'}
                    className="w-full p-3 rounded-[2px] bg-[#100526] border border-white/15 text-white placeholder-white/35 text-xs font-mono focus:border-[#F7CAC9] outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-mono text-white/60 mb-1 block">
                      {isVi ? 'Danh mục câu hỏi:' : 'Category:'}
                    </label>
                    <select
                      value={qaCategory}
                      onChange={(e) => setQaCategory(e.target.value as QAQuestionCategory)}
                      className="w-full p-2 bg-[#100526] border border-white/15 text-xs text-white rounded-[2px] font-mono outline-none"
                    >
                      {Object.entries(QA_CATEGORIES).map(([key, config]) => (
                        <option key={key} value={key}>{config.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2 pt-5">
                    <label className="flex items-center gap-2 text-xs font-mono text-white/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={qaAnonymous}
                        onChange={(e) => setQaAnonymous(e.target.checked)}
                        className="rounded-[2px] accent-[#F7CAC9]"
                      />
                      <span>{isVi ? 'Gửi ẩn danh (không hiện tên thí sinh)' : 'Submit anonymously'}</span>
                    </label>
                  </div>
                </div>

                {qaError && (
                  <div className="p-2.5 rounded-[2px] bg-rose-950/80 border border-rose-500/40 text-rose-300 text-xs font-mono flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{qaError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setQaSubTab('COMMUNITY')}
                    className="min-h-[38px] px-4 py-1.5 rounded-[2px] bg-white/10 hover:bg-white/15 text-white font-mono text-xs cursor-pointer"
                  >
                    {isVi ? 'Hủy' : 'Cancel'}
                  </button>

                  <button
                    type="submit"
                    disabled={qaSubmitting || !qaText.trim() || qaCooldown > 0}
                    className="min-h-[38px] px-5 py-1.5 rounded-[2px] bg-[#F7CAC9] hover:bg-[#FDE2E1] text-[#190839] font-mono font-bold text-xs uppercase tracking-wider cursor-pointer transition disabled:opacity-50"
                  >
                    {qaSubmitting 
                      ? (isVi ? 'Đang gửi...' : 'Submitting...')
                      : qaCooldown > 0 
                      ? `${isVi ? 'Chờ' : 'Wait'} ${qaCooldown}s`
                      : (isVi ? 'Gửi Câu Hỏi' : 'Submit Question')}
                  </button>
                </div>
              </form>
            )}

            {/* QA Sub-tab 2: Question Feed */}
            {qaSubTab !== 'ASK' && (
              <div className="space-y-3">
                {filteredQAQuestions.length === 0 ? (
                  <div className="p-8 text-center text-white/40 font-mono text-xs rounded-[3px] bg-[#160832] border border-white/10">
                    {isVi ? 'Chưa có câu hỏi nào trong mục này.' : 'No questions found.'}
                  </div>
                ) : (
                  filteredQAQuestions.map(q => {
                    const isLiked = Boolean(user?.uid && Array.isArray(q.upvoted_uids) && q.upvoted_uids.includes(user.uid));
                    return (
                      <div
                        key={q.id}
                        className="p-4 rounded-[2px] bg-[#160832] border border-white/10 hover:border-white/20 transition space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white/90">
                              {q.is_anonymous ? (isVi ? 'Khán giả ẩn danh' : 'Anonymous') : q.author_name}
                            </span>
                            <span className="px-1.5 py-0.5 rounded-[2px] bg-purple-950/70 border border-purple-500/40 text-purple-300 text-[10px]">
                              {QA_CATEGORIES[q.category as QAQuestionCategory]?.label || q.category}
                            </span>
                          </div>
                          <span className="text-white/40 tabular-nums">
                            {new Date(q.created_at || Date.now()).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>

                        <p className="text-xs sm:text-sm text-white/95 font-sans leading-relaxed">
                          {q.question_text}
                        </p>

                        {q.admin_notes && (
                          <div className="p-3 rounded-[2px] bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs space-y-1">
                            <div className="flex items-center gap-1.5 font-bold text-emerald-300 font-mono text-[11px]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{isVi ? 'Phản hồi từ Ban Cố vấn:' : 'Advisor Response:'}</span>
                            </div>
                            <p className="font-sans text-white/90">{q.admin_notes}</p>
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-1 border-t border-white/10 text-xs font-mono">
                          <button
                            type="button"
                            onClick={() => handleToggleLikeQA(q.id)}
                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] transition cursor-pointer ${
                              isLiked
                                ? 'bg-rose-500/30 text-rose-300 border border-rose-500/40 font-bold'
                                : 'bg-[#100526] hover:bg-white/10 text-white/70 border border-white/10'
                            }`}
                          >
                            <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
                            <span className="tabular-nums">{q.upvotes || 0}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: Champion Vote */}
        {/* ======================================================== */}
        {activeTab === 'vote' && (
          <div className="space-y-4 animate-fadeIn">
            <div className="p-4 rounded-[3px] bg-[#160832] border border-amber-500/35 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-amber-300 font-mono font-bold text-sm">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <span>{isVi ? 'Bình Chọn Dự Đoán Quán Quân BTI 2027' : 'Champion Prediction Vote'}</span>
                </div>
                <span className={`px-2 py-0.5 rounded-[2px] font-mono text-[10px] font-bold uppercase ${
                  isVoteOpen ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/40' : 'bg-rose-950/80 text-rose-300 border border-rose-500/40'
                }`}>
                  {isVoteOpen ? (isVi ? 'Cổng Mở' : 'Open') : (isVi ? 'Đã Khóa' : 'Closed')}
                </span>
              </div>
              <p className="text-xs text-white/80 font-sans leading-relaxed">
                {isVi
                  ? 'Hãy đặt niềm tin vào thí sinh mà bạn dự đoán sẽ chạm tay vào chiếc cúp vô địch Beyond The Internet 2027. Tỉ lệ dự đoán sẽ hiển thị trực tiếp trên màn chiếu!'
                  : 'Vote for the contestant you predict will become champion. Results are synced real-time to stage screens!'}
              </p>
            </div>

            {/* Contestant Vote Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {voteStats.map(c => {
                const isSelected = (myVote?.contestantId || (myVote as any)?.contestant_id) === c.id;
                return (
                  <div
                    key={c.id}
                    className={`p-4 rounded-[2px] border transition space-y-3 ${
                      isSelected
                        ? 'bg-amber-950/50 border-amber-400 shadow-md'
                        : 'bg-[#160832] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-3.5 h-3.5 rounded-[2px]" style={{ backgroundColor: c.color }} />
                        <span className="font-bold text-sm text-white font-mono">{c.name}</span>
                      </div>
                      <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                        {c.pct}% ({c.count})
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-1.5 bg-[#100526] rounded-[2px] overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-all duration-300"
                        style={{ width: `${c.pct}%` }}
                      />
                    </div>

                    <button
                      type="button"
                      disabled={!isVoteOpen || isSelected}
                      onClick={() => handleCastVote(c.id, c.name)}
                      className={`w-full py-2 rounded-[2px] font-mono text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                        isSelected
                          ? 'bg-amber-400 text-[#190839]'
                          : !isVoteOpen
                          ? 'bg-white/5 text-white/30 cursor-not-allowed'
                          : 'bg-white/10 hover:bg-[#F7CAC9] text-white hover:text-[#190839]'
                      }`}
                    >
                      {isSelected ? (isVi ? '✓ Đã Bình Chọn' : '✓ Voted') : (isVi ? 'Bình Chọn' : 'Vote')}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 3: Question Log */}
        {/* ======================================================== */}
        {activeTab === 'log' && (
          <div className="space-y-4 animate-fadeIn">
            {/* Search & Filter */}
            <div className="p-3 rounded-[3px] bg-[#160832] border border-white/15 flex flex-col sm:flex-row items-center justify-between gap-3 font-mono text-xs">
              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder={isVi ? 'Tìm kiếm câu hỏi...' : 'Search questions...'}
                  className="w-full pl-8 pr-3 py-1.5 bg-[#100526] border border-white/15 rounded-[2px] text-white placeholder-white/30 outline-none focus:border-[#F7CAC9]"
                />
              </div>

              <div className="text-white/60">
                {isVi ? 'Tổng số câu hỏi:' : 'Total:'} <strong className="text-white tabular-nums">{filteredLog.length}</strong>
              </div>
            </div>

            {/* List */}
            <div className="space-y-3">
              {filteredLog.length === 0 ? (
                <div className="p-8 text-center text-white/40 font-mono text-xs rounded-[3px] bg-[#160832] border border-white/10">
                  {isVi ? 'Không tìm thấy câu hỏi phù hợp.' : 'No questions found.'}
                </div>
              ) : (
                filteredLog.map((entry, idx) => (
                  <div
                    key={entry.id || idx}
                    className="p-4 rounded-[2px] bg-[#160832] border border-white/10 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="text-purple-300 font-bold">
                        {entry.round_name || (isVi ? `Câu hỏi #${idx + 1}` : `Question #${idx + 1}`)}
                      </span>
                      <span className={`px-2 py-0.5 rounded-[2px] font-bold ${
                        entry.hasAnswered
                          ? entry.isCorrect
                            ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/40'
                            : 'bg-rose-950/80 text-rose-300 border border-rose-500/40'
                          : 'bg-white/5 text-white/40'
                      }`}>
                        {entry.hasAnswered
                          ? entry.isCorrect ? (isVi ? 'Đúng (+ điểm)' : 'Correct') : (isVi ? 'Chưa Đúng' : 'Incorrect')
                          : (isVi ? 'Chưa Trả Lời' : 'Not Answered')}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm font-semibold text-white/95 font-sans">
                      {entry.question_text}
                    </p>

                    {/* Options list */}
                    {entry.options && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs font-mono pt-1">
                        {Object.entries(entry.options).map(([key, optText]) => {
                          const isCorrectKey = key === entry.correct_key;
                          const isUserKey = key === entry.userChoice;
                          return (
                            <div
                              key={key}
                              className={`p-2 rounded-[2px] border ${
                                isCorrectKey
                                  ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200'
                                  : isUserKey
                                  ? 'bg-rose-950/50 border-rose-500/40 text-rose-200'
                                  : 'bg-[#100526] border-white/10 text-white/70'
                              }`}
                            >
                              <span className="font-bold mr-1.5">[{key}]</span>
                              <span>{optText}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {entry.explanation && (
                      <div className="p-2.5 rounded-[2px] bg-white/[0.03] border border-white/10 text-xs font-sans text-white/75">
                        <strong className="text-white font-mono text-[11px] block mb-0.5">
                          {isVi ? 'Giải thích đáp án:' : 'Explanation:'}
                        </strong>
                        {entry.explanation}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 4: Survey & Gifts */}
        {/* ======================================================== */}
        {activeTab === 'survey' && (
          <div className="space-y-4 animate-fadeIn">
            <div className="p-5 rounded-[3px] bg-[#160832] border border-purple-500/35 space-y-3">
              <div className="flex items-center gap-2.5 text-purple-300 font-mono font-bold text-sm">
                <Gift className="w-5 h-5 text-purple-400" />
                <span>{isVi ? 'Khảo Sát Đóng Góp & Nhận Mã Quà Tặng' : 'Feedback Survey & Voucher Code'}</span>
              </div>
              <p className="text-xs text-white/85 font-sans leading-relaxed">
                {isVi
                  ? 'Ý kiến đánh giá của bạn giúp ban tổ chức hoàn thiện và nâng tầm chất lượng các mùa giải tiếp theo. Hoàn thành phiếu khảo sát nhanh để nhận mã ưu đãi từ đối tác BTI 2027!'
                  : 'Your feedback helps improve future tournament seasons. Complete the survey to receive partner voucher codes!'}
              </p>

              {/* Voucher Box */}
              <div className="p-3.5 rounded-[2px] bg-[#100526] border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono">
                <div>
                  <span className="text-[10px] text-white/50 uppercase block">
                    {isVi ? 'Mã Khảo Sát Định Danh Của Bạn:' : 'Your Unique Survey Voucher Code:'}
                  </span>
                  <strong className="text-sm sm:text-base text-[#F7CAC9] tracking-wider select-all">
                    {voucherCode}
                  </strong>
                </div>

                <button
                  type="button"
                  onClick={handleCopyVoucher}
                  className="min-h-[38px] px-4 py-1.5 rounded-[2px] bg-white/10 hover:bg-white/15 text-white text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  {voucherCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{voucherCopied ? (isVi ? 'Đã Chép' : 'Copied') : (isVi ? 'Chép Mã' : 'Copy Code')}</span>
                </button>
              </div>

              {surveyConfig.form_url && (
                <div className="pt-2">
                  <a
                    href={surveyConfig.form_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 rounded-[3px] bg-[#F7CAC9] hover:bg-[#FDE2E1] text-[#190839] font-mono font-bold text-xs uppercase tracking-wider transition shadow-md"
                  >
                    <span>{isVi ? 'Mở Phiếu Khảo Sát Trực Tuyến' : 'Open Google Form Survey'}</span>
                    <ExternalLink className="w-4 h-4 stroke-[2.25]" />
                  </a>
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </ResponsiveModal>
  );
};
