import React, { useMemo, useState, useEffect, useRef } from 'react';
import { GameState, LeaderboardSummaryDoc, SurvivalStats, UserInfo, UserResponse } from '../types';
import { Trophy, Zap, Shield, Target, Flame, Star, ChevronDown, Contrast, Sun, SunMedium, History, Sparkles, Info, Focus } from 'lucide-react';
import { t } from '../utils/i18n';
import { workerComputeService, type AudienceStatsWorkerResult } from '../services/workerComputeService';
import { vibrateTap } from '../utils/hapticUtils';
import { soundFx } from '../services/audioEffects';
import { BatteryIndicator } from './BatteryIndicator';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { getBatterySaverMode, setBatterySaverMode, useBatterySaver } from '../utils/batterySaverUtils';
import { useLanguage } from '../hooks/useLanguage';
import { getSecureRandomInt } from '../utils/cryptoUtils';

const BatterySaverModal = lazyWithRetry(
  () => import('./BatterySaverModal').then(m => ({ default: m.BatterySaverModal })),
  'BatterySaverModal'
);

interface ScoreDisplayProps {
  user: UserInfo | null;
  allResponses: Record<string, Record<string, UserResponse>>;
  gameState: GameState;
  leaderboardSummary?: LeaderboardSummaryDoc | null;
  className?: string;
  isHighContrast?: boolean;
  onToggleHighContrast?: () => void;
  isStageFocus?: boolean;
  onToggleStageFocus?: () => void;
  isWakeLockLocked?: boolean;
  isWakeLockSupported?: boolean;
  onToggleWakeLock?: () => void;
  onOpenLogModal?: () => void;
  onOpenPostMatchModal?: () => void;
  onOpenRulesModal?: () => void;
}

const getRoundDetails = (lang: 'vi' | 'en') => [
  {
    key: 'round1' as const,
    name: t("view_score_start", lang),
    shortName: 'R1',
    description: t("view_score_start_desc", lang),
    icon: Zap,
    colorClass: 'bg-[#190839] text-[#F5EFF9] border-[#F7CAC9]/40'
  },
  {
    key: 'round2' as const,
    name: lang !== 'vi' ? 'Obstacle' : 'VCNV',
    shortName: 'R2',
    description: t("view_score_obs_desc", lang),
    icon: Shield,
    colorClass: 'bg-[#190839] text-[#92A8D1] border-white/15'
  },
  {
    key: 'round3' as const,
    name: t("view_score_accel", lang),
    shortName: 'R3',
    description: t("view_score_accel_desc", lang),
    icon: Flame,
    colorClass: 'bg-[#190839] text-emerald-300 border-emerald-500/30'
  },
  {
    key: 'round4' as const,
    name: t("view_score_finish", lang),
    shortName: 'R4',
    description: t("view_score_finish_desc", lang),
    icon: Target,
    colorClass: 'bg-[#190839] text-sky-300 border-sky-500/35'
  }
];

