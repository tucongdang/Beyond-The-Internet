import React from 'react';
import { CheckCircle2, Sparkles, Award } from 'lucide-react';
import { GameState } from '../../types';

export interface ProjectorRevealStageProps {
  gameState: GameState;
  voteStats: {
    total: number;
    counts: Record<string, number>;
  };
  fastestAudience?: Array<{
    name: string;
    mssv: string;
    latency: number;
    choice: string;
  }>;
  aiExplanation?: string;
}

export const ProjectorRevealStage: React.FC<ProjectorRevealStageProps> = React.memo(({
  gameState,
  voteStats,
  fastestAudience = [],
  aiExplanation,
}) => {
  const isTrueFalse4 = gameState.round_type === 'TRUE_FALSE_4';
  const optionsList = Object.entries(gameState.options || {});
  const correctKey = gameState.correct_key || '';

  // Parse TF4 correct answers
  const tf4CorrectMap: Record<string, string> = {};
  if (isTrueFalse4 && correctKey) {
    correctKey.split(',').forEach((pair) => {
      const [k, v] = pair.split(':');
      if (k && v) tf4CorrectMap[k.trim().toLowerCase()] = v.trim().toUpperCase();
    });
  }

  return (
    <div
      id="projector-reveal-stage"
      className="w-full max-w-[96vw] min-h-[78vh] mx-auto space-y-4 lg:space-y-6 flex-1 flex flex-col justify-between my-auto animate-fadeIn"
    >
      {/* Top Banner: Stage Announcement */}
      <div className="flex items-center justify-between shrink-0 border-b border-white/10 pb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[3px] bg-emerald-500/20 text-emerald-400 border border-emerald-400/40 flex items-center justify-center font-bold">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight">
              KẾT QUẢ ĐÁP ÁN CHÍNH THỨC
            </h3>
            <p className="text-xs sm:text-sm text-[#B6A6D8]">
              Công bố dữ liệu khảo sát và điểm số tự động từ Hội đồng Giám khảo
            </p>
          </div>
        </div>

        <div className="px-4 py-1.5 rounded-[3px] font-mono font-bold text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 tabular-nums">
          Tổng {voteStats.total} lượt bình chọn
        </div>
      </div>

      {/* 2-Column Responsive Layout (Occupies >= 80% screen space) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-stretch flex-1 min-h-[58vh]">
        {/* Left Column: Question & Correct Answer Highlight */}
        <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
          <div className="p-6 sm:p-8 fluent-acrylic-panel rounded-[4px] border border-white/12 shadow-2xl flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              <span className="text-xs font-mono uppercase text-[#F7CAC9] font-bold tracking-wider">
                CÂU HỎI {gameState.question_id}
              </span>
              <h2 className="text-[clamp(1.35rem,2.2vw,2.5rem)] font-black text-white leading-snug tracking-tight text-balance">
                {gameState.question_text}
              </h2>
            </div>

            {/* Prominent Correct Answer Showcase Card */}
            <div className="mt-6 p-4 sm:p-5 rounded-[4px] bg-emerald-950/75 border-2 border-emerald-400/80 shadow-2xl shadow-emerald-950/60 text-white space-y-2 animate-scaleIn">
              <div className="flex items-center gap-2 text-emerald-300 font-mono text-xs font-bold uppercase tracking-wider">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>ĐÁP ÁN CHÍNH XÁC:</span>
              </div>
              <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-300">
                {isTrueFalse4 ? correctKey : `[${correctKey}] ${gameState.options?.[correctKey] || ''}`}
              </div>
            </div>

            {/* Official Academic Explanation */}
            {gameState.explanation && (
              <div className="mt-4 p-4 fluent-acrylic-subpanel rounded-[3px] border border-white/10 text-xs sm:text-sm text-[#E2DBEC] leading-relaxed text-left">
                <strong className="text-white block mb-1 font-mono uppercase text-[11px] tracking-wider">
                  Giải thích học thuật:
                </strong>
                {gameState.explanation}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Audience Vote Distribution & Speed Podium */}
        <div className="lg:col-span-7 flex flex-col justify-between space-y-4 flex-1">
          {/* Options Vote Distribution Matrix */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4.5 flex-1 auto-rows-fr">
            {optionsList.map(([key, label]) => {
              const count = voteStats.counts[key] || 0;
              const percentage = voteStats.total > 0 ? Math.round((count / voteStats.total) * 100) : 0;
              const isCorrect = isTrueFalse4
                ? tf4CorrectMap[key.toLowerCase()] === 'Đ' || tf4CorrectMap[key.toLowerCase()] === 'D'
                : key.toUpperCase() === correctKey.toUpperCase();

              return (
                <div
                  key={key}
                  className={`p-5 sm:p-6 rounded-[4px] border shadow-2xl flex flex-col justify-between transition-all duration-300 relative overflow-hidden ${
                    isCorrect
                      ? 'border-emerald-400/80 bg-emerald-950/45 shadow-emerald-950/40 ring-1 ring-emerald-400/50'
                      : 'fluent-acrylic-subpanel border-white/10 opacity-75'
                  }`}
                >
                  {/* Fill progress bar with smooth eased transition and glow */}
                  <div
                    className={`absolute inset-y-0 left-0 transition-all duration-700 ease-out pointer-events-none ${
                      isCorrect
                        ? 'bg-gradient-to-r from-emerald-500/10 via-emerald-500/25 to-emerald-400/40 border-r-2 border-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.4)]'
                        : 'bg-white/5 border-r border-white/20'
                    }`}
                    style={{ width: `${percentage}%` }}
                  />

                  <div className="flex items-start gap-3.5 relative z-10">
                    <span
                      className={`w-10 h-10 sm:w-12 sm:h-12 shrink-0 rounded-[3px] font-mono font-black flex items-center justify-center text-lg sm:text-xl shadow-lg tabular-nums ${
                        isCorrect
                          ? 'bg-emerald-500 text-slate-950 font-black'
                          : 'bg-white/10 text-white border border-white/20'
                      }`}
                    >
                      {key}
                    </span>
                    <p className="text-[clamp(1.05rem,1.4vw,1.5rem)] font-bold text-slate-100 leading-snug">
                      {label}
                    </p>
                  </div>

                  <div className="mt-4 pt-2.5 border-t border-white/10 flex items-center justify-between text-xs sm:text-sm font-mono relative z-10 tabular-nums">
                    <span className={isCorrect ? 'text-emerald-300 font-bold' : 'text-[#B6A6D8]'}>
                      {isCorrect ? '✓ ĐÁP ÁN ĐÚNG' : 'Lựa chọn'}
                    </span>
                    <span className="text-slate-200 font-black text-sm sm:text-base">
                      {percentage}% ({count})
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Speed Podium / Fastest Answered Contestants Banner */}
          {fastestAudience.length > 0 && (
            <div className="p-4 fluent-acrylic-subpanel rounded-[3px] border border-white/10 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Award className="w-5 h-5 text-amber-400 shrink-0" />
                <span className="text-xs font-mono font-bold text-amber-300 uppercase">
                  Top trả lời đúng nhanh nhất:
                </span>
              </div>
              <div className="flex items-center gap-3 overflow-x-auto text-xs font-mono tabular-nums">
                {fastestAudience.slice(0, 3).map((u, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-[2px] bg-white/5 border border-white/10 text-slate-200 shrink-0"
                  >
                    #{i + 1} {u.name} ({u.latency.toFixed(2)}s)
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* AI Academic Advisor Analysis (if available) */}
          {aiExplanation && (
            <div className="p-4 fluent-acrylic-subpanel rounded-[3px] border border-indigo-400/35 text-left text-xs sm:text-sm text-indigo-200 flex items-start gap-3">
              <Sparkles className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-purple-300 block mb-0.5 font-mono uppercase text-xs">
                  Phân tích AI Cố vấn Chuyên môn:
                </strong>
                <p className="text-slate-200 leading-relaxed">{aiExplanation}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
ProjectorRevealStage.displayName = 'ProjectorRevealStage';
