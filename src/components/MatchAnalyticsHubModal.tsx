import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, 
  Crown, 
  Medal, 
  Zap, 
  Clock, 
  CheckCircle2, 
  Sparkles, 
  Flame, 
  Users, 
  Search, 
  Filter, 
  X, 
  ArrowUpRight, 
  TrendingUp, 
  Radio, 
  RefreshCw, 
  Award,
  ChevronUp,
  ChevronDown,
  Target,
  BarChart3,
  PieChart as PieChartIcon,
  Share2,
  Shield,
  Star,
  Activity,
  Layers,
  Check,
  Download
} from 'lucide-react';
import { GameState, LeaderboardSummaryDoc, LeaderboardSummaryEntry, UserInfo, UserResponse, QuestionItem } from '../types';
import type { UserScoreSummary, RankChangeInfo, TrendInfo } from '../utils/leaderboardUtils';
import { RankMovementIndicator } from './RankMovementIndicator';
import { TrendIndicator } from './TrendIndicator';
import { syncService } from '../services/syncService';
import { workerComputeService } from '../services/workerComputeService';
import { soundFx } from '../services/audioEffects';
import { vibrateTap, vibrateSelection, vibrateGrandCelebration } from '../utils/hapticUtils';
import confetti from '../utils/confetti';
import { useLanguage } from '../hooks/useLanguage';
import { ResponsiveModal } from './ui/ResponsiveModal';
import { AudienceAnswerDistributionChart } from './AudienceAnswerDistributionChart';
import { PostMatchCardModal } from './PostMatchCardModal';

export type MatchAnalyticsTab = 'leaderboard' | 'distribution' | 'my_stats';
type SortMetric = 'SCORE_SPEED' | 'SPEED_ONLY' | 'ACCURACY_ONLY';
type ExtendedUserScoreSummary = UserScoreSummary & { isAlive?: boolean; streakCount?: number };

export interface MatchAnalyticsHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserInfo | null;
  gameState: GameState;
  leaderboardSummary?: LeaderboardSummaryDoc | null;
  initialAllResponses?: Record<string, Record<string, UserResponse>>;
  customQuestionBank?: QuestionItem[];
  onOpenShareModal?: () => void;
  initialTab?: MatchAnalyticsTab;
  isHighContrast?: boolean;
}

const getSummaryScoreForRound = (
  entry: LeaderboardSummaryEntry,
  roundFilter: 'ALL' | 'R1' | 'R2' | 'R3' | 'R4'
): number => {
  if (roundFilter === 'R1') return entry.roundScores?.round1 ?? 0;
  if (roundFilter === 'R2') return entry.roundScores?.round2 ?? 0;
  if (roundFilter === 'R3') return entry.roundScores?.round3 ?? 0;
  if (roundFilter === 'R4') return entry.roundScores?.round4 ?? 0;
  return entry.totalScore;
};

