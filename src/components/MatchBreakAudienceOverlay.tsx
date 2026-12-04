import React, { useState, useEffect, useMemo } from 'react';
import { 
  Coffee, 
  Clock, 
  Sparkles, 
  ShieldCheck, 
  Flame, 
  Heart,
  Users
} from 'lucide-react';
import { GameState } from '../types';
import { syncService } from '../services/syncService';
import { soundFx } from '../services/audioEffects';

interface MatchBreakAudienceOverlayProps {
  gameState: GameState;
  activeCount: number;
}

export const MatchBreakAudienceOverlay: React.FC<MatchBreakAudienceOverlayProps> = React.memo(({
  gameState,
  activeCount
}) => {
  const matchBreak = gameState.match_break;
  const [now, setNow] = useState<number>(syncService.getSynchronizedNow());
  const [cheerSent, setCheerSent] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(syncService.getSynchronizedNow());
    }, 500);
    return () => clearInterval(interval);
  }, []);

  const { remainingSeconds, totalSeconds, progressPercent, isPaused, isFinished } = useMemo(() => {
    if (!matchBreak || !matchBreak.active) {
      return { remainingSeconds: 0, totalSeconds: 0, progressPercent: 0, isPaused: false, isFinished: true };
    }

    const total = matchBreak.duration_seconds || 180;

    if (matchBreak.is_paused) {
      const rem = matchBreak.paused_remaining_seconds ?? total;
      const pct = Math.max(0, Math.min(100, (rem / total) * 100));
      return { remainingSeconds: rem, totalSeconds: total, progressPercent: pct, isPaused: true, isFinished: rem <= 0 };
    }

    const elapsedMs = Math.max(0, now - (matchBreak.start_time || now));
    const elapsedSec = Math.floor(elapsedMs / 1000);
    const rem = Math.max(0, total - elapsedSec);
    const pct = Math.max(0, Math.min(100, (rem / total) * 100));

    return { remainingSeconds: rem, totalSeconds: total, progressPercent: pct, isPaused: false, isFinished: rem <= 0 };
  }, [matchBreak, now]);

  if (!matchBreak || !matchBreak.active) return null;

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const handleSendCheer = () => {
    soundFx.playTing();
    setCheerSent(true);
    setTimeout(() => setCheerSent(false), 1500);
  };

  return (
    <div className="p-5 sm:p-6 fluent-acrylic-panel rounded-[4px] border border-amber-400/40 text-center space-y-4 animate-fadeIn my-auto max-w-lg mx-auto w-full">
      {/* Header Badge */}
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[2px] fluent-acrylic-subpanel border border-amber-400/35 text-amber-300 font-mono text-xs font-bold uppercase tracking-wider">
        <Coffee className="w-3.5 h-3.5" />
        <span>{matchBreak.title || 'TẠM DỪNG GIẢI LAO'}</span>
      </div>

      {/* Subtitle / Advisory */}
      {matchBreak.subtitle && (
        <p className="text-xs sm:text-sm text-[#E2DBEC] font-medium leading-relaxed">
          {matchBreak.subtitle}
        </p>
      )}

      {/* Synchronized Countdown Clock */}
      <div className="py-2">
        <div className={`font-mono font-black text-5xl sm:text-6xl tracking-tight leading-none tabular-nums ${
          isFinished
            ? 'text-emerald-300'
            : remainingSeconds <= 10
            ? 'text-rose-400'
            : 'text-amber-300'
        }`}>
          {formattedTime}
        </div>

        <div className="w-full max-w-xs mx-auto mt-3 space-y-1.5">
          <div className="w-full h-2 rounded-[2px] bg-[#100526] overflow-hidden border border-white/10">
            <div
              className="h-full bg-[#F7CAC9] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] font-mono text-[#B6A6D8] tabular-nums">
            <span>{isPaused ? 'Tạm dừng' : 'Thời gian nghỉ'}</span>
            <span>{Math.floor(totalSeconds / 60)} phút</span>
          </div>
        </div>
      </div>

      {/* Tip Box */}
      <div className="p-3 rounded-[3px] fluent-acrylic-subpanel border border-white/10 text-[11px] text-[#E2DBEC] font-mono flex items-center justify-center gap-2">
        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
        <span>Bạn giữ nguyên màn hình nhé, vòng thi kế tiếp sẽ tự động mở ngay khi hết giờ nghỉ!</span>
      </div>

      {/* Interactive Cheer Button */}
      <div className="pt-1">
        <button
          type="button"
          onClick={handleSendCheer}
          disabled={cheerSent}
          className={`w-full min-h-[48px] py-2.5 px-4 rounded-[3px] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer ${
            cheerSent
              ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300'
              : 'bg-[#F7CAC9] hover:bg-[#FCEEEC] text-[#190839]'
          }`}
        >
          <Heart className={`w-4 h-4 ${cheerSent ? 'fill-emerald-300 text-emerald-300' : 'text-[#190839]'}`} />
          <span>{cheerSent ? 'Đã gửi lời cổ vũ lên sân khấu!' : 'Thả Tim Tiếp Lửa Cho Thí Sinh'}</span>
        </button>
      </div>
    </div>
  );
}, (prev, next) => {
  return (
    prev.activeCount === next.activeCount &&
    prev.gameState.match_break === next.gameState.match_break
  );
});
