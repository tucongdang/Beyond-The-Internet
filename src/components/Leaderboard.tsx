import { useLanguage } from '../hooks/useLanguage';
import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GameState, LeaderboardSummaryDoc, LeaderboardSummaryEntry, UserResponse, QuestionItem, GrandFinaleWinner } from '../types';
import type { UserScoreSummary, RankChangeInfo, TrendInfo } from '../utils/leaderboardUtils';
import { RankMovementIndicator } from './RankMovementIndicator';
import { TrendIndicator } from './TrendIndicator';
import { syncService } from '../services/syncService';
import { workerComputeService } from '../services/workerComputeService';
import { exportLeaderboardToCSV } from '../utils/exportUtils';
import { soundFx } from '../services/audioEffects';
import { vibrateTap, vibrateSelection, vibrateCopy, vibrateGrandCelebration, vibrateSuccess } from '../utils/hapticUtils';
import { useAutoScroll, AutoScrollSpeed } from '../hooks/useAutoScroll';
import confetti from '../utils/confetti';
import { getUserDisplayUid } from '../utils/uidUtils';
import {
  Trophy,
  Crown,
  Medal,
  Zap,
  Award,
  BarChart3,
  Filter,
  X,
  Play,
  Pause,
  RotateCcw,
  Gauge,
  FileSpreadsheet,
  Sparkles
} from 'lucide-react';

