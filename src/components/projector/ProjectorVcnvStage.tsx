import React from 'react';
import { LayoutGrid, Shield, Zap, Sparkles, Radio } from 'lucide-react';
import { GameState } from '../../types';

export interface ProjectorVcnvStageProps {
  gameState: GameState;
  voteStatsTotal: number;
  showHeatmap: boolean;
  shortStats: {
    total: number;
    list: Array<{ raw: string; count: number }>;
  } | null;
  riskSubmissionsCount: number;
  getHeatColor: (percentage: number) => { bg: string; glow: string; badge: string };
  renderHorizontalClueRows: () => React.ReactNode;
}

export const ProjectorVcnvStage: React.FC<ProjectorVcnvStageProps> = React.memo(({
  gameState,
  voteStatsTotal,
  showHeatmap,
  shortStats,
  riskSubmissionsCount,
  getHeatColor,
  renderHorizontalClueRows,
}) => {
  const isVcnvOpened = Boolean((gameState as any).vcnv_active || (gameState as any).vcnv_matrix || gameState.vcnv_status === 'OPEN' || gameState.vcnv_status === 'LOCKED' || gameState.vcnv_status === 'REVEALED');

  if (!isVcnvOpened) {
    return (
      <div
        id="projector-vcnv-standby"
        className="w-full max-w-[96vw] min-h-[78vh] mx-auto flex-1 flex flex-col justify-center items-center my-auto p-6 sm:p-12 lg:p-16 rounded-[4px] fluent-acrylic-panel animate-fadeIn text-center space-y-5"
      >
        <div className="w-20 h-20 rounded-[4px] bg-[#100526] border border-[#F7CAC9]/35 flex items-center justify-center text-[#F7CAC9]">
          <Radio className="w-10 h-10" />
        </div>
        <div className="text-xs sm:text-sm font-mono uppercase tracking-[0.22em] text-[#F7CAC9] font-bold">
          Sẵn Sàng Kết Nối Vòng 2
        </div>
        <h2 className="text-[clamp(1.85rem,3vw,3.25rem)] font-black text-white tracking-tight [text-wrap:balance]">
          {gameState.round_name || 'Vòng 2: Vượt Chướng Ngại Vật'}
        </h2>
        <p className="text-base sm:text-lg text-[#B6A6D8] font-medium max-w-xl">
          &ldquo;Hãy chú ý lắng nghe diễn biến các hàng ngang trên sân khấu...&rdquo;
        </p>
      </div>
    );
  }

  return (
    <div
      id="projector-vcnv-stage"
      className="w-full max-w-[96vw] min-h-[78vh] mx-auto space-y-4 lg:space-y-6 flex-1 flex flex-col justify-between my-auto animate-fadeIn"
    >
      {/* Top VCNV Meta Strip (Zero-Pill) */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0 border-b border-white/10 pb-3 text-xs sm:text-sm font-mono">
        <div className="flex items-center gap-2 text-[#F7CAC9] font-black uppercase tracking-wider">
          <LayoutGrid className="w-4 h-4 shrink-0" />
          <span>Vòng 2: Vượt Chướng Ngại Vật</span>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {gameState.vcnv_status === 'LOCKED' && (
            <>
              <span className="font-bold text-amber-300 inline-flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                <span>Đã chốt dự đoán (Chờ sân khấu)</span>
              </span>
              <span className="text-white/25" aria-hidden="true">·</span>
            </>
          )}
          <span className="text-emerald-400 font-bold tabular-nums">
            {voteStatsTotal} khán giả đã gửi dự đoán
          </span>
        </div>
      </div>

      {/* 2-Column Responsive Layout (>= 80% screen usage) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-stretch flex-1 min-h-[58vh]">
        {/* Left Column: Heatmaps & Risk Box */}
        <div className="lg:col-span-5 space-y-4 flex flex-col justify-between">
          {/* Live Heatmap tag word-cloud for VCNV Predictions */}
          {showHeatmap && shortStats && !gameState.vcnv_summary_active && (
            <div className="rounded-[4px] fluent-acrylic-panel p-5 space-y-3 flex-1 flex flex-col justify-between">
              <div className="flex justify-between items-center pb-2.5 border-b border-white/10">
                <span className="text-xs font-mono font-bold text-[#F7CAC9] uppercase tracking-wider flex items-center gap-2 tabular-nums">
                  <Zap className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Bản đồ nhiệt từ khóa ({shortStats.total} câu trả lời)</span>
                </span>
              </div>

              {shortStats.list.length === 0 ? (
                <p className="text-sm text-[#B6A6D8] text-center py-6 font-mono">
                  Đang chờ dự đoán từ khán giả...
                </p>
              ) : (
                <div className="flex flex-wrap gap-2 justify-center py-2">
                  {shortStats.list.map((item, idx) => {
                    const percentage = shortStats.total > 0 ? Math.round((item.count / shortStats.total) * 100) : 0;
                    const heat = getHeatColor(percentage);

                    return (
                      <div
                        key={idx}
                        className={`font-mono border flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] transition-colors ${heat.bg} ${heat.glow}`}
                      >
                        <span className="font-bold text-sm">{item.raw}</span>
                        <span className={`text-[10px] font-mono font-black py-0.5 px-1.5 rounded-[2px] tabular-nums ${heat.badge}`}>
                          {percentage}% ({item.count})
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-2 border-t border-white/10 text-[11px] font-mono text-white/45 text-center">
                Dữ liệu đồng bộ trực tiếp từ phòng thi
              </div>
            </div>
          )}

          {/* Risk Box Announcement Banner */}
          {gameState.vcnv_risk_status === 'ACTIVE_ANSWER' && (
            <div className="p-5 rounded-[3px] fluent-acrylic-subpanel border border-amber-400/55 text-white space-y-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-[2px] bg-amber-500/20 text-amber-300 border border-amber-400/45 flex items-center justify-center font-bold text-lg shrink-0">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-amber-300 uppercase font-mono tracking-wide">
                    Thí sinh [{gameState.vcnv_risk_claimed_by?.name || 'Sân khấu'}] đã chọn Ô Mạo Hiểm
                  </h4>
                  <p className="text-xs text-[#E2D9F3]">
                    Bình chọn đang mở trên điện thoại của khán giả
                  </p>
                </div>
              </div>
              <div className="text-xs font-mono text-amber-300 font-bold tabular-nums">
                {riskSubmissionsCount} khán giả đang tham gia dự đoán
              </div>
            </div>
          )}

          {/* Guide Note Box */}
          <div className="p-4 rounded-[3px] fluent-acrylic-subpanel text-left space-y-1.5">
            <div className="flex items-center gap-2 text-[#F7CAC9] font-mono text-xs font-bold uppercase">
              <Sparkles className="w-4 h-4 text-[#F7CAC9] shrink-0" />
              <span>Hướng dẫn vòng thi</span>
            </div>
            <p className="text-xs text-[#B6A6D8] leading-relaxed">
              Mỗi hàng ngang mở ra gợi ý một phần của từ khóa Chướng Ngại Vật. Bấm chuông trên sân khấu để giành quyền trả lời.
            </p>
          </div>
        </div>

        {/* Right Column: Horizontal Clue Matrix */}
        <div className="lg:col-span-7 flex flex-col justify-center h-full min-h-0 flex-1 rounded-[4px] fluent-acrylic-panel p-4 sm:p-6">
          {renderHorizontalClueRows()}
        </div>
      </div>
    </div>
  );
});
ProjectorVcnvStage.displayName = 'ProjectorVcnvStage';
