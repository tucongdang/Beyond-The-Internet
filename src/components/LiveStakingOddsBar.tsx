import React from 'react';
import { BarChart3 } from 'lucide-react';

export interface LiveOddsContestantItem {
  id: string;
  label: string;
  shortLabel?: string;
  color: string;
  percentage: number;
  isSelected?: boolean;
}

export interface LiveStakingOddsBarProps {
  items: LiveOddsContestantItem[];
  isVi?: boolean;
  title?: string;
  className?: string;
}

export const LiveStakingOddsBar: React.FC<LiveStakingOddsBarProps> = React.memo(({
  items,
  isVi = true,
  title,
  className = '',
}) => {
  const safeItems = items.length > 0 ? items : [];
  const totalPct = safeItems.reduce((acc, item) => acc + Math.max(0, item.percentage), 0) || 100;

  return (
    <div
      id="live-staking-odds-bar"
      className={`p-2.5 sm:p-3 rounded-[2px] border border-white/10 bg-[#100526] space-y-2 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <span className="font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
          <BarChart3 className="w-3.5 h-3.5 text-[#F7CAC9] shrink-0" />
          <span>{title || (isVi ? 'Tỷ Lệ Tín Nhiệm Trực Tiếp Hội Trường' : 'Live Hall Confidence Odds')}</span>
        </span>
        <span className="text-[10px] text-[#B6A6D8] tabular-nums">
          {isVi ? 'Phân bổ 4 bục sân khấu · 100%' : '4 Stage Positions · 100%'}
        </span>
      </div>

      {/* Unified Stacked Proportional Bar */}
      <div
        role="img"
        aria-label={isVi ? 'Biểu đồ thanh tỷ lệ tín nhiệm 4 thí sinh sân khấu' : 'Live staking odds bar across 4 contestants'}
        className="w-full h-2.5 rounded-[1px] bg-black/50 overflow-hidden flex border border-white/10"
      >
        {safeItems.map((item) => {
          const widthPct = Math.max(2, (Math.max(0, item.percentage) / totalPct) * 100);
          return (
            <div
              key={item.id}
              data-odds-segment={item.id}
              className="h-full transition-all duration-500 ease-out border-r border-[#0D0420] last:border-r-0"
              style={{
                width: `${widthPct}%`,
                backgroundColor: item.color,
                opacity: item.isSelected === false ? 0.8 : 1,
              }}
              title={`${item.label}: ${item.percentage}%`}
            />
          );
        })}
      </div>

      {/* 4-Column Tabular Readout */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px] font-mono tabular-nums">
        {safeItems.map((item) => (
          <div
            key={`legend_${item.id}`}
            className={`px-2 py-1 rounded-[2px] border flex items-center justify-between gap-1.5 ${
              item.isSelected
                ? 'border-[#F7CAC9]/60 bg-[#F7CAC9]/12 text-white font-bold'
                : 'border-white/5 bg-[#160832] text-white/75'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2 h-2 rounded-[1px] shrink-0"
                style={{ backgroundColor: item.color }}
              />
              <span className="truncate">{item.shortLabel || item.label}</span>
            </div>
            <span className="font-black text-white shrink-0">{item.percentage}%</span>
          </div>
        ))}
      </div>
    </div>
  );
});

LiveStakingOddsBar.displayName = 'LiveStakingOddsBar';
