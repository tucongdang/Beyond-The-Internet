import React from 'react';
import { Shield, Flame, Sparkles } from 'lucide-react';
import { GameState, SurvivalStats } from '../../types';

export interface ProjectorQuestionStageProps {
  gameState: GameState;
  voteStats: {
    total: number;
    counts: Record<string, number>;
  };
  survivalStats: SurvivalStats;
  totalTimeLimit: number;
  timerComponent: React.ReactNode;
  speedTrackComponent: React.ReactNode;
  mediaRef?: React.RefObject<HTMLVideoElement | HTMLAudioElement | null>;
}

export const ProjectorQuestionStage: React.FC<ProjectorQuestionStageProps> = React.memo(({
  gameState,
  voteStats,
  survivalStats,
  timerComponent,
  speedTrackComponent,
  mediaRef,
}) => {
  const isTTRound =
    gameState.round_type === ('SPEED_RACE' as any) ||
    gameState.round_type === 'ELIMINATION_6' ||
    gameState.question_id?.startsWith('TT_') ||
    gameState.round_name?.includes('Tăng tốc') ||
    gameState.category?.includes('Tăng tốc');

  const optionsList = Object.entries(gameState.options || {});
  const isTrueFalse4 = gameState.round_type === 'TRUE_FALSE_4';
  const isShortAnswer = gameState.round_type === 'SHORT_ANSWER';

  // Standby mode display (fullscreen stage standby card >= 80% screen)
  if (gameState.status === 'STANDBY') {
    return (
      <div
        id="projector-stage-standby"
        className="w-full max-w-[96vw] min-h-[78vh] mx-auto flex-1 flex flex-col justify-center items-center my-auto p-6 sm:p-12 lg:p-16 rounded-[4px] border border-white/10 backdrop-blur-2xl bg-slate-950/60 shadow-2xl animate-fadeIn text-center"
      >
        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-[4px] bg-[#F7CAC9]/20 backdrop-blur-md border border-[#F7CAC9]/40 flex items-center justify-center mx-auto text-[#F7CAC9] shadow-2xl shadow-purple-950/40 mb-6">
          <Shield className="w-12 h-12 sm:w-16 sm:h-16 animate-pulse" />
        </div>
        <div className="inline-block px-4 py-1.5 rounded-[3px] text-xs font-mono uppercase tracking-[0.2em] bg-[#F7CAC9] text-slate-950 font-black mb-4">
          {gameState.round_name || 'Vòng Thi Tiếp Theo'}
        </div>
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-tight max-w-4xl mb-4 text-balance">
          &ldquo;Hãy chú ý lắng nghe diễn biến trên sân khấu...&rdquo;
        </h2>
        <p className="text-base sm:text-lg text-slate-300 font-medium max-w-xl">
          Hệ thống máy chủ đã sẵn sàng mở cổng bình chọn trực tiếp trên thiết bị của toàn thể khán giả
        </p>
      </div>
    );
  }

  return (
    <div
      id="projector-question-stage"
      className="w-full max-w-[96vw] min-h-[78vh] mx-auto space-y-4 lg:space-y-6 flex-1 flex flex-col justify-between my-auto animate-fadeIn"
    >
      {/* Top Category, Speed Badges & Stage Timer Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="px-3.5 py-1.5 rounded-[3px] text-xs font-mono uppercase tracking-wider bg-[#F7CAC9]/20 backdrop-blur-md text-[#F7CAC9] border border-[#3E1D74] font-bold">
            {gameState.category || gameState.round_name || 'Học thuật BTI'}
          </span>

          {isTTRound && (
            <span className="px-3 py-1 rounded-[3px] text-xs font-mono uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40 font-black flex items-center gap-1.5 shadow-sm">
              <Flame className="w-3.5 h-3.5 animate-pulse text-amber-400" />
              TĂNG TỐC SÂN KHẤU
            </span>
          )}

          {survivalStats.totalContestants > 0 && (
            <span className="px-3 py-1 rounded-[3px] text-xs font-mono uppercase tracking-wider bg-emerald-950/70 text-emerald-300 border border-emerald-500/50 font-black flex items-center gap-1.5 shadow-sm">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              SINH TỒN: {survivalStats.survivorsCount}/{survivalStats.totalContestants} ({survivalStats.survivalRate}%)
            </span>
          )}
        </div>

        {/* Circular or Speed Stage Timer */}
        <div className="shrink-0">{timerComponent}</div>
      </div>

      {speedTrackComponent}

      {/* Main 2-Column Responsive Bento Layout (Occupies >= 80% screen space) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-stretch flex-1 min-h-[58vh]">
        {/* Left Column: Big Question Card */}
        <div className="lg:col-span-5 flex flex-col h-full min-h-0">
          <div className="w-full h-full flex-1 p-6 sm:p-8 lg:p-10 rounded-[4px] border border-white/10 shadow-2xl backdrop-blur-2xl bg-slate-950/70 flex flex-col justify-between relative overflow-hidden">
            {/* Question Header Meta */}
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 mb-4 relative z-10 shrink-0">
              <span className="text-xs text-[#F7CAC9] font-mono tracking-wider font-bold flex items-center gap-2 uppercase">
                <span className="w-2 h-2 rounded-[2px] bg-[#F7CAC9] animate-pulse" />
                <span>{gameState.round_name || 'Câu hỏi'} · {gameState.question_id}</span>
              </span>
              <span className="text-[11px] font-mono text-white/50 tracking-wider">
                TRỰC TIẾP HỘI TRƯỜNG
              </span>
            </div>

            {/* Question Text with Responsive Fluid Typography */}
            <div className="my-auto py-2 sm:py-4 relative z-10 flex-1 flex flex-col justify-center overflow-hidden">
              <h2 className="text-[clamp(1.5rem,2.4vw,2.85rem)] font-black text-white leading-snug tracking-tight text-balance">
                {gameState.question_text}
              </h2>
            </div>

            {/* Media Player Embed (Image / Video / Audio) */}
            {gameState.media_type === 'IMAGE' && gameState.media_url && (
              <div className="mt-3 flex justify-center relative z-10 shrink-0">
                <img
                  src={gameState.media_url}
                  crossOrigin="anonymous"
                  alt="Tài nguyên câu hỏi"
                  className="max-h-[26vh] rounded-[3px] object-contain border border-white/20 shadow-2xl"
                />
              </div>
            )}

            {gameState.media_type === 'VIDEO' && gameState.media_url && (
              <div className="mt-3 flex justify-center relative z-10 shrink-0">
                <video
                  ref={(el) => {
                    if (mediaRef) (mediaRef as any).current = el;
                  }}
                  src={gameState.media_url}
                  crossOrigin="anonymous"
                  controls
                  autoPlay={Boolean(gameState.media_autoplay && gameState.status === 'ACTIVE')}
                  className="max-h-[26vh] rounded-[3px] border border-white/20 shadow-2xl"
                />
              </div>
            )}

            {gameState.media_type === 'AUDIO' && gameState.media_url && (
              <div className="mt-3 flex justify-center relative z-10 w-full max-w-md mx-auto shrink-0">
                <audio
                  ref={(el) => {
                    if (mediaRef) (mediaRef as any).current = el;
                  }}
                  src={gameState.media_url}
                  controls
                  autoPlay={Boolean(gameState.media_autoplay && gameState.status === 'ACTIVE')}
                  className="w-full"
                />
              </div>
            )}

            {/* Footer stamp */}
            <div className="pt-3 border-t border-white/5 flex items-center justify-between text-[11px] font-mono text-white/40 shrink-0">
              <span>BEYOND THE INTERNET 2027</span>
              <span>STAGE DISPLAY 16:9</span>
            </div>
          </div>
        </div>

        {/* Right Column: High-Legibility Options Matrix */}
        <div className="lg:col-span-7 flex flex-col justify-between h-full min-h-0 flex-1">
          {isTrueFalse4 ? (
            /* TRUE_FALSE_4: 4 Statements */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 h-full flex-1 auto-rows-fr">
              {optionsList.map(([key, label]) => (
                <div
                  key={key}
                  className="p-4 sm:p-5 rounded-[4px] border border-white/10 bg-slate-900/70 backdrop-blur-xl shadow-xl flex flex-col justify-between transition-all duration-200"
                >
                  <div className="flex items-start gap-3">
                    <span className="w-8 h-8 shrink-0 rounded-[3px] bg-white/10 text-white font-mono font-bold flex items-center justify-center text-sm border border-white/20">
                      {key.toUpperCase()}
                    </span>
                    <p className="text-base sm:text-lg font-bold text-slate-100 leading-snug">
                      {label}
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between text-xs font-mono text-slate-400">
                    <span>Mệnh đề {key.toUpperCase()}</span>
                    <span className="font-bold text-amber-300">Đúng / Sai</span>
                  </div>
                </div>
              ))}
            </div>
          ) : isShortAnswer ? (
            /* SHORT_ANSWER Stage Display */
            <div className="h-full flex-1 flex flex-col justify-center items-center p-8 rounded-[4px] border border-white/10 bg-slate-900/70 backdrop-blur-xl shadow-2xl text-center space-y-4">
              <div className="w-16 h-16 rounded-[4px] bg-purple-500/20 border border-purple-400/40 text-purple-300 flex items-center justify-center">
                <Sparkles className="w-8 h-8 animate-pulse" />
              </div>
              <h3 className="text-2xl font-black text-white">VÒNG THI TỰ LUẬN TRẢ LỜI NGẮN</h3>
              <p className="text-base text-slate-300 max-w-md">
                Khán giả đang gõ câu trả lời trực tiếp trên điện thoại di động
              </p>
              <div className="text-3xl font-mono font-black text-emerald-400 tabular-nums">
                {voteStats.total} câu trả lời đã ghi nhận
              </div>
            </div>
          ) : (
            /* MULTIPLE_CHOICE: 4 High-Legibility Bento Cards */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4.5 h-full flex-1 auto-rows-fr">
              {optionsList.map(([key, label]) => {
                const count = voteStats.counts[key] || 0;
                const percentage = voteStats.total > 0 ? Math.round((count / voteStats.total) * 100) : 0;

                return (
                  <div
                    key={key}
                    className="p-5 sm:p-6 lg:p-7 rounded-[4px] border border-white/10 bg-slate-900/80 backdrop-blur-xl shadow-2xl flex flex-col justify-between transition-all duration-300 relative overflow-hidden group min-h-[96px]"
                  >
                    {/* Live participation progress bar behind */}
                    {voteStats.total > 0 && gameState.status === 'ACTIVE' && (
                      <div
                        className="absolute inset-y-0 left-0 bg-white/5 transition-all duration-500 pointer-events-none"
                        style={{ width: `${percentage}%` }}
                      />
                    )}

                    <div className="flex items-start gap-4 relative z-10">
                      <span className="w-10 h-10 sm:w-12 sm:h-12 shrink-0 rounded-[3px] bg-gradient-to-br from-purple-600/30 to-indigo-600/30 border border-purple-400/40 text-white font-mono font-black flex items-center justify-center text-lg sm:text-xl shadow-lg">
                        {key}
                      </span>
                      <p className="text-[clamp(1.05rem,1.45vw,1.65rem)] font-bold text-slate-100 leading-snug">
                        {label}
                      </p>
                    </div>

                    <div className="mt-4 pt-2.5 border-t border-white/10 flex items-center justify-between text-xs sm:text-sm font-mono relative z-10">
                      <span className="text-slate-400 font-medium">Lựa chọn [{key}]</span>
                      {gameState.status === 'ACTIVE' && (
                        <span className="text-slate-300 font-bold tabular-nums">
                          {percentage}% ({count})
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
ProjectorQuestionStage.displayName = 'ProjectorQuestionStage';
