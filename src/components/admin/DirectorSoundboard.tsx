import React, { useState, useEffect, useCallback } from 'react';
import {
  Volume2,
  VolumeX,
  Bell,
  Trophy,
  Zap,
  Sparkles,
  AlertOctagon,
  Sliders,
  Radio,
  Tv,
  Headphones,
} from 'lucide-react';
import { soundFx, DirectorSoundCue } from '../../services/audioEffects';
import { syncService } from '../../services/syncService';
import { vibrateTap, vibrateSuccess, vibrateWarning } from '../../utils/hapticUtils';
import { GameState } from '../../types';

export interface DirectorSoundboardProps {
  gameState: GameState;
  triggerToast?: (message: string) => void;
  compact?: boolean;
  enableShortcuts?: boolean;
  className?: string;
}

interface SoundPadDef {
  cue: DirectorSoundCue;
  label: string;
  sublabel: string;
  shortcut: string;
  keyNum: string;
  accentClass: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SOUND_PADS: SoundPadDef[] = [
  {
    cue: 'APPLAUSE',
    label: 'Vỗ Tay Hội Trường',
    sublabel: 'Khích lệ khán giả',
    shortcut: 'Alt+1',
    keyNum: '1',
    accentClass: 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/15 hover:border-emerald-400',
    icon: Sparkles,
  },
  {
    cue: 'SUSPENSE',
    label: 'Hồi Hộp Suspense',
    sublabel: '5 giây quyết định',
    shortcut: 'Alt+2',
    keyNum: '2',
    accentClass: 'border-amber-500/40 text-amber-300 hover:bg-amber-500/15 hover:border-amber-400',
    icon: Zap,
  },
  {
    cue: 'TING',
    label: 'Ting Chính Xác',
    sublabel: 'Chuông báo đúng',
    shortcut: 'Alt+3',
    keyNum: '3',
    accentClass: 'border-sky-500/40 text-sky-300 hover:bg-sky-500/15 hover:border-sky-400',
    icon: Bell,
  },
  {
    cue: 'BUZZER',
    label: 'Còi Hết Giờ / Sai',
    sublabel: 'Gong khóa đáp án',
    shortcut: 'Alt+4',
    keyNum: '4',
    accentClass: 'border-rose-500/40 text-rose-300 hover:bg-rose-500/15 hover:border-rose-400',
    icon: AlertOctagon,
  },
  {
    cue: 'VICTORY',
    label: 'Khải Hoàn Vinh Quang',
    sublabel: 'Lễ trao giải Top 3',
    shortcut: 'Alt+5',
    keyNum: '5',
    accentClass: 'border-[#F59E0B]/60 text-[#F59E0B] hover:bg-amber-500/20 hover:border-[#F59E0B]',
    icon: Trophy,
  },
];

export const DirectorSoundboard: React.FC<DirectorSoundboardProps> = React.memo(({
  gameState,
  triggerToast,
  compact = false,
  enableShortcuts = true,
  className = '',
}) => {
  const [sfxVolume, setSfxVolume] = useState<number>(() => soundFx.getVolume());
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(() => soundFx.isEnabled());
  const [duckingEnabled, setDuckingEnabled] = useState<boolean>(() => soundFx.isDuckingEnabled());
  const [isDuckingActive, setIsDuckingActive] = useState<boolean>(() => soundFx.isCurrentlyDucking());
  const [auditionLocally, setAuditionLocally] = useState<boolean>(true);
  const [lastTriggeredCue, setLastTriggeredCue] = useState<DirectorSoundCue | null>(null);

  useEffect(() => {
    const unsubVol = soundFx.subscribeVolume(setSfxVolume);
    const unsubEnabled = soundFx.subscribeEnabled(setSfxEnabled);
    const unsubDuck = soundFx.subscribeDucking((st) => {
      setDuckingEnabled(st.enabled);
      setIsDuckingActive(st.isDucking);
    });
    return () => {
      unsubVol();
      unsubEnabled();
      unsubDuck();
    };
  }, []);

  const triggerCue = useCallback((cue: DirectorSoundCue) => {
    if (cue === 'VICTORY') {
      vibrateSuccess();
    } else if (cue === 'BUZZER') {
      vibrateWarning();
    } else {
      vibrateTap();
    }

    if (!sfxEnabled) {
      soundFx.setEnabled(true);
    }

    // Play immediately with optional local audition & automatic background audio ducking
    soundFx.playDirectorPad(cue, {
      auditionLocally,
      duck: duckingEnabled,
    });

    // Broadcast stage cue to Projector view speakers + confetti where applicable
    syncService.updateGameState({
      projector_effect: {
        type: cue,
        timestamp: Date.now(),
      },
    });

    setLastTriggeredCue(cue);
    setTimeout(() => {
      setLastTriggeredCue((prev) => (prev === cue ? null : prev));
    }, 900);

    const padMeta = SOUND_PADS.find((p) => p.cue === cue);
    if (triggerToast && padMeta) {
      triggerToast(`Đã phát hiệu ứng sân khấu: ${padMeta.label}`);
    }
  }, [auditionLocally, duckingEnabled, sfxEnabled, triggerToast]);

  // Keyboard shortcuts Alt+1..Alt+5 for ultra-fast stage cueing
  useEffect(() => {
    if (!enableShortcuts || typeof window === 'undefined') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const matched = SOUND_PADS.find((p) => p.keyNum === e.key);
      if (matched) {
        e.preventDefault();
        triggerCue(matched.cue);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableShortcuts, triggerCue]);

  const handleToggleCeremonyPodium = () => {
    vibrateSuccess();
    const nextSummary = !gameState.show_summary;
    if (nextSummary) {
      soundFx.playDirectorPad('VICTORY', { auditionLocally, duck: duckingEnabled });
    } else {
      soundFx.playClick();
    }
    syncService.updateGameState({
      show_summary: nextSummary,
      projector_view_mode: nextSummary ? 'LEADERBOARD' : 'DEFAULT',
      leaderboard_view_mode: 'PODIUM',
      ...(nextSummary
        ? { projector_effect: { type: 'VICTORY', timestamp: Date.now() } }
        : {}),
    });
    triggerToast?.(
      nextSummary
        ? 'Đã bật Bục Vinh Danh Top 3 trên màn chiếu'
        : 'Đã thu gọn Bục Vinh Danh về màn hình thi đấu'
    );
  };

  return (
    <section
      id="director-soundboard-hud"
      aria-label="Bảng Âm Thanh Trường Quay Đạo Diễn"
      className={`fluent-acrylic-panel p-4 rounded-[4px] border border-white/10 space-y-3.5 ${className}`}
    >
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          <div className="fluent-acrylic-subpanel w-8 h-8 rounded-[3px] border border-[#F59E0B]/40 text-[#F59E0B] flex items-center justify-center shrink-0">
            <Radio className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider truncate">
                Soundboard Đạo Diễn
              </h3>
              <span className="text-white/25">·</span>
              <span
                data-ducking-active={isDuckingActive ? 'true' : 'false'}
                className={`text-[10px] font-mono font-bold uppercase ${
                  isDuckingActive ? 'text-amber-300' : 'text-emerald-400'
                }`}
              >
                {isDuckingActive ? 'Đang hạ nhạc nền' : 'Sẵn sàng (<10ms)'}
              </span>
            </div>
            <p className="text-[11px] text-white/50 font-mono truncate">
              1-chạm phát ra sân khấu &amp; phím tắt Alt+1–5
            </p>
          </div>
        </div>

        {/* Local Audition + Audio Ducking Quick Switches */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            id="btn-soundboard-toggle-audition"
            onClick={() => {
              vibrateTap();
              setAuditionLocally((prev) => !prev);
            }}
            aria-pressed={auditionLocally}
            className={`fluent-acrylic-subpanel min-h-[36px] px-2.5 py-1 rounded-[3px] font-mono text-[10px] font-bold border transition flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              auditionLocally
                ? 'border-sky-400/50 text-sky-300'
                : 'border-white/10 text-white/45 hover:text-white'
            }`}
            title="Bật/Tắt nghe kiểm âm trực tiếp trên máy Đạo diễn"
          >
            <Headphones className="w-3 h-3" />
            <span>{auditionLocally ? 'Kiểm âm: BẬT' : 'Kiểm âm: TẮT'}</span>
          </button>

          <button
            type="button"
            id="btn-soundboard-toggle-ducking"
            onClick={() => {
              vibrateTap();
              soundFx.setDuckingEnabled(!duckingEnabled);
            }}
            aria-pressed={duckingEnabled}
            className={`fluent-acrylic-subpanel min-h-[36px] px-2.5 py-1 rounded-[3px] font-mono text-[10px] font-bold border transition flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              duckingEnabled
                ? 'border-amber-400/50 text-amber-300'
                : 'border-white/10 text-white/45 hover:text-white'
            }`}
            title="Tự động hạ âm lượng nhạc nền khi phát hiệu ứng Soundboard"
          >
            <Sliders className="w-3 h-3" />
            <span>{duckingEnabled ? 'Ducking: BẬT' : 'Ducking: TẮT'}</span>
          </button>
        </div>
      </div>

      {/* 5 One-Tap Studio SFX Pads */}
      <div className={`grid gap-2 ${compact ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-1 sm:grid-cols-2'}`}>
        {SOUND_PADS.map((pad, idx) => {
          const Icon = pad.icon;
          const isJustFired = lastTriggeredCue === pad.cue;
          const isFullSpan = !compact && idx === SOUND_PADS.length - 1;
          return (
            <button
              key={pad.cue}
              id={`btn-soundboard-pad-${pad.cue.toLowerCase()}`}
              type="button"
              onClick={() => triggerCue(pad.cue)}
              className={`fluent-acrylic-subpanel min-h-[48px] p-2.5 rounded-[3px] border text-left transition flex items-center justify-between gap-2 cursor-pointer active:scale-[0.98] ${
                pad.accentClass
              } ${isJustFired ? 'ring-1 ring-white/60 bg-white/10' : ''} ${
                isFullSpan ? 'sm:col-span-2' : ''
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-mono font-bold text-white truncate">
                    {pad.label}
                  </div>
                  <div className="text-[10px] font-mono text-white/50 truncate">
                    {pad.sublabel}
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-mono font-bold text-white/45 shrink-0 tabular-nums">
                [{pad.shortcut}]
              </span>
            </button>
          );
        })}
      </div>

      {/* Volume Bar + 1-Tap Victory Podium Ceremony Switch */}
      <div className="pt-2.5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              soundFx.setEnabled(!sfxEnabled);
            }}
            className="fluent-acrylic-subpanel min-w-[36px] min-h-[36px] p-1.5 rounded-[3px] border border-white/10 text-white/80 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
            title={sfxEnabled ? 'Tắt âm thanh tổng' : 'Bật âm thanh tổng'}
            aria-label={sfxEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {sfxEnabled ? <Volume2 className="w-4 h-4 text-sky-400" /> : <VolumeX className="w-4 h-4 text-rose-400" />}
          </button>

          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            aria-label="Âm lượng Soundboard"
            value={sfxEnabled ? sfxVolume : 0}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (!sfxEnabled && v > 0) soundFx.setEnabled(true);
              soundFx.setVolume(v);
            }}
            className="w-full h-2 bg-white/10 rounded-[2px] appearance-none cursor-pointer accent-[#F59E0B]"
          />

          <span className="text-[11px] font-mono font-bold text-white/75 w-10 text-right tabular-nums shrink-0">
            {sfxEnabled ? `${Math.round(sfxVolume * 100)}%` : 'MUTE'}
          </span>
        </div>

        <button
          type="button"
          id="btn-soundboard-ceremony-toggle"
          onClick={handleToggleCeremonyPodium}
          className={`min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-[3px] font-mono text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
            gameState.show_summary
              ? 'bg-[#F59E0B] text-[#0D0420] border-[#F59E0B]'
              : 'fluent-acrylic-subpanel hover:bg-amber-500/15 text-amber-300 border-amber-500/45'
          }`}
        >
          <Tv className="w-3.5 h-3.5 shrink-0" />
          <span>{gameState.show_summary ? 'Đang Hiện Bục Top 3' : 'Bật Lễ Trao Giải Top 3'}</span>
        </button>
      </div>
    </section>
  );
});

DirectorSoundboard.displayName = 'DirectorSoundboard';
