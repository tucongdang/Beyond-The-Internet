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
        className="w-full max-w-[96vw] min-h-[78vh] mx-auto flex-1 flex flex-col justify-center items-center my-auto p-6 sm:p-12 lg:p-16 rounded-[4px] fluent-acrylic-panel animate-fadeIn text-center"
      >
        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-[4px] bg-[#100526] border border-[#F7CAC9]/35 flex items-center justify-center mx-auto text-[#F7CAC9] mb-6">
          <Shield className="w-10 h-10 sm:w-12 sm:h-12" />
        </div>
        <div className="text-xs sm:text-sm font-mono uppercase tracking-[0.22em] text-[#F7CAC9] font-black mb-3">
          {gameState.round_name || 'Vòng Thi Tiếp Theo'}
        </div>
        <h2 className="text-[clamp(1.85rem,3vw,3.25rem)] font-black text-white tracking-tight leading-tight max-w-4xl mb-4 [text-wrap:balance]">
          &ldquo;Hãy chú ý lắng nghe diễn biến trên sân khấu...&rdquo;
        </h2>
        <p className="text-base sm:text-lg text-[#B6A6D8] font-medium max-w-xl leading-relaxed">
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
      {/* Top Broadcast Meta Strip (Zero-Pill) & Stage Timer */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5 flex-wrap text-xs sm:text-sm font-mono">
          <span className="text-[#F7CAC9] font-black uppercase tracking-wider">
            {gameState.category || gameState.round_name || 'Học thuật BTI'}
          </span>

          {isTTRound && (
            <>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span className="text-amber-300 font-black uppercase tracking-wider inline-flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                <span>Tăng tốc sân khấu</span>
              </span>
            </>
          )}

          {survivalStats.totalContestants > 0 && (
            <>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span className="text-emerald-300 font-bold tabular-nums inline-flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  Sinh tồn: {survivalStats.survivorsCount}/{survivalStats.totalContestants} ({survivalStats.survivalRate}%)
                </span>
              </span>
            </>
          )}
        </div>

        {/* Circular or Speed Stage Timer */}
        <div className="shrink-0">{timerComponent}</div>
      </div>

      {speedTrackComponent}

      {/* Main 2-Column Responsive Bento Layout (Occupies >= 80% screen space) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-stretch flex-1 min-h-[58vh]">
        {/* Left Column: Big Question Card (Fluent Acrylic 4px) */}
        <div className="lg:col-span-5 flex flex-col h-full min-h-0">
          <div className="w-full h-full flex-1 p-6 sm:p-8 lg:p-10 rounded-[4px] fluent-acrylic-panel flex flex-col justify-between relative overflow-hidden">
            {/* Question Header Meta (Unboxed) */}
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 mb-4 relative z-10 shrink-0 text-xs font-mono">
              <span className="text-[#F7CAC9] tracking-wider font-bold uppercase truncate">
                {gameState.round_name || 'Câu hỏi'} · {gameState.question_id}
              </span>
              <span className="text-[11px] text-[#B6A6D8] tracking-wider whitespace-nowrap shrink-0">
                TRỰC TIẾP HỘI TRƯỜNG
              </span>
            </div>

            {/* Question Text with High-Contrast Fluid Typography */}
            <div className="my-auto py-2 sm:py-4 relative z-10 flex-1 flex flex-col justify-center overflow-hidden">
              <h2 className="text-[clamp(1.6rem,2.55vw,3rem)] font-black text-white leading-snug tracking-tight [text-wrap:balance]">
                {gameState.question_text}
              </h2>
            </div>

            {/* Media Player Embed (Image / Video / Audio) */}
            {gameState.media_type === 'IMAGE' && gameState.media_url && (
              <div className="mt-3 flex justify-center relative z-10 shrink-0">
                <img
                  src={gameState.media_url}
                  crossOrigin="anonymous"
                  referrerPolicy="no-referrer"
                  alt="Tài nguyên câu hỏi"
                  className="max-h-[26vh] rounded-[3px] object-contain border border-white/15"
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
                  className="max-h-[26vh] rounded-[3px] border border-white/15"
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
            <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-white/45 shrink-0">
              <span>Beyond The Internet 2027</span>
              <span className="tabular-nums">Đã ghi nhận: {voteStats.total}</span>
            </div>
          </div>
        </div>

        {/* Right Column: High-Legibility Options Matrix */}
        <div className="lg:col-span-7 flex flex-col justify-between h-full min-h-0 flex-1">
          {isTrueFalse4 ? (
            /* TRUE_FALSE_4: 4 Statements (Fluent Acrylic 3px) */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 h-full flex-1 auto-rows-fr">
              {optionsList.map(([key, label]) => (
                <div
                  key={key}
                  className="p-5 sm:p-6 rounded-[3px] fluent-acrylic-subpanel flex flex-col justify-between transition-colors duration-200"
                >
                  <div className="flex items-start gap-3.5">
                    <span className="w-9 h-9 shrink-0 rounded-[2px] bg-[#0D0420] text-[#F7CAC9] font-mono font-black flex items-center justify-center text-base border border-white/15">
                      {key.toUpperCase()}
                    </span>
                    <p className="text-[clamp(1.05rem,1.35vw,1.5rem)] font-bold text-white leading-snug">
                      {label}
                    </p>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-xs font-mono text-[#B6A6D8]">
                    <span>Mệnh đề {key.toUpperCase()}</span>
                    <span className="font-bold text-amber-300">Đúng / Sai</span>
                  </div>
                </div>
              ))}
            </div>
          ) : isShortAnswer ? (
            /* SHORT_ANSWER Stage Display */
            <div className="h-full flex-1 flex flex-col justify-center items-center p-8 rounded-[4px] fluent-acrylic-panel text-center space-y-4">
              <div className="w-16 h-16 rounded-[3px] bg-[#100526] border border-[#F7CAC9]/35 text-[#F7CAC9] flex items-center justify-center">
                <Sparkles className="w-8 h-8" />
              </div>
              <h3 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-tight">
                Vòng Thi Trả Lời Ngắn
              </h3>
              <p className="text-base text-[#B6A6D8] max-w-md">
                Khán giả đang nhập câu trả lời trực tiếp trên thiết bị di động
              </p>
              <div className="text-3xl sm:text-4xl font-mono font-black text-emerald-400 tabular-nums">
                {voteStats.total} câu trả lời đã ghi nhận
              </div>
            </div>
          ) : (
            /* MULTIPLE_CHOICE: 4 High-Legibility Acrylic Option Cards (3px radius) */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4.5 h-full flex-1 auto-rows-fr">
              {optionsList.map(([key, label]) => {
                const count = voteStats.counts[key] || 0;
                const percentage = voteStats.total > 0 ? Math.round((count / voteStats.total) * 100) : 0;

                return (
                  <div
                    key={key}
                    className="p-5 sm:p-6 lg:p-7 rounded-[3px] fluent-acrylic-subpanel flex flex-col justify-between transition-colors duration-200 relative overflow-hidden min-h-[104px]"
                  >
                    <div className="flex items-start gap-4 relative z-10">
                      <span className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-[2px] bg-[#0D0420] border border-[#F7CAC9]/35 text-[#F7CAC9] font-mono font-black flex items-center justify-center text-xl">
                        {key}
                      </span>
                      <p className="text-[clamp(1.1rem,1.55vw,1.75rem)] font-bold text-white leading-snug">
                        {label}
                      </p>
                    </div>

                    <div className="mt-4 pt-2.5 border-t border-white/10 flex items-center justify-between text-xs sm:text-sm font-mono relative z-10">
                      <span className="text-[#B6A6D8] font-medium">Lựa chọn {key}</span>
                      {gameState.status === 'ACTIVE' && (
                        <span className="text-white font-bold tabular-nums">
                          {percentage}% ({count})
                        </span>
                      )}
                    </div>

                    {/* Smooth bottom live participation rail */}
                    {voteStats.total > 0 && gameState.status === 'ACTIVE' && (
                      <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/5">
                        <div
                          className="h-full bg-[#F7CAC9]/70 transition-transform duration-500 ease-out origin-left"
                          style={{ transform: `scaleX(${Math.max(0.02, percentage / 100)})` }}
                        />
                      </div>
                    )}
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