interface LeaderboardProps {
  allResponses?: Record<string, Record<string, UserResponse>>;
  gameState: GameState;
  leaderboardSummary?: LeaderboardSummaryDoc | null;
  customQuestionBank?: QuestionItem[];
  activeCount?: number;
  onClose?: () => void;
  isAudienceView?: boolean;
  isStageDisplay?: boolean;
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

export const Leaderboard: React.FC<LeaderboardProps> = React.memo(({
  allResponses = {},
  gameState,
  leaderboardSummary = null,
  customQuestionBank,
  activeCount = 0,
  onClose,
  isAudienceView = false,
  isStageDisplay = false
}) => {
  const [localRoundFilter, setLocalRoundFilter] = useState<'ALL' | 'R1' | 'R2' | 'R3' | 'R4'>(
    () => (gameState.leaderboard_round_filter as any) || 'ALL'
  );
  
  // For audience view, allow independent client-side filtering without host override lock.
  // For stage display, follow host gameState strictly.
  // For admin operator, control both local state and sync to host.
  const roundFilter = isAudienceView
    ? localRoundFilter
    : (gameState.leaderboard_round_filter as any) || localRoundFilter;

  const setRoundFilter = (filter: 'ALL' | 'R1' | 'R2' | 'R3' | 'R4') => {
    setLocalRoundFilter(filter);
    if (!isAudienceView && !isStageDisplay) {
      syncService.updateGameState({ leaderboard_round_filter: filter });
    }
  };

  const { localLanguage } = useLanguage();
  const [tabFilter, setTabFilter] = useState<'INDIVIDUAL' | 'TEAM'>(gameState.team_mode_active ? 'TEAM' : 'INDIVIDUAL');

  useEffect(() => {
    if (!gameState.team_mode_active) {
      setTabFilter('INDIVIDUAL');
    } else {
      setTabFilter('TEAM');
    }
  }, [gameState.team_mode_active]);

  const [localViewModeState, setLocalViewModeState] = useState<'PODIUM' | 'LIST'>('PODIUM');
  const activeViewMode = isAudienceView
    ? localViewModeState
    : (gameState.leaderboard_view_mode as 'PODIUM' | 'LIST') || localViewModeState;
  const viewMode = tabFilter === 'TEAM' ? 'LIST' : activeViewMode;
  const setViewMode = (mode: 'PODIUM' | 'LIST') => {
    setLocalViewModeState(mode);
    if (!isAudienceView && !isStageDisplay) {
      syncService.updateGameState({ leaderboard_view_mode: mode });
    }
  };

  const [isLiveAutoRefresh, setIsLiveAutoRefresh] = useState<boolean>(true);

  const hasSummaryFallback = Boolean(
    isAudienceView &&
      leaderboardSummary &&
      leaderboardSummary.entries &&
      leaderboardSummary.entries.length > 0 &&
      (!allResponses || Object.keys(allResponses).length === 0)
  );

  // Compute aggregated scores
  const teamScores = useMemo(() => {
    if (tabFilter !== 'TEAM') return [];
    if (hasSummaryFallback && leaderboardSummary?.teamScores?.length) {
      return [...leaderboardSummary.teamScores]
        .sort((a, b) => b.average - a.average)
        .map((t, idx) => ({ ...t, rank: idx + 1 }));
    }
    const scoresMap = syncService.calculateTeamScores(allResponses, gameState);
    const list = Object.keys(scoresMap).map(teamId => ({
      teamId,
      name: gameState.teams?.find(t => t.id === teamId)?.name || teamId,
      color: gameState.teams?.find(t => t.id === teamId)?.color || '#94a3b8',
      totalScore: scoresMap[teamId].total,
      count: scoresMap[teamId].count,
      average: scoresMap[teamId].average
    }));
    return list.sort((a, b) => b.average - a.average).map((t, idx) => ({ ...t, rank: idx + 1 }));
  }, [allResponses, gameState, tabFilter, hasSummaryFallback, leaderboardSummary]);

  const summaryBundle = useMemo(() => {
    if (!hasSummaryFallback || !leaderboardSummary || tabFilter === 'TEAM') return null;

    const updatedAt = leaderboardSummary.updatedAt || Date.now();
    const mapped: UserScoreSummary[] = leaderboardSummary.entries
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
      allRankedUsers: mapped,
      rankChangesMap,
      trendsMap
    };
  }, [hasSummaryFallback, leaderboardSummary, roundFilter, tabFilter]);

  const [leaderboardBundle, setLeaderboardBundle] = useState<{
    allRankedUsers: UserScoreSummary[];
    rankChangesMap: Map<string, RankChangeInfo>;
    trendsMap: Map<string, TrendInfo>;
  }>({
    allRankedUsers: [],
    rankChangesMap: new Map<string, RankChangeInfo>(),
    trendsMap: new Map<string, TrendInfo>()
  });

  useEffect(() => {
    if (hasSummaryFallback || tabFilter === 'TEAM' || !allResponses || Object.keys(allResponses).length === 0) {
      if (!hasSummaryFallback) {
        setLeaderboardBundle({
          allRankedUsers: [],
          rankChangesMap: new Map<string, RankChangeInfo>(),
          trendsMap: new Map<string, TrendInfo>()
        });
      }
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
          setLeaderboardBundle({
            allRankedUsers: result.leaderboard,
            rankChangesMap: result.rankChangesMap,
            trendsMap: result.trendsMap
          });
        }
      })
      .catch(err => {
        console.warn('Leaderboard worker computation failed:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [hasSummaryFallback, allResponses, customQuestionBank, gameState, roundFilter, tabFilter]);

  const activeBundle = summaryBundle || leaderboardBundle;
  const { allRankedUsers, rankChangesMap, trendsMap } = activeBundle;

  // Auto-scroll hook for table list view
  const {
    containerRef: listContainerRef,
    isAutoScrolling: isListAutoScrolling,
    toggleAutoScroll: toggleListAutoScroll,
    currentSpeed: listScrollSpeed,
    setCurrentSpeed: setListScrollSpeed,
    isPaused: isListScrollPaused,
    isOverflowing: isListScrollOverflowing,
    scrollProgress: listScrollProgress,
    resetToTop: resetListScrollToTop
  } = useAutoScroll<HTMLDivElement>({
    enabled: true,
    speed: 'normal',
    pauseOnHover: true,
    bottomPauseMs: 3000,
    topPauseMs: 2000,
    dependencies: [allRankedUsers.length, roundFilter, viewMode]
  });

  // Extract Top 5 Scorers
  const top5Scorers = useMemo(() => {
    if (tabFilter === 'TEAM') return teamScores.slice(0, 5) as any[];
    return allRankedUsers.slice(0, 5);
  }, [allRankedUsers, tabFilter, teamScores]);

  // Extract Top 1, 2, 3 for podium
  const rank1 = top5Scorers[0];
  const rank2 = top5Scorers[1];
  const rank3 = top5Scorers[2];
  const rank4 = top5Scorers[3];
  const rank5 = top5Scorers[4];

  // Total aggregated statistics
  const totalSubmissions = useMemo(() => {
    if (hasSummaryFallback && leaderboardSummary) {
      return leaderboardSummary.totalSubmissions;
    }
    let count = 0;
    Object.values(allResponses).forEach(qMap => {
      count += Object.keys(qMap || {}).length;
    });
    return count;
  }, [allResponses, hasSummaryFallback, leaderboardSummary]);

  // Trigger festive stage confetti and synchronize to projector
  const triggerConfetti = () => {
    try {
      soundFx.playReveal(true);
      vibrateGrandCelebration();
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
      setTimeout(() => {
        confetti({
          particleCount: 50,
          angle: 60,
          spread: 55,
          origin: { x: 0 }
        });
        confetti({
          particleCount: 50,
          angle: 120,
          spread: 55,
          origin: { x: 1 }
        });
      }, 250);
    } catch {}

    // Synchronize firework/confetti effect directly to Projector & all connected screens
    const effectTimestamp = Date.now();
    const updatePayload: Partial<GameState> = {
      projector_effect: {
        type: 'CONFETTI',
        timestamp: effectTimestamp
      }
    };
    if (gameState.grand_finale?.active) {
      updatePayload.grand_finale = {
        ...gameState.grand_finale,
        timestamp: effectTimestamp
      };
    }
    syncService.updateGameState(updatePayload);
  };



  // Toggle Grand Finale Honors Ceremony on Projector & Audience Screens
  const handleToggleGrandFinale = () => {
    if (gameState.grand_finale?.active) {
      soundFx.playLock();
      syncService.updateGameState({
        grand_finale: null
      });
      return;
    }

    if (!rank1) {
      triggerConfetti();
      return;
    }

    soundFx.playStartRound();
    vibrateGrandCelebration();

    const winnerData: GrandFinaleWinner = {
      uid: rank1.uid,
      name: rank1.name,
      mssv: rank1.mssv,
      totalScore: rank1.totalScore,
      rank: 1,
      accuracyRate: rank1.accuracyRate,
      correctAnswersCount: rank1.correctAnswersCount,
      totalAnswered: rank1.totalAnswered,
      avgLatency: rank1.avgLatency,
      teamName: rank1.teamId
        ? gameState.teams?.find(t => t.id === rank1.teamId)?.name || rank1.teamId
        : undefined
    };

    const runners: GrandFinaleWinner[] = [];
    if (rank2) {
      runners.push({
        uid: rank2.uid,
        name: rank2.name,
        mssv: rank2.mssv,
        totalScore: rank2.totalScore,
        rank: 2,
        teamName: rank2.teamId
          ? gameState.teams?.find(t => t.id === rank2.teamId)?.name || rank2.teamId
          : undefined
      });
    }
    if (rank3) {
      runners.push({
        uid: rank3.uid,
        name: rank3.name,
        mssv: rank3.mssv,
        totalScore: rank3.totalScore,
        rank: 3,
        teamName: rank3.teamId
          ? gameState.teams?.find(t => t.id === rank3.teamId)?.name || rank3.teamId
          : undefined
      });
    }

    syncService.updateGameState({
      grand_finale: {
        active: true,
        winner: winnerData,
        runnersUp: runners,
        stageTheme: 'ROYAL_GOLD',
        timestamp: Date.now()
      },
      audience_light_show: {
        active: true,
        pattern: 'GOLDEN_CHAMPION',
        speed: 'NORMAL',
        message: `CHÀO ĐÓN NHÀ VÔ ĐỊCH: ${rank1.name.toUpperCase()}!`,
        timestamp: Date.now(),
        auto_dismiss_seconds: 60
      }
    });
  };

  // Export current leaderboard ranking to CSV
  const handleExportCSV = () => {
    vibrateCopy();
    soundFx.playClick();
    if (allRankedUsers.length === 0) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('bti_system_notice', {
          detail: { message: localLanguage !== 'vi' ? 'No leaderboard data to export!' : 'Chưa có dữ liệu bảng xếp hạng để xuất CSV!' }
        }));
      }
      return;
    }
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filterLabel = roundFilter === 'ALL' ? 'ToanCuoc' : `Vong_${roundFilter}`;
    const filename = `BTI2026_BangXepHang_${filterLabel}_${timestamp}.csv`;
    exportLeaderboardToCSV(allRankedUsers, filename);
  };

  return (
    <div className="w-full max-w-[98vw] xl:max-w-[97vw] mx-auto text-[#F5EFF9] animate-fadeIn select-none flex-1 min-h-[500px] md:min-h-0 flex flex-col justify-between h-full bg-[#160832] rounded-[2px] overflow-hidden border border-white/10">
      {/* Integrated Leaderboard Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4 border-b border-white/10 bg-[#100526] shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[2px] bg-[#F7CAC9] flex items-center justify-center text-[#190839] font-black shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#F7CAC9] font-bold">
                {localLanguage !== 'vi' ? 'LEADERBOARD MATRIX · BTI 2027' : 'BẢNG XẾP HẠNG TRỰC TIẾP · BTI 2027'}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[10px] font-mono font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                {localLanguage !== 'vi' ? 'LIVE SYNC' : 'ĐỒNG BỘ TRỰC TIẾP'}
              </span>
            </div>
            
            <h2 className="text-lg lg:text-xl font-bold tracking-tight text-white flex items-center gap-2 font-mono">
              {localLanguage !== 'vi' ? 'Leaderboard ' : 'Bảng Xếp Hạng '} {tabFilter === 'TEAM' ? (localLanguage !== 'vi' ? 'Contestants' : 'Các Thí Sinh') : (localLanguage !== 'vi' ? 'Top 5' : 'Top 5 Cao Điểm Nhất')}
            </h2>
          </div>
        </div>

        {/* Action buttons (Admin / Operator controls vs Audience Stage Telemetry) */}
        {isStageDisplay ? (
          /* Projector Stage Display Only: Clean status badge, zero buttons */
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-[2px] text-xs font-mono font-bold text-[#F7CAC9] bg-[#160832] border border-[#F7CAC9]/35 uppercase tracking-wider">
              {viewMode === 'PODIUM' 
                ? (localLanguage !== 'vi' ? 'PODIUM HONORS' : 'BỤC VINH QUANG') 
                : (localLanguage !== 'vi' ? 'FULL LEADERBOARD' : 'BẢNG ĐIỂM CHI TIẾT')}
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {gameState.team_mode_active && gameState.teams && gameState.teams.length > 0 && (
              <div className="flex items-center gap-1 bg-[#160832] p-1 rounded-[2px] border border-white/10 mr-1">
                <button
                  type="button"
                  onClick={() => setTabFilter('INDIVIDUAL')}
                  className={`min-h-[36px] px-3 py-1 rounded-[2px] text-xs font-bold transition cursor-pointer ${tabFilter === 'INDIVIDUAL' ? 'bg-[#F7CAC9] text-[#190839]' : 'text-[#B6A6D8] hover:text-white'}`}
                >
                  {localLanguage !== 'vi' ? 'Individual' : 'Cá Nhân'}
                </button>
                <button
                  type="button"
                  onClick={() => setTabFilter('TEAM')}
                  className={`min-h-[36px] px-3 py-1 rounded-[2px] text-xs font-bold transition cursor-pointer ${tabFilter === 'TEAM' ? 'bg-[#F7CAC9] text-[#190839]' : 'text-[#B6A6D8] hover:text-white'}`}
                >
                  {localLanguage !== 'vi' ? 'Contestant (Average)' : 'Thí sinh (Trung bình)'}
                </button>
              </div>
            )}

            {/* Admin-Only Action Buttons: Hidden on Audience View and Stage Display */}
            {!isAudienceView && !isStageDisplay && (
              <>
                {/* Export CSV button */}
                <button
                  type="button"
                  onClick={handleExportCSV}
                  className="min-h-[40px] sm:min-h-[36px] px-3 py-1.5 rounded-[2px] bg-[#160832] hover:bg-white/10 text-emerald-300 border border-emerald-500/35 font-bold text-xs font-mono transition flex items-center gap-1.5 cursor-pointer"
                  title={localLanguage !== 'vi' ? 'Export CSV' : 'Xuất bảng xếp hạng thí sinh ra file CSV (Excel / SPSS)'}
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                  <span>{localLanguage !== 'vi' ? 'Export CSV' : 'Xuất CSV'}</span>
                </button>

                {/* Grand Finale Honors Ceremony Trigger */}
                <button
                  type="button"
                  onClick={handleToggleGrandFinale}
                  className={`min-h-[40px] sm:min-h-[36px] px-3 py-1.5 rounded-[2px] font-bold text-xs font-mono transition flex items-center gap-1.5 cursor-pointer border ${
                    gameState.grand_finale?.active
                      ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border-rose-400/50'
                      : 'bg-[#F7CAC9] hover:bg-[#FCEEEC] text-[#190839] border-[#F7CAC9]'
                  }`}
                  title={gameState.grand_finale?.active ? 'Dừng Lễ Đăng Quang trên màn chiếu' : 'Kích hoạt Lễ Đăng Quang Quán Quân toàn màn chiếu'}
                >
                  <Trophy className="w-4 h-4" />
                  <span>{gameState.grand_finale?.active ? 'DỪNG ĐĂNG QUANG' : 'LỄ ĐĂNG QUANG (FINALE)'}</span>
                </button>

                {/* Confetti Trigger */}
                <button
                  type="button"
                  onClick={() => {
                    vibrateSuccess();
                    triggerConfetti();
                  }}
                  className="min-h-[40px] sm:min-h-[36px] px-3 py-1.5 rounded-[2px] bg-[#160832] hover:bg-white/10 text-amber-300 border border-amber-400/40 font-bold text-xs font-mono transition flex items-center gap-1.5 cursor-pointer"
                  title={localLanguage !== 'vi' ? 'Firework' : 'Bắn pháo hoa vinh danh'}
                >
                  <Sparkles className="w-4 h-4" />
                  {localLanguage !== 'vi' ? 'Celebrate Top 1' : 'Pháo Hoa Top 1'}
                </button>
              </>
            )}

            {/* View Mode Toggle (Available for Both Admin and Audience) */}
            <div className="flex items-center bg-[#160832] border border-white/10 rounded-[2px] p-1 gap-1">
              <button
                type="button"
                onClick={() => {
                  vibrateSelection();
                  setViewMode('PODIUM');
                }}
                className={`min-h-[40px] sm:min-h-[32px] px-3 py-1 rounded-[2px] text-xs font-mono font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'PODIUM'
                    ? 'bg-[#F7CAC9] text-[#190839] font-bold'
                    : 'text-[#B6A6D8] hover:text-white'
                }`}
              >
                <Award className="w-3.5 h-3.5" /> {localLanguage !== 'vi' ? 'Podium' : 'Bục Vinh Quang'}
              </button>
              <button
                type="button"
                onClick={() => {
                  vibrateSelection();
                  setViewMode('LIST');
                }}
                className={`min-h-[40px] sm:min-h-[32px] px-3 py-1 rounded-[2px] text-xs font-mono font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'LIST'
                    ? 'bg-[#F7CAC9] text-[#190839] font-bold'
                    : 'text-[#B6A6D8] hover:text-white'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" /> {localLanguage !== 'vi' ? 'List' : 'Danh Sách'}
              </button>
            </div>

            {onClose && (
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  onClose();
                }}
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] px-2.5 py-1.5 rounded-[2px] bg-[#160832] hover:bg-white/10 text-white font-mono text-xs flex items-center justify-center gap-1.5 transition cursor-pointer border border-white/15 shrink-0"
                title={localLanguage !== 'vi' ? 'Back' : 'Quay lại câu hỏi sân khấu'}
              >
                <X className="w-4 h-4" />
                <span className="hidden sm:inline font-bold">{localLanguage !== 'vi' ? 'Back' : 'Quay lại'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Integrated Round Filter Tabs Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-2.5 sm:px-4 border-b border-white/10 bg-[#100526] shrink-0 sticky top-0 z-10">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
          <span className="text-[#B6A6D8] px-1.5 flex items-center gap-1">
            <Filter className="w-3 h-3" /> {localLanguage !== 'vi' ? 'Round:' : 'Vòng thi:'}
          </span>
          {isStageDisplay ? (
            <span className="px-3 py-1 text-xs font-mono font-bold rounded-[2px] bg-[#F7CAC9] text-[#190839]">
              {roundFilter === 'ALL'
                ? (localLanguage !== 'vi' ? 'All (Total)' : 'Toàn Cuộc (Tổng Hợp)')
                : roundFilter === 'R1'
                ? (localLanguage !== 'vi' ? 'Round 1: Start' : 'Vòng 1: Khởi Động')
                : roundFilter === 'R2'
                ? (localLanguage !== 'vi' ? 'Round 2: Obstacles' : 'Vòng 2: VCNV')
                : roundFilter === 'R3'
                ? (localLanguage !== 'vi' ? 'Round 3: Accel' : 'Vòng 3: Tăng Tốc')
                : (localLanguage !== 'vi' ? 'Round 4: Finish' : 'Vòng 4: Về Đích')}
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-1 bg-[#160832] border border-white/10 p-1 rounded-[2px]">
              {[
                { id: 'ALL', label: localLanguage !== 'vi' ? 'All (Total)' : 'Toàn Cuộc (Tổng Hợp)' },
                { id: 'R1', label: localLanguage !== 'vi' ? 'Round 1: Start' : 'Vòng 1: Khởi Động' },
                { id: 'R2', label: localLanguage !== 'vi' ? 'Round 2: Obstacles' : 'Vòng 2: VCNV' },
                { id: 'R3', label: localLanguage !== 'vi' ? 'Round 3: Accel' : 'Vòng 3: Tăng Tốc' },
                { id: 'R4', label: localLanguage !== 'vi' ? 'Round 4: Finish' : 'Vòng 4: Về Đích' }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    vibrateSelection();
                    setRoundFilter(tab.id as any);
                  }}
                  className={`min-h-[34px] px-2.5 py-1 rounded-[2px] text-[11px] font-mono cursor-pointer transition ${
                    roundFilter === tab.id
                      ? 'bg-[#F7CAC9] text-[#190839] font-black'
                      : 'text-[#B6A6D8] hover:text-white hover:bg-white/5'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="text-[11px] font-mono text-[#B6A6D8] px-2 flex items-center gap-3 tabular-nums">
          <span>{localLanguage !== 'vi' ? 'Total players:' : 'Tổng thí sinh:'} <strong className="text-white font-bold tabular-nums">{allRankedUsers.length}</strong></span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span>{localLanguage !== 'vi' ? 'Total submissions:' : 'Tổng lượt gửi:'} <strong className="text-emerald-400 font-bold tabular-nums">{totalSubmissions}</strong></span>
        </div>
      </div>

      {/* Integrated Content Body */}
      <div key={`${roundFilter}_${viewMode}`} className="flex-1 min-h-0 flex flex-col p-2.5 sm:p-4 overflow-y-auto">
      {/* Empty State when no response data exists yet */}
      {allRankedUsers.length === 0 ? (
        <div className="p-8 sm:p-12 text-center space-y-4 my-auto">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-[2px] bg-white/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto">
            <Trophy className="w-6 h-6 sm:w-7 sm:h-7 opacity-60" />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-white font-mono">{localLanguage !== 'vi' ? 'No response data yet' : 'Chưa có dữ liệu phản hồi nào'}</h3>
          <p className="text-xs sm:text-sm text-white/50 max-w-md mx-auto">
            {localLanguage !== 'vi'
              ? 'When audience and players submit answers on their devices, the system will automatically tally scores and honor the Top 5 highest scorers here.'
              : 'Khi khán giả và thí sinh gửi câu trả lời trên điện thoại, hệ thống sẽ tự động tổng hợp và vinh danh Top 5 người có điểm số cao nhất tại đây.'}
          </p>
        </div>
      ) : viewMode === 'PODIUM' ? (
        /* PODIUM SHOWCASE VIEW (ADAPTIVE 1, 2, OR 3+ PODIUM + 4 & 5 TILES) */
        <div className="space-y-3 sm:space-y-4 lg:space-y-5 flex-1 min-h-0 flex flex-col justify-start md:justify-center my-auto w-full">
          {top5Scorers.length === 1 && rank1 ? (
            /* Single Champion Grand Spotlight View */
            <div className="w-full max-w-5xl xl:max-w-6xl mx-auto my-auto py-1">
              <div className="border-2 border-amber-400/70 rounded-[2px] p-5 sm:p-6 lg:p-8 relative overflow-hidden flex flex-col justify-between min-h-0 bg-[#100526]">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center my-auto w-full relative z-10">
                  {/* Left Column: Contestant Identity & Champion Badges */}
                  <div className="lg:col-span-7 space-y-3 sm:space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className="w-12 h-12 lg:w-14 lg:h-14 rounded-[2px] bg-amber-400 text-[#190839] font-black font-mono text-xl lg:text-2xl flex items-center justify-center shrink-0 tabular-nums">
                          #1
                        </span>
                        <div>
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[2px] bg-amber-400/15 border border-amber-400/40 text-amber-300 uppercase tracking-widest text-xs sm:text-sm font-black">
                            <Crown className="w-3.5 h-3.5 text-amber-300" /> {localLanguage !== 'vi' ? 'CHAMPION' : 'QUÁN QUÂN'}
                          </span>
                          <span className="text-[10px] sm:text-[11px] lg:text-xs font-mono text-[#B6A6D8] uppercase tracking-widest mt-1 block font-semibold">
                            {localLanguage !== 'vi' ? 'Highest Points in Arena' : 'Điểm Cao Nhất Đấu Trường BTI 2027'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {rankChangesMap.get(rank1.uid) && (
                          <RankMovementIndicator
                            delta={rankChangesMap.get(rank1.uid)?.delta}
                            prevRank={rankChangesMap.get(rank1.uid)?.prevRank}
                          />
                        )}
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs sm:text-sm font-mono font-bold">
                          <Zap className="w-3.5 h-3.5 text-emerald-400" /> TOP 1 LIVE
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-black text-white tracking-tight font-mono leading-tight">
                          {rank1.name}
                        </h3>
                        {rankChangesMap.get(rank1.uid) && (
                          <RankMovementIndicator
                            delta={rankChangesMap.get(rank1.uid)?.delta}
                            prevRank={rankChangesMap.get(rank1.uid)?.prevRank}
                          />
                        )}
                        {trendsMap.get(rank1.uid) && (
                          <TrendIndicator
                            trendInfo={trendsMap.get(rank1.uid)}
                          />
                        )}
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs sm:text-sm font-mono text-[#B6A6D8] tabular-nums">
                        <span>MSSV: <strong className="text-amber-300 font-bold">{rank1.mssv || 'N/A'}</strong></span>
                        <span aria-hidden="true" className="text-white/25">·</span>
                        <span>UID: <strong className="text-[#F7CAC9] font-bold">{getUserDisplayUid(rank1)}</strong></span>
                        <span aria-hidden="true" className="text-white/25 hidden sm:inline">·</span>
                        <span className="text-emerald-300 text-[11px] font-bold uppercase tracking-wider hidden sm:inline">
                          {localLanguage !== 'vi' ? 'OVERALL LEADER' : 'DẪN ĐẦU BẢNG TỔNG SẮP'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Outstanding Score & Metrics */}
                  <div className="lg:col-span-5 flex flex-col justify-center items-center lg:items-end text-center lg:text-right border-t lg:border-t-0 lg:border-l border-amber-400/25 pt-4 lg:pt-0 lg:pl-6 space-y-3 lg:space-y-4">
                    <div>
                      <span className="text-[11px] sm:text-xs font-mono text-[#B6A6D8] uppercase font-bold tracking-wider block mb-0.5">
                        {localLanguage !== 'vi' ? 'Outstanding Total Score:' : 'Tổng Điểm Xuất Sắc:'}
                      </span>
                      <div className="text-5xl sm:text-6xl lg:text-7xl xl:text-8xl font-black text-amber-300 font-mono tracking-tight tabular-nums">
                        {rank1.totalScore} <span className="text-lg sm:text-xl lg:text-2xl text-amber-200/60 font-normal">pts</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 divide-x divide-white/10 rounded-[2px] border border-white/10 bg-[#160832] text-xs sm:text-sm font-mono w-full tabular-nums">
                      <div className="p-2.5 sm:p-3 text-left">
                        <span className="text-[10px] sm:text-[11px] text-[#B6A6D8] block font-bold mb-1">
                          {localLanguage !== 'vi' ? 'Accuracy' : 'Độ Chính Xác'}
                        </span>
                        <span className="text-emerald-400 font-black text-base sm:text-lg">
                          {rank1.correctAnswersCount}/{rank1.totalAnswered} ({rank1.accuracyRate}%)
                        </span>
                      </div>
                      <div className="p-2.5 sm:p-3 text-left">
                        <span className="text-[10px] sm:text-[11px] text-[#B6A6D8] block font-bold mb-1">
                          {localLanguage !== 'vi' ? 'Breakthrough Speed' : 'Tốc Độ Bứt Phá'}
                        </span>
                        <span className="text-[#FCEEEC] font-black text-base sm:text-lg">
                          {rank1.avgLatency}s
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : top5Scorers.length === 2 && rank1 && rank2 ? (
            /* 2-Contestant Balanced Spotlight */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6 max-w-5xl xl:max-w-6xl mx-auto items-stretch my-auto pt-1 w-full">
              {/* Rank 1 - Champion */}
              <div className="order-1 border-2 border-amber-400/70 rounded-[2px] p-4 sm:p-5 lg:p-6 relative overflow-hidden flex flex-col justify-between min-h-[280px] sm:min-h-[320px] lg:min-h-[360px] bg-[#100526]">
                <div>
                  <div className="flex items-center justify-between mb-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="w-10 h-10 rounded-[2px] bg-amber-400 text-[#190839] font-black font-mono text-xl flex items-center justify-center tabular-nums">
                        #1
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-amber-400/15 border border-amber-400/40 text-amber-300 uppercase tracking-widest text-xs font-black">
                        <Crown className="w-3.5 h-3.5 text-amber-300" /> {localLanguage !== 'vi' ? 'CHAMPION' : 'QUÁN QUÂN'}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-mono font-bold">
                      <Zap className="w-3 h-3 text-emerald-400" /> TOP 1 LIVE
                    </span>
                  </div>
                  <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-white tracking-tight truncate font-mono">
                    {rank1.name}
                  </h3>
                  <p className="text-xs text-[#B6A6D8] font-mono my-2 flex flex-wrap items-center gap-1.5 tabular-nums">
                    <span>MSSV: <strong className="text-amber-300 font-bold">{rank1.mssv || 'N/A'}</strong></span>
                    <span aria-hidden="true">·</span>
                    <span>UID: <strong className="text-[#F7CAC9] font-bold">{getUserDisplayUid(rank1)}</strong></span>
                  </p>
                </div>
                <div className="space-y-3 pt-3 border-t border-white/10">
                  <div className="flex items-baseline justify-between tabular-nums">
                    <span className="text-xs font-mono text-[#B6A6D8] uppercase font-bold">{localLanguage !== 'vi' ? 'Outstanding Total:' : 'Tổng Điểm Xuất Sắc:'}</span>
                    <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-amber-300 font-mono tracking-tight">
                      {rank1.totalScore} <span className="text-xs sm:text-sm text-amber-200/60 font-normal">pts</span>
                    </span>
                  </div>
                  <div className="grid grid-cols-2 divide-x divide-white/10 rounded-[2px] border border-white/10 bg-[#160832] text-xs font-mono tabular-nums">
                    <div className="p-2.5">
                      <span className="text-[10px] text-[#B6A6D8] block font-bold mb-0.5">{localLanguage !== 'vi' ? 'Accuracy' : 'Độ Chính Xác'}</span>
                      <span className="text-emerald-400 font-bold text-sm">
                        {rank1.correctAnswersCount}/{rank1.totalAnswered} ({rank1.accuracyRate}%)
                      </span>
                    </div>
                    <div className="p-2.5">
                      <span className="text-[10px] text-[#B6A6D8] block font-bold mb-0.5">{localLanguage !== 'vi' ? 'Speed' : 'Tốc Độ Bứt Phá'}</span>
                      <span className="text-[#FCEEEC] font-bold text-sm">{rank1.avgLatency}s</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Rank 2 - Runner-Up */}
              <div className="order-2 border border-slate-300/40 rounded-[2px] p-4 sm:p-5 lg:p-6 relative overflow-hidden flex flex-col justify-between min-h-[280px] sm:min-h-[320px] lg:min-h-[360px] bg-[#100526]">
                <div>
                  <div className="flex items-center justify-between mb-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="w-10 h-10 rounded-[2px] bg-slate-300 text-[#190839] font-black font-mono text-xl flex items-center justify-center tabular-nums">
                        #2
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-[#160832] border border-white/15 text-slate-200 uppercase tracking-wider text-xs font-bold">
                        <Medal className="w-3.5 h-3.5 text-slate-300" /> {localLanguage !== 'vi' ? 'Runner-Up 1' : 'Á Quân 1'}
                      </span>
                    </div>
                  </div>
                  <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-white truncate font-mono">
                    {rank2.name}
                  </h3>
                  <p className="text-xs text-[#B6A6D8] font-mono my-2 flex flex-wrap items-center gap-1.5 tabular-nums">
                    <span>MSSV: <strong className="text-slate-200 font-bold">{rank2.mssv || 'N/A'}</strong></span>
                    <span aria-hidden="true">·</span>
                    <span>UID: <strong className="text-[#F7CAC9] font-bold">{getUserDisplayUid(rank2)}</strong></span>
                  </p>
                </div>
                <div className="space-y-3 pt-3 border-t border-white/10">
                  <div className="flex items-baseline justify-between tabular-nums">
                    <span className="text-xs font-mono text-[#B6A6D8] uppercase font-bold">{localLanguage !== 'vi' ? 'Total Points:' : 'Tổng Điểm:'}</span>
                    <span className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-200 font-mono">
                      {rank2.totalScore} <span className="text-xs text-white/40 font-normal">pts</span>
                    </span>
                  </div>
                  <div className="grid grid-cols-2 divide-x divide-white/10 rounded-[2px] border border-white/10 bg-[#160832] text-xs font-mono tabular-nums">
                    <div className="p-2.5">
                      <span className="text-[10px] text-[#B6A6D8] block mb-0.5">{localLanguage !== 'vi' ? 'Correct/Total' : 'Đúng / Tham gia'}</span>
                      <span className="text-emerald-400 font-bold text-sm">
                        {rank2.correctAnswersCount}/{rank2.totalAnswered} ({rank2.accuracyRate}%)
                      </span>
                    </div>
                    <div className="p-2.5">
                      <span className="text-[10px] text-[#B6A6D8] block mb-0.5">{localLanguage !== 'vi' ? 'Avg Speed' : 'Tốc độ TB'}</span>
                      <span className="text-[#F7CAC9] font-bold text-sm">{rank2.avgLatency}s</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* 3-Column Olympic Podium (Expansive Widescreen) */
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4 lg:gap-5 items-end my-auto pt-1 w-full max-w-7xl mx-auto">
              {/* Rank 2 - Silver (Left Pedestal) */}
              {rank2 ? (
                <div className="order-2 md:order-1 border border-slate-300/40 rounded-[2px] p-4 sm:p-5 lg:p-6 relative overflow-hidden flex flex-col justify-between min-h-[250px] sm:min-h-[290px] lg:min-h-[330px] bg-[#100526]">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-9 h-9 rounded-[2px] bg-slate-300 text-[#190839] font-black font-mono text-lg flex items-center justify-center tabular-nums">
                          #2
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[#160832] border border-white/15 text-slate-200 uppercase tracking-wider text-[11px] font-bold">
                          <Medal className="w-3 h-3 text-slate-300" /> {localLanguage !== 'vi' ? 'Runner-Up 1' : 'Á Quân 1'}
                        </span>
                      </div>
                      {rankChangesMap.get(rank2.uid) && (
                        <RankMovementIndicator
                          delta={rankChangesMap.get(rank2.uid)?.delta}
                          prevRank={rankChangesMap.get(rank2.uid)?.prevRank}
                        />
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg lg:text-xl font-black text-white truncate font-mono">
                        {rank2.name}
                      </h3>
                      {rankChangesMap.get(rank2.uid) && (
                        <RankMovementIndicator
                          delta={rankChangesMap.get(rank2.uid)?.delta}
                          prevRank={rankChangesMap.get(rank2.uid)?.prevRank}
                          compact
                        />
                      )}
                      {trendsMap.get(rank2.uid) && (
                        <TrendIndicator
                          trendInfo={trendsMap.get(rank2.uid)}
                        />
                      )}
                    </div>
                    <p className="text-xs text-[#B6A6D8] font-mono my-2 flex flex-wrap items-center gap-1.5 tabular-nums">
                      <span>MSSV: <strong className="text-slate-200 font-bold">{rank2.mssv || 'N/A'}</strong></span>
                      <span aria-hidden="true">·</span>
                      <span>UID: <strong className="text-[#F7CAC9] font-bold">{getUserDisplayUid(rank2)}</strong></span>
                    </p>
                  </div>

                  {/* Score & Metrics */}
                  <div className="space-y-2.5 pt-2.5 border-t border-white/10">
                    <div className="flex items-baseline justify-between tabular-nums">
                      <span className="text-xs font-mono text-[#B6A6D8] uppercase font-bold">{localLanguage !== 'vi' ? 'Total Points:' : 'Tổng Điểm:'}</span>
                      <span className="text-2xl sm:text-3xl font-bold text-slate-200 font-mono">
                        {rank2.totalScore} <span className="text-xs text-white/40 font-normal">pts</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-2 divide-x divide-white/10 rounded-[2px] border border-white/10 bg-[#160832] text-xs font-mono tabular-nums">
                      <div className="p-2">
                        <span className="text-[10px] text-[#B6A6D8] block mb-0.5">{localLanguage !== 'vi' ? 'Correct/Total' : 'Đúng / Tham gia'}</span>
                        <span className="text-emerald-400 font-bold text-xs sm:text-sm">
                          {rank2.correctAnswersCount}/{rank2.totalAnswered} ({rank2.accuracyRate}%)
                        </span>
                      </div>
                      <div className="p-2">
                        <span className="text-[10px] text-[#B6A6D8] block mb-0.5">{localLanguage !== 'vi' ? 'Avg Speed' : 'Tốc độ TB'}</span>
                        <span className="text-[#F7CAC9] font-bold text-xs sm:text-sm">{rank2.avgLatency}s</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Rank 1 - Gold Champion (Center Highest Pedestal) */}
              {rank1 ? (
                <div className="order-1 md:order-2 border-2 border-amber-400/70 rounded-[2px] p-5 sm:p-6 lg:p-7 relative overflow-hidden flex flex-col justify-between min-h-[300px] sm:min-h-[340px] lg:min-h-[380px] md:-translate-y-2 bg-[#100526]">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-11 h-11 rounded-[2px] bg-amber-400 text-[#190839] font-black font-mono text-xl flex items-center justify-center tabular-nums">
                          #1
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-[2px] bg-amber-400/15 border border-amber-400/40 text-amber-300 uppercase tracking-widest text-xs font-black">
                          <Crown className="w-3.5 h-3.5 text-amber-300" /> {localLanguage !== 'vi' ? 'CHAMPION' : 'QUÁN QUÂN'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {rankChangesMap.get(rank1.uid) && (
                          <RankMovementIndicator
                            delta={rankChangesMap.get(rank1.uid)?.delta}
                            prevRank={rankChangesMap.get(rank1.uid)?.prevRank}
                          />
                        )}
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[11px] font-mono font-bold">
                          <Zap className="w-3 h-3 text-emerald-400" /> TOP 1 LIVE
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-white tracking-tight truncate font-mono">
                        {rank1.name}
                      </h3>
                      {rankChangesMap.get(rank1.uid) && (
                        <RankMovementIndicator
                          delta={rankChangesMap.get(rank1.uid)?.delta}
                          prevRank={rankChangesMap.get(rank1.uid)?.prevRank}
                          compact
                        />
                      )}
                      {trendsMap.get(rank1.uid) && (
                        <TrendIndicator
                          trendInfo={trendsMap.get(rank1.uid)}
                        />
                      )}
                    </div>
                    <p className="text-xs text-[#B6A6D8] font-mono my-2 flex flex-wrap items-center gap-1.5 tabular-nums">
                      <span>MSSV: <strong className="text-amber-300 font-bold">{rank1.mssv || 'N/A'}</strong></span>
                      <span aria-hidden="true">·</span>
                      <span>UID: <strong className="text-[#F7CAC9] font-bold">{getUserDisplayUid(rank1)}</strong></span>
                    </p>
                  </div>

                  {/* Score & High-Profile Metrics */}
                  <div className="space-y-2.5 pt-2.5 border-t border-white/10">
                    <div className="flex items-baseline justify-between tabular-nums">
                      <span className="text-xs font-mono text-[#B6A6D8] uppercase font-bold">{localLanguage !== 'vi' ? 'Outstanding Total:' : 'Tổng Điểm Xuất Sắc:'}</span>
                      <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-amber-300 font-mono tracking-tight">
                        {rank1.totalScore} <span className="text-xs sm:text-sm text-amber-200/60 font-normal">pts</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-2 divide-x divide-white/10 rounded-[2px] border border-white/10 bg-[#160832] text-xs font-mono tabular-nums">
                      <div className="p-2">
                        <span className="text-[10px] text-[#B6A6D8] block mb-0.5">{localLanguage !== 'vi' ? 'Accuracy' : 'Độ Chính Xác'}</span>
                        <span className="text-emerald-400 font-bold text-xs sm:text-sm">
                          {rank1.correctAnswersCount}/{rank1.totalAnswered} ({rank1.accuracyRate}%)
                        </span>
                      </div>
                      <div className="p-2">
                        <span className="text-[10px] text-[#B6A6D8] block mb-0.5">{localLanguage !== 'vi' ? 'Speed' : 'Tốc Độ Bứt Phá'}</span>
                        <span className="text-[#FCEEEC] font-bold text-xs sm:text-sm">{rank1.avgLatency}s</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Rank 3 - Bronze (Right Pedestal) */}
              {rank3 ? (
                <div className="order-3 border border-amber-600/45 rounded-[2px] p-4 sm:p-5 lg:p-6 relative overflow-hidden flex flex-col justify-between min-h-[240px] sm:min-h-[280px] lg:min-h-[310px] bg-[#100526]">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-9 h-9 rounded-[2px] bg-[#160832] text-amber-400 font-black font-mono text-lg flex items-center justify-center border border-amber-600/40 tabular-nums">
                          #3
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-amber-500/10 border border-amber-500/30 text-amber-300 uppercase tracking-wider text-[11px] font-bold">
                          <Medal className="w-3 h-3 text-amber-400" /> {localLanguage !== 'vi' ? 'Runner-Up 2' : 'Á Quân 2'}
                        </span>
                      </div>
                      {rankChangesMap.get(rank3.uid) && (
                        <RankMovementIndicator
                          delta={rankChangesMap.get(rank3.uid)?.delta}
                          prevRank={rankChangesMap.get(rank3.uid)?.prevRank}
                        />
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg lg:text-xl font-black text-white truncate font-mono">
                        {rank3.name}
                      </h3>
                      {rankChangesMap.get(rank3.uid) && (
                        <RankMovementIndicator
                          delta={rankChangesMap.get(rank3.uid)?.delta}
                          prevRank={rankChangesMap.get(rank3.uid)?.prevRank}
                          compact
                        />
                      )}
                      {trendsMap.get(rank3.uid) && (
                        <TrendIndicator
                          trendInfo={trendsMap.get(rank3.uid)}
                        />
                      )}
                    </div>
                    <p className="text-xs text-[#B6A6D8] font-mono my-2 flex flex-wrap items-center gap-1.5 tabular-nums">
                      <span>MSSV: <strong className="text-amber-300 font-bold">{rank3.mssv || 'N/A'}</strong></span>
                      <span aria-hidden="true">·</span>
                      <span>UID: <strong className="text-[#F7CAC9] font-bold">{getUserDisplayUid(rank3)}</strong></span>
                    </p>
                  </div>

                  {/* Score & Metrics */}
                  <div className="space-y-2.5 pt-2.5 border-t border-white/10">
                    <div className="flex items-baseline justify-between tabular-nums">
                      <span className="text-xs font-mono text-[#B6A6D8] uppercase font-bold">{localLanguage !== 'vi' ? 'Total Points:' : 'Tổng Điểm:'}</span>
                      <span className="text-2xl sm:text-3xl font-bold text-amber-400 font-mono">
                        {rank3.totalScore} <span className="text-xs text-white/40 font-normal">pts</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-2 divide-x divide-white/10 rounded-[2px] border border-white/10 bg-[#160832] text-xs font-mono tabular-nums">
                      <div className="p-2">
                        <span className="text-[10px] text-[#B6A6D8] block mb-0.5">{localLanguage !== 'vi' ? 'Correct/Total' : 'Đúng / Tham gia'}</span>
                        <span className="text-emerald-400 font-bold text-xs sm:text-sm">
                          {rank3.correctAnswersCount}/{rank3.totalAnswered} ({rank3.accuracyRate}%)
                        </span>
                      </div>
                      <div className="p-2">
                        <span className="text-[10px] text-[#B6A6D8] block mb-0.5">{localLanguage !== 'vi' ? 'Avg Speed' : 'Tốc độ TB'}</span>
                        <span className="text-[#F7CAC9] font-bold text-xs sm:text-sm">{rank3.avgLatency}s</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {/* Rank 4 & Rank 5 Bento Cards */}
          {(rank4 || rank5) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3 max-w-5xl mx-auto w-full pt-0.5">
              {/* Rank 4 */}
              {rank4 && (
                <div className="px-3.5 py-2.5 bg-[#100526] border border-white/10 rounded-[2px] flex items-center justify-between transition hover:border-white/25">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-[2px] bg-[#160832] border border-[#E39A96]/40 text-[#F7CAC9] font-mono font-black text-xs flex items-center justify-center shrink-0 tabular-nums">
                      #4
                    </span>
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-xs sm:text-sm font-bold text-white font-mono leading-tight">{rank4.name}</h4>
                        {rankChangesMap.get(rank4.uid) && (
                          <RankMovementIndicator
                            delta={rankChangesMap.get(rank4.uid)?.delta}
                            prevRank={rankChangesMap.get(rank4.uid)?.prevRank}
                            compact
                          />
                        )}
                        {trendsMap.get(rank4.uid) && (
                          <TrendIndicator
                            trendInfo={trendsMap.get(rank4.uid)}
                          />
                        )}
                      </div>
                      <p className="text-[10px] sm:text-[11px] font-mono text-[#B6A6D8] tabular-nums">MSSV: {rank4.mssv || 'N/A'} · UID: <span className="text-[#F7CAC9] font-bold">{getUserDisplayUid(rank4)}</span></p>
                    </div>
                  </div>

                  <div className="text-right font-mono shrink-0 pl-2 tabular-nums">
                    <span className="text-base sm:text-lg font-bold text-[#FCEEEC] block leading-tight">{rank4.totalScore} pts</span>
                    <span className="text-[10px] text-[#F7CAC9]">
                      {rank4.correctAnswersCount}/{rank4.totalAnswered} ({rank4.accuracyRate}%) · {rank4.avgLatency}s
                    </span>
                  </div>
                </div>
              )}

              {/* Rank 5 */}
              {rank5 && (
                <div className="px-3.5 py-2.5 bg-[#100526] border border-white/10 rounded-[2px] flex items-center justify-between transition hover:border-white/25">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-[2px] bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 font-mono font-black text-xs flex items-center justify-center shrink-0 tabular-nums">
                      #5
                    </span>
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-xs sm:text-sm font-bold text-white font-mono leading-tight">{rank5.name}</h4>
                        {rankChangesMap.get(rank5.uid) && (
                          <RankMovementIndicator
                            delta={rankChangesMap.get(rank5.uid)?.delta}
                            prevRank={rankChangesMap.get(rank5.uid)?.prevRank}
                            compact
                          />
                        )}
                        {trendsMap.get(rank5.uid) && (
                          <TrendIndicator
                            trendInfo={trendsMap.get(rank5.uid)}
                          />
                        )}
                      </div>
                      <p className="text-[10px] sm:text-[11px] font-mono text-[#B6A6D8] tabular-nums">MSSV: {rank5.mssv || 'N/A'} · UID: <span className="text-[#F7CAC9] font-bold">{getUserDisplayUid(rank5)}</span></p>
                    </div>
                  </div>

                  <div className="text-right font-mono shrink-0 pl-2 tabular-nums">
                    <span className="text-base sm:text-lg font-bold text-emerald-400 block leading-tight">{rank5.totalScore} pts</span>
                    <span className="text-[10px] text-emerald-400">
                      {rank5.correctAnswersCount}/{rank5.totalAnswered} ({rank5.accuracyRate}%) · {rank5.avgLatency}s
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* FULL DETAILED TABLE LIST VIEW WITH AUTO-SCROLL */
        <div className="rounded-[2px] overflow-hidden border border-white/10 flex-1 min-h-0 flex flex-col justify-between bg-[#100526]">
          {/* Auto-scroll status & control toolbar */}
          <div className="bg-[#160832] border-b border-white/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono shrink-0">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={toggleListAutoScroll}
                className={`min-h-[36px] px-3 py-1 rounded-[2px] font-bold transition flex items-center gap-1.5 border cursor-pointer ${
                  isListAutoScrolling
                    ? 'bg-emerald-500 text-[#0D0420] border-emerald-400'
                    : 'bg-[#100526] border-white/15 text-[#B6A6D8] hover:text-white'
                }`}
              >
                {isListAutoScrolling ? (
                  <>
                    <Pause className="w-3 h-3 fill-current" />
                    <span>{localLanguage !== 'vi' ? 'Auto scroll: ON' : 'Tự động cuộn: BẬT'}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 fill-current" />
                    <span>{localLanguage !== 'vi' ? 'Auto scroll: OFF' : 'Tự động cuộn: TẮT'}</span>
                  </>
                )}
              </button>

              {isListAutoScrolling && (
                <div className="flex items-center bg-[#100526] border border-white/10 rounded-[2px] p-0.5 text-[11px]">
                  <span className="text-[#B6A6D8] px-1.5 flex items-center gap-1">
                    <Gauge className="w-2.5 h-2.5 text-[#F7CAC9]" /> {localLanguage !== 'vi' ? 'Speed:' : 'Tốc độ:'}
                  </span>
                  {(['slow', 'normal', 'fast'] as AutoScrollSpeed[]).map(spd => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setListScrollSpeed(spd)}
                      className={`min-h-[30px] px-2 py-0.5 rounded-[2px] font-bold transition uppercase cursor-pointer ${
                        listScrollSpeed === spd
                          ? 'bg-[#F7CAC9] text-[#190839]'
                          : 'text-[#B6A6D8] hover:text-white'
                      }`}
                    >
                      {spd === 'slow' ? (localLanguage !== 'vi' ? 'Slow' : 'Chậm') : spd === 'normal' ? (localLanguage !== 'vi' ? 'Normal' : 'Vừa') : (localLanguage !== 'vi' ? 'Fast' : 'Nhanh')}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={resetListScrollToTop}
                className="min-h-[36px] px-2.5 py-1 rounded-[2px] bg-[#100526] border border-white/15 text-[#B6A6D8] hover:text-white transition flex items-center gap-1 cursor-pointer"
                title={localLanguage !== 'vi' ? 'Back to top' : 'Về đầu danh sách'}
              >
                <RotateCcw className="w-3 h-3" /> {localLanguage !== 'vi' ? 'Top' : 'Về đầu'}
              </button>
            </div>

            <div className="text-[11px] text-[#B6A6D8] flex items-center gap-2 tabular-nums">
              {isListAutoScrolling && (
                <span>
                  {isListScrollPaused ? (
                    <span className="text-amber-300">{localLanguage !== 'vi' ? 'Paused (Hover)' : 'Tạm dừng (Rê chuột/Tác vụ)'}</span>
                  ) : isListScrollOverflowing ? (
                    <span className="text-emerald-400">{localLanguage !== 'vi' ? `Cycling through ${allRankedUsers.length} players` : `Đang tuần hoàn qua ${allRankedUsers.length} thí sinh`}</span>
                  ) : (
                    <span>{localLanguage !== 'vi' ? 'Show all' : 'Hiển thị đầy đủ'}</span>
                  )}
                </span>
              )}
            </div>
          </div>

          {/* Progress bar */}
          {isListAutoScrolling && isListScrollOverflowing && (
            <div className="h-0.5 bg-[#160832] w-full overflow-hidden shrink-0">
              <div
                className="h-full bg-[#F7CAC9] transition-all duration-200"
                style={{ width: `${listScrollProgress}%` }}
              />
            </div>
          )}

          <div
            ref={listContainerRef}
            className="overflow-x-auto flex-1 min-h-0 overflow-y-auto scroll-smooth custom-scrollbar"
          >
            {/* Mobile Card List (< md) — Zero Horizontal Table Overflow */}
            <div className="md:hidden p-2.5 space-y-2">
              {allRankedUsers.map((u, idx) => {
                const isTop1 = idx === 0;
                const isTop2 = idx === 1;
                const isTop3 = idx === 2;
                const isTop5 = idx < 5;
                return (
                  <div
                    key={u.uid || u.mssv || idx}
                    className={`p-3 rounded-[2px] border flex items-center justify-between gap-2.5 ${
                      isTop1
                        ? 'bg-amber-400/10 border-amber-400/50'
                        : isTop2
                        ? 'bg-slate-400/10 border-slate-400/35'
                        : isTop3
                        ? 'bg-amber-700/10 border-amber-600/35'
                        : 'bg-[#160832] border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-[2px] font-mono font-black text-xs tabular-nums shrink-0 ${
                          isTop1
                            ? 'bg-amber-400 text-[#0D0420]'
                            : isTop2
                            ? 'bg-slate-300 text-[#0D0420]'
                            : isTop3
                            ? 'bg-amber-700 text-white'
                            : isTop5
                            ? 'bg-[#F7CAC9]/20 text-[#F7CAC9] border border-[#E39A96]/30'
                            : 'bg-[#100526] text-[#B6A6D8]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {isTop1 && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                          <span className="text-xs font-bold text-white truncate max-w-[160px]">{u.name}</span>
                          {rankChangesMap.get(u.uid) && (
                            <RankMovementIndicator
                              delta={rankChangesMap.get(u.uid)?.delta}
                              prevRank={rankChangesMap.get(u.uid)?.prevRank}
                              compact
                            />
                          )}
                        </div>
                        <div className="text-[10px] font-mono text-[#B6A6D8] tabular-nums truncate">
                          {u.mssv || getUserDisplayUid(u)} · <span className="text-emerald-400 font-semibold">{u.correctAnswersCount}/{u.totalAnswered} ({u.accuracyRate}%)</span> · <span className="text-[#FCEEEC]">{u.avgLatency}s</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <span className={`text-sm font-black ${isTop1 ? 'text-amber-300' : 'text-white'}`}>
                        {u.totalScore}
                      </span>
                      <span className="text-[10px] text-white/40 ml-0.5">pts</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop & Tablet Full Table (>= md) */}
            <div className="hidden md:block">
              <table className="w-full text-left font-mono text-xs">
                <thead className="bg-[#160832] sticky top-0 z-20 border-b border-white/10 text-[#B6A6D8] uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="p-3 text-center">{localLanguage !== 'vi' ? 'Rank' : 'Hạng'}</th>
                    <th className="p-3">{localLanguage !== 'vi' ? 'Player' : 'Thí Sinh / Khán Giả'}</th>
                    <th className="p-3">MSSV</th>
                    <th className="p-3">{localLanguage !== 'vi' ? 'UID' : 'Mã Định Danh (UID)'}</th>
                    <th className="p-3 text-center">{localLanguage !== 'vi' ? 'Correct/Total' : 'Đúng / Tham Gia'}</th>
                    <th className="p-3 text-center">{localLanguage !== 'vi' ? 'Accuracy' : 'Độ Chính Xác'}</th>
                    <th className="p-3 text-center">{localLanguage !== 'vi' ? 'Avg Speed' : 'Tốc Độ TB'}</th>
                    <th className="p-3 text-right">{localLanguage !== 'vi' ? 'Total' : 'Tổng Điểm'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  <AnimatePresence initial={false}>
                    {allRankedUsers.map((user, idx) => {
                      const isTop1 = idx === 0;
                      const isTop2 = idx === 1;
                      const isTop3 = idx === 2;
                      const isTop5 = idx < 5;

                      return (
                        <motion.tr
                          key={user.uid || user.mssv || idx}
                          layout
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.96 }}
                          transition={{
                            layout: { type: 'spring', damping: 25, stiffness: 350 },
                            opacity: { duration: 0.2 }
                          }}
                          className={`transition-colors ${
                            isTop1
                              ? 'bg-amber-400/10 hover:bg-amber-400/15 font-bold'
                              : isTop2
                              ? 'bg-slate-400/5 hover:bg-slate-400/10'
                              : isTop3
                              ? 'bg-amber-700/5 hover:bg-amber-700/10'
                              : 'hover:bg-white/5'
                          }`}
                        >
                          <td className="p-3 text-center">
                            <span
                              className={`inline-flex items-center justify-center w-6 h-6 rounded-[2px] font-black text-xs tabular-nums ${
                                isTop1
                                  ? 'bg-amber-400 text-[#0D0420]'
                                  : isTop2
                                  ? 'bg-slate-300 text-[#0D0420]'
                                  : isTop3
                                  ? 'bg-amber-700 text-white'
                                  : isTop5
                                  ? 'bg-[#F7CAC9]/20 text-[#F7CAC9] border border-[#E39A96]/30'
                                  : 'text-[#B6A6D8]'
                              }`}
                            >
                              {idx + 1}
                            </span>
                          </td>
                          <td className="p-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {isTop1 && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                              <span className={`text-xs sm:text-sm ${isTop5 ? 'text-white font-bold' : 'text-white/85'}`}>
                                {user.name}
                              </span>
                              {rankChangesMap.get(user.uid) && (
                                <RankMovementIndicator
                                  delta={rankChangesMap.get(user.uid)?.delta}
                                  prevRank={rankChangesMap.get(user.uid)?.prevRank}
                                  compact
                                />
                              )}
                              {trendsMap.get(user.uid) && (
                                <TrendIndicator
                                  trendInfo={trendsMap.get(user.uid)}
                                />
                              )}
                            </div>
                          </td>
                          <td className="p-3 text-[#B6A6D8] tabular-nums">{user.mssv}</td>
                          <td className="p-3">
                            <span className="text-[#F7CAC9] font-mono text-xs bg-[#160832] border border-white/10 px-2 py-0.5 rounded-[2px] tabular-nums">
                              {getUserDisplayUid(user)}
                            </span>
                          </td>
                          <td className="p-3 text-center tabular-nums">
                            <span className="text-emerald-400 font-bold">
                              {user.correctAnswersCount}
                            </span>
                            <span className="text-white/40"> / {user.totalAnswered}</span>
                          </td>
                          <td className="p-3 text-center tabular-nums">
                            <span className={user.accuracyRate >= 80 ? 'text-emerald-400 font-bold' : 'text-[#B6A6D8]'}>
                              {user.accuracyRate}%
                            </span>
                          </td>
                          <td className="p-3 text-center text-[#FCEEEC] font-bold tabular-nums">{user.avgLatency}s</td>
                          <td className="p-3 text-right tabular-nums">
                            <span className={`text-sm sm:text-base font-black ${isTop1 ? 'text-amber-300' : 'text-white'}`}>
                              {user.totalScore} <span className="text-xs text-white/40 font-normal">pts</span>
                            </span>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* Integrated Footer Stage Note */}
      <div className="flex flex-wrap items-center justify-between text-[10px] sm:text-[11px] font-mono text-[#B6A6D8] px-4 py-2 border-t border-white/10 bg-[#100526] shrink-0">
        <span>{localLanguage !== 'vi' ? 'BTI 2027 STANDARD LEADERBOARD' : 'BẢNG ĐIỂM TỔNG HỢP THEO TIÊU CHUẨN BTI 2027'}</span>
        <span>{localLanguage !== 'vi' ? 'RANKING CRITERIA: TOTAL POINTS ➔ CORRECT ANSWERS ➔ SPEED' : 'TIÊU CHÍ XẾP HẠNG: TỔNG ĐIỂM ➔ SỐ CÂU ĐÚNG ➔ TỐC ĐỘ GỬI ĐÁP ÁN'}</span>
      </div>
    </div>
  );
});
