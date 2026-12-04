import React from 'react';
import {
  Trophy,
  Award,
  BarChart3,
  Gift
} from 'lucide-react';
import { GameState, UserInfo } from '../types';
import { soundFx } from '../services/audioEffects';
import { vibrateTap } from '../utils/hapticUtils';
import { BrandLogo } from './BrandLogo';

interface EventConcludedViewProps {
  gameState: GameState;
  user: UserInfo | null;
  userScore?: number;
  userRank?: number;
  correctCount?: number;
  totalAnswered?: number;
  onOpenLeaderboard?: () => void;
  onOpenSurvey?: () => void;
  onOpenAchievementCard?: () => void;
}

export const EventConcludedView: React.FC<EventConcludedViewProps> = React.memo(({
  gameState,
  user,
  userScore = 0,
  userRank,
  correctCount = 0,
  totalAnswered = 0,
  onOpenLeaderboard,
  onOpenSurvey,
  onOpenAchievementCard,
}) => {
  const schedule = gameState.event_schedule;
  const concludingMessage = schedule?.concluding_message || 'Cảm ơn toàn thể quý thầy cô, quý đại biểu và các bạn khán giả đã tham gia và cổ vũ nhiệt tình cho Beyond The Internet 2027!';
  const eventTitle = schedule?.title || 'Beyond The Internet 2027';

  const accuracy = totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;

  return (
    <div id="event-concluded-view" className="min-h-[calc(100dvh-5rem)] fluent-mica-canvas p-3 sm:p-5 md:p-8 flex flex-col items-center justify-center">
      <div className="max-w-2xl w-full space-y-4 sm:space-y-5">

        {/* Victory & Conclusion Hero Banner */}
        <div className="fluent-acrylic-panel rounded-[4px] p-6 sm:p-8 border-amber-400/35 text-center">
          <div className="mb-4 flex justify-center">
            <BrandLogo variant="square" size="lg" />
          </div>

          <div className="flex items-center justify-center gap-2 text-xs font-mono font-bold tracking-wider uppercase text-amber-300 mb-3">
            <Trophy className="w-3.5 h-3.5 text-amber-300" />
            <span>SỰ KIỆN ĐÃ KHÉP LẠI THÀNH CÔNG</span>
            <span className="text-white/35">·</span>
            <span>BẾ MẠC</span>
          </div>

          {eventTitle.trim().toLowerCase() !== 'beyond the internet 2027' && (
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight leading-snug mb-2">
              {eventTitle}
            </h1>
          )}

          <p className="text-sm sm:text-base text-[#E2D9F3] leading-relaxed max-w-xl mx-auto italic font-medium">
            &ldquo;{concludingMessage}&rdquo;
          </p>
        </div>

        {/* Personal Achievement Card */}
        {user && (
          <div className="fluent-acrylic-panel rounded-[4px] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-[#F7CAC9]" />
                <span className="font-bold text-sm text-white font-mono uppercase tracking-wider">
                  Tổng Kết Thành Tích Của Bạn
                </span>
              </div>
              <span className="text-xs font-mono text-[#B6A6D8] font-bold tabular-nums">
                {user.name} · {user.mssv || 'Khán giả'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/10 fluent-acrylic-subpanel rounded-[3px]">
              <div className="p-3 sm:p-4 text-center">
                <div className="text-2xl sm:text-3xl font-black font-mono text-amber-300 tabular-nums">
                  {userScore}
                </div>
                <div className="text-[10px] sm:text-xs font-mono text-white/60 uppercase mt-1 font-bold">
                  Tổng Điểm
                </div>
              </div>

              <div className="p-3 sm:p-4 text-center">
                <div className="text-2xl sm:text-3xl font-black font-mono text-sky-300 tabular-nums">
                  {userRank ? `#${userRank}` : '--'}
                </div>
                <div className="text-[10px] sm:text-xs font-mono text-white/60 uppercase mt-1 font-bold">
                  Hạng Chung Cuộc
                </div>
              </div>

              <div className="p-3 sm:p-4 text-center">
                <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-400 tabular-nums">
                  {correctCount}/{totalAnswered}
                </div>
                <div className="text-[10px] sm:text-xs font-mono text-white/60 uppercase mt-1 font-bold">
                  Câu Trả Lời Đúng
                </div>
              </div>

              <div className="p-3 sm:p-4 text-center">
                <div className="text-2xl sm:text-3xl font-black font-mono text-[#F7CAC9] tabular-nums">
                  {accuracy}%
                </div>
                <div className="text-[10px] sm:text-xs font-mono text-white/60 uppercase mt-1 font-bold">
                  Độ Chính Xác
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3">
          {onOpenLeaderboard && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                vibrateTap();
                onOpenLeaderboard();
              }}
              className="flex-1 min-h-[44px] py-3 px-4 rounded-[3px] bg-[#F7CAC9] hover:bg-white text-[#190839] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <BarChart3 className="w-4 h-4" />
              <span>Xem Bảng Xếp Hạng Chung Cuộc</span>
            </button>
          )}

          {onOpenAchievementCard && (
            <button
              type="button"
              id="btn-concluded-achievement-card"
              onClick={() => {
                soundFx.playClick();
                vibrateTap();
                onOpenAchievementCard();
              }}
              className="flex-1 min-h-[44px] py-3 px-4 rounded-[3px] bg-[#F59E0B] hover:bg-amber-400 text-[#0D0420] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition whitespace-nowrap"
            >
              <Award className="w-4 h-4 text-[#0D0420] shrink-0" />
              <span>Tải Bằng Khen Điện Tử (PNG)</span>
            </button>
          )}

          {gameState.audience_survey?.enabled && onOpenSurvey && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                vibrateTap();
                onOpenSurvey();
              }}
              className="flex-1 min-h-[44px] py-3 px-4 rounded-[3px] fluent-acrylic-subpanel hover:bg-white/10 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <Gift className="w-4 h-4 text-[#F7CAC9]" />
              <span>Khảo Sát Khán Giả & Nhận Quà</span>
            </button>
          )}
        </div>

        <div className="text-center text-xs text-[#B6A6D8]/60 font-mono">
          <span>Ban Tổ Chức Beyond The Internet 2027 chân thành cảm ơn quý khán giả. Hẹn gặp lại tại mùa giải tiếp theo!</span>
        </div>

      </div>
    </div>
  );
}, (prev, next) => {
  return (
    prev.userScore === next.userScore &&
    prev.userRank === next.userRank &&
    prev.correctCount === next.correctCount &&
    prev.totalAnswered === next.totalAnswered &&
    prev.onOpenLeaderboard === next.onOpenLeaderboard &&
    prev.onOpenSurvey === next.onOpenSurvey &&
    prev.onOpenAchievementCard === next.onOpenAchievementCard &&
    prev.user?.uid === next.user?.uid &&
    prev.user?.name === next.user?.name &&
    prev.gameState.event_schedule === next.gameState.event_schedule &&
    prev.gameState.audience_survey === next.gameState.audience_survey
  );
});

