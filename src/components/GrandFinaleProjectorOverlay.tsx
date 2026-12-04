import React, { useEffect, useRef } from 'react';
import confetti from '../utils/confetti';
import { Trophy, Award, Sparkles, Zap, Target, X, Crown, Medal } from 'lucide-react';
import { GrandFinaleState } from '../types';
import { soundFx } from '../services/audioEffects';
import { vibrateGrandCelebration } from '../utils/hapticUtils';

interface GrandFinaleProjectorOverlayProps {
  grandFinale: GrandFinaleState | null | undefined;
  onClose?: () => void;
  showControls?: boolean;
  projectorEffect?: {
    type: 'CONFETTI' | 'ALARM' | 'FIREWORKS' | 'TING' | 'APPLAUSE' | 'SUSPENSE' | 'VICTORY' | 'BUZZER';
    timestamp: number;
    message?: string;
  } | null;
}

export const GrandFinaleProjectorOverlay: React.FC<GrandFinaleProjectorOverlayProps> = ({
  grandFinale,
  onClose,
  showControls = false,
  projectorEffect = null
}) => {
  const winner = grandFinale?.winner;
  const runnersUp = grandFinale?.runnersUp || [];
  const runner1 = runnersUp[0];
  const runner2 = runnersUp[1];
  const prevEffectRef = useRef<number>(Date.now() - 2000);

  // Continuous celebratory confetti cannons & ceremonial fanfare
  useEffect(() => {
    if (!grandFinale?.active) return;

    soundFx.playVictoryFanfare();
    vibrateGrandCelebration();

    // 1. Initial grand burst
    confetti({
      particleCount: 120,
      spread: 90,
      origin: { y: 0.5, x: 0.5 },
      colors: ['#F59E0B', '#FBBF24', '#E2E8F0', '#D97706', '#F7CAC9', '#FFFFFF']
    });

    // 2. Continuous left and right cannons
    const duration = 5 * 1000;
    const end = Date.now() + duration;

    const frame = () => {
      confetti({
        particleCount: 4,
        angle: 60,
        spread: 60,
        origin: { x: 0, y: 0.72 },
        colors: ['#F59E0B', '#FBBF24', '#E2E8F0', '#F7CAC9']
      });
      confetti({
        particleCount: 4,
        angle: 120,
        spread: 60,
        origin: { x: 1, y: 0.72 },
        colors: ['#F59E0B', '#FBBF24', '#E2E8F0', '#F7CAC9']
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    };
    frame();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [grandFinale?.active, grandFinale?.timestamp, onClose]);

  const triggerMoreConfetti = () => {
    soundFx.playVictoryFanfare();
    vibrateGrandCelebration();
    confetti({
      particleCount: 110,
      spread: 90,
      origin: { y: 0.55 },
      colors: ['#F59E0B', '#FBBF24', '#E2E8F0', '#D97706', '#FFFFFF']
    });

    setTimeout(() => {
      confetti({
        particleCount: 50,
        angle: 60,
        spread: 55,
        origin: { x: 0, y: 0.7 }
      });
      confetti({
        particleCount: 50,
        angle: 120,
        spread: 55,
        origin: { x: 1, y: 0.7 }
      });
    }, 200);
  };

  // Listen to remote projector effects
  useEffect(() => {
    if (
      projectorEffect &&
      (projectorEffect.type === 'CONFETTI' ||
        projectorEffect.type === 'FIREWORKS' ||
        projectorEffect.type === 'VICTORY')
    ) {
      if (projectorEffect.timestamp > prevEffectRef.current) {
        prevEffectRef.current = projectorEffect.timestamp;
        triggerMoreConfetti();
      }
    }
  }, [projectorEffect]);

  if (!grandFinale || !grandFinale.active || !winner) {
    return null;
  }

  return (
    <div
      id="grand-finale-projector-overlay"
      className="absolute inset-0 z-[9999] fluent-mica-canvas text-white flex flex-col justify-between p-4 sm:p-6 md:p-8 select-none overflow-y-auto overflow-x-hidden animate-fadeIn"
    >
      {/* Subtle Architectural Stage Spotlight (No cheap purple blur circles) */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 65% 45% at 50% 24%, rgba(245, 158, 11, 0.14) 0%, rgba(16, 5, 38, 0.4) 55%, rgba(13, 4, 32, 0) 100%)',
        }}
      />

      {/* Top Header Bar */}
      <header className="relative z-10 flex items-center justify-between w-full max-w-6xl mx-auto shrink-0 border-b border-white/10 pb-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-[3px] bg-[#F59E0B] flex items-center justify-center shrink-0">
            <Crown className="w-5 h-5 text-[#0D0420]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-[0.22em] text-amber-300 font-bold truncate">
              LỄ TRAO GIẢI CHÍNH THỨC · GRAND FINALE
            </div>
            <h1 className="text-sm sm:text-base font-black tracking-tight text-white truncate">
              Beyond The Internet 2027 · Bục Vinh Danh Quán Quân
            </h1>
          </div>
        </div>

        {showControls ? (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={triggerMoreConfetti}
              className="min-h-[44px] px-3.5 py-2 rounded-[3px] fluent-acrylic-subpanel hover:bg-amber-500/20 text-amber-300 border border-amber-400/50 font-mono text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Thả pháo hoa và phát nhạc khải hoàn"
            >
              <Sparkles className="w-4 h-4 text-[#F59E0B]" />
              <span className="hidden sm:inline">Thả Pháo Hoa</span>
            </button>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="min-w-[44px] min-h-[44px] p-2 rounded-[3px] fluent-acrylic-subpanel hover:bg-white/15 text-white/75 hover:text-white border border-white/15 transition cursor-pointer flex items-center justify-center"
                title="Đóng màn hình vinh danh (Phím Esc)"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        ) : (
          <span className="text-xs font-mono font-bold uppercase tracking-widest text-amber-300 shrink-0">
            CHAMPIONSHIP HONORS
          </span>
        )}
      </header>

      {/* Main Center Stage: Olympic 3-Step Victory Podium */}
      <main className="relative z-10 flex flex-col items-center justify-start max-w-6xl mx-auto w-full py-5 sm:py-7">
        {/* Unboxed Ceremony Headline */}
        <div className="text-center space-y-1.5 mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-2 text-amber-300 font-mono text-xs sm:text-sm font-black tracking-[0.22em] uppercase">
            <Trophy className="w-4 h-4 text-[#F59E0B]" />
            <span>VINH DANH TOP 3 KHÁN GIẢ XUẤT SẮC NHẤT</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white font-mono">
            Nhà Vô Địch Beyond The Internet 2027
          </h2>
          <p className="text-xs font-mono text-[#B6A6D8]">
            Tổng hợp điểm số trực tiếp từ toàn bộ khán giả tham gia đấu trường
          </p>
        </div>

        {/* 3-Step Podium Grid (#2 Silver Left · #1 Gold Center · #3 Bronze Right) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 lg:gap-7 items-end w-full pt-2">
          {/* RANK 2 - SILVER (#E2E8F0) */}
          <div
            data-finale-rank="2"
            className="order-2 md:order-1 flex flex-col justify-between p-5 sm:p-6 fluent-acrylic-panel rounded-[4px] border border-[#E2E8F0]/45 backdrop-blur-2xl shadow-2xl relative overflow-hidden animate-podium-rise-delayed-1 md:min-h-[315px]"
          >
            <div className="h-1.5 w-full bg-[#E2E8F0] absolute top-0 left-0 right-0" />
            <div className="pt-1">
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="w-11 h-11 rounded-[2px] bg-[#E2E8F0] text-[#0D0420] font-black font-mono text-xl flex items-center justify-center tabular-nums">
                  #2
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-[#E2E8F0]">
                  <Medal className="w-4 h-4 text-[#E2E8F0]" />
                  <span>Á Quân 1 · Bạc</span>
                </span>
              </div>

              <h3 className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight truncate">
                {runner1 ? runner1.name : 'Đang cập nhật'}
              </h3>
              <p className="text-xs font-mono text-[#B6A6D8] mt-1 tabular-nums">
                MSSV: <strong className="text-[#E2E8F0]">{runner1?.mssv || 'N/A'}</strong>
                {runner1?.teamName ? (
                  <>
                    {' '}· <span>{runner1.teamName}</span>
                  </>
                ) : null}
              </p>
            </div>

            <div className="space-y-3 pt-4 mt-4 border-t border-white/10 tabular-nums">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-mono text-white/60 uppercase font-bold">Tổng Điểm</span>
                <span className="text-3xl sm:text-4xl font-black text-[#E2E8F0] font-mono">
                  {runner1 ? runner1.totalScore.toLocaleString('en-US') : 0}{' '}
                  <span className="text-xs text-white/50 font-normal">pts</span>
                </span>
              </div>

              <div className="grid grid-cols-2 divide-x divide-white/10 rounded-[3px] border border-white/10 fluent-acrylic-subpanel text-xs font-mono">
                <div className="p-2 text-center">
                  <span className="text-[10px] text-white/55 block font-bold uppercase">Chính xác</span>
                  <span className="text-emerald-400 font-black">
                    {runner1 && typeof runner1.accuracyRate === 'number'
                      ? `${Math.round(runner1.accuracyRate)}%`
                      : '--'}
                  </span>
                </div>
                <div className="p-2 text-center">
                  <span className="text-[10px] text-white/55 block font-bold uppercase">Tốc độ TB</span>
                  <span className="text-[#E2E8F0] font-black">
                    {runner1?.avgLatency ? `${runner1.avgLatency.toFixed(2)}s` : '--'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* RANK 1 - GOLD CHAMPION (#F59E0B) */}
          <div
            data-finale-rank="1"
            className="order-1 md:order-2 flex flex-col justify-between p-6 sm:p-7 fluent-acrylic-panel rounded-[4px] border border-[#F59E0B] backdrop-blur-2xl ring-1 ring-amber-400/50 shadow-[0_0_45px_rgba(245,158,11,0.22)] relative overflow-hidden animate-podium-rise md:min-h-[405px]"
          >
            <div className="h-2 w-full bg-[#F59E0B] absolute top-0 left-0 right-0" />
            <div className="pt-1">
              <div className="flex items-center justify-between gap-2 mb-5">
                <span className="w-12 h-12 rounded-[2px] bg-[#F59E0B] text-[#0D0420] font-black font-mono text-2xl flex items-center justify-center tabular-nums">
                  #1
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-mono font-black uppercase tracking-widest text-amber-300">
                  <Crown className="w-4 h-4 text-[#F59E0B]" />
                  <span>QUÁN QUÂN · VÀNG</span>
                </span>
              </div>

              <h3 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white font-mono tracking-tight truncate">
                {winner.name}
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-amber-200/85 mt-1.5 tabular-nums">
                <span>
                  MSSV: <strong className="text-[#F59E0B]">{winner.mssv || 'N/A'}</strong>
                </span>
                {winner.teamName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Cổ vũ: {winner.teamName}</span>
                  </>
                )}
              </div>
            </div>

            <div className="space-y-3 pt-5 mt-5 border-t border-amber-400/30 tabular-nums">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-mono text-amber-200 uppercase font-bold">
                  Tổng Điểm Kỷ Lục
                </span>
                <span className="text-4xl sm:text-5xl font-black text-[#F59E0B] font-mono tracking-tight">
                  {winner.totalScore.toLocaleString('en-US')}{' '}
                  <span className="text-sm text-amber-200/70 font-normal">pts</span>
                </span>
              </div>

              <div className="grid grid-cols-3 divide-x divide-white/10 rounded-[3px] border border-amber-400/35 fluent-acrylic-subpanel text-xs font-mono">
                <div className="p-2.5 text-center">
                  <span className="text-[10px] text-emerald-300/85 flex items-center justify-center gap-1 font-bold uppercase mb-0.5">
                    <Target className="w-3 h-3" /> Chính xác
                  </span>
                  <span className="text-white font-black text-sm">
                    {typeof winner.accuracyRate === 'number' ? `${Math.round(winner.accuracyRate)}%` : '100%'}
                  </span>
                </div>
                <div className="p-2.5 text-center">
                  <span className="text-[10px] text-sky-300/85 flex items-center justify-center gap-1 font-bold uppercase mb-0.5">
                    <Zap className="w-3 h-3" /> Phản xạ
                  </span>
                  <span className="text-white font-black text-sm">
                    {winner.avgLatency ? `${winner.avgLatency.toFixed(2)}s` : '1.85s'}
                  </span>
                </div>
                <div className="p-2.5 text-center">
                  <span className="text-[10px] text-amber-300/85 flex items-center justify-center gap-1 font-bold uppercase mb-0.5">
                    <Award className="w-3 h-3" /> Câu đúng
                  </span>
                  <span className="text-[#F59E0B] font-black text-sm">
                    {winner.correctAnswersCount ?? 'Top 1'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* RANK 3 - BRONZE (#D97706) */}
          <div
            data-finale-rank="3"
            className="order-3 flex flex-col justify-between p-5 sm:p-6 fluent-acrylic-panel rounded-[4px] border border-[#D97706]/55 backdrop-blur-2xl shadow-2xl relative overflow-hidden animate-podium-rise-delayed-2 md:min-h-[280px]"
          >
            <div className="h-1.5 w-full bg-[#D97706] absolute top-0 left-0 right-0" />
            <div className="pt-1">
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="w-11 h-11 rounded-[2px] bg-[#D97706] text-[#0D0420] font-black font-mono text-xl flex items-center justify-center tabular-nums">
                  #3
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-amber-300">
                  <Medal className="w-4 h-4 text-[#D97706]" />
                  <span>Á Quân 2 · Đồng</span>
                </span>
              </div>

              <h3 className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight truncate">
                {runner2 ? runner2.name : 'Đang cập nhật'}
              </h3>
              <p className="text-xs font-mono text-[#B6A6D8] mt-1 tabular-nums">
                MSSV: <strong className="text-amber-300">{runner2?.mssv || 'N/A'}</strong>
                {runner2?.teamName ? (
                  <>
                    {' '}· <span>{runner2.teamName}</span>
                  </>
                ) : null}
              </p>
            </div>

            <div className="space-y-3 pt-4 mt-4 border-t border-white/10 tabular-nums">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-mono text-white/60 uppercase font-bold">Tổng Điểm</span>
                <span className="text-3xl sm:text-4xl font-black text-[#D97706] font-mono">
                  {runner2 ? runner2.totalScore.toLocaleString('en-US') : 0}{' '}
                  <span className="text-xs text-white/50 font-normal">pts</span>
                </span>
              </div>

              <div className="grid grid-cols-2 divide-x divide-white/10 rounded-[3px] border border-white/10 fluent-acrylic-subpanel text-xs font-mono">
                <div className="p-2 text-center">
                  <span className="text-[10px] text-white/55 block font-bold uppercase">Chính xác</span>
                  <span className="text-emerald-400 font-black">
                    {runner2 && typeof runner2.accuracyRate === 'number'
                      ? `${Math.round(runner2.accuracyRate)}%`
                      : '--'}
                  </span>
                </div>
                <div className="p-2 text-center">
                  <span className="text-[10px] text-white/55 block font-bold uppercase">Tốc độ TB</span>
                  <span className="text-amber-200 font-black">
                    {runner2?.avgLatency ? `${runner2.avgLatency.toFixed(2)}s` : '--'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 w-full max-w-6xl mx-auto flex items-center justify-between pt-3 border-t border-white/10 text-[11px] font-mono text-white/45 shrink-0">
        <span>BEYOND THE INTERNET 2027 · VICTORY CEREMONY</span>
        <span>HỘI TRƯỜNG TRỰC TIẾP</span>
      </footer>
    </div>
  );
};
