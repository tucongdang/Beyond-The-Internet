import React, { useState, useEffect } from 'react';
import {
  Volume2,
  Volume1,
  VolumeX,
  Sparkles,
  Play,
  Square,
  RotateCcw,
  Music,
  Mic,
  MessageSquare,
  Activity,
} from 'lucide-react';
import { soundFx } from '../../services/audioEffects';
import { aiExplanationService } from '../../services/aiExplanationService';
import { ambientNoiseService, NoiseLevelData } from '../../services/ambientNoiseService';
import { useLanguage } from '../../hooks/useLanguage';
import { t } from '../../utils/i18n';
import { vibrateTap, vibrateSelection } from '../../utils/hapticUtils';

interface AudioSettingsPanelProps {
  isActive?: boolean;
  forceLanguage?: 'vi' | 'en';
}

export const AudioSettingsPanel: React.FC<AudioSettingsPanelProps> = ({
  isActive = true,
  forceLanguage,
}) => {
  const { localLanguage } = useLanguage();
  const effectiveLang = forceLanguage || localLanguage;

  const [sfxEnabled, setSfxEnabled] = useState<boolean>(() => soundFx.isEnabled());
  const [sfxVolume, setSfxVolume] = useState<number>(() => soundFx.getVolume());
  const [ttsVolume, setTtsVolume] = useState<number>(() => aiExplanationService.getTtsVolume());
  const [ttsPitch, setTtsPitch] = useState<number>(() => aiExplanationService.getTtsPitch());
  const [useGeminiTts, setUseGeminiTts] = useState<boolean>(() => aiExplanationService.isGeminiTtsEnabled());
  const [geminiVoice, setGeminiVoice] = useState<string>(() => aiExplanationService.getGeminiVoice());
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>(() => aiExplanationService.getSelectedVoiceURI());
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [autoSpeakAnswer, setAutoSpeakAnswer] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('bti_auto_speak_answer');
      if (saved !== null) return saved === 'true';
    }
    return true;
  });
  const [isTestingTts, setIsTestingTts] = useState<boolean>(false);

  const [subtitlesEnabled, setSubtitlesEnabled] = useState<boolean>(() => ambientNoiseService.isSubtitlesEnabled());
  const [ambientListenerEnabled, setAmbientListenerEnabled] = useState<boolean>(() => ambientNoiseService.isListenerEnabled());
  const [autoBoostEnabled, setAutoBoostEnabled] = useState<boolean>(() => ambientNoiseService.isAutoBoostEnabled());
  const [autoSubtitlesOnLoud, setAutoSubtitlesOnLoud] = useState<boolean>(() => ambientNoiseService.isAutoSubtitlesOnLoudEnabled());
  const [noiseLevel, setNoiseLevel] = useState<NoiseLevelData>(() => ambientNoiseService.getCurrentLevel());

  useEffect(() => {
    if (isActive) {
      setSfxEnabled(soundFx.isEnabled());
      setSfxVolume(soundFx.getVolume());
      setTtsVolume(aiExplanationService.getTtsVolume());
      setTtsPitch(aiExplanationService.getTtsPitch());
      setUseGeminiTts(aiExplanationService.isGeminiTtsEnabled());
      setGeminiVoice(aiExplanationService.getGeminiVoice());
      setSelectedVoiceURI(aiExplanationService.getSelectedVoiceURI());
      setAvailableVoices(aiExplanationService.getAvailableVoices());
      setSubtitlesEnabled(ambientNoiseService.isSubtitlesEnabled());
      setAmbientListenerEnabled(ambientNoiseService.isListenerEnabled());
      setAutoBoostEnabled(ambientNoiseService.isAutoBoostEnabled());
      setAutoSubtitlesOnLoud(ambientNoiseService.isAutoSubtitlesOnLoudEnabled());
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('bti_auto_speak_answer');
        if (saved !== null) setAutoSpeakAnswer(saved === 'true');
      }
    }
  }, [isActive]);

  useEffect(() => {
    const updateVoices = () => {
      setAvailableVoices(aiExplanationService.getAvailableVoices());
    };
    updateVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }

    const unsubEnabled = soundFx.subscribeEnabled((enabled) => setSfxEnabled(enabled));
    const unsubSfx = soundFx.subscribeVolume((vol) => setSfxVolume(vol));
    const unsubTts = aiExplanationService.subscribeTtsVolume((vol) => setTtsVolume(vol));
    const unsubPitch = aiExplanationService.subscribeTtsPitch((pitch) => setTtsPitch(pitch));
    const unsubGeminiTts = aiExplanationService.subscribeGeminiTts((val) => setUseGeminiTts(val));
    const unsubGeminiVoice = aiExplanationService.subscribeGeminiVoice((v) => setGeminiVoice(v));
    const unsubVoice = aiExplanationService.subscribeSelectedVoice((uri) => setSelectedVoiceURI(uri));
    const unsubSpeech = aiExplanationService.subscribeSpeechState((st) => setIsTestingTts(st.active));
    const unsubSubs = ambientNoiseService.subscribeSubtitles((enabled) => setSubtitlesEnabled(enabled));
    const unsubNoise = ambientNoiseService.subscribeNoiseLevel((data) => setNoiseLevel(data));

    return () => {
      unsubEnabled();
      unsubSfx();
      unsubTts();
      unsubPitch();
      unsubGeminiTts();
      unsubGeminiVoice();
      unsubVoice();
      unsubSpeech();
      unsubSubs();
      unsubNoise();
    };
  }, []);

  const handleToggleAmbientListener = () => {
    const next = !ambientListenerEnabled;
    setAmbientListenerEnabled(next);
    ambientNoiseService.setListenerEnabled(next);
    soundFx.playClick();
    vibrateTap();
  };

  const handleToggleSubtitles = () => {
    const next = !subtitlesEnabled;
    setSubtitlesEnabled(next);
    ambientNoiseService.setSubtitlesEnabled(next);
    soundFx.playClick();
    vibrateTap();
  };

  const handleToggleAutoBoost = () => {
    const next = !autoBoostEnabled;
    setAutoBoostEnabled(next);
    ambientNoiseService.setAutoBoostEnabled(next);
    soundFx.playClick();
    vibrateTap();
  };

  const handleToggleAutoSubtitlesOnLoud = () => {
    const next = !autoSubtitlesOnLoud;
    setAutoSubtitlesOnLoud(next);
    ambientNoiseService.setAutoSubtitlesOnLoudEnabled(next);
    soundFx.playClick();
    vibrateTap();
  };

  const handleSfxVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setSfxVolume(val);
    soundFx.setVolume(val);
    if (!sfxEnabled && val > 0) {
      setSfxEnabled(true);
      soundFx.setEnabled(true);
    }
  };

  const handleToggleSfx = () => {
    const next = !sfxEnabled;
    setSfxEnabled(next);
    soundFx.setEnabled(next);
    vibrateTap();
    if (next) soundFx.playClick();
  };

  const handleTtsVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setTtsVolume(val);
    aiExplanationService.setTtsVolume(val);
  };

  const handleTtsPitchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setTtsPitch(val);
    aiExplanationService.setTtsPitch(val);
  };

  const handleSetPitchPreset = (val: number) => {
    setTtsPitch(val);
    aiExplanationService.setTtsPitch(val);
    soundFx.playClick();
    vibrateTap();
  };

  const handleVoiceSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedVoiceURI(val);
    aiExplanationService.setSelectedVoiceURI(val);
    soundFx.playClick();
    vibrateTap();
  };

  const handleToggleAutoSpeak = () => {
    const next = !autoSpeakAnswer;
    setAutoSpeakAnswer(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('bti_auto_speak_answer', String(next));
    }
    soundFx.playClick();
    vibrateTap();
  };

  const handleTestSfx = () => {
    vibrateSelection();
    soundFx.playTing();
  };

  const handleTestTts = () => {
    if (isTestingTts) {
      aiExplanationService.stopSpeech();
      setIsTestingTts(false);
      return;
    }

    setIsTestingTts(true);
    const testPhrase = effectiveLang === 'en'
      ? `This is a test of the live studio announcer voice at pitch ${ttsPitch.toFixed(2)}.`
      : `Kiểm tra thử giọng đọc phát thanh trường quay với cao độ ${ttsPitch.toFixed(2)}.`;

    aiExplanationService.speakQuestionText(
      testPhrase,
      effectiveLang,
      () => setIsTestingTts(false),
      () => setIsTestingTts(false)
    );
  };

  return (
    <div id="audio-settings-modal" className="space-y-3.5 text-left">
      {/* 1. SOUND FX VOLUME SLIDER */}
      <div className="p-3.5 sm:p-4 rounded-[3px] fluent-acrylic-subpanel border border-white/10 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-[2px] flex items-center justify-center border transition ${
                sfxEnabled && sfxVolume > 0
                  ? 'bg-sky-500/20 text-sky-300 border-sky-400/40'
                  : 'bg-white/5 text-white/40 border-white/10'
              }`}
            >
              {!sfxEnabled || sfxVolume === 0 ? (
                <VolumeX className="w-4 h-4 stroke-[2.25]" />
              ) : sfxVolume < 0.5 ? (
                <Volume1 className="w-4 h-4 stroke-[2.25]" />
              ) : (
                <Volume2 className="w-4 h-4 stroke-[2.25]" />
              )}
            </div>
            <div>
              <h4 className="text-xs font-bold text-white font-mono flex items-center gap-2">
                <span>{t('audio_sfx_title', effectiveLang)}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-[2px] bg-sky-500/20 text-sky-300 border border-sky-400/30 font-mono tabular-nums">
                  {sfxEnabled ? `${Math.round(sfxVolume * 100)}%` : 'MUTE'}
                </span>
              </h4>
              <p className="text-[10px] text-white/55">{t('audio_sfx_desc', effectiveLang)}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleSfx}
            className={`min-h-[36px] text-[10px] font-mono font-bold uppercase px-2.5 py-1 rounded-[2px] border transition cursor-pointer ${
              sfxEnabled
                ? 'bg-sky-500/20 text-sky-300 border-sky-400/40 hover:bg-sky-500/30'
                : 'bg-rose-500/20 text-rose-300 border-rose-400/40 hover:bg-rose-500/30'
            }`}
          >
            {sfxEnabled ? (effectiveLang === 'en' ? 'ON' : 'BẬT') : (effectiveLang === 'en' ? 'OFF' : 'TẮT')}
          </button>
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="flex items-center gap-3">
            <input
              id="slider-soundfx-volume"
              type="range"
              min="0"
              max="1"
              step="0.01"
              disabled={!sfxEnabled}
              value={sfxEnabled ? sfxVolume : 0}
              onChange={handleSfxVolumeChange}
              className="w-full h-2 bg-white/10 rounded-[2px] appearance-none cursor-pointer accent-sky-400 disabled:opacity-40 disabled:cursor-not-allowed"
            />
            <span className="text-xs font-mono tabular-nums text-white/80 w-10 text-right shrink-0">
              {sfxEnabled ? `${Math.round(sfxVolume * 100)}%` : '0%'}
            </span>
          </div>
        </div>

        <div className="pt-2 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={handleTestSfx}
            disabled={!sfxEnabled || sfxVolume === 0}
            className="min-h-[36px] px-3 py-1.5 text-[11px] rounded-[2px] bg-white/5 hover:bg-white/15 text-white/85 hover:text-white border border-white/15 font-mono flex items-center gap-1.5 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Play className="w-3 h-3 text-sky-400" />
            <span>{t('audio_test_sfx', effectiveLang)}</span>
          </button>
        </div>
      </div>

      {/* 2. TTS AI VOICE VOLUME SLIDER */}
      <div className="p-3.5 sm:p-4 rounded-[3px] fluent-acrylic-subpanel border border-white/10 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-[2px] flex items-center justify-center border transition ${
                ttsVolume > 0
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                  : 'bg-white/5 text-white/40 border-white/10'
              }`}
            >
              {ttsVolume === 0 ? (
                <VolumeX className="w-4 h-4 stroke-[2.25]" />
              ) : (
                <Sparkles className="w-4 h-4 text-emerald-400 stroke-[2.25]" />
              )}
            </div>
            <div>
              <h4 className="text-xs font-bold text-white font-mono flex items-center gap-2">
                <span>{t('audio_tts_title', effectiveLang)}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-[2px] bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-mono tabular-nums">
                  {ttsVolume > 0 ? `${Math.round(ttsVolume * 100)}%` : 'MUTE'}
                </span>
              </h4>
              <p className="text-[10px] text-white/55">{t('audio_tts_desc', effectiveLang)}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const nextVal = ttsVolume > 0 ? 0 : 1.0;
              setTtsVolume(nextVal);
              aiExplanationService.setTtsVolume(nextVal);
              vibrateTap();
            }}
            className={`min-h-[36px] text-[10px] font-mono font-bold uppercase px-2.5 py-1 rounded-[2px] border transition cursor-pointer ${
              ttsVolume > 0
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40 hover:bg-emerald-500/30'
                : 'bg-rose-500/20 text-rose-300 border-rose-400/40 hover:bg-rose-500/30'
            }`}
          >
            {ttsVolume > 0 ? (effectiveLang === 'en' ? 'ON' : 'BẬT') : (effectiveLang === 'en' ? 'OFF' : 'TẮT')}
          </button>
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-[11px] font-mono text-white/70 tabular-nums">
            <span>{t('audio_volume_label', effectiveLang)}</span>
            <span className="text-emerald-300 font-bold">{Math.round(ttsVolume * 100)}%</span>
          </div>
          <div className="flex items-center gap-3">
            <input
              id="slider-tts-volume"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={ttsVolume}
              onChange={handleTtsVolumeChange}
              className="w-full h-2 bg-white/10 rounded-[2px] appearance-none cursor-pointer accent-emerald-400"
            />
          </div>
        </div>

        {/* Pitch & Tone Slider */}
        <div className="space-y-2 pt-3 border-t border-white/10">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-mono text-white font-bold">
              <Music className="w-3.5 h-3.5 text-emerald-400" />
              <span>{t('audio_pitch_title', effectiveLang)}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] px-1.5 py-0.5 rounded-[2px] bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-mono font-bold tabular-nums">
                {ttsPitch < 0.85
                  ? `${t('audio_pitch_deep', effectiveLang)} (${ttsPitch.toFixed(2)}x)`
                  : ttsPitch > 1.15
                  ? `${t('audio_pitch_high', effectiveLang)} (${ttsPitch.toFixed(2)}x)`
                  : `${t('audio_pitch_normal', effectiveLang)} (${ttsPitch.toFixed(2)}x)`}
              </span>
              {ttsPitch !== 1.0 && (
                <button
                  type="button"
                  onClick={() => handleSetPitchPreset(1.0)}
                  title={t('audio_pitch_reset', effectiveLang)}
                  className="text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] bg-white/10 hover:bg-white/20 text-white/80 border border-white/10 flex items-center gap-1 cursor-pointer tabular-nums"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span>1.0x</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[10px] font-mono tabular-nums text-white/40 shrink-0">0.5x</span>
            <input
              id="slider-tts-pitch"
              type="range"
              min="0.5"
              max="2.0"
              step="0.05"
              value={ttsPitch}
              onChange={handleTtsPitchChange}
              className="w-full h-2 bg-white/10 rounded-[2px] appearance-none cursor-pointer accent-emerald-400"
            />
            <span className="text-[10px] font-mono tabular-nums text-white/40 shrink-0">2.0x</span>
          </div>

          <div className="flex items-center justify-between gap-1.5 pt-1">
            {[
              { val: 0.7, label: t('audio_pitch_deep', effectiveLang), tag: '0.7x' },
              { val: 1.0, label: t('audio_pitch_normal', effectiveLang), tag: '1.0x' },
              { val: 1.3, label: t('audio_pitch_high', effectiveLang), tag: '1.3x' },
            ].map((preset) => (
              <button
                key={preset.val}
                type="button"
                onClick={() => handleSetPitchPreset(preset.val)}
                className={`flex-1 min-h-[34px] py-1 text-[10px] font-mono tabular-nums rounded-[2px] border transition cursor-pointer ${
                  Math.abs(ttsPitch - preset.val) < 0.08
                    ? 'bg-emerald-500/25 text-emerald-300 border-emerald-400 font-bold'
                    : 'bg-white/5 hover:bg-white/10 text-white/70 border-white/10'
                }`}
              >
                {preset.label} ({preset.tag})
              </button>
            ))}
          </div>
        </div>

        {/* Engine & Voice Selection */}
        <div className="space-y-2 pt-3 border-t border-white/10">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-mono text-white font-bold">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>{effectiveLang === 'en' ? 'Voice Technology' : 'Cấu hình Công nghệ Giọng đọc'}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !useGeminiTts;
                setUseGeminiTts(next);
                aiExplanationService.setGeminiTtsEnabled(next);
                soundFx.playClick();
                vibrateTap();
              }}
              className={`min-h-[32px] text-[10px] font-mono px-2.5 py-0.5 rounded-[2px] border transition cursor-pointer flex items-center gap-1 ${
                useGeminiTts
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                  : 'bg-white/10 text-white/65 border-white/15'
              }`}
            >
              <span>
                {useGeminiTts
                  ? effectiveLang === 'en' ? '✦ Studio AI Announcer' : '✦ Phát Thanh Viên Số'
                  : effectiveLang === 'en' ? 'Browser Default' : 'Mặc định Trình duyệt'}
              </span>
            </button>
          </div>

          {useGeminiTts ? (
            <div className="space-y-1.5">
              <label htmlFor="select-gemini-voice" className="text-[11px] font-mono text-emerald-300/90 flex items-center gap-1">
                <Mic className="w-3 h-3 text-emerald-400" />
                <span>{effectiveLang === 'en' ? 'Studio Broadcast Channel' : 'Kênh giọng đọc truyền thanh số (Chuẩn Studio)'}</span>
              </label>
              <select
                id="select-gemini-voice"
                value={geminiVoice}
                onChange={(e) => {
                  const v = e.target.value;
                  setGeminiVoice(v);
                  aiExplanationService.setGeminiVoice(v);
                  soundFx.playClick();
                  vibrateTap();
                }}
                className="w-full min-h-[40px] text-base sm:text-xs font-mono bg-black/40 border border-emerald-500/30 rounded-[2px] px-2.5 py-1.5 text-emerald-200 focus:outline-none focus:border-emerald-400 cursor-pointer appearance-none"
                style={{
                  backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%2334d399' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                  backgroundPosition: 'right 0.5rem center',
                  backgroundRepeat: 'no-repeat',
                  backgroundSize: '1.25em 1.25em',
                  paddingRight: '2rem',
                }}
              >
                <option value="Kore" className="bg-slate-900 text-white">Kore (Nữ - Cân bằng, truyền cảm)</option>
                <option value="Puck" className="bg-slate-900 text-white">Puck (Nam - Trầm ấm, tự nhiên)</option>
                <option value="Charon" className="bg-slate-900 text-white">Charon (Nam - Uy quyền, phát thanh)</option>
                <option value="Fenrir" className="bg-slate-900 text-white">Fenrir (Nam - Năng động, sôi nổi)</option>
                <option value="Zephyr" className="bg-slate-900 text-white">Zephyr (Nữ - Nhẹ nhàng, mượt mà)</option>
              </select>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="select-tts-voice" className="flex items-center gap-1.5 text-xs font-mono text-white font-bold cursor-pointer">
                  <Mic className="w-3.5 h-3.5 text-white/60" />
                  <span>{t('audio_voice_select_title', effectiveLang)}</span>
                </label>
                <span className="text-[10px] font-mono tabular-nums text-white/40">
                  {availableVoices.length > 0 ? `${availableVoices.length} voices` : ''}
                </span>
              </div>
              <select
                id="select-tts-voice"
                value={selectedVoiceURI}
                onChange={handleVoiceSelectChange}
                className="w-full min-h-[40px] text-base sm:text-xs font-mono bg-black/40 border border-white/15 rounded-[2px] px-2.5 py-1.5 text-white/90 focus:outline-none focus:border-emerald-400 cursor-pointer appearance-none"
                style={{
                  backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%2334d399' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                  backgroundPosition: 'right 0.5rem center',
                  backgroundRepeat: 'no-repeat',
                  backgroundSize: '1.25em 1.25em',
                  paddingRight: '2rem',
                }}
              >
                <option value="auto" className="bg-slate-900 text-white">
                  {t('audio_voice_auto', effectiveLang)}
                </option>
                {availableVoices.length === 0 ? (
                  <option value="" disabled className="bg-slate-900 text-white/50">
                    {t('audio_voice_no_voices', effectiveLang)}
                  </option>
                ) : (
                  availableVoices.map((voice) => (
                    <option key={voice.voiceURI || voice.name} value={voice.voiceURI || voice.name} className="bg-slate-900 text-white">
                      {voice.name} ({voice.lang}){voice.default ? ' ★' : ''}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={handleTestTts}
            disabled={ttsVolume === 0}
            className={`min-h-[36px] px-3 py-1.5 text-[11px] rounded-[2px] border font-mono flex items-center gap-1.5 transition cursor-pointer ${
              isTestingTts
                ? 'bg-emerald-500/25 text-emerald-300 border-emerald-400 animate-pulse'
                : 'bg-white/5 hover:bg-white/15 text-white/85 hover:text-white border-white/15'
            } disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            {isTestingTts ? (
              <>
                <Square className="w-3 h-3 text-emerald-300" />
                <span>{effectiveLang === 'en' ? 'Stop Voice' : 'Dừng Đọc'}</span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3 text-emerald-400" />
                <span>{t('audio_test_tts', effectiveLang)}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 3. LIVE SUBTITLES TOGGLE */}
      <div className="p-3.5 rounded-[3px] fluent-acrylic-subpanel border border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[2px] bg-teal-500/15 border border-teal-500/30 text-teal-300 flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4 stroke-[2.25]" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white font-mono flex items-center gap-1.5">
              <span>{t('audio_subtitles_title', effectiveLang)}</span>
              <span
                className={`text-[9px] px-1.5 py-0.5 rounded-[2px] border font-mono ${
                  subtitlesEnabled
                    ? 'bg-teal-500/20 text-teal-300 border-teal-400/30'
                    : 'bg-white/10 text-white/50 border-white/10'
                }`}
              >
                {subtitlesEnabled ? 'ACTIVE' : 'OFF'}
              </span>
            </h4>
            <p className="text-[10px] text-white/55">{t('audio_subtitles_desc', effectiveLang)}</p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={subtitlesEnabled}
          onClick={handleToggleSubtitles}
          className={`w-11 h-6 flex items-center rounded-[2px] p-1 transition duration-200 cursor-pointer shrink-0 ${
            subtitlesEnabled ? 'bg-teal-500 justify-end' : 'bg-gray-700 justify-start'
          }`}
          title={subtitlesEnabled ? 'Tắt phụ đề trực tiếp' : 'Bật phụ đề trực tiếp'}
        >
          <div className="w-4 h-4 rounded-[2px] bg-white shadow-md" />
        </button>
      </div>

      {/* 4. SMART AMBIENT NOISE DETECTION */}
      <div className="p-3.5 rounded-[3px] fluent-acrylic-subpanel border border-white/10 space-y-3 bg-gradient-to-br from-amber-500/5 to-transparent">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[2px] bg-amber-500/15 border border-amber-500/30 text-amber-300 flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4 stroke-[2.25]" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-white font-mono flex items-center gap-1.5">
                <span>{t('audio_ambient_title', effectiveLang)}</span>
                <span
                  className={`text-[9px] px-1.5 py-0.5 rounded-[2px] border font-mono ${
                    ambientListenerEnabled
                      ? 'bg-amber-500/20 text-amber-300 border-amber-400/30 animate-pulse'
                      : 'bg-white/10 text-white/50 border-white/10'
                  }`}
                >
                  {ambientListenerEnabled ? 'LISTENING' : 'OFF'}
                </span>
              </h4>
              <p className="text-[10px] text-white/55">{t('audio_ambient_desc', effectiveLang)}</p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={ambientListenerEnabled}
            onClick={handleToggleAmbientListener}
            className={`w-11 h-6 flex items-center rounded-[2px] p-1 transition duration-200 cursor-pointer shrink-0 ${
              ambientListenerEnabled ? 'bg-amber-500 justify-end' : 'bg-gray-700 justify-start'
            }`}
            title={ambientListenerEnabled ? 'Tắt phát hiện môi trường ồn' : 'Bật phát hiện môi trường ồn'}
          >
            <div className="w-4 h-4 rounded-[2px] bg-white shadow-md" />
          </button>
        </div>

        {ambientListenerEnabled && (
          <div className="space-y-2 pt-2 border-t border-white/10 animate-fadeIn">
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
              <span className="text-white/75 flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-amber-400" />
                <span>{t('audio_ambient_level', effectiveLang)}:</span>
                <span
                  className={`font-bold uppercase ${
                    noiseLevel.category === 'LOUD'
                      ? 'text-rose-400'
                      : noiseLevel.category === 'MODERATE'
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                  }`}
                >
                  {noiseLevel.category === 'LOUD'
                    ? t('audio_ambient_loud', effectiveLang)
                    : noiseLevel.category === 'MODERATE'
                    ? t('audio_ambient_moderate', effectiveLang)
                    : t('audio_ambient_quiet', effectiveLang)}
                </span>
              </span>
              <span className="text-[10px] text-white/45">
                {Math.round(noiseLevel.decibels)} dB ({noiseLevel.score0to100}%)
              </span>
            </div>

            <div className="w-full bg-black/40 h-2 rounded-[2px] overflow-hidden border border-white/10">
              <div
                className={`h-full rounded-[2px] transition-all duration-100 ${
                  noiseLevel.category === 'LOUD'
                    ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                    : noiseLevel.category === 'MODERATE'
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
                }`}
                style={{ width: `${Math.min(100, Math.max(5, noiseLevel.score0to100))}%` }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
              <label className="flex items-center gap-2 p-2 rounded-[2px] bg-white/5 hover:bg-white/10 cursor-pointer transition border border-white/10">
                <input
                  type="checkbox"
                  checked={autoBoostEnabled}
                  onChange={handleToggleAutoBoost}
                  className="rounded-[2px] text-amber-500 focus:ring-amber-400"
                />
                <span className="text-white/80 font-mono text-[10px] leading-tight">
                  {t('audio_ambient_auto_boost', effectiveLang)}
                </span>
              </label>

              <label className="flex items-center gap-2 p-2 rounded-[2px] bg-white/5 hover:bg-white/10 cursor-pointer transition border border-white/10">
                <input
                  type="checkbox"
                  checked={autoSubtitlesOnLoud}
                  onChange={handleToggleAutoSubtitlesOnLoud}
                  className="rounded-[2px] text-emerald-500 focus:ring-emerald-400"
                />
                <span className="text-white/80 font-mono text-[10px] leading-tight">
                  {t('audio_ambient_auto_subtitles', effectiveLang)}
                </span>
              </label>
            </div>
          </div>
        )}
      </div>

      {/* 5. AUTO READ ANSWER TOGGLE */}
      <div className="p-3.5 rounded-[3px] fluent-acrylic-subpanel border border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[2px] bg-purple-500/15 border border-purple-500/30 text-purple-300 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 stroke-[2.25]" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white font-mono flex items-center gap-1.5">
              <span>{t('audio_auto_read_title', effectiveLang)}</span>
              <span
                className={`text-[9px] px-1.5 py-0.5 rounded-[2px] border font-mono ${
                  autoSpeakAnswer
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                    : 'bg-white/10 text-white/50 border-white/10'
                }`}
              >
                {autoSpeakAnswer ? 'AUTO ON' : 'OFF'}
              </span>
            </h4>
            <p className="text-[10px] text-white/55">{t('audio_auto_read_desc', effectiveLang)}</p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={autoSpeakAnswer}
          onClick={handleToggleAutoSpeak}
          className={`w-11 h-6 flex items-center rounded-[2px] p-1 transition duration-200 cursor-pointer shrink-0 ${
            autoSpeakAnswer ? 'bg-emerald-500 justify-end' : 'bg-gray-700 justify-start'
          }`}
          title={autoSpeakAnswer ? 'Tắt tự động đọc' : 'Bật tự động đọc'}
        >
          <div className="w-4 h-4 rounded-[2px] bg-white shadow-md" />
        </button>
      </div>
    </div>
  );
};
