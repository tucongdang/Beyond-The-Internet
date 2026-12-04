import React, { useState, useEffect, useMemo } from 'react';
import { 
  Coffee, 
  Clock, 
  Sparkles, 
  Radio, 
  AlertTriangle, 
  ShieldCheck, 
  Flame, 
  QrCode,
  Users,
  Tv
} from 'lucide-react';
import { GameState } from '../types';
import { syncService } from '../services/syncService';
import { soundFx } from '../services/audioEffects';
import { RotatingSplitBackground } from './RotatingSplitBackground';

interface MatchBreakProjectorOverlayProps {
  gameState: GameState;
  activeCount: number;
  qrDataUrl?: string;
  audienceJoinUrl?: string;
}

export const MatchBreakProjectorOverlay: React.FC<MatchBreakProjectorOverlayProps> = ({
  gameState,
  activeCount,
  qrDataUrl,
  audienceJoinUrl
}) => {
  const matchBreak = gameState.match_break;
  const [now, setNow] = useState<number>(syncService.getSynchronizedNow());

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(syncService.getSynchronizedNow());
    }, 200);
    return () => clearInterval(interval);
  }, []);

  // Calculate remaining seconds
  const { remainingSeconds, totalSeconds, progressPercent, isFinished, isPaused } = useMemo(() => {
    if (!matchBreak || !matchBreak.active) {
      return { remainingSeconds: 0, totalSeconds: 0, progressPercent: 0, isFinished: true, isPaused: false };
    }

    const total = matchBreak.duration_seconds || 180;

    if (matchBreak.is_paused) {
      const rem = matchBreak.paused_remaining_seconds ?? total;
      const pct = Math.max(0, Math.min(100, (rem / total) * 100));
      return {
        remainingSeconds: rem,
        totalSeconds: total,
        progressPercent: pct,
        isFinished: rem <= 0,
        isPaused: true
      };
    }

    const elapsedMs = Math.max(0, now - (matchBreak.start_time || now));
    const elapsedSec = Math.floor(elapsedMs / 1000);
    const rem = Math.max(0, total - elapsedSec);
    const pct = Math.max(0, Math.min(100, (rem / total) * 100));

    return {
      remainingSeconds: rem,
      totalSeconds: total,
      progressPercent: pct,
      isFinished: rem <= 0,
      isPaused: false
    };
  }, [matchBreak, now]);

  // Audio chimes on last 10s countdown
  useEffect(() => {
    if (!matchBreak?.active || isPaused) return;

    if (remainingSeconds === 10 || remainingSeconds === 5 || remainingSeconds === 3 || remainingSeconds === 2 || remainingSeconds === 1) {
      soundFx.playTing();
    } else if (remainingSeconds === 0) {
      soundFx.playStartRound();
    }
  }, [remainingSeconds, matchBreak?.active, isPaused]);

  if (!matchBreak || !matchBreak.active) return null;

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const matchLabel = gameState.event_schedule?.match_name || 'BEYOND THE INTERNET 2027';
  const matchSubtitle = gameState.event_schedule?.match_subtitle || 'ĐẤU TRƯỜNG HỌC THUẬT TRỰC TIẾP';

  return (
    <div className="fixed inset-0 z-50 fluent-mica-canvas flex flex-col justify-between p-6 sm:p-10 lg:p-14 select-none text-white overflow-y-auto animate-fadeIn">
      {/* Rotating Split Background (MBC Movement) */}
      <RotatingSplitBackground durationSeconds={10} darkColor="#190839" lightColor="#F7CAC9" opacity={0.07} isFixed={true} />

      {/* Subtle Architectural Hairline Grid */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff04_1px,transparent_1px),linear-gradient(to_bottom,#ffffff04_1px,transparent_1px)] bg-[size:4rem_4rem]" />
      </div>

      {/* TOP HEADER: Branding, Match Stage, Connection Status */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-[3px] fluent-acrylic-subpanel border border-amber-400/40 flex items-center justify-center shrink-0">
            <Coffee className="w-6 h-6 text-amber-300" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-[2px] bg-amber-500/20 text-amber-300 border border-amber-400/40 text-xs font-mono font-black uppercase tracking-widest">
                TẠM DỪNG / NGHỈ GIẢI LAO
              </span>
              <span className="text-white/35 text-xs font-mono" aria-hidden="true">·</span>
              <span className="text-amber-200/90 font-mono font-bold text-xs uppercase tracking-wider">
                {matchLabel}
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-semibold text-white/80 tracking-wide mt-0.5">
              {matchSubtitle}
            </h2>
          </div>
        </div>

        {/* Live Audience Telemetry */}
        <div className="flex items-center gap-3 flex-wrap">
          {isPaused && (
            <span className="px-3 py-1 rounded-[2px] bg-rose-600/30 text-rose-300 border border-rose-500/50 font-mono text-xs font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-[2px] bg-rose-400" />
              ĐỒNG HỒ ĐANG TẠM DỪNG
            </span>
          )}

          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-[3px] fluent-acrylic-subpanel border border-white/15 font-mono text-xs text-purple-100 tabular-nums">
            <Users className="w-4 h-4 text-[#F7CAC9]" />
            <span>Khán giả đang tham gia: <strong className="text-white font-bold">{activeCount}</strong></span>
          </div>

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-emerald-950/50 border border-emerald-500/35 font-mono text-xs text-emerald-300 font-bold">
            <Radio className="w-3.5 h-3.5 text-emerald-400" />
            <span>TRỰC TIẾP</span>
          </div>
        </div>
      </div>

      {/* CENTER STAGE: Giant Countdown Clock & Intermission HUD */}
      <div className="relative z-10 my-auto flex flex-col items-center justify-center text-center space-y-6 max-w-5xl mx-auto w-full py-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-[2px] fluent-acrylic-subpanel border border-amber-400/40">
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span className="text-amber-300 font-mono font-extrabold text-sm sm:text-base uppercase tracking-widest">
              {matchBreak.title || 'TẠM DỪNG GIẢI LAO GIỮA TRẬN'}
            </span>
          </div>

          {matchBreak.subtitle && (
            <p className="text-sm sm:text-lg text-white/80 max-w-3xl mx-auto font-medium leading-relaxed">
              {matchBreak.subtitle}
            </p>
          )}
        </div>

        {/* Clean Broadcast Studio Countdown Panel */}
        <div className={`w-full max-w-2xl fluent-acrylic-panel rounded-[4px] border-2 p-8 sm:p-12 transition-colors duration-300 ${
          isFinished
            ? 'border-emerald-400/75'
            : remainingSeconds <= 10
            ? 'border-rose-500/80'
            : 'border-amber-400/60'
        }`}>
          <div className="flex flex-col items-center justify-center">
            <span className={`font-mono font-black tracking-tight leading-none text-6xl sm:text-8xl md:text-9xl tabular-nums ${
              isFinished
                ? 'text-emerald-300'
                : remainingSeconds <= 10
                ? 'text-rose-400'
                : 'text-amber-300'
            }`}>
              {formattedTime}
            </span>

            <div className="flex items-center gap-2 mt-4 text-xs sm:text-sm font-mono uppercase tracking-widest text-white/65">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>
                {isFinished ? 'HẾT GIỜ NGHỈ · CHUẨN BỊ BẮT ĐẦU' : 'THỜI GIAN NGHỈ CÒN LẠI'}
              </span>
            </div>
          </div>

          {/* Crisp Broadcast Progress Bar */}
          <div className="w-full max-w-xl mx-auto mt-8 space-y-2">
            <div className="w-full h-3 rounded-[2px] bg-[#0D0420] overflow-hidden border border-white/15 p-0.5">
              <div
                className={`h-full rounded-[2px] transition-all duration-300 ${
                  remainingSeconds <= 10
                    ? 'bg-rose-500'
                    : 'bg-gradient-to-r from-amber-400 via-[#F7CAC9] to-cyan-400'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-white/50 tabular-nums">
              <span>ĐÃ NGHỈ: {Math.floor((totalSeconds - remainingSeconds) / 60)}p {(totalSeconds - remainingSeconds) % 60}s</span>
              <span>TỔNG: {Math.floor(totalSeconds / 60)} phút</span>
            </div>
          </div>
        </div>

        {/* Standby Message */}
        <div className="p-3.5 sm:px-5 rounded-[3px] fluent-acrylic-subpanel border border-white/15 text-xs sm:text-sm text-[#E2DBEC] font-mono flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>
            Các thí sinh và khán giả vui lòng chuẩn bị sẵn sàng thiết bị để tiếp tục hiệp thi đấu tiếp theo!
          </span>
        </div>
      </div>

      {/* BOTTOM FOOTER: QR Check-in Code & Guide */}
      <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-4 pt-5 border-t border-white/10">
        <div className="flex items-center gap-4">
          {qrDataUrl && (
            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white p-1 rounded-[3px] shadow-lg shrink-0">
              <img src={qrDataUrl} alt="QR Code" className="w-full h-full object-contain" />
            </div>
          )}
          <div className="text-left space-y-0.5">
            <div className="text-xs font-mono font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5" />
              <span>GIAO DIỆN TƯƠNG TÁC KHÁN GIẢ</span>
            </div>
            <p className="text-[11px] text-white/60 font-mono truncate max-w-md">
              {audienceJoinUrl || 'Quét mã QR để bình chọn và cổ vũ thí sinh'}
            </p>
          </div>
        </div>

        <div className="text-right text-[11px] font-mono text-white/45 hidden md:block">
          <span>HỘI TRƯỜNG BEYOND THE INTERNET 2027 · TRỰC TIẾP</span>
        </div>
      </div>
    </div>
  );
};