export const ScoreDisplay: React.FC<ScoreDisplayProps> = React.memo(({
  user,
  allResponses,
  gameState,
  leaderboardSummary = null,
  className = '',
  isHighContrast = false,
  onToggleHighContrast,
  isStageFocus = false,
  onToggleStageFocus,
  isWakeLockLocked = false,
  isWakeLockSupported = true,
  onToggleWakeLock,
  onOpenLogModal,
  onOpenPostMatchModal,
  onOpenRulesModal
}) => {
  const { localLanguage } = useLanguage();
  const ROUND_DETAILS = useMemo(
    () => getRoundDetails(localLanguage === 'en' ? 'en' : 'vi'),
    [localLanguage]
  );

  const [isExpanded, setIsExpanded] = useState(false);
  const { isBatterySaver } = useBatterySaver();
  const [isBatteryModalOpen, setIsBatteryModalOpen] = useState(false);
  
  const prevScoreRef = useRef(0);
  const [displayScore, setDisplayScore] = useState(0);
  const [popups, setPopups] = useState<{ id: number, diff: number }[]>([]);

  const [workerStats, setWorkerStats] = useState<AudienceStatsWorkerResult | null>(null);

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
      setWorkerStats(null);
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
          setWorkerStats(result);
        }
      })
      .catch(err => {
        console.warn('ScoreDisplay worker stats error:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [allResponses, user?.uid, user?.mssv, scoringGameState]);

  const matchedSummaryEntry = useMemo(() => {
    if (!leaderboardSummary?.entries?.length || !user) return null;
    return (
      leaderboardSummary.entries.find(
        e =>
          (user.uid && e.uid === user.uid) ||
          (user.mssv && e.mssv && e.mssv.toLowerCase() === user.mssv.toLowerCase())
      ) || null
    );
  }, [leaderboardSummary, user?.uid, user?.mssv]);

  const stats = useMemo(() => {
    if (!workerStats && !matchedSummaryEntry) return null;

    const base: AudienceStatsWorkerResult = workerStats || {
      totalScore: 0,
      rank: 1,
      totalPlayers: 0,
      accuracyRate: 0,
      correctCount: 0,
      totalAnswered: 0,
      avgLatency: 0,
      history: [],
      scoreBreakdown: { round1: 0, round2: 0, round3: 0, round4: 0 },
      survivalStats: {
        survivorsCount: 0,
        totalContestants: 0,
        isUserAlive: true,
        survivalRate: 100
      }
    };

    if (!leaderboardSummary) return base;

    const shouldUseSummaryScores = Boolean(
      matchedSummaryEntry &&
        (base.totalAnswered === 0 || matchedSummaryEntry.totalScore > base.totalScore)
    );

    const nextTotalPlayers = Math.max(base.totalPlayers || 0, leaderboardSummary.totalPlayers || 0);
    const nextRank = matchedSummaryEntry ? matchedSummaryEntry.rank : base.rank;

    return {
      ...base,
      totalScore: shouldUseSummaryScores && matchedSummaryEntry ? matchedSummaryEntry.totalScore : base.totalScore,
      accuracyRate: shouldUseSummaryScores && matchedSummaryEntry ? matchedSummaryEntry.accuracyRate : base.accuracyRate,
      correctCount: shouldUseSummaryScores && matchedSummaryEntry ? matchedSummaryEntry.correctAnswersCount : base.correctCount,
      totalAnswered: shouldUseSummaryScores && matchedSummaryEntry ? matchedSummaryEntry.totalAnswered : base.totalAnswered,
      avgLatency: shouldUseSummaryScores && matchedSummaryEntry ? matchedSummaryEntry.avgLatency : base.avgLatency,
      scoreBreakdown:
        shouldUseSummaryScores && matchedSummaryEntry?.roundScores
          ? matchedSummaryEntry.roundScores
          : base.scoreBreakdown,
      rank: nextRank,
      totalPlayers: nextTotalPlayers
    };
  }, [workerStats, leaderboardSummary, matchedSummaryEntry]);

  const survivalStats: SurvivalStats = useMemo(() => {
    const base: SurvivalStats = workerStats?.survivalStats || {
      survivorsCount: 0,
      totalContestants: 0,
      isUserAlive: true,
      survivalRate: 100
    };
    if (
      leaderboardSummary &&
      ((leaderboardSummary.totalContestants ?? 0) > base.totalContestants ||
        leaderboardSummary.totalPlayers > base.totalContestants)
    ) {
      return {
        survivorsCount: leaderboardSummary.survivorsCount ?? base.survivorsCount,
        totalContestants: leaderboardSummary.totalContestants || leaderboardSummary.totalPlayers,
        isUserAlive: matchedSummaryEntry?.isAlive ?? base.isUserAlive,
        survivalRate: leaderboardSummary.survivalRate ?? base.survivalRate
      };
    }
    return base;
  }, [workerStats?.survivalStats, leaderboardSummary, matchedSummaryEntry]);

  useEffect(() => {
    if (stats && stats.totalScore !== prevScoreRef.current) {
      const endScore = stats.totalScore;
      
      if (endScore > prevScoreRef.current && prevScoreRef.current > 0) {
         const diff = endScore - prevScoreRef.current;
         const id = Date.now() + getSecureRandomInt(1, 1000000);
         setPopups(prev => [...prev, { id, diff }]);
         setTimeout(() => {
            setPopups(prev => prev.filter(p => p.id !== id));
         }, 1500);
      }
      
      const start = prevScoreRef.current;
      const end = endScore;
      const duration = 1000;
      const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const raf = typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame : null;
      
      if (!raf) {
        setDisplayScore(end);
      } else {
        const updateCounter = (currentTime: number) => {
          const elapsed = currentTime - startTime;
          if (elapsed < duration) {
             const progress = elapsed / duration;
             const easeOut = 1 - Math.pow(1 - progress, 3);
             setDisplayScore(Math.round(start + (end - start) * easeOut));
             raf(updateCounter);
          } else {
             setDisplayScore(end);
          }
        };
        raf(updateCounter);
      }
      
      prevScoreRef.current = endScore;
    }
  }, [stats?.totalScore]);

  if (!stats) return null;

  const isEn = localLanguage !== 'vi';

  return (
    <div id="bti-score-display" className={`fluent-box ${isStageFocus ? 'bg-black border-b border-white/25' : 'bg-[#0D0420]/95 sm:bg-[#160832]/95 border-b border-white/15'} text-[#F5EFF9] sticky top-0 z-30 overflow-visible scrollbar-none ${className}`}>
      <div className={`max-w-7xl 2xl:max-w-[104rem] mx-auto px-2.5 sm:px-6 ${isStageFocus ? 'py-0.5 sm:py-1' : 'py-1 sm:py-1.5'}`}>
        <div className="flex items-center justify-between gap-2 select-none">
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              vibrateTap();
              setIsExpanded(!isExpanded);
            }}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? (isEn ? 'Collapse score details' : 'Thu gọn chi tiết điểm số') : (isEn ? 'Expand score details' : 'Mở rộng chi tiết điểm số')}
            className="relative group flex items-center gap-2 sm:gap-3 text-left cursor-pointer active:opacity-80 rounded-[2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9]"
          >
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-[2px] bg-[#190839] border border-[#F7CAC9]/40 text-[#F7CAC9] flex items-center justify-center font-bold shrink-0">
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-widest text-white/60 font-bold block leading-tight">{t("view_score_total", localLanguage)}</span>
              <div className="flex items-baseline gap-1.5 relative">
                <span className="text-base sm:text-2xl font-black font-mono tabular-nums text-[#F5EFF9] tracking-tight leading-none relative">
                  {displayScore.toLocaleString('vi-VN')}
                  {popups.map(p => (
                    <span 
                      key={p.id} 
                      className="absolute left-full ml-2 bottom-full text-base sm:text-xl font-black font-mono tabular-nums text-[#F7CAC9] animate-float-fade pointer-events-none drop-shadow-lg z-50 whitespace-nowrap"
                    >
                      +{p.diff}
                    </span>
                  ))}
                </span>
                <span className="text-[10px] font-mono font-bold text-[#F7CAC9] uppercase">{t("score_score", localLanguage)}</span>
              </div>
            </div>

            {/* Hover Tooltip / Popover (Desktop) */}
            <div className="hidden sm:block absolute top-full left-0 mt-3 w-52 fluent-box-nested border border-white/10 rounded-[2px] shadow-2xl p-3 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 pointer-events-none origin-top">
              <div className="space-y-1.5">
                <div className="text-[9px] text-slate-400 font-mono uppercase tracking-wider border-b border-white/10 pb-1.5 mb-2">{t("view_score_per_round", localLanguage)}</div>
                {ROUND_DETAILS.map(round => {
                  const Icon = round.icon;
                  return (
                    <div key={round.key} className="flex items-center justify-between text-xs font-mono">
                      <div className="flex items-center gap-1.5 text-white/70">
                        <Icon className="w-3 h-3 opacity-70" />
                        <span>{round.shortName}</span>
                      </div>
                      <span className="text-white font-bold tabular-nums">+{stats.scoreBreakdown[round.key] || 0}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {onToggleStageFocus && (
              <button
                type="button"
                id="btn-audience-stage-focus-toggle"
                onClick={(e) => {
                  e.stopPropagation();
                  soundFx.playClick();
                  vibrateTap();
                  onToggleStageFocus();
                }}
                aria-pressed={isStageFocus}
                aria-label={isEn ? 'Toggle Stage-Focus high-contrast broadcast mode (V)' : 'Bật/Tắt chế độ Stage-Focus tương phản cao (V)'}
                title={isEn ? 'Broadcast Stage-Focus Mode (V)' : 'Chế độ Stage-Focus Studio (Phím V)'}
                className={`flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] sm:min-h-[34px] px-2 sm:px-2.5 py-1 rounded-[2px] border text-xs font-mono font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  isStageFocus
                    ? 'bg-[#F7CAC9] text-[#0D0420] border-white font-black'
                    : 'bg-white/[0.04] hover:bg-white/15 text-[#FCEEEC] border-white/15'
                }`}
              >
                <Focus className={`w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0 ${isStageFocus ? 'text-[#0D0420]' : 'text-[#F7CAC9]'}`} />
                <span className="hidden sm:inline text-[11px]">Stage-Focus</span>
              </button>
            )}

            {/* Desktop Secondary Quick Controls (tucked cleanly into expanded drawer on < sm to keep sticky cap slim) */}
            {onOpenRulesModal && !isStageFocus && (
              <button
                type="button"
                id="btn-audience-game-rules-info"
                onClick={(e) => {
                  e.stopPropagation();
                  soundFx.playClick();
                  vibrateTap();
                  onOpenRulesModal();
                }}
                aria-label={isEn ? 'Game Rules Guide' : 'Xem Cẩm Nang Luật Chơi'}
                title={isEn ? 'BTI 2027 Game Rules' : 'Cẩm Nang Luật Chơi BTI 2027'}
                className="hidden sm:flex items-center justify-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-[2px] border text-xs font-mono font-bold transition cursor-pointer bg-white/[0.04] hover:bg-white/15 text-[#F7CAC9] border-[#F7CAC9]/30 whitespace-nowrap shrink-0"
              >
                <Info className="w-3.5 h-3.5 text-[#F7CAC9] shrink-0" />
                <span className="text-[11px]">{isEn ? 'Rules' : 'Luật Chơi'}</span>
              </button>
            )}

            {isWakeLockSupported !== false && onToggleWakeLock && (
              <button
                type="button"
                id="btn-audience-wake-lock-toggle"
                onClick={() => {
                  soundFx.playClick();
                  vibrateTap();
                  onToggleWakeLock();
                }}
                aria-label={isWakeLockLocked ? t("view_score_wake_on", localLanguage) : t("view_score_wake_off", localLanguage)}
                className={`hidden sm:flex items-center justify-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-[2px] border text-xs font-mono font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  isWakeLockLocked
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/45'
                    : 'bg-white/[0.04] hover:bg-white/15 text-slate-300 border-white/10'
                }`}
                title={isWakeLockLocked ? t("view_score_wake_on", localLanguage) : t("view_score_wake_off", localLanguage)}
              >
                {isWakeLockLocked ? (
                  <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                ) : (
                  <SunMedium className="w-3.5 h-3.5 text-slate-400 shrink-0 opacity-70" />
                )}
                <span className="text-[11px]">
                  {isWakeLockLocked ? t("view_score_always_on", localLanguage) : t("view_score_auto_off", localLanguage)}
                </span>
              </button>
            )}

            {onToggleHighContrast && (
              <div className="hidden sm:inline-flex items-center rounded-[2px] border border-white/15 overflow-hidden">
                <button
                  type="button"
                  id="btn-audience-high-contrast-toggle"
                  aria-label={isEn ? 'High contrast / battery saver mode' : 'Chế độ tương phản cao / tiết kiệm pin'}
                  onClick={() => {
                    soundFx.playClick();
                    vibrateTap();
                    if (onToggleHighContrast) {
                      onToggleHighContrast();
                    } else {
                      setBatterySaverMode(!getBatterySaverMode());
                    }
                  }}
                  className={`flex items-center justify-center gap-1.5 min-h-[34px] px-2.5 py-1 text-xs font-mono font-bold transition cursor-pointer whitespace-nowrap ${
                    isHighContrast || isBatterySaver
                      ? 'bg-amber-400 text-black font-extrabold'
                      : 'bg-white/[0.04] hover:bg-white/15 text-white/80 hover:text-white'
                  }`}
                  title={isHighContrast || isBatterySaver ? t("view_score_dark_on", localLanguage) : t("view_score_dark_off", localLanguage)}
                >
                  <Contrast className={`w-3.5 h-3.5 ${isHighContrast || isBatterySaver ? 'text-black' : 'text-amber-300'}`} />
                  <Zap className={`w-3 h-3 ${isHighContrast || isBatterySaver ? 'text-black fill-current' : 'text-emerald-400'}`} />
                  <span className="text-[11px]">{t("view_score_dark", localLanguage)}</span>
                </button>
                <button
                  type="button"
                  id="btn-audience-battery-settings"
                  aria-label={isEn ? 'Battery saver settings' : 'Cài đặt tiết kiệm pin'}
                  onClick={() => {
                    soundFx.playClick();
                    vibrateTap();
                    setIsBatteryModalOpen(true);
                  }}
                  className={`min-w-[34px] min-h-[34px] px-2 py-1 text-xs transition border-l flex items-center justify-center cursor-pointer ${
                    isHighContrast || isBatterySaver
                      ? 'bg-amber-400 hover:bg-amber-300 text-black border-black/20'
                      : 'bg-white/[0.04] hover:bg-white/15 text-white/65 hover:text-white border-white/10'
                  }`}
                  title={isEn ? 'Battery Saver Settings' : 'Cài đặt tiết kiệm pin'}
                >
                  <Sparkles className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* Battle Royale Survival Status (Clean unboxed metadata) */}
            {survivalStats.totalContestants > 0 && (
              <div 
                className="hidden sm:flex items-center gap-1.5 px-2 py-1 text-purple-200 text-xs font-mono font-bold whitespace-nowrap"
                title={isEn ? `Survival arena: ${survivalStats.survivorsCount}/${survivalStats.totalContestants} undefeated (${survivalStats.survivalRate}%)` : `Đấu trường sinh tử: ${survivalStats.survivorsCount}/${survivalStats.totalContestants} bất bại (${survivalStats.survivalRate}%)`}
              >
                <Shield className={`w-3.5 h-3.5 ${survivalStats.isUserAlive ? 'text-emerald-400' : 'text-slate-400'}`} />
                <span className="text-[11px] uppercase tracking-wider">
                  {survivalStats.isUserAlive ? (isEn ? 'Alive' : 'Bất Bại') : (isEn ? 'Out' : 'Đã Hạ')} (<strong className="tabular-nums font-mono text-white">{survivalStats.survivorsCount}</strong>)
                </span>
              </div>
            )}

            <div className="hidden lg:flex items-center gap-1.5 px-2 py-1 text-purple-200 text-xs font-mono font-bold whitespace-nowrap">
              <Star className="w-3.5 h-3.5 text-purple-400 fill-purple-400/50" />
              <span>{t("score_rank", localLanguage).toUpperCase()} <strong className="text-white tabular-nums font-mono">#{stats.rank}</strong></span>
            </div>

            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                vibrateTap();
                setIsExpanded(!isExpanded);
              }}
              aria-expanded={isExpanded}
              aria-label={isExpanded ? (isEn ? 'Collapse scoreboard' : 'Thu gọn bảng điểm') : (isEn ? 'Expand scoreboard' : 'Mở rộng bảng điểm')}
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] p-2 rounded-[2px] bg-white/[0.04] border border-white/10 hover:bg-white/15 transition flex items-center justify-center cursor-pointer"
            >
              <ChevronDown className={`w-4 h-4 text-slate-300 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>

        {/* Collapsible Breakdown + Mobile Quick Controls */}
        {isExpanded && (
          <div className="mt-3 pt-3 border-t border-white/10 animate-fadeIn">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">{t("view_score_details", localLanguage)}</span>
              <div className="flex items-center gap-2 text-[10px] font-mono tabular-nums text-white/80">
                <span>{t("score_rank", localLanguage)}: <strong className="text-white">#{stats.rank}/{stats.totalPlayers}</strong></span>
                <span className="text-white/30">·</span>
                <span className="text-emerald-300 font-bold">{stats.accuracyRate}% {t("score_accuracy", localLanguage)}</span>
              </div>
            </div>

            {/* Mobile-only tucked toggles so sticky header remains compact */}
            <div className="sm:hidden grid grid-cols-3 gap-1.5 mb-3">
              {onOpenRulesModal && !isStageFocus && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    vibrateTap();
                    onOpenRulesModal();
                  }}
                  className="min-h-[44px] px-2 rounded-[2px] border border-[#F7CAC9]/30 bg-white/[0.04] text-[#F7CAC9] text-[11px] font-mono font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'Rules' : 'Luật'}</span>
                </button>
              )}
              {isWakeLockSupported !== false && onToggleWakeLock && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    vibrateTap();
                    onToggleWakeLock();
                  }}
                  className={`min-h-[44px] px-2 rounded-[2px] border text-[11px] font-mono font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    isWakeLockLocked ? 'border-amber-500/45 bg-amber-500/15 text-amber-300' : 'border-white/10 bg-white/[0.04] text-white/75'
                  }`}
                >
                  {isWakeLockLocked ? <Sun className="w-3.5 h-3.5 shrink-0" /> : <SunMedium className="w-3.5 h-3.5 shrink-0" />}
                  <span>{isEn ? 'Awake' : 'Sáng'}</span>
                </button>
              )}
              {onToggleHighContrast && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    vibrateTap();
                    setIsBatteryModalOpen(true);
                  }}
                  className={`min-h-[44px] px-2 rounded-[2px] border text-[11px] font-mono font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    isHighContrast || isBatterySaver ? 'bg-amber-400 text-black border-amber-300' : 'border-white/10 bg-white/[0.04] text-white/80'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'Power' : 'Pin'}</span>
                </button>
              )}
            </div>

            {(onOpenLogModal || onOpenPostMatchModal) && (
              <div className="grid grid-cols-2 gap-2 mb-3">
                {onOpenLogModal && (
                  <button
                    type="button"
                    id="btn-audience-open-log-modal"
                    onClick={(e) => {
                      e.stopPropagation();
                      soundFx.playClick();
                      vibrateTap();
                      onOpenLogModal();
                    }}
                    className="flex items-center justify-center gap-1.5 min-h-[44px] py-2 px-3 rounded-[2px] border text-xs font-mono font-bold bg-[#F7CAC9]/15 hover:bg-[#F7CAC9]/25 text-[#F7CAC9] border-[#F7CAC9]/40 transition cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5 text-[#F7CAC9]" />
                    <span>{isEn ? 'Match Logs' : 'Lịch Sử Đấu'}</span>
                  </button>
                )}
                {onOpenPostMatchModal && (
                  <button
                    type="button"
                    id="btn-audience-open-postmatch-modal"
                    onClick={(e) => {
                      e.stopPropagation();
                      soundFx.playClick();
                      vibrateTap();
                      onOpenPostMatchModal();
                    }}
                    className="flex items-center justify-center gap-1.5 min-h-[44px] py-2 px-3 rounded-[2px] border text-xs font-mono font-bold bg-[#241148] hover:bg-[#2A1454] text-[#F5EFF9] border-white/15 transition cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#F7CAC9]" />
                    <span>{isEn ? 'Achievement Card' : 'Thẻ Thành Tích'}</span>
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ROUND_DETAILS.map(round => {
                const Icon = round.icon;
                const pts = stats.scoreBreakdown[round.key] || 0;

                return (
                  <div
                    key={round.key}
                    className={`p-2.5 rounded-[2px] border flex flex-col justify-between space-y-1.5 ${round.colorClass}`}
                  >
                    <div className="flex items-center gap-1">
                      <Icon className="w-3 h-3" />
                      <span className="text-[10px] font-bold font-mono uppercase truncate">{round.name}</span>
                    </div>
                    <span className="text-base font-black font-mono tabular-nums tracking-tight text-white">
                      +{pts}
                    </span>
                    <p className="text-[9px] text-white/50 leading-tight">
                      {round.description}
                    </p>
                  </div>
                );
              })}
            </div>

            <BatteryIndicator showDetails={true} className="mt-3" />
          </div>
        )}
      </div>

      {/* Battery Saver Settings Modal */}
      {isBatteryModalOpen && (
        <React.Suspense fallback={null}>
          <BatterySaverModal
            isOpen={isBatteryModalOpen}
            onClose={() => setIsBatteryModalOpen(false)}
          />
        </React.Suspense>
      )}
    </div>
  );
}, (prevProps, nextProps) => {
  if (
    prevProps.allResponses !== nextProps.allResponses ||
    prevProps.leaderboardSummary !== nextProps.leaderboardSummary ||
    prevProps.className !== nextProps.className ||
    prevProps.isHighContrast !== nextProps.isHighContrast ||
    prevProps.isStageFocus !== nextProps.isStageFocus ||
    prevProps.isWakeLockLocked !== nextProps.isWakeLockLocked ||
    prevProps.isWakeLockSupported !== nextProps.isWakeLockSupported ||
    prevProps.onToggleHighContrast !== nextProps.onToggleHighContrast ||
    prevProps.onToggleStageFocus !== nextProps.onToggleStageFocus ||
    prevProps.onToggleWakeLock !== nextProps.onToggleWakeLock ||
    prevProps.onOpenLogModal !== nextProps.onOpenLogModal ||
    prevProps.onOpenPostMatchModal !== nextProps.onOpenPostMatchModal ||
    prevProps.onOpenRulesModal !== nextProps.onOpenRulesModal
  ) {
    return false;
  }

  if (
    prevProps.user?.uid !== nextProps.user?.uid ||
    prevProps.user?.mssv !== nextProps.user?.mssv ||
    prevProps.user?.name !== nextProps.user?.name
  ) {
    return false;
  }

  const pg = prevProps.gameState;
  const ng = nextProps.gameState;
  return (
    pg.question_id === ng.question_id &&
    pg.status === ng.status &&
    pg.correct_key === ng.correct_key &&
    pg.vcnv_risk_status === ng.vcnv_risk_status &&
    pg.vcnv_status === ng.vcnv_status &&
    pg.vcnv_risk_branch === ng.vcnv_risk_branch &&
    pg.vcnv_keyword === ng.vcnv_keyword &&
    pg.vcnv_risk_answer === ng.vcnv_risk_answer
  );
});

export default ScoreDisplay;
