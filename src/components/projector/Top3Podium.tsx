import React from 'react';
import { Trophy, Crown, Medal } from 'lucide-react';
import { UserScoreSummary } from '../../utils/leaderboardUtils';

export interface Top3PodiumProps {
  topScorers: UserScoreSummary[];
  localLanguage?: string;
  className?: string;
  title?: string;
  subtitle?: string;
}

export const Top3Podium: React.FC<Top3PodiumProps> = React.memo(({
  topScorers = [],
  localLanguage = 'vi',
  className = '',
  title,
  subtitle,
}) => {
  const isVi = localLanguage === 'vi';
  const rank1 = topScorers[0];
  const rank2 = topScorers[1];
  const rank3 = topScorers[2];

  if (!rank1 && !rank2 && !rank3) {
    return (
      <div className={`p-8 text-center text-white/55 font-mono text-sm ${className}`}>
        {isVi ? 'Chưa có dữ liệu xếp hạng bục vinh danh' : 'No podium rankings available'}
      </div>
    );
  }

  return (
    <div
      id="projector-top3-podium"
      className={`w-full max-w-6xl mx-auto py-3 sm:py-4 flex flex-col justify-center items-center my-auto animate-fadeIn ${className}`}
    >
      {/* Unboxed Broadcast Ceremony Header */}
      <div className="text-center mb-6 sm:mb-8 space-y-1.5">
        <div className="inline-flex items-center gap-2 text-amber-300 font-mono text-xs font-bold uppercase tracking-[0.22em]">
          <Trophy className="w-4 h-4 text-amber-400" />
          <span>{subtitle || (isVi ? 'LỄ VINH DANH TOP 3 · BẢNG ĐIỂM KHÁN GIẢ' : 'TOP 3 CHAMPIONS · AUDIENCE LEADERBOARD')}</span>
        </div>
        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white uppercase tracking-tight font-mono">
          {title || (isVi ? 'Bục Vinh Danh Beyond The Internet 2027' : 'Arena Glory Victory Podium')}
        </h2>
      </div>

      {/* 3-Step Architectural Olympic Podium (#2 Silver Left · #1 Gold Center · #3 Bronze Right) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 lg:gap-7 items-end w-full px-2 sm:px-4 pt-3">
        {/* RANK 2 - SILVER (#E2E8F0) */}
        <div
          data-podium-rank="2"
          className="order-2 md:order-1 flex flex-col justify-between p-5 sm:p-6 fluent-acrylic-panel rounded-[4px] border border-[#E2E8F0]/45 backdrop-blur-2xl shadow-2xl relative overflow-hidden transition-colors duration-300 hover:border-[#E2E8F0]/80 animate-podium-rise-delayed-1 md:min-h-[330px]"
        >
          <div className="h-1.5 w-full bg-[#E2E8F0] absolute top-0 left-0 right-0" />

          <div className="pt-1">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="w-11 h-11 rounded-[2px] bg-[#E2E8F0] text-[#0D0420] font-black font-mono text-xl flex items-center justify-center tabular-nums">
                #2
              </div>
              <div className="inline-flex items-center gap-1.5 text-[#E2E8F0] text-xs font-mono font-bold uppercase tracking-wider">
                <Medal className="w-4 h-4 text-[#E2E8F0]" />
                <span>{isVi ? 'Á Quân 1 · Bạc' : '2nd Place · Silver'}</span>
              </div>
            </div>

            <div className="space-y-1">
              <h3 className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight truncate">
                {rank2 ? rank2.name : '---'}
              </h3>
              <p className="text-xs font-mono text-[#B6A6D8] tabular-nums">
                MSSV: <strong className="text-[#E2E8F0]">{rank2?.mssv || 'N/A'}</strong>
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-4 mt-4 border-t border-white/10">
            <div className="flex items-baseline justify-between tabular-nums">
              <span className="text-xs font-mono text-white/60 uppercase font-bold">
                {isVi ? 'Tổng điểm' : 'Total Score'}
              </span>
              <span className="text-3xl sm:text-4xl font-black text-[#E2E8F0] font-mono">
                {rank2 ? rank2.totalScore.toLocaleString('en-US') : 0}{' '}
                <span className="text-xs text-white/50 font-normal">pts</span>
              </span>
            </div>

            <div className="grid grid-cols-2 divide-x divide-white/10 rounded-[3px] border border-white/10 fluent-acrylic-subpanel text-xs font-mono tabular-nums">
              <div className="p-2.5 text-center">
                <span className="text-[10px] text-white/55 block font-bold mb-0.5 uppercase">
                  {isVi ? 'Chính xác' : 'Accuracy'}
                </span>
                <span className="text-emerald-400 font-black">
                  {rank2 ? `${rank2.correctAnswersCount}/${rank2.totalAnswered} (${rank2.accuracyRate}%)` : '--'}
                </span>
              </div>
              <div className="p-2.5 text-center">
                <span className="text-[10px] text-white/55 block font-bold mb-0.5 uppercase">
                  {isVi ? 'Tốc độ TB' : 'Avg Speed'}
                </span>
                <span className="text-[#E2E8F0] font-black">{rank2 ? `${rank2.avgLatency}s` : '--'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* RANK 1 - GOLD CHAMPION (#F59E0B) */}
        <div
          data-podium-rank="1"
          className="order-1 md:order-2 flex flex-col justify-between p-6 sm:p-7 fluent-acrylic-panel rounded-[4px] border border-[#F59E0B] backdrop-blur-2xl ring-1 ring-amber-400/50 shadow-[0_0_40px_rgba(245,158,11,0.2)] relative overflow-hidden transition-colors duration-300 hover:border-amber-300 animate-podium-rise md:min-h-[410px]"
        >
          <div className="h-2 w-full bg-[#F59E0B] absolute top-0 left-0 right-0" />

          <div className="pt-1">
            <div className="flex items-center justify-between gap-2 mb-5">
              <div className="w-12 h-12 rounded-[2px] bg-[#F59E0B] text-[#0D0420] font-black font-mono text-2xl flex items-center justify-center tabular-nums">
                #1
              </div>
              <div className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-mono font-black uppercase tracking-widest">
                <Crown className="w-4 h-4 text-[#F59E0B]" />
                <span>{isVi ? 'QUÁN QUÂN · VÀNG' : 'CHAMPION · GOLD'}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight truncate">
                {rank1 ? rank1.name : '---'}
              </h3>
              <p className="text-xs font-mono text-amber-200/85 tabular-nums">
                MSSV: <strong className="text-[#F59E0B]">{rank1?.mssv || 'N/A'}</strong>
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-5 mt-5 border-t border-amber-400/30">
            <div className="flex items-baseline justify-between tabular-nums">
              <span className="text-xs font-mono text-amber-200/90 uppercase font-bold">
                {isVi ? 'Điểm Quán Quân' : 'Champion Score'}
              </span>
              <span className="text-4xl sm:text-5xl font-black text-[#F59E0B] font-mono tracking-tight">
                {rank1 ? rank1.totalScore.toLocaleString('en-US') : 0}{' '}
                <span className="text-sm text-amber-200/65 font-normal">pts</span>
              </span>
            </div>

            <div className="grid grid-cols-2 divide-x divide-white/10 rounded-[3px] border border-amber-400/30 fluent-acrylic-subpanel text-xs font-mono tabular-nums">
              <div className="p-2.5 text-center">
                <span className="text-[10px] text-amber-200/75 block font-bold mb-0.5 uppercase">
                  {isVi ? 'Chính xác' : 'Accuracy'}
                </span>
                <span className="text-emerald-400 font-black text-sm">
                  {rank1 ? `${rank1.correctAnswersCount}/${rank1.totalAnswered} (${rank1.accuracyRate}%)` : '--'}
                </span>
              </div>
              <div className="p-2.5 text-center">
                <span className="text-[10px] text-amber-200/75 block font-bold mb-0.5 uppercase">
                  {isVi ? 'Tốc độ TB' : 'Speed'}
                </span>
                <span className="text-white font-black text-sm">{rank1 ? `${rank1.avgLatency}s` : '--'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* RANK 3 - BRONZE (#D97706) */}
        <div
          data-podium-rank="3"
          className="order-3 flex flex-col justify-between p-5 sm:p-6 fluent-acrylic-panel rounded-[4px] border border-[#D97706]/55 backdrop-blur-2xl shadow-2xl relative overflow-hidden transition-colors duration-300 hover:border-[#D97706] animate-podium-rise-delayed-2 md:min-h-[295px]"
        >
          <div className="h-1.5 w-full bg-[#D97706] absolute top-0 left-0 right-0" />

          <div className="pt-1">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="w-11 h-11 rounded-[2px] bg-[#D97706] text-[#0D0420] font-black font-mono text-xl flex items-center justify-center tabular-nums">
                #3
              </div>
              <div className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-mono font-bold uppercase tracking-wider">
                <Medal className="w-4 h-4 text-[#D97706]" />
                <span>{isVi ? 'Á Quân 2 · Đồng' : '3rd Place · Bronze'}</span>
              </div>
            </div>

            <div className="space-y-1">
              <h3 className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight truncate">
                {rank3 ? rank3.name : '---'}
              </h3>
              <p className="text-xs font-mono text-[#B6A6D8] tabular-nums">
                MSSV: <strong className="text-amber-300">{rank3?.mssv || 'N/A'}</strong>
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-4 mt-4 border-t border-white/10">
            <div className="flex items-baseline justify-between tabular-nums">
              <span className="text-xs font-mono text-white/60 uppercase font-bold">
                {isVi ? 'Tổng điểm' : 'Total Score'}
              </span>
              <span className="text-3xl sm:text-4xl font-black text-[#D97706] font-mono">
                {rank3 ? rank3.totalScore.toLocaleString('en-US') : 0}{' '}
                <span className="text-xs text-white/50 font-normal">pts</span>
              </span>
            </div>

            <div className="grid grid-cols-2 divide-x divide-white/10 rounded-[3px] border border-white/10 fluent-acrylic-subpanel text-xs font-mono tabular-nums">
              <div className="p-2.5 text-center">
                <span className="text-[10px] text-white/55 block font-bold mb-0.5 uppercase">
                  {isVi ? 'Chính xác' : 'Accuracy'}
                </span>
                <span className="text-emerald-400 font-black">
                  {rank3 ? `${rank3.correctAnswersCount}/${rank3.totalAnswered} (${rank3.accuracyRate}%)` : '--'}
                </span>
              </div>
              <div className="p-2.5 text-center">
                <span className="text-[10px] text-white/55 block font-bold mb-0.5 uppercase">
                  {isVi ? 'Tốc độ TB' : 'Avg Speed'}
                </span>
                <span className="text-amber-200 font-black">{rank3 ? `${rank3.avgLatency}s` : '--'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

Top3Podium.displayName = 'Top3Podium';