export const MatchAnalyticsHubModal: React.FC<MatchAnalyticsHubModalProps> = React.memo(({
  isOpen,
  onClose,
  user,
  gameState,
  leaderboardSummary = null,
  initialAllResponses,
  customQuestionBank,
  onOpenShareModal,
  initialTab = 'leaderboard',
  isHighContrast = false
}) => {
  const { localLanguage } = useLanguage();
  const isVi = localLanguage === 'vi';

  const [activeTab, setActiveTab] = useState<MatchAnalyticsTab>(initialTab);
  const [allResponses, setAllResponses] = useState<Record<string, Record<string, UserResponse>>>(
    initialAllResponses || {}
  );
  const [roundFilter, setRoundFilter] = useState<'ALL' | 'R1' | 'R2' | 'R3' | 'R4'>('ALL');
  const [sortMetric, setSortMetric] = useState<SortMetric>('SCORE_SPEED');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [lastSyncTs, setLastSyncTs] = useState<number>(Date.now());
  const [isShareCardOpen, setIsShareCardOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const hasPopulatedSummary = Boolean(leaderboardSummary && leaderboardSummary.entries && leaderboardSummary.entries.length > 0);

  // 1. Real-time Subscription fallback
  useEffect(() => {
    if (!isOpen) return;

    if (hasPopulatedSummary) {
      setLastSyncTs(leaderboardSummary?.updatedAt || Date.now());
      return;
    }

    const releaseFullSync = syncService.acquireFullLeaderboardSync();
    const currentResponses = syncService.getAllResponses();
    if (currentResponses && Object.keys(currentResponses).length > 0) {
      setAllResponses(currentResponses);
    }

    const unsubscribe = syncService.subscribeToAllResponses((incoming) => {
      if (incoming) {
        setAllResponses(incoming);
        setLastSyncTs(Date.now());
      }
    });

    return () => {
      unsubscribe();
      releaseFullSync();
    };
  }, [isOpen, hasPopulatedSummary, leaderboardSummary?.updatedAt]);

  // 2. Build bundle directly from 1-doc summary when available
  const summaryBundle = useMemo(() => {
    if (!hasPopulatedSummary || !leaderboardSummary) return null;

    const updatedAt = leaderboardSummary.updatedAt || Date.now();
    const mapped: ExtendedUserScoreSummary[] = leaderboardSummary.entries
      .map(entry => ({
        uid: entry.uid,
        name: entry.name,
        mssv: entry.mssv,
        teamId: entry.teamId,
        totalScore: getSummaryScoreForRound(entry, roundFilter),
        correctAnswersCount: entry.correctAnswersCount,
        totalAnswered: entry.totalAnswered,
        totalLatency: Number(((entry.avgLatency || 0) * (entry.totalAnswered || 0)).toFixed(2)),
        avgLatency: entry.avgLatency,
        accuracyRate: entry.accuracyRate,
        rank: entry.rank,
        lastActiveTimestamp: updatedAt,
        roundScores: entry.roundScores,
        isAlive: entry.isAlive,
        streakCount: entry.streakCount
      }))
      .sort((a, b) => {
        if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
        if (b.correctAnswersCount !== a.correctAnswersCount) return b.correctAnswersCount - a.correctAnswersCount;
        return a.avgLatency - b.avgLatency;
      })
      .map((item, idx) => ({ ...item, rank: idx + 1 }));

    const rankChangesMap = new Map<string, RankChangeInfo>();
    const trendsMap = new Map<string, TrendInfo>();

    leaderboardSummary.entries.forEach(entry => {
      if (entry.rankDelta !== undefined || entry.prevRank !== undefined) {
        rankChangesMap.set(entry.uid, {
          delta: entry.rankDelta ?? null,
          prevRank: entry.prevRank ?? null
        });
      }
      if (entry.trend) {
        trendsMap.set(entry.uid, {
          trend: entry.trend,
          streakCount: entry.streakCount
        });
      }
    });

    return {
      rawLeaderboard: mapped,
      rankChangesMap,
      trendsMap
    };
  }, [hasPopulatedSummary, leaderboardSummary, roundFilter]);

  // 2b. Compute Full Leaderboard + Rank Changes + Trends off the main thread when using raw fallback
  const [workerBundle, setWorkerBundle] = useState<{
    rawLeaderboard: ExtendedUserScoreSummary[];
    rankChangesMap: Map<string, RankChangeInfo>;
    trendsMap: Map<string, TrendInfo>;
  }>({
    rawLeaderboard: [],
    rankChangesMap: new Map<string, RankChangeInfo>(),
    trendsMap: new Map<string, TrendInfo>()
  });

  useEffect(() => {
    if (!isOpen || hasPopulatedSummary) return;
    if (!allResponses || Object.keys(allResponses).length === 0) {
      setWorkerBundle({
        rawLeaderboard: [],
        rankChangesMap: new Map<string, RankChangeInfo>(),
        trendsMap: new Map<string, TrendInfo>()
      });
      return;
    }

    let cancelled = false;
    workerComputeService
      .computeLeaderboardBundleAsync({
        allResponses,
        customQuestionBank,
        gameState,
        filterRound: roundFilter,
        includeRankChanges: true,
        includeTrends: true
      })
      .then(result => {
        if (!cancelled) {
          setWorkerBundle({
            rawLeaderboard: result.leaderboard,
            rankChangesMap: result.rankChangesMap,
            trendsMap: result.trendsMap
          });
        }
      })
      .catch(err => {
        console.warn('MatchAnalyticsHubModal worker error:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, hasPopulatedSummary, allResponses, customQuestionBank, gameState, roundFilter]);

  const activeBundle = summaryBundle || workerBundle;
  const { rawLeaderboard, rankChangesMap, trendsMap } = activeBundle;

  // 3. Apply Sorting Metric
  const sortedLeaderboard = useMemo(() => {
    const list = [...rawLeaderboard];

    if (sortMetric === 'SPEED_ONLY') {
      return list.sort((a, b) => {
        if (a.totalAnswered === 0 && b.totalAnswered > 0) return 1;
        if (b.totalAnswered === 0 && a.totalAnswered > 0) return -1;
        if (a.avgLatency === b.avgLatency) return b.totalScore - a.totalScore;
        return a.avgLatency - b.avgLatency;
      }).map((item, idx) => ({ ...item, rank: idx + 1 }));
    }

    if (sortMetric === 'ACCURACY_ONLY') {
      return list.sort((a, b) => {
        if (b.accuracyRate !== a.accuracyRate) return b.accuracyRate - a.accuracyRate;
        if (b.correctAnswersCount !== a.correctAnswersCount) return b.correctAnswersCount - a.correctAnswersCount;
        return a.avgLatency - b.avgLatency;
      }).map((item, idx) => ({ ...item, rank: idx + 1 }));
    }

    return list.sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (b.correctAnswersCount !== a.correctAnswersCount) return b.correctAnswersCount - a.correctAnswersCount;
      return a.avgLatency - b.avgLatency;
    }).map((item, idx) => ({ ...item, rank: idx + 1 }));
  }, [rawLeaderboard, sortMetric]);

  // 4. Search Filter
  const filteredLeaderboard = useMemo(() => {
    if (!searchQuery.trim()) return sortedLeaderboard;
    const q = searchQuery.toLowerCase().trim();
    return sortedLeaderboard.filter(
      item => (item.name && item.name.toLowerCase().includes(q)) ||
              (item.mssv && item.mssv.toLowerCase().includes(q))
    );
  }, [sortedLeaderboard, searchQuery]);

  // 5. Current User Performance
  const myData = useMemo(() => {
    if (!user) return null;
    const found = sortedLeaderboard.find(
      item => (item.uid && item.uid === user.uid) ||
              (item.mssv && user.mssv && item.mssv.toLowerCase() === user.mssv.toLowerCase())
    );
    return found || null;
  }, [sortedLeaderboard, user]);

  // Gap to next rank
  const gapToNextRank = useMemo(() => {
    if (!myData || myData.rank <= 1) return null;
    const prevItem = sortedLeaderboard.find(item => item.rank === myData.rank - 1);
    if (!prevItem) return null;
    const scoreDiff = Math.max(0, prevItem.totalScore - myData.totalScore);
    const latencyDiff = Number(Math.max(0, myData.avgLatency - prevItem.avgLatency).toFixed(2));
    return {
      prevName: prevItem.name,
      scoreDiff,
      latencyDiff,
      prevRank: prevItem.rank
    };
  }, [myData, sortedLeaderboard]);

  // Top 3 Podium
  const top1 = sortedLeaderboard[0] || null;
  const top2 = sortedLeaderboard[1] || null;
  const top3 = sortedLeaderboard[2] || null;

  // Trigger celebration if current user is Top 3 on opening
  useEffect(() => {
    if (isOpen && myData && myData.rank <= 3 && myData.totalScore > 0) {
      vibrateGrandCelebration();
      confetti({
        particleCount: 60,
        spread: 70,
        origin: { y: 0.6 }
      });
    }
  }, [isOpen, myData]);

  // Extract responses for current question for the distribution tab
  const currentQuestionResponses = useMemo(() => {
    if (!gameState.question_id) return {};
    return allResponses[gameState.question_id] || {};
  }, [allResponses, gameState.question_id]);

  const handleTabChange = (tab: MatchAnalyticsTab) => {
    soundFx.playClick();
    vibrateTap();
    setActiveTab(tab);
  };

  const tabs = [
    { id: 'leaderboard' as const, label: isVi ? 'Bảng xếp hạng' : 'Leaderboard', icon: Trophy, count: sortedLeaderboard.length },
    { id: 'distribution' as const, label: isVi ? 'Phân bố đáp án' : 'Distribution', icon: PieChartIcon },
    { id: 'my_stats' as const, label: isVi ? 'Chỉ số của tôi' : 'My Performance', icon: Award, highlight: Boolean(myData) },
  ];

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="4xl"
      hideCloseButton
      panelClassName="!p-0 overflow-hidden bg-[#0c051a]/95 backdrop-blur-[24px] border border-white/15 rounded-[4px] shadow-2xl flex flex-col max-h-[90vh]"
      bodyClassName="!p-0 overflow-hidden flex flex-col"
    >
      {/* HEADER SECTION */}
      <div className="flex flex-col border-b border-white/10 shrink-0 bg-[#160832]/90 backdrop-blur-[24px]">
        <div className="flex items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[3px] bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
              <Trophy className="w-4 h-4 stroke-[2.25]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-black text-white uppercase tracking-wider truncate">
                  {isVi ? 'Phân tích & Xếp hạng Trận đấu' : 'Match Intelligence & Standings'}
                </h2>
                <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-red-500/20 border border-red-500/40 text-[10px] font-mono font-bold text-red-300">
                  <span className="w-1.5 h-1.5 rounded-[1px] bg-red-400 animate-pulse" />
                  LIVE
                </span>
              </div>
              <p className="text-[11px] text-white/60 truncate font-mono">
                {isVi ? 'Theo dõi vị thế cá nhân, bảng xếp hạng trực tiếp và số liệu thống kê khán giả' : 'Real-time standings, individual performance scorecard & audience telemetry'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenShareModal && (
              <button
                type="button"
                onClick={onOpenShareModal}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[3px] bg-white/5 hover:bg-white/10 border border-white/15 text-white/80 hover:text-white font-mono text-xs font-bold transition cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 stroke-[2.25]" />
                <span>{isVi ? 'Chia sẻ' : 'Share'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-[3px] bg-white/5 hover:bg-white/15 text-white/70 hover:text-white border border-white/10 transition cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4 stroke-[2.25]" />
            </button>
          </div>
        </div>

        {/* TAB NAVIGATION BAR */}
        <div className="flex items-center gap-1 px-4 sm:px-6 pt-1 overflow-x-auto no-scrollbar border-t border-white/5 bg-[#120726]/60">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-t-[3px] text-xs font-bold transition relative border-b-2 shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-amber-300 border-amber-400 bg-white/10 font-black'
                    : 'text-white/60 border-transparent hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 stroke-[2.25] ${isActive ? 'text-amber-300' : 'text-white/50'}`} />
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && tab.count > 0 && (
                  <span className="px-1.5 py-0.2 rounded-[2px] bg-white/10 text-[10px] font-mono tabular-nums text-white/80">
                    {tab.count}
                  </span>
                )}
                {tab.highlight && (
                  <span className="w-1.5 h-1.5 rounded-[1px] bg-amber-400" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* BODY CONTENT AREA */}
      <div className="flex-1 overflow-y-auto min-h-0 bg-[#0c051a]">
        {/* ========================================================= */}
        {/* TAB 1: LEADERBOARD                                        */}
        {/* ========================================================= */}
        {activeTab === 'leaderboard' && (
          <div className="flex flex-col h-full divide-y divide-white/10">
            {/* SUB-CONTROLS: ROUND FILTER, SORT METRIC, SEARCH */}
            <div className="p-3 sm:p-4 bg-[#14062c]/60 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between border-b border-white/10 shrink-0">
              {/* Round Filters */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {(['ALL', 'R1', 'R2', 'R3', 'R4'] as const).map(rf => {
                  const isSelected = roundFilter === rf;
                  return (
                    <button
                      key={rf}
                      type="button"
                      onClick={() => {
                        vibrateTap();
                        soundFx.playClick();
                        setRoundFilter(rf);
                      }}
                      className={`px-2.5 py-1 rounded-[3px] text-[11px] font-mono font-bold transition cursor-pointer border ${
                        isSelected
                          ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-sm'
                          : 'bg-white/5 text-white/70 border-white/10 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {rf === 'ALL' ? (isVi ? 'Toàn bộ' : 'All Rounds') : rf}
                    </button>
                  );
                })}
              </div>

              {/* Search & Sort */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1 md:w-56">
                  <Search className="w-3.5 h-3.5 text-white/40 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isVi ? 'Tìm thí sinh, MSSV...' : 'Search name, MSSV...'}
                    className="w-full pl-8 pr-2.5 py-1 text-xs rounded-[3px] bg-white/5 border border-white/15 text-white placeholder-white/40 focus:outline-none focus:border-amber-400/60 font-mono transition"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-white/50 hover:text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Sort Dropdown */}
                <select
                  value={sortMetric}
                  onChange={(e) => {
                    vibrateTap();
                    setSortMetric(e.target.value as SortMetric);
                  }}
                  className="px-2.5 py-1 rounded-[3px] bg-white/5 border border-white/15 text-xs text-white/90 font-mono font-bold focus:outline-none focus:border-amber-400/60 cursor-pointer"
                >
                  <option value="SCORE_SPEED" className="bg-[#190839] text-white">
                    {isVi ? 'Điểm & Tốc độ' : 'Score & Speed'}
                  </option>
                  <option value="SPEED_ONLY" className="bg-[#190839] text-white">
                    {isVi ? 'Tốc độ phản xạ' : 'Fastest Speed'}
                  </option>
                  <option value="ACCURACY_ONLY" className="bg-[#190839] text-white">
                    {isVi ? 'Độ chính xác' : 'Highest Accuracy'}
                  </option>
                </select>
              </div>
            </div>

            {/* TOP 3 PODIUM */}
            {!searchQuery && roundFilter === 'ALL' && sortedLeaderboard.length >= 3 && (
              <div className="p-4 sm:p-5 bg-gradient-to-b from-[#1b0a38]/80 to-transparent flex items-end justify-center gap-2 sm:gap-4 shrink-0 border-b border-white/5">
                {/* 2nd Place */}
                {top2 && (
                  <div className="flex flex-col items-center flex-1 max-w-[120px]">
                    <div className="w-10 h-10 rounded-[3px] bg-slate-300/20 border border-slate-300/40 flex items-center justify-center text-slate-200 mb-1.5 shadow-sm">
                      <Medal className="w-5 h-5 text-slate-300 stroke-[2.25]" />
                    </div>
                    <span className="text-xs font-bold text-white truncate max-w-full text-center">{top2.name}</span>
                    <span className="text-[10px] font-mono text-slate-300 font-bold tabular-nums">{top2.totalScore} đ</span>
                    <div className="w-full h-14 bg-slate-300/10 border-t-2 border-slate-300/50 rounded-t-[2px] mt-1.5 flex items-center justify-center text-xs font-mono font-black text-slate-300">
                      #2
                    </div>
                  </div>
                )}

                {/* 1st Place */}
                {top1 && (
                  <div className="flex flex-col items-center flex-1 max-w-[140px] -mt-2">
                    <Crown className="w-5 h-5 text-amber-400 mb-1 animate-bounce" />
                    <div className="w-12 h-12 rounded-[3px] bg-amber-500/25 border-2 border-amber-400 flex items-center justify-center text-amber-300 mb-1.5 shadow-lg shadow-amber-500/20">
                      <Trophy className="w-6 h-6 text-amber-300 stroke-[2.25]" />
                    </div>
                    <span className="text-xs font-black text-amber-200 truncate max-w-full text-center">{top1.name}</span>
                    <span className="text-xs font-mono text-amber-400 font-black tabular-nums">{top1.totalScore} đ</span>
                    <div className="w-full h-20 bg-amber-500/15 border-t-2 border-amber-400 rounded-t-[2px] mt-1.5 flex items-center justify-center text-sm font-mono font-black text-amber-300">
                      #1
                    </div>
                  </div>
                )}

                {/* 3rd Place */}
                {top3 && (
                  <div className="flex flex-col items-center flex-1 max-w-[120px]">
                    <div className="w-10 h-10 rounded-[3px] bg-amber-700/25 border border-amber-600/40 flex items-center justify-center text-amber-500 mb-1.5 shadow-sm">
                      <Award className="w-5 h-5 text-amber-600 stroke-[2.25]" />
                    </div>
                    <span className="text-xs font-bold text-white truncate max-w-full text-center">{top3.name}</span>
                    <span className="text-[10px] font-mono text-amber-400/80 font-bold tabular-nums">{top3.totalScore} đ</span>
                    <div className="w-full h-10 bg-amber-700/10 border-t-2 border-amber-600/50 rounded-t-[2px] mt-1.5 flex items-center justify-center text-xs font-mono font-black text-amber-500">
                      #3
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* LEADERBOARD TABLE / LIST */}
            <div className="flex-1 overflow-y-auto">
              {filteredLeaderboard.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                  <Users className="w-10 h-10 text-white/20 mb-3 stroke-[2]" />
                  <p className="text-sm font-bold text-white/70">
                    {searchQuery ? (isVi ? 'Không tìm thấy thí sinh phù hợp' : 'No contestants match search') : (isVi ? 'Chưa có dữ liệu bảng xếp hạng' : 'No leaderboard data available yet')}
                  </p>
                  <p className="text-xs text-white/40 mt-1 font-mono">
                    {isVi ? 'Dữ liệu sẽ tự động cập nhật ngay khi thí sinh gửi đáp án' : 'Standings update live as answers are submitted'}
                  </p>
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#110524] text-[10px] uppercase font-mono font-black text-white/50 tracking-wider sticky top-0 z-10 border-b border-white/10">
                    <tr>
                      <th className="py-2.5 px-3 w-14 text-center">{isVi ? 'Hạng' : 'Rank'}</th>
                      <th className="py-2.5 px-3">{isVi ? 'Thí sinh / Đội' : 'Contestant'}</th>
                      <th className="py-2.5 px-3 text-right">{isVi ? 'Điểm số' : 'Score'}</th>
                      <th className="py-2.5 px-3 text-right hidden sm:table-cell">{isVi ? 'Chính xác' : 'Accuracy'}</th>
                      <th className="py-2.5 px-3 text-right hidden md:table-cell">{isVi ? 'Tốc độ' : 'Avg Speed'}</th>
                      <th className="py-2.5 px-3 text-center w-16">{isVi ? 'Biến động' : 'Trend'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredLeaderboard.map((item) => {
                      const isMe = Boolean(user && ((item.uid && item.uid === user.uid) || (item.mssv && user.mssv && item.mssv.toLowerCase() === user.mssv.toLowerCase())));
                      const rankChange = rankChangesMap.get(item.uid);
                      const trend = trendsMap.get(item.uid);

                      return (
                        <tr
                          key={item.uid || item.mssv || item.rank}
                          className={`transition font-mono ${
                            isMe 
                              ? 'bg-amber-500/15 font-bold border-l-2 border-amber-400' 
                              : item.rank <= 3 
                              ? 'bg-white/[0.03] hover:bg-white/[0.07]' 
                              : 'hover:bg-white/[0.04]'
                          }`}
                        >
                          {/* Rank */}
                          <td className="py-2.5 px-3 text-center">
                            <span className={`inline-flex items-center justify-center w-6 h-6 rounded-[2px] font-black text-xs tabular-nums ${
                              item.rank === 1 ? 'bg-amber-400 text-slate-950 font-black' :
                              item.rank === 2 ? 'bg-slate-300 text-slate-950' :
                              item.rank === 3 ? 'bg-amber-600 text-white' :
                              'text-white/70'
                            }`}>
                              {item.rank}
                            </span>
                          </td>

                          {/* Contestant Name */}
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <span className="font-sans font-bold text-white truncate max-w-[140px] sm:max-w-[220px]">
                                {item.name || (isVi ? 'Thí sinh ẩn danh' : 'Anonymous Player')}
                              </span>
                              {isMe && (
                                <span className="px-1 py-0.2 rounded-[2px] bg-amber-400/20 text-amber-300 text-[9px] font-bold uppercase tracking-wider">
                                  {isVi ? 'BẠN' : 'YOU'}
                                </span>
                              )}
                              {item.isAlive === false && (
                                <span className="px-1 py-0.2 rounded-[2px] bg-red-500/20 text-red-300 text-[9px] font-bold">
                                  OUT
                                </span>
                              )}
                            </div>
                            {item.mssv && (
                              <div className="text-[10px] text-white/40 font-mono">{item.mssv}</div>
                            )}
                          </td>

                          {/* Total Score */}
                          <td className="py-2.5 px-3 text-right">
                            <span className="font-bold text-amber-300 text-sm tabular-nums">
                              {item.totalScore}
                            </span>
                            <span className="text-[10px] text-white/40 ml-1">đ</span>
                          </td>

                          {/* Accuracy */}
                          <td className="py-2.5 px-3 text-right hidden sm:table-cell">
                            <span className="text-white/80 tabular-nums">
                              {item.correctAnswersCount}/{item.totalAnswered}
                            </span>
                            <span className="text-[10px] text-white/40 ml-1">
                              ({(item.accuracyRate || 0).toFixed(0)}%)
                            </span>
                          </td>

                          {/* Latency */}
                          <td className="py-2.5 px-3 text-right hidden md:table-cell text-white/70 tabular-nums">
                            {item.avgLatency ? `${item.avgLatency.toFixed(2)}s` : '-'}
                          </td>

                          {/* Rank movement & Trend */}
                          <td className="py-2.5 px-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              {rankChange && <RankMovementIndicator delta={rankChange.delta} prevRank={rankChange.prevRank} compact />}
                              {trend && <TrendIndicator trendInfo={trend} />}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* STICKY BOTTOM BAR FOR MY STANDING */}
            {myData && (
              <div className="p-3 sm:px-6 sm:py-3.5 bg-[#170734] border-t-2 border-amber-400/40 flex items-center justify-between shrink-0 shadow-lg">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-[3px] bg-amber-400 text-slate-950 font-black flex items-center justify-center text-sm font-mono tabular-nums shadow">
                    #{myData.rank}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <span>{myData.name}</span>
                      <span className="text-[10px] text-amber-300 font-mono font-bold">({isVi ? 'Vị thế của bạn' : 'Your standing'})</span>
                    </div>
                    {gapToNextRank && (
                      <div className="text-[10px] text-white/60 font-mono">
                        {isVi 
                          ? `Cách #${gapToNextRank.prevRank} (${gapToNextRank.prevName}) ${gapToNextRank.scoreDiff} điểm`
                          : `${gapToNextRank.scoreDiff} pts behind #${gapToNextRank.prevRank}`}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right font-mono">
                    <div className="text-sm font-black text-amber-300 tabular-nums">{myData.totalScore} đ</div>
                    <div className="text-[10px] text-white/60">{myData.correctAnswersCount}/{myData.totalAnswered} đúng</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTabChange('my_stats')}
                    className="px-2.5 py-1.5 rounded-[3px] bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-300 font-mono text-xs font-bold transition cursor-pointer"
                  >
                    {isVi ? 'Chi tiết' : 'Details'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: ANSWER DISTRIBUTION CHART                         */}
        {/* ========================================================= */}
        {activeTab === 'distribution' && (
          <div className="p-4 sm:p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <PieChartIcon className="w-4 h-4 text-sky-400 stroke-[2.25]" />
                  <span>{isVi ? 'Phân bố lựa chọn câu hỏi hiện tại' : 'Current Question Vote Distribution'}</span>
                </h3>
                <p className="text-xs text-white/60 font-mono mt-0.5">
                  {gameState.question_id 
                    ? `${isVi ? 'Câu hỏi ID' : 'Question ID'}: ${gameState.question_id}` 
                    : (isVi ? 'Hiện chưa có câu hỏi trực tiếp trên sân khấu' : 'No active question currently on stage')}
                </p>
              </div>
              <div className="px-2.5 py-1 rounded-[2px] bg-white/5 border border-white/10 font-mono text-xs text-white/80 tabular-nums">
                {Object.keys(currentQuestionResponses).length} {isVi ? 'khán giả đã chọn' : 'responses'}
              </div>
            </div>

            {/* Embedded Distribution Chart Component */}
            <div className="bg-[#14062c]/50 rounded-[3px] border border-white/10 p-4">
              <AudienceAnswerDistributionChart
                gameState={gameState}
                responses={currentQuestionResponses}
                totalAudienceCount={sortedLeaderboard.length || Object.keys(currentQuestionResponses).length}
              />
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: MY PERFORMANCE SCORECARD                          */}
        {/* ========================================================= */}
        {activeTab === 'my_stats' && (
          <div className="p-4 sm:p-6 flex flex-col gap-6">
            {myData ? (
              <>
                {/* TOP SCORECARD SUMMARY */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-[3px] bg-[#15062e] border border-amber-400/30 flex flex-col">
                    <span className="text-[10px] font-mono text-amber-300/80 font-bold uppercase">{isVi ? 'Tổng điểm' : 'Total Score'}</span>
                    <span className="text-2xl font-mono font-black text-amber-300 mt-1 tabular-nums">{myData.totalScore} đ</span>
                    <span className="text-[10px] text-white/50 mt-1 font-mono">#{myData.rank} {isVi ? 'toàn sàn đấu' : 'global rank'}</span>
                  </div>

                  <div className="p-3.5 rounded-[3px] bg-[#15062e] border border-emerald-500/30 flex flex-col">
                    <span className="text-[10px] font-mono text-emerald-300/80 font-bold uppercase">{isVi ? 'Độ chính xác' : 'Accuracy'}</span>
                    <span className="text-2xl font-mono font-black text-emerald-300 mt-1 tabular-nums">
                      {(myData.accuracyRate || 0).toFixed(0)}%
                    </span>
                    <span className="text-[10px] text-white/50 mt-1 font-mono">{myData.correctAnswersCount}/{myData.totalAnswered} {isVi ? 'câu đúng' : 'correct'}</span>
                  </div>

                  <div className="p-3.5 rounded-[3px] bg-[#15062e] border border-sky-500/30 flex flex-col">
                    <span className="text-[10px] font-mono text-sky-300/80 font-bold uppercase">{isVi ? 'Tốc độ phản xạ' : 'Avg Latency'}</span>
                    <span className="text-2xl font-mono font-black text-sky-300 mt-1 tabular-nums">
                      {myData.avgLatency ? `${myData.avgLatency.toFixed(2)}s` : '0s'}
                    </span>
                    <span className="text-[10px] text-white/50 mt-1 font-mono">{isVi ? 'Thời gian trung bình' : 'Average time'}</span>
                  </div>

                  <div className="p-3.5 rounded-[3px] bg-[#15062e] border border-purple-500/30 flex flex-col">
                    <span className="text-[10px] font-mono text-purple-300/80 font-bold uppercase">{isVi ? 'Chuỗi thắng' : 'Current Streak'}</span>
                    <span className="text-2xl font-mono font-black text-purple-300 mt-1 tabular-nums flex items-center gap-1.5">
                      <Flame className="w-5 h-5 text-orange-400 fill-current" />
                      {myData.streakCount || 0}
                    </span>
                    <span className="text-[10px] text-white/50 mt-1 font-mono">
                      {myData.isAlive !== false ? (isVi ? 'Đang sống sót' : 'Alive') : (isVi ? 'Đã bị loại' : 'Eliminated')}
                    </span>
                  </div>
                </div>

                {/* ROUND-BY-ROUND BREAKDOWN */}
                <div className="flex flex-col gap-3">
                  <h4 className="text-xs font-mono font-black text-white/70 uppercase tracking-wider flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-amber-400 stroke-[2.25]" />
                    <span>{isVi ? 'Điểm tích lũy theo từng vòng thi' : 'Round-by-Round Breakdown'}</span>
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { key: 'round1', label: isVi ? 'Vòng 1: Khởi động' : 'Round 1: Warmup', score: myData.roundScores?.round1 ?? 0, icon: Zap, color: 'border-sky-500/40 text-sky-300' },
                      { key: 'round2', label: isVi ? 'Vòng 2: Vượt chướng ngại vật' : 'Round 2: Obstacles', score: myData.roundScores?.round2 ?? 0, icon: Shield, color: 'border-purple-500/40 text-purple-300' },
                      { key: 'round3', label: isVi ? 'Vòng 3: Tăng tốc' : 'Round 3: Acceleration', score: myData.roundScores?.round3 ?? 0, icon: Flame, color: 'border-emerald-500/40 text-emerald-300' },
                      { key: 'round4', label: isVi ? 'Vòng 4: Về đích' : 'Round 4: Finale', score: myData.roundScores?.round4 ?? 0, icon: Target, color: 'border-amber-500/40 text-amber-300' },
                    ].map(r => {
                      const RIcon = r.icon;
                      return (
                        <div key={r.key} className="p-3 rounded-[3px] bg-white/5 border border-white/10 flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className={`w-8 h-8 rounded-[2px] bg-white/5 border flex items-center justify-center ${r.color}`}>
                              <RIcon className="w-4 h-4 stroke-[2.25]" />
                            </div>
                            <span className="text-xs font-bold text-white">{r.label}</span>
                          </div>
                          <span className="text-sm font-mono font-black text-amber-300 tabular-nums">
                            {r.score} đ
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* ACTION TO GENERATE / SHARE POST-MATCH CARD */}
                <div className="p-4 rounded-[3px] bg-gradient-to-r from-amber-500/10 via-purple-500/10 to-transparent border border-amber-400/30 flex items-center justify-between gap-4">
                  <div>
                    <h5 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isVi ? 'Thẻ thành tích vinh danh' : 'Honorary Performance Badge Card'}</span>
                    </h5>
                    <p className="text-[11px] text-white/60 font-mono mt-0.5">
                      {isVi ? 'Tạo hình ảnh HD 1080x1080 với dấu mộc thứ hạng chính thức để chia sẻ' : 'Generate an HD 1080x1080 official match card to share on social feeds'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsShareCardOpen(true)}
                    className="px-3.5 py-2 rounded-[3px] bg-amber-400 hover:bg-amber-300 text-slate-950 font-mono text-xs font-black transition flex items-center gap-1.5 shrink-0 shadow cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 stroke-[2.25]" />
                    <span>{isVi ? 'Xem & Tải thẻ' : 'View & Download'}</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                <Users className="w-10 h-10 text-white/20 mb-3 stroke-[2]" />
                <p className="text-sm font-bold text-white/70">
                  {isVi ? 'Bạn chưa đăng ký danh tính hoặc chưa tham gia trả lời' : 'No player profile recorded yet'}
                </p>
                <p className="text-xs text-white/40 mt-1 font-mono">
                  {isVi ? 'Hãy nhập MSSV hoặc trả lời câu hỏi tiếp theo để ghi nhận thành tích' : 'Enter your MSSV or answer questions to record performance stats'}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* POST-MATCH CARD MODAL DELEGATE */}
      {isShareCardOpen && myData && (
        <PostMatchCardModal
          isOpen={isShareCardOpen}
          onClose={() => setIsShareCardOpen(false)}
          user={user}
          totalScore={myData.totalScore}
          rank={myData.rank}
          totalContestants={sortedLeaderboard.length || 1}
          accuracyRate={myData.accuracyRate || 0}
          maxStreak={myData.streakCount || 0}
          isSurvivor={myData.isAlive !== false}
        />
      )}
    </ResponsiveModal>
  );
});
MatchAnalyticsHubModal.displayName = 'MatchAnalyticsHubModal';
