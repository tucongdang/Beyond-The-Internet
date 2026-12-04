import React, { useState, useEffect, useMemo, useId } from 'react';
import { GameState } from '../types';
import { Sparkles, Trophy, Dices, Volume2, VolumeX, Timer } from 'lucide-react';
import { soundFx } from '../services/audioEffects';
import confetti from '../utils/confetti';
import { vibrateGrandCelebration } from '../utils/hapticUtils';
import { getProjectorTheme } from '../utils/themeUtils';
import { getUserDisplayUid } from '../utils/uidUtils';
import { getSecureRandomChars } from '../utils/cryptoUtils';
import { computeLuckyDrawSpinProgress, LUCKY_DRAW_SPIN_DURATION_MS } from '../utils/luckyDrawAudioUtils';

export const LuckyDrawProjector: React.FC<{ gameState: GameState; isVirtual?: boolean }> = ({
  gameState,
  isVirtual = false,
}) => {
  const audioOwnerId = useId();
  const luckyDraw = gameState.lucky_draw || { status: 'IDLE', winner: null };
  const activeAutoStop = Boolean(luckyDraw.auto_stop_on_music_end ?? gameState.lucky_draw_auto_stop_on_music_end);
  const activeSpinSeed = luckyDraw.seed ?? luckyDraw.draw_timestamp ?? null;
  const [randomString, setRandomString] = useState('XXXXXXXXXX');
  const [randomName, setRandomName] = useState('XXXXXXXXXXXXXXXX');
  const [localMuted, setLocalMuted] = useState(false);
  const [musicState, setMusicState] = useState(() => soundFx.getLuckyDrawMusicState());
  const [spinProgress, setSpinProgress] = useState<{ progressRatio: number; remainingSec: number; durationSec: number }>({
    progressRatio: 0,
    remainingSec: LUCKY_DRAW_SPIN_DURATION_MS / 1000,
    durationSec: LUCKY_DRAW_SPIN_DURATION_MS / 1000,
  });

  const theme = useMemo(() => getProjectorTheme(gameState.projectorTheme), [gameState.projectorTheme]);

  useEffect(() => {
    if (isVirtual) return;
    return soundFx.subscribeLuckyDrawMusic(setMusicState);
  }, [isVirtual]);

  useEffect(() => {
    if (isVirtual) return;
    soundFx.syncLuckyDrawMusic({
      ownerId: audioOwnerId,
      drawStatus: luckyDraw.status,
      isLuckyDrawActive: gameState.active_module === 'LUCKY_DRAW' || luckyDraw.status !== 'IDLE',
      adminMusicMuted: Boolean(gameState.lucky_draw_music_muted),
      localMuted,
      spinSeed: activeSpinSeed,
      autoStopOnMusicEnd: activeAutoStop,
    });
  }, [
    isVirtual,
    audioOwnerId,
    luckyDraw.status,
    gameState.active_module,
    gameState.lucky_draw_music_muted,
    localMuted,
    activeSpinSeed,
    activeAutoStop,
  ]);

  useEffect(() => {
    if (isVirtual) return;
    return () => {
      soundFx.stopLuckyDrawMusic(audioOwnerId);
    };
  }, [isVirtual, audioOwnerId]);

  useEffect(() => {
    if (isVirtual || luckyDraw.status !== 'SPINNING' || !activeAutoStop) {
      const durSec = musicState.durationSec || LUCKY_DRAW_SPIN_DURATION_MS / 1000;
      setSpinProgress({
        progressRatio: 0,
        remainingSec: durSec,
        durationSec: durSec,
      });
      return;
    }

    const durationMs =
      luckyDraw.spin_duration_ms ||
      Math.round((musicState.durationSec || LUCKY_DRAW_SPIN_DURATION_MS / 1000) * 1000);
    const spinStartedAt = luckyDraw.draw_timestamp || Date.now();

    const update = () => {
      const liveState = soundFx.getLuckyDrawMusicState();
      const elapsedMs =
        liveState.isPlaying && liveState.currentTimeSec > 0
          ? liveState.currentTimeSec * 1000
          : Date.now() - spinStartedAt;
      const calc = computeLuckyDrawSpinProgress({
        elapsedMs,
        durationMs,
        isAudioActivelyPlaying: liveState.isPlaying,
      });
      setSpinProgress({
        progressRatio: calc.progressRatio,
        remainingSec: calc.remainingSec,
        durationSec: calc.durationMs / 1000,
      });
    };

    update();
    const timer = setInterval(update, 200);
    return () => clearInterval(timer);
  }, [isVirtual, luckyDraw.status, luckyDraw.draw_timestamp, luckyDraw.spin_duration_ms, activeAutoStop, activeSpinSeed]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (luckyDraw.status === 'SPINNING') {
      if (!isVirtual) {
        soundFx.playTick(false);
      }
      interval = setInterval(() => {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        const resMSSV = getSecureRandomChars(8, chars);
        const resName = getSecureRandomChars(15, chars);
        setRandomString(resMSSV);
        setRandomName(resName);
      }, 50); // fast change
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [luckyDraw.status, isVirtual]);

  useEffect(() => {
    if (isVirtual) return;
    if (luckyDraw.status === 'REVEALED') {
      soundFx.playReveal(); // winning sound
      vibrateGrandCelebration();
      
      // Celebratory Confetti Animation
      const duration = 4 * 1000;
      const end = Date.now() + duration;

      const frame = () => {
        confetti({
          particleCount: 5,
          angle: 60,
          spread: 55,
          origin: { x: 0, y: 0.8 },
          colors: ['#F7CAC9', '#EBC7D6', '#E2DBEC', '#FFFFFF', '#FFD700']
        });
        confetti({
          particleCount: 5,
          angle: 120,
          spread: 55,
          origin: { x: 1, y: 0.8 },
          colors: ['#F7CAC9', '#EBC7D6', '#E2DBEC', '#FFFFFF', '#FFD700']
        });

        if (Date.now() < end) {
          requestAnimationFrame(frame);
        }
      };
      
      // Fire a big burst initially
      confetti({
        particleCount: 150,
        spread: 100,
        origin: { y: 0.6 },
        colors: ['#F7CAC9', '#EBC7D6', '#E2DBEC', '#FFFFFF', '#FFD700'],
        zIndex: 100
      });

      frame();
    }
  }, [luckyDraw.status]);

  return (
    <div
      id="projector-lucky-draw-stage"
      className="relative z-10 w-full max-w-5xl mx-auto flex-1 flex flex-col min-h-[58vh] items-center justify-center p-6 md:p-8 lg:p-12 rounded-[4px] fluent-acrylic-panel transition-all duration-300 animate-fadeIn"
    >
      {/* Audio Status & Local Mute Control (Top-Left, clear of Top-Right Exit button) */}
      <div className="absolute top-3 left-4 z-30 flex items-center gap-2 flex-wrap">
        <button
          type="button"
          id="btn-projector-lucky-draw-music-mute"
          onClick={() => {
            const nextMuted = !localMuted;
            setLocalMuted(nextMuted);
            if (!nextMuted) {
              soundFx.unlockLuckyDrawMusic();
            }
          }}
          className={`min-h-[38px] px-3 py-1.5 rounded-[2px] font-mono text-[11px] font-bold flex items-center gap-1.5 border transition cursor-pointer whitespace-nowrap ${
            gameState.lucky_draw_music_muted || localMuted
              ? 'bg-rose-950/75 text-rose-200 border-rose-400/50 hover:bg-rose-900/80'
              : musicState.isPlaying
              ? 'bg-emerald-950/75 text-emerald-200 border-emerald-400/50 hover:bg-emerald-900/80'
              : 'bg-[#100526] text-white/80 border-white/15 hover:bg-white/10 hover:text-white'
          }`}
          title={localMuted ? 'Bật lại nhạc quay số trên màn chiếu này' : 'Tắt nhạc quay số trên màn chiếu này'}
        >
          {gameState.lucky_draw_music_muted || localMuted ? (
            <VolumeX className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Volume2 className={`w-3.5 h-3.5 shrink-0 ${musicState.isPlaying ? 'text-emerald-300' : ''}`} />
          )}
          <span>
            {gameState.lucky_draw_music_muted
              ? 'Admin đã tắt nhạc'
              : localMuted
              ? 'Đã tắt tiếng cục bộ'
              : !musicState.globalSoundEnabled
              ? 'Âm thanh chung đang tắt'
              : musicState.isPlaying && musicState.activeTrack === 'waiting'
              ? 'Đang phát: Nhạc chờ'
              : musicState.isPlaying && musicState.activeTrack === 'spinning'
              ? 'Đang phát: Nhạc quay'
              : luckyDraw.status === 'REVEALED'
              ? 'Đã dừng nhạc (Công bố)'
              : 'Nhạc quay sẵn sàng'}
          </span>
        </button>

        {!gameState.lucky_draw_music_muted && !localMuted && (!musicState.globalSoundEnabled || musicState.volume <= 0.01) && (
          <button
            type="button"
            id="btn-projector-lucky-draw-music-enable-global"
            onClick={() => soundFx.unlockLuckyDrawMusic(true)}
            className="min-h-[38px] px-3 py-1.5 rounded-[2px] bg-[#F59E0B] hover:bg-amber-400 text-[#0D0420] font-mono text-[11px] font-bold cursor-pointer whitespace-nowrap"
          >
            {!musicState.globalSoundEnabled ? 'Bật âm thanh hệ thống' : 'Tăng âm lượng nhạc'}
          </button>
        )}

        {(musicState.autoplayBlocked || musicState.reason === 'awaiting_spin_interaction') &&
          !gameState.lucky_draw_music_muted &&
          !localMuted &&
          musicState.globalSoundEnabled &&
          musicState.volume > 0.01 && (
          <button
            type="button"
            id="btn-projector-lucky-draw-music-unlock"
            onClick={() => soundFx.unlockLuckyDrawMusic(true)}
            className="min-h-[38px] px-3 py-1.5 rounded-[2px] bg-[#F59E0B] hover:bg-amber-400 text-[#0D0420] font-mono text-[11px] font-bold cursor-pointer whitespace-nowrap"
          >
            Nhấn để bật nhạc quay số
          </button>
        )}

        {musicState.error && !gameState.lucky_draw_music_muted && !localMuted && (
          <button
            type="button"
            onClick={() => soundFx.unlockLuckyDrawMusic(true)}
            className="min-h-[38px] px-3 py-1.5 rounded-[2px] bg-rose-600 hover:bg-rose-500 text-white font-mono text-[11px] font-bold cursor-pointer whitespace-nowrap"
            title={musicState.error}
          >
            {musicState.error} · Thử lại
          </button>
        )}
      </div>

      {/* Unboxed Filter Strip */}
      {luckyDraw.filter_label && (
        <div className="mb-6 animate-fadeIn text-center">
          <div className="inline-flex items-center gap-2 text-amber-300 text-xs sm:text-sm md:text-base font-mono font-bold tracking-wider uppercase">
            <Sparkles className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <span>{luckyDraw.filter_label}</span>
            {luckyDraw.eligible_count !== undefined && (
              <>
                <span className="text-white/25" aria-hidden="true">·</span>
                <span className="text-white/75 text-xs sm:text-sm font-bold tabular-nums">
                  {luckyDraw.eligible_count} ứng viên
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {luckyDraw.status === 'IDLE' && (
        <div className="flex flex-col items-center justify-center space-y-6 md:space-y-8 w-full">
          <div className="w-16 h-16 md:w-20 md:h-20 rounded-[4px] fluent-acrylic-subpanel flex items-center justify-center text-[#F7CAC9]">
            <Sparkles className="w-8 h-8 md:w-10 md:h-10" />
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-black text-white tracking-widest uppercase text-center leading-tight [text-wrap:balance]">
            QUAY SỐ <span className={theme.accentText}>MAY MẮN</span>
          </h1>
          <div className="space-y-2 text-center opacity-50 overflow-hidden w-full">
            <h2 className="text-base md:text-xl font-mono uppercase tracking-[0.2em] text-[#B6A6D8]">
              Mã định danh trúng giải
            </h2>
            <p className="text-xl md:text-2xl font-mono font-bold tabular-nums text-white/70">UID: XXXXXXXXXX</p>
          </div>
        </div>
      )}

      {luckyDraw.status === 'SPINNING' && (
        <div className="flex flex-col items-center justify-center space-y-6 md:space-y-8 w-full">
          <div className="w-14 h-14 md:w-16 md:h-16 rounded-[3px] fluent-acrylic-subpanel flex items-center justify-center">
            <Dices className={`w-8 h-8 md:w-9 md:h-9 ${theme.accentText}`} />
          </div>
          <div className="text-lg md:text-2xl lg:text-3xl font-bold text-white/75 uppercase tracking-widest font-mono text-center">
            Đang Quay Số Mã Định Danh...
          </div>
          <div
            className={`text-3xl sm:text-5xl md:text-6xl xl:text-[5.25rem] font-black ${theme.accentText} uppercase tracking-widest font-mono fluent-acrylic-subpanel px-8 md:px-14 py-5 md:py-7 rounded-[4px] border-amber-400/40 truncate max-w-[92%] text-center tabular-nums`}
          >
            UID: {randomString}
          </div>
          {activeAutoStop && (
            <div
              id="projector-lucky-draw-auto-progress"
              className="w-full max-w-md space-y-2 px-4 py-3 rounded-[3px] fluent-acrylic-subpanel border-amber-400/35"
            >
              <div className="flex items-center justify-between text-xs sm:text-sm font-mono tabular-nums">
                <span className="text-amber-300 font-bold flex items-center gap-1.5">
                  <Timer className="w-4 h-4 shrink-0" />
                  <span>Tự động chốt khi hết nhạc</span>
                </span>
                <span className="text-white font-bold">
                  Còn {spinProgress.remainingSec.toFixed(1)}s
                </span>
              </div>
              <div className="w-full h-2 rounded-[2px] bg-[#0D0420] overflow-hidden border border-white/10">
                <div
                  className="h-full bg-[#F59E0B] transition-all duration-200 ease-out"
                  style={{ width: `${Math.round(spinProgress.progressRatio * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {luckyDraw.status === 'REVEALED' && luckyDraw.winner && (
        <div className="flex flex-col items-center justify-center space-y-6 md:space-y-8 animate-fadeIn z-10 w-full px-4">
          <div className="inline-flex items-center justify-center w-20 h-20 md:w-24 md:h-24 fluent-acrylic-subpanel rounded-[4px] border-amber-400/50 shrink-0">
            <Trophy className="w-10 h-10 md:w-12 md:h-12 text-[#F59E0B]" />
          </div>

          <div className="text-center space-y-5 md:space-y-6 w-full max-w-5xl">
            <h2 className="text-xl md:text-3xl text-amber-300 font-black tracking-[0.22em] uppercase">
              Mã Định Danh May Mắn Trúng Giải
            </h2>

            <div className="inline-block my-2 max-w-full">
              <span className="inline-block text-3xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-[5.25rem] font-black font-mono text-white fluent-acrylic-subpanel border border-[#F59E0B]/60 px-8 md:px-14 py-5 md:py-7 rounded-[4px] tracking-wider break-all tabular-nums ring-1 ring-amber-400/30">
                {getUserDisplayUid(luckyDraw.winner)}
              </span>
            </div>

            <div className="pt-2">
              <span className="text-xs sm:text-sm font-mono text-[#B6A6D8]">
                Thông tin cá nhân sinh viên được bảo mật theo quy định
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
