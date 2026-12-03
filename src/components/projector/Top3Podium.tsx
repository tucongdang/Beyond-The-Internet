import React from 'react';
import { Trophy, Crown, Medal } from 'lucide-react';
import { UserScoreSummary } from '../../utils/leaderboardUtils';

export interface Top3PodiumProps {
  topScorers: UserScoreSummary[];
  localLanguage?: string;
  className?: string;
}

export const Top3Podium: React.FC<Top3PodiumProps> = React.memo(({
  topScorers = [],
  localLanguage = 'vi',
  className = '',
}) => {
  const isVi = localLanguage === 'vi';
  const rank1 = topScorers[0];
  const rank2 = topScorers[1];
  const rank3 = topScorers[2];

  if (!rank1 && !rank2 && !rank3) {
    return (
      <div className={`p-8 text-center text-white/50 font-mono text-sm ${className}`}>
        {isVi ? 'Chưa có dữ liệu xếp hạng bục vinh danh' : 'No podium rankings available'}
      </div>
    );
  }

  return (
    <div
      id="projector-top3-podium"
      className={`w-full max-w-6xl mx-auto py-4 flex flex-col justify-center items-center my-auto animate-fadeIn ${className}`}
    >
      {/* Podium Header Banner */}
      <div className="text-center mb-6 sm:mb-8 space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[3px] bg-amber-400/20 border border-amber-400/40 text-amber-300 font-mono text-xs font-bold uppercase tracking-[0.2em] shadow-lg">
          <Trophy className="w-4 h-4 text-amber-300 animate-pulse" />
          <span>{isVi ? 'LỄ VINH DANH TOP 3 NHÀ VÔ ĐỊCH' : 'TOP 3 CHAMPIONS PODIUM'}</span>
        </div>
        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white uppercase tracking-tight font-mono">
          {isVi ? 'Vinh Quang Đấu Trường BTI 2027' : 'Arena Glory Ceremony'}
        </h2>
      </div>

      {/* 3-Column Olympic Podium Layout with Staggered Heights & Glow */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 lg:gap-8 items-end w-full px-2 sm:px-4">
        
        {/* RANK 2 - SILVER (Left Pedestal) */}
        <div
          className="order-2 md:order-1 flex flex-col justify-between p-5 sm:p-6 rounded-[4px] border border-slate-300/40 bg-gradient-to-b from-slate-900/90 via-slate-950/95 to-[#0D0420] shadow-2xl relative overflow-hidden transition-all duration-500 hover:border-slate-300/70 group animate-podium-rise-delayed-1"
          style={{ minHeight: '320px' }}
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-slate-300/5 rounded-full blur-2xl pointer-events-none" />
          
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-11 h-11 rounded-[3px] bg-slate-300 text-slate-950 font-black font-mono text-xl flex items-center justify-center shadow-lg shadow-slate-900/50">
                #2
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] bg-slate-800/80 border border-slate-300/30 text-slate-200 text-xs font-mono font-bold uppercase tracking-wider">
                <Medal className="w-3.5 h-3.5 text-slate-300" />
                {isVi ? 'Á Quân 1' : 'Runner-Up'}
              </span>
            </div>

            <div className="space-y-1">
              <h3 className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight truncate group-hover:text-slate-200 transition-colors">
                {rank2 ? rank2.name : '---'}
              </h3>
              <p className="text-xs font-mono text-slate-400">
                MSSV: <strong className="text-slate-200">{rank2?.mssv || 'N/A'}</strong>
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-white/10">
            <div className="flex items-baseline justify-between tabular-nums">
              <span className="text-xs font-mono text-slate-400 uppercase font-bold">
                {isVi ? 'Tổng điểm:' : 'Total Pts:'}
              </span>
              <span className="text-3xl sm:text-4xl font-black text-slate-200 font-mono">
                {rank2 ? rank2.totalScore : 0} <span className="text-xs text-white/50 font-normal">pts</span>
              </span>
            </div>

            <div className="grid grid-cols-2 divide-x divide-white/10 rounded-[3px] border border-white/10 bg-black/40 text-xs font-mono tabular-nums">
              <div className="p-2 text-center">
                <span className="text-[10px] text-slate-400 block font-bold mb-0.5">{isVi ? 'Độ chính xác' : 'Accuracy'}</span>
                <span className="text-emerald-400 font-black">
                  {rank2 ? `${rank2.correctAnswersCount}/${rank2.totalAnswered} (${rank2.accuracyRate}%)` : '--'}
                </span>
              </div>
              <div className="p-2 text-center">
                <span className="text-[10px] text-slate-400 block font-bold mb-0.5">{isVi ? 'Tốc độ TB' : 'Avg Speed'}</span>
                <span className="text-[#F7CAC9] font-black">{rank2 ? `${rank2.avgLatency}s` : '--'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* RANK 1 - GOLD CHAMPION (Center Highest Pedestal) */}
        <div
          className="order-1 md:order-2 flex flex-col justify-between p-6 sm:p-7 rounded-[4px] border-2 border-amber-400/80 bg-gradient-to-b from-amber-950/40 via-slate-950/95 to-[#0D0420] shadow-[0_0_35px_rgba(245,158,11,0.25)] relative overflow-hidden transition-all duration-500 hover:border-amber-300 md:-translate-y-4 group animate-podium-rise"
          style={{ minHeight: '380px' }}
        >
          <div className="absolute top-0 right-0 w-40 h-40 bg-amber-400/15 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-24 h-24 bg-amber-300/20 rounded-full blur-xl pointer-events-none" />

          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-13 h-13 rounded-[3px] bg-amber-400 text-slate-950 font-black font-mono text-2xl flex items-center justify-center shadow-xl shadow-amber-950/80">
                #1
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[3px] bg-amber-400/20 border border-amber-400/50 text-amber-300 text-xs font-mono font-black uppercase tracking-widest shadow-md">
                <Crown className="w-4 h-4 text-amber-300" />
                {isVi ? 'QUÁN QUÂN' : 'CHAMPION'}
              </span>
            </div>

            <div className="space-y-1">
              <h3 className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight truncate group-hover:text-amber-300 transition-colors">
                {rank1 ? rank1.name : '---'}
              </h3>
              <p className="text-xs font-mono text-amber-200/80">
                MSSV: <strong className="text-amber-300">{rank1?.mssv || 'N/A'}</strong>
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-amber-500/30">
            <div className="flex items-baseline justify-between tabular-nums">
              <span className="text-xs font-mono text-amber-300/90 uppercase font-bold">
                {isVi ? 'Tổng điểm quán quân:' : 'Champion Score:'}
              </span>
              <span className="text-4xl sm:text-5xl font-black text-amber-300 font-mono tracking-tight">
                {rank1 ? rank1.totalScore : 0} <span className="text-sm text-amber-200/60 font-normal">pts</span>
              </span>
            </div>

            <div className="grid grid-cols-2 divide-x divide-white/10 rounded-[3px] border border-amber-400/30 bg-black/50 text-xs font-mono tabular-nums">
              <div className="p-2.5 text-center">
                <span className="text-[10px] text-amber-300/80 block font-bold mb-0.5">{isVi ? 'Độ chính xác' : 'Accuracy'}</span>
                <span className="text-emerald-400 font-black text-sm">
                  {rank1 ? `${rank1.correctAnswersCount}/${rank1.totalAnswered} (${rank1.accuracyRate}%)` : '--'}
                </span>
              </div>
              <div className="p-2.5 text-center">
                <span className="text-[10px] text-amber-300/80 block font-bold mb-0.5">{isVi ? 'Tốc độ bứt phá' : 'Speed'}</span>
                <span className="text-[#FCEEEC] font-black text-sm">{rank1 ? `${rank1.avgLatency}s` : '--'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* RANK 3 - BRONZE (Right Pedestal) */}
        <div
          className="order-3 flex flex-col justify-between p-5 sm:p-6 rounded-[4px] border border-amber-600/50 bg-gradient-to-b from-amber-950/30 via-slate-950/95 to-[#0D0420] shadow-2xl relative overflow-hidden transition-all duration-500 hover:border-amber-500/80 group animate-podium-rise-delayed-2"
          style={{ minHeight: '300px' }}
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-600/5 rounded-full blur-2xl pointer-events-none" />

          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-11 h-11 rounded-[3px] bg-amber-700/40 border border-amber-500/60 text-amber-300 font-black font-mono text-xl flex items-center justify-center shadow-lg">
                #3
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono font-bold uppercase tracking-wider">
                <Medal className="w-3.5 h-3.5 text-amber-400" />
                {isVi ? 'Á Quân 2' : 'Third Place'}
              </span>
            </div>

            <div className="space-y-1">
              <h3 className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight truncate group-hover:text-amber-300 transition-colors">
                {rank3 ? rank3.name : '---'}
              </h3>
              <p className="text-xs font-mono text-slate-400">
                MSSV: <strong className="text-slate-200">{rank3?.mssv || 'N/A'}</strong>
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-white/10">
            <div className="flex items-baseline justify-between tabular-nums">
              <span className="text-xs font-mono text-slate-400 uppercase font-bold">
                {isVi ? 'Tổng điểm:' : 'Total Pts:'}
              </span>
              <span className="text-3xl sm:text-4xl font-black text-amber-400 font-mono">
                {rank3 ? rank3.totalScore : 0} <span className="text-xs text-white/50 font-normal">pts</span>
              </span>
            </div>

            <div className="grid grid-cols-2 divide-x divide-white/10 rounded-[3px] border border-white/10 bg-black/40 text-xs font-mono tabular-nums">
              <div className="p-2 text-center">
                <span className="text-[10px] text-slate-400 block font-bold mb-0.5">{isVi ? 'Độ chính xác' : 'Accuracy'}</span>
                <span className="text-emerald-400 font-black">
                  {rank3 ? `${rank3.correctAnswersCount}/${rank3.totalAnswered} (${rank3.accuracyRate}%)` : '--'}
                </span>
              </div>
              <div className="p-2 text-center">
                <span className="text-[10px] text-slate-400 block font-bold mb-0.5">{isVi ? 'Tốc độ TB' : 'Avg Speed'}</span>
                <span className="text-[#F7CAC9] font-black">{rank3 ? `${rank3.avgLatency}s` : '--'}</span>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
});

Top3Podium.displayName = 'Top3Podium';
