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
        className="w-full max-w-[96vw] min-h-[78vh] mx-auto flex-1 flex flex-col justify-center items-center my-auto p-6 sm:p-12 lg:p-16 rounded-[4px] border border-[#3E1D74] bg-[#241148]/85 backdrop-blur-2xl shadow-2xl animate-fadeIn text-center space-y-6"
      >
        <div className="relative w-28 h-28 mx-auto flex items-center justify-center">
          <div className="absolute inset-0 rounded-[4px] border-2 border-[#F7CAC9]/20 animate-ping" />
          <div className="absolute inset-3 rounded-[4px] border border-[#F7CAC9]/40 animate-pulse" />
          <div className="w-20 h-20 rounded-[4px] bg-gradient-to-br from-purple-700 to-indigo-800 flex items-center justify-center shadow-2xl">
            <Radio className="w-10 h-10 text-white animate-pulse" />
          </div>
        </div>
        <div className="inline-block px-4 py-1.5 rounded-[3px] text-xs font-mono uppercase tracking-widest bg-[#F7CAC9]/20 text-[#F7CAC9] border border-[#3E1D74] font-bold">
          SẴN SÀNG KẾT NỐI VÒNG 2
        </div>
        <h2 className="text-3xl lg:text-4xl xl:text-5xl font-black text-white tracking-tight">
          {gameState.round_name || 'Vòng 2: Vượt chướng ngại vật'}
        </h2>
        <p className="text-lg text-[#EBC7D6] font-medium italic">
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
      {/* Top VCNV Meta Header */}
      <div className="flex items-center justify-between shrink-0">
        <span className="px-4 py-1.5 rounded-[3px] text-xs font-mono uppercase tracking-wider bg-[#F7CAC9]/20 backdrop-blur-md text-[#F7CAC9] border border-[#F7CAC9]/40 font-bold flex items-center gap-2">
          <LayoutGrid className="w-4 h-4" /> VÒNG 2: VƯỢT CHƯỚNG NGẠI VẬT
        </span>

        <div className="flex items-center gap-2">
          {gameState.vcnv_status === 'LOCKED' && (
            <span className="px-3.5 py-1 rounded-[3px] text-xs font-mono font-bold text-amber-400 bg-amber-950/60 border border-amber-500/30 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" /> ĐÃ CHỐT DỰ ĐOÁN (CHỜ SÂN KHẤU)
            </span>
          )}
          <div className="px-4 py-1 rounded-[3px] text-xs font-mono text-emerald-400 bg-slate-900/80 border border-emerald-500/30">
            {voteStatsTotal} Khán giả đã gửi dự đoán
          </div>
        </div>
      </div>

      {/* 2-Column Responsive Layout (>= 80% screen usage) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-stretch flex-1 min-h-[58vh]">
        {/* Left Column: Heatmaps & Risk Box */}
        <div className="lg:col-span-5 space-y-4 flex flex-col justify-between">
          {/* Live Heatmap tag word-cloud for VCNV Predictions */}
          {showHeatmap && shortStats && !gameState.vcnv_summary_active && (
            <div className="bg-slate-950/70 border border-white/10 rounded-[4px] p-4 sm:p-5 shadow-2xl space-y-3 flex-1 flex flex-col justify-between">
              <div className="flex justify-between items-center pb-2 border-b border-white/10">
                <span className="text-xs font-mono font-bold text-rose-300 uppercase tracking-wider flex items-center gap-2">
                  <Zap className="w-4 h-4 animate-pulse text-rose-400" /> BẢN ĐỒ NHIỆT: DỰ ĐOÁN TỪ KHÓA ({shortStats.total} câu trả lời)
                </span>
              </div>

              {shortStats.list.length === 0 ? (
                <p className="text-sm text-white/40 text-center py-6 font-mono">Đang chờ dự đoán từ khán giả...</p>
              ) : (
                <div className="flex flex-wrap gap-2 justify-center py-2">
                  {shortStats.list.map((item, idx) => {
                    const percentage = shortStats.total > 0 ? Math.round((item.count / shortStats.total) * 100) : 0;
                    const heat = getHeatColor(percentage);

                    return (
                      <div
                        key={idx}
                        className={`font-mono border flex items-center gap-1.5 px-3 py-1 rounded-[3px] shadow-lg transition-all ${heat.bg} ${heat.glow}`}
                      >
                        <span className="font-bold text-sm">{item.raw}</span>
                        <span className={`text-[10px] font-mono font-black py-0.5 px-1 rounded ${heat.badge}`}>
                          {percentage}% ({item.count})
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-2 border-t border-white/5 text-[11px] font-mono text-white/40 text-center">
                Dữ liệu đồng bộ trực tiếp từ phòng thi
              </div>
            </div>
          )}

          {/* Risk Box Announcement Banner */}
          {gameState.vcnv_risk_status === 'ACTIVE_ANSWER' && (
            <div className="p-5 rounded-[4px] border border-amber-500/50 bg-amber-950/70 shadow-2xl text-white space-y-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-[3px] bg-amber-500/20 text-amber-400 border border-amber-400/40 flex items-center justify-center font-bold text-lg">
                  ⚡
                </div>
                <div>
                  <h4 className="text-sm font-bold text-amber-300 uppercase font-mono tracking-wide">
                    THÍ SINH [{gameState.vcnv_risk_claimed_by?.name || 'SÂN KHẤU'}] ĐÃ CHỌN Ô MẠO HIỂM
                  </h4>
                  <p className="text-xs text-slate-300">
                    Bình chọn đang mở trên điện thoại của khán giả
                  </p>
                </div>
              </div>
              <div className="text-xs font-mono text-amber-300 font-bold">
                🔥 {riskSubmissionsCount} KHÁN GIẢ ĐANG THAM GIA DỰ ĐOÁN
              </div>
            </div>
          )}

          {/* Guide Note Box */}
          <div className="p-4 rounded-[4px] bg-[#241148]/40 border border-[#3E1D74] text-left space-y-1.5">
            <div className="flex items-center gap-2 text-[#F7CAC9] font-mono text-xs font-bold uppercase">
              <Sparkles className="w-4 h-4 text-[#F7CAC9]" />
              <span>HƯỚNG DẪN VÒNG THI</span>
            </div>
            <p className="text-xs text-slate-300">
              Mỗi hàng ngang mở ra gợi ý một phần của từ khóa Chướng Ngại Vật. Bấm chuông trên sân khấu để giành quyền trả lời.
            </p>
          </div>
        </div>

        {/* Right Column: Horizontal Clue Matrix */}
        <div className="lg:col-span-7 flex flex-col justify-center h-full min-h-0 flex-1">
          {renderHorizontalClueRows()}
        </div>
      </div>
    </div>
  );
});
ProjectorVcnvStage.displayName = 'ProjectorVcnvStage';
