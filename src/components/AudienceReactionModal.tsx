import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { t } from '../utils/i18n';
import { AudienceShout, ShoutBadgeColor, UserInfo, CheerIntensityData } from '../types';
import { 
  shoutService, 
  SHOUT_BADGE_COLORS, 
  SHOUT_EMOJIS, 
  POPULAR_SHOUT_PRESETS 
} from '../services/shoutService';
import { cheerService } from '../services/cheerService';
import { soundFx } from '../services/audioEffects';
import { vibrateTap, vibrateSuccess, vibrateWarning } from '../utils/hapticUtils';
import confetti from '../utils/confetti';
import { checkContentCompliance } from '../utils/vnLawCompliance';
import { AudienceCheerButton } from './AudienceCheerButton';
import { ResponsiveModal } from './ui/ResponsiveModal';
import { 
  Megaphone, 
  Send, 
  X, 
  Sparkles, 
  Heart, 
  Clock, 
  History, 
  Flame, 
  AlertCircle, 
  Smile, 
  Palette, 
  Check, 
  RefreshCw,
  Trash2,
  Pin,
  Activity
} from 'lucide-react';

export interface AudienceReactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserInfo | null;
  initialMode?: 'cheer' | 'shout';
  isHighContrast?: boolean;
  onOpenRegister?: () => void;
  isAdmin?: boolean;
}

export const AudienceReactionModal: React.FC<AudienceReactionModalProps> = ({
  isOpen,
  onClose,
  user,
  initialMode = 'cheer',
  isHighContrast = false,
  onOpenRegister,
  isAdmin = false
}) => {
  const { localLanguage } = useLanguage();

  // Mode: Cheer (heartbeat tap) vs Shout (text messages & feed)
  const [activeMode, setActiveMode] = useState<'cheer' | 'shout'>(initialMode);

  // Synchronize initial mode when modal opens
  useEffect(() => {
    if (isOpen) {
      setActiveMode(initialMode);
    }
  }, [isOpen, initialMode]);

  // --- Cheer State ---
  const [intensityData, setIntensityData] = useState<CheerIntensityData>(cheerService.getCurrentIntensityData());

  useEffect(() => {
    if (!isOpen) return;
    const unsub = cheerService.subscribe((data) => {
      setIntensityData(data);
    });
    return () => unsub();
  }, [isOpen]);

  // --- Shout State ---
  const [shoutSubTab, setShoutSubTab] = useState<'create' | 'feed'>('create');
  const [inputText, setInputText] = useState('');
  const [selectedEmoji, setSelectedEmoji] = useState('🔥');
  const [selectedColor, setSelectedColor] = useState<ShoutBadgeColor>('purple');
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);
  const [shouts, setShouts] = useState<AudienceShout[]>([]);
  const [feedFilter, setFeedFilter] = useState<'all' | 'mine' | 'top'>('all');
  const inputRef = useRef<HTMLInputElement>(null);

  const maxChars = shoutService.getSettings().max_chars;

  useEffect(() => {
    if (!isOpen) return;
    
    const unsub = shoutService.subscribe((updated) => {
      setShouts(updated);
    });

    const checkCooldown = () => {
      if (user?.uid) {
        const rem = shoutService.getRemainingCooldownSec(user.uid);
        setCooldownRemaining(rem);
      }
    };
    checkCooldown();
    const interval = setInterval(checkCooldown, 1000);

    return () => {
      unsub();
      clearInterval(interval);
    };
  }, [isOpen, user?.uid]);

  // Keyboard shortcut (Escape to close)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSendShout = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user) {
      if (onOpenRegister) onOpenRegister();
      return;
    }

    const trimmed = inputText.trim();
    if (!trimmed) {
      setErrorMessage(localLanguage !== 'vi' ? 'Please enter a shout message!' : 'Vui lòng nhập nội dung tiếng hô!');
      vibrateWarning();
      return;
    }

    if (trimmed.length > maxChars) {
      setErrorMessage(localLanguage !== 'vi' ? `Maximum ${maxChars} characters!` : `Nội dung tối đa ${maxChars} ký tự!`);
      vibrateWarning();
      return;
    }

    const compliance = checkContentCompliance(trimmed, 'SHOUT');
    if (!compliance.isSafe || compliance.severity === 'BLOCKED') {
      setErrorMessage(compliance.reasonVi || (localLanguage !== 'vi' ? 'Content violates cyber safety rules.' : 'Nội dung chứa từ ngữ chưa chuẩn mực theo quy chuẩn văn hóa giải đấu.'));
      vibrateWarning();
      soundFx.playAlarm();
      return;
    }

    const safeText = compliance.sanitizedText || trimmed;

    if (cooldownRemaining > 0) {
      setErrorMessage(localLanguage !== 'vi' ? `Please wait ${cooldownRemaining}s to send again` : `Vui lòng chờ ${cooldownRemaining}s để gửi tiếp`);
      vibrateWarning();
      return;
    }

    setIsSending(true);
    setErrorMessage(null);

    try {
      const result = await shoutService.sendShout({
        uid: user.uid,
        sender_name: user.name || (localLanguage !== 'vi' ? 'Audience' : 'Khán giả'),
        sender_mssv: user.mssv || '',
        sender_avatar: user.avatarSeed,
        text: safeText,
        emoji: selectedEmoji,
        color: selectedColor
      });

      if (result.success) {
        vibrateSuccess();
        soundFx.playSuccess();
        setInputText('');
        setErrorMessage(null);
        
        try {
          confetti({
            particleCount: 25,
            spread: 60,
            origin: { y: 0.8 }
          });
        } catch {}

        setShoutSubTab('feed');
      } else {
        setErrorMessage(result.error || (localLanguage !== 'vi' ? 'Cannot send shout. Please try again.' : 'Không thể gửi tiếng hô. Vui lòng thử lại.'));
        vibrateWarning();
      }
    } catch {
      setErrorMessage(localLanguage !== 'vi' ? 'System error when sending shout.' : 'Lỗi hệ thống khi gửi tiếng hô.');
      vibrateWarning();
    } finally {
      setIsSending(false);
    }
  };

  const handlePresetClick = (preset: typeof POPULAR_SHOUT_PRESETS[0]) => {
    vibrateTap();
    soundFx.playClick();
    setInputText(preset.text);
    setSelectedEmoji(preset.emoji);
    setSelectedColor(preset.color);
    setErrorMessage(null);
  };

  const handleLike = async (shoutId: string) => {
    if (!user?.uid) {
      if (onOpenRegister) onOpenRegister();
      return;
    }
    vibrateTap();
    soundFx.playClick();
    await shoutService.toggleLikeShout(shoutId, user.uid);
  };

  const filteredShouts = shouts.filter(s => {
    if (feedFilter === 'mine') return user?.uid && s.uid === user.uid;
    if (feedFilter === 'top') return (s.likes || 0) > 0;
    return true;
  });

  const currentColorConfig = SHOUT_BADGE_COLORS[selectedColor] || SHOUT_BADGE_COLORS.purple;

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="lg"
      zIndexClass="z-[60]"
      panelClassName={`!p-0 overflow-hidden border shadow-2xl rounded-t-[4px] sm:rounded-[4px] flex flex-col text-white ${
        isHighContrast
          ? 'bg-black/95 border-2 border-white'
          : 'bg-[#0D0420]/90 backdrop-blur-[24px] border-white/20'
      }`}
      bodyClassName="!p-0 overflow-hidden flex flex-col"
      ariaLabelledBy="audience-reaction-title"
      closeButtonTitle={localLanguage !== 'vi' ? 'Close' : 'Đóng'}
      hideCloseButton
    >
      {/* Header */}
      <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#160832]/85 backdrop-blur-[24px]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-[2px] flex items-center justify-center border shadow-md shrink-0 ${
              activeMode === 'cheer'
                ? 'bg-rose-950/60 border-rose-500/40 text-rose-400'
                : 'bg-purple-950/60 border-purple-500/40 text-purple-300'
            }`}
          >
            {activeMode === 'cheer' ? (
              <Heart className="w-5 h-5 fill-current stroke-[2.25]" />
            ) : (
              <Megaphone className="w-5 h-5 stroke-[2.25]" />
            )}
          </div>
          <div className="min-w-0">
            <h2 id="audience-reaction-title" className="font-bold text-sm sm:text-base text-white truncate">
              {activeMode === 'cheer'
                ? localLanguage !== 'vi'
                  ? 'Stage Boost & Cheer'
                  : 'Tiếp Sức Sân Khấu'
                : localLanguage !== 'vi'
                ? 'Hall Shout Out'
                : 'Tiếp Lửa Khán Phòng'}
            </h2>
            <p className="text-[11px] text-white/60 font-mono truncate tabular-nums">
              {activeMode === 'cheer'
                ? localLanguage !== 'vi'
                  ? `Live Sync · ${intensityData.bpm} BPM`
                  : `Đồng bộ trực tiếp · ${intensityData.bpm} BPM`
                : localLanguage !== 'vi'
                ? `Stage Wall · ${shouts.length} shouts`
                : `Bảng hô trực tiếp · ${shouts.length} lượt`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            vibrateTap();
            soundFx.playClick();
            onClose();
          }}
          aria-label="Đóng"
          className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] p-2 rounded-[2px] hover:bg-white/10 text-white/70 hover:text-white transition-colors cursor-pointer flex items-center justify-center shrink-0"
        >
          <X className="w-5 h-5 stroke-[2.25]" />
        </button>
      </div>

      {/* Master Reaction Segmented Mode Switch: Cheer vs Shout */}
      <div className="shrink-0 grid grid-cols-2 p-1.5 bg-[#100526]/90 border-b border-white/10 gap-1.5 font-mono text-xs font-bold">
        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            setActiveMode('cheer');
          }}
          className={`min-h-[44px] sm:min-h-[38px] py-2 px-3 rounded-[3px] flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeMode === 'cheer'
              ? 'bg-[#F7CAC9] text-[#190839] font-black shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
        >
          <Heart className={`w-3.5 h-3.5 stroke-[2.25] shrink-0 ${activeMode === 'cheer' ? 'fill-current' : ''}`} />
          <span className="truncate">{localLanguage !== 'vi' ? 'Stage Cheer' : 'Tiếp Sức Nhịp Tim'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            setActiveMode('shout');
          }}
          className={`min-h-[44px] sm:min-h-[38px] py-2 px-3 rounded-[3px] flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeMode === 'shout'
              ? 'bg-[#F7CAC9] text-[#190839] font-black shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
        >
          <Megaphone className="w-3.5 h-3.5 stroke-[2.25] shrink-0" />
          <span className="truncate">{localLanguage !== 'vi' ? 'Shout Wall' : 'Lời Hô Khán Phòng'}</span>
        </button>
      </div>

      {/* Mode 1: Cheer / Heartbeat stage boost */}
      {activeMode === 'cheer' && (
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto max-h-[68dvh] sm:max-h-[60vh] custom-scrollbar">
          <AudienceCheerButton user={user} isHighContrast={isHighContrast} />

          {/* Live Stage Stats Bento Grid */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="fluent-box-nested rounded-[2px] p-3 border border-white/10 bg-white/[0.03]">
                <div className="text-[10px] font-mono text-white/50 uppercase">
                  {localLanguage !== 'vi' ? 'Audience Heartbeat' : 'Nhịp tim khán phòng'}
                </div>
                <div className="text-xl font-mono font-black text-rose-400 flex items-center gap-1.5 mt-1 tabular-nums">
                  <Activity className="w-4 h-4 text-rose-400 animate-pulse stroke-[2.25]" />
                  {intensityData.bpm} <span className="text-xs text-white/40">BPM</span>
                </div>
                <div className="text-[10px] font-mono text-white/60 mt-0.5 truncate" style={{ color: intensityData.colorHex }}>
                  {intensityData.levelTitle}
                </div>
              </div>

              <div className="fluent-box-nested rounded-[2px] p-3 border border-white/10 bg-white/[0.03]">
                <div className="text-[10px] font-mono text-white/50 uppercase">
                  {localLanguage !== 'vi' ? 'Total Cheers' : 'Tổng lượt tiếp lửa'}
                </div>
                <div className="text-xl font-mono font-black text-amber-400 flex items-center gap-1.5 mt-1 tabular-nums">
                  <Sparkles className="w-4 h-4 text-amber-400 stroke-[2.25]" />
                  {intensityData.totalCheers.toLocaleString('vi-VN')}
                </div>
                <div className="text-[10px] font-mono text-emerald-400 mt-0.5 truncate">
                  {intensityData.activeCheerers > 0 
                    ? (localLanguage !== 'vi' ? `${intensityData.activeCheerers} tapping now` : `${intensityData.activeCheerers} người đang gõ`)
                    : (localLanguage !== 'vi' ? 'Ready to cheer' : 'Sẵn sàng tiếp lửa')}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Mode 2: Shout Composer & Wall Feed */}
        {activeMode === 'shout' && (
          <div className="flex flex-col flex-1 min-h-0">
            {/* Sub-tabs: Send Shout vs Feed */}
            <div className="shrink-0 flex border-b border-white/10 bg-[#100526]/70 p-1 gap-1">
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  setShoutSubTab('create');
                }}
                className={`flex-1 min-h-[42px] sm:min-h-[34px] py-1.5 text-xs font-bold rounded-[2px] flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  shoutSubTab === 'create'
                    ? 'bg-white/20 text-white shadow-sm border border-white/30'
                    : 'text-white/70 hover:text-white hover:bg-white/5'
                }`}
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>{localLanguage !== 'vi' ? 'Compose Shout' : 'Gửi Tiếng Hô Mới'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  vibrateTap();
                  setShoutSubTab('feed');
                }}
                className={`flex-1 min-h-[42px] sm:min-h-[34px] py-1.5 text-xs font-bold rounded-[2px] flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  shoutSubTab === 'feed'
                    ? 'bg-white/20 text-white shadow-sm border border-white/30'
                    : 'text-white/70 hover:text-white hover:bg-white/5'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>{localLanguage !== 'vi' ? 'Live Feed' : 'Tường Tiếng Hô'} ({shouts.length})</span>
              </button>
            </div>

            {/* Sub-tab 1: Compose Shout */}
            {shoutSubTab === 'create' && (
              <div className="p-4 overflow-y-auto space-y-4 max-h-[55vh] scrollbar-thin">
                {/* Live Preview Card */}
                <div>
                  <label className="text-[11px] font-mono uppercase text-white/60 font-bold block mb-1.5 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#F7CAC9]" /> {localLanguage !== 'vi' ? 'Stage Screen Preview:' : 'Xem trước trên màn chiếu:'}
                  </label>
                  <div className={`p-3 rounded-[2px] border ${currentColorConfig.bg} ${currentColorConfig.border} flex items-center gap-2.5 transition-all shadow-inner`}>
                    <span className="text-xl select-none">{selectedEmoji}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-mono font-bold text-white/80 truncate">
                        {user?.name || (localLanguage !== 'vi' ? 'You' : 'Bạn')} {user?.mssv ? `(${user.mssv})` : ''}:
                      </div>
                      <div className="text-sm font-semibold text-white truncate">
                        {inputText.trim() || (localLanguage !== 'vi' ? 'Enter your shout message...' : 'Nhập nội dung tiếng hô của bạn...')} 
                      </div>
                    </div>
                    <div className="text-[10px] font-mono bg-white/10 px-1.5 py-0.5 rounded-[2px] text-white/50 shrink-0 tabular-nums">
                      {inputText.length}/{maxChars}
                    </div>
                  </div>
                </div>

                {/* Input Form */}
                <form onSubmit={handleSendShout} className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-white/90">
                        {localLanguage !== 'vi' ? `Shout content (Max ${maxChars} chars):` : `Nội dung tiếng hô (Giới hạn ${maxChars} ký tự):`}
                      </label>
                      <span className={`text-xs font-mono font-bold tabular-nums ${
                        inputText.length > maxChars ? 'text-rose-400' : 'text-[#F7CAC9]'
                      }`}>
                        {inputText.length}/{maxChars}
                      </span>
                    </div>
                    <div className="relative">
                      <input
                        ref={inputRef}
                        type="text"
                        value={inputText}
                        onChange={(e) => {
                          setInputText(e.target.value.substring(0, maxChars));
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder={localLanguage !== 'vi' ? "Ex: Go Contestant 1! You rock 🔥" : "VD: Cố lên thí sinh số 1 ơi! Đỉnh chóp quá 🔥"}
                        maxLength={maxChars}
                        className="w-full px-3.5 py-2.5 rounded-[2px] bg-black/50 border border-white/20 text-white placeholder-white/40 text-base sm:text-sm focus:outline-none focus:border-[#F7CAC9] transition-colors"
                      />
                      {inputText && (
                        <button
                          type="button"
                          onClick={() => setInputText('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white text-xs p-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Emoji Selector */}
                  <div>
                    <label className="text-[11px] font-mono uppercase text-white/60 font-bold block mb-1.5 flex items-center gap-1">
                      <Smile className="w-3 h-3 text-[#F7CAC9]" /> {localLanguage !== 'vi' ? 'Select Emoji:' : 'Chọn Biểu Tượng Cảm Xúc:'}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {SHOUT_EMOJIS.map((emoji) => (
                        <button
                          type="button"
                          key={emoji}
                          onClick={() => {
                            vibrateTap();
                            setSelectedEmoji(emoji);
                          }}
                          className={`w-9 h-9 rounded-[2px] text-lg flex items-center justify-center border transition-all cursor-pointer ${
                            selectedEmoji === emoji
                              ? 'bg-[#F7CAC9]/20 border-[#F7CAC9] scale-110 shadow-md'
                              : 'bg-black/30 border-white/10 hover:border-white/30'
                          }`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Color Theme Selector */}
                  <div>
                    <label className="text-[11px] font-mono uppercase text-white/60 font-bold block mb-1.5 flex items-center gap-1">
                      <Palette className="w-3 h-3 text-[#F7CAC9]" /> {localLanguage !== 'vi' ? 'Select Highlight Color:' : 'Chọn Màu Sắc Nổi Bật:'}
                    </label>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                      {Object.entries(SHOUT_BADGE_COLORS).map(([key, config]) => {
                        const isSelected = selectedColor === key;
                        return (
                          <button
                            type="button"
                            key={key}
                            onClick={() => {
                              vibrateTap();
                              setSelectedColor(key as ShoutBadgeColor);
                            }}
                            className={`min-h-[44px] sm:min-h-[38px] p-1.5 rounded-[2px] border text-center text-[10px] font-bold transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
                              isSelected
                                ? 'border-white bg-white/20 shadow-md'
                                : 'border-white/10 bg-black/30 hover:border-white/20 text-white/70'
                            }`}
                          >
                            <div className={`w-4 h-4 rounded-[2px] ${config.bg} border ${config.border} flex items-center justify-center`}>
                              {isSelected && <Check className="w-2.5 h-2.5 text-white" />}
                            </div>
                            <span className="truncate w-full">{config.name.split(' ')[0]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Quick Preset Chips */}
                  <div>
                    <label className="text-[11px] font-mono uppercase text-white/60 font-bold block mb-1.5 flex items-center gap-1">
                      <Flame className="w-3 h-3 text-pink-400" /> {localLanguage !== 'vi' ? '1-Tap Quick Shouts:' : 'Mẫu Hô Nhanh 1-Chạm:'}
                    </label>
                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
                      {POPULAR_SHOUT_PRESETS.map((preset, idx) => (
                        <button
                          type="button"
                          key={idx}
                          onClick={() => handlePresetClick(preset)}
                          className="px-2.5 py-1 rounded-[2px] bg-black/40 hover:bg-white/15 border border-white/15 text-xs text-white/90 transition-all text-left flex items-center gap-1.5 active:scale-95 cursor-pointer"
                        >
                          <span>{preset.emoji}</span>
                          <span className="truncate max-w-[200px]">{preset.text}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Error Warning */}
                  {errorMessage && (
                    <div className="p-2.5 rounded-[2px] bg-rose-950/80 border border-rose-500/50 text-rose-200 text-xs flex items-center gap-2 animate-shake">
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="pt-2">
                    {!user ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenRegister) onOpenRegister();
                        }}
                        className="w-full py-2.5 rounded-[3px] bg-[#F7CAC9] hover:bg-[#FDE2E1] font-mono font-bold text-xs uppercase tracking-wider text-[#190839] shadow-lg flex items-center justify-center gap-2 cursor-pointer transition"
                      >
                        {localLanguage !== 'vi' ? 'Register To Shout' : 'Đăng Ký Tham Gia Để Hô To'}
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={isSending || cooldownRemaining > 0 || !inputText.trim()}
                        className={`w-full py-2.5 rounded-[3px] font-mono font-bold text-xs uppercase tracking-wider shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer ${
                          cooldownRemaining > 0
                            ? 'bg-slate-800 text-white/40 border border-white/10 cursor-not-allowed'
                            : isSending || !inputText.trim()
                            ? 'bg-purple-900/50 text-white/40 border border-white/10 cursor-not-allowed'
                            : 'bg-[#F7CAC9] hover:bg-[#FDE2E1] text-[#190839] active:scale-98'
                        }`}
                      >
                        {isSending ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" /> {localLanguage !== 'vi' ? 'Sending...' : 'Đang gửi...'}
                          </>
                        ) : cooldownRemaining > 0 ? (
                          <>
                            <Clock className="w-4 h-4 text-amber-400 animate-pulse" />
                            <span className="tabular-nums">{t("shout_wait", localLanguage)} {cooldownRemaining}{t("shout_wait_s", localLanguage)}</span>
                          </>
                        ) : (
                          <>
                            <Megaphone className="w-4 h-4 stroke-[2.25]" />
                            <span>{t("shout_send", localLanguage)}</span>
                            <Send className="w-3.5 h-3.5 ml-1" />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </form>
              </div>
            )}

            {/* Sub-tab 2: Feed / History Wall */}
            {shoutSubTab === 'feed' && (
              <div className="p-4 overflow-y-auto space-y-3 max-h-[55vh] scrollbar-thin">
                {/* Filter Bar */}
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                  <div className="flex gap-1 font-mono">
                    <button
                      type="button"
                      onClick={() => setFeedFilter('all')}
                      className={`px-2 py-1 rounded-[2px] text-xs font-bold transition-all cursor-pointer ${
                        feedFilter === 'all'
                          ? 'bg-white/20 text-white border border-white/30'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      {localLanguage !== 'vi' ? 'All' : 'Tất cả'} ({shouts.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeedFilter('mine')}
                      className={`px-2 py-1 rounded-[2px] text-xs font-bold transition-all cursor-pointer ${
                        feedFilter === 'mine'
                          ? 'bg-white/20 text-white border border-white/30'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      {localLanguage !== 'vi' ? 'Mine' : 'Của tôi'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeedFilter('top')}
                      className={`px-2 py-1 rounded-[2px] text-xs font-bold transition-all cursor-pointer ${
                        feedFilter === 'top'
                          ? 'bg-white/20 text-white border border-white/30'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      {localLanguage !== 'vi' ? 'Top Hearts' : 'Nhiều Tim'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      vibrateTap();
                      setShoutSubTab('create');
                    }}
                    className="px-2.5 py-1 rounded-[2px] bg-[#F7CAC9] text-[#190839] text-xs font-mono font-bold shadow hover:bg-[#FDE2E1] flex items-center gap-1 cursor-pointer transition"
                  >
                    <Megaphone className="w-3 h-3 stroke-[2.25]" />
                    <span>{localLanguage !== 'vi' ? 'Shout' : 'Hô mới'}</span>
                  </button>
                </div>

                {/* List */}
                {filteredShouts.length === 0 ? (
                  <div className="text-center py-8 text-white/50 text-xs space-y-2 font-mono">
                    <Megaphone className="w-8 h-8 mx-auto text-white/30" />
                    <p>{localLanguage !== 'vi' ? 'No shouts in this category.' : 'Chưa có tiếng hô nào trong danh mục này.'}</p>
                    <button
                      type="button"
                      onClick={() => setShoutSubTab('create')}
                      className="px-3 py-1.5 rounded-[2px] bg-white/10 hover:bg-white/20 text-white font-medium text-xs inline-block cursor-pointer"
                    >
                      {localLanguage !== 'vi' ? 'Be the first to Shout!' : 'Hãy là người đầu tiên Hô To!'}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredShouts.map((shout) => {
                      const colorConfig = SHOUT_BADGE_COLORS[(shout.color as keyof typeof SHOUT_BADGE_COLORS) || 'purple'] || SHOUT_BADGE_COLORS.purple;
                      const isUserLiked = user?.uid && Array.isArray(shout.liked_by) && shout.liked_by.includes(user.uid);
                      const isMine = user?.uid && shout.uid === user.uid;

                      return (
                        <div
                          key={shout.id}
                          className={`p-3 rounded-[2px] border ${
                            shout.is_pinned
                              ? 'bg-amber-950/70 border-amber-500/60'
                              : `${colorConfig.bg} ${colorConfig.border}`
                          } flex items-start justify-between gap-3 transition-all`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <span className="text-xl select-none mt-0.5">{shout.emoji || '🔥'}</span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap mb-0.5 font-mono">
                                <span className={`text-xs font-bold ${isMine ? 'text-emerald-300' : colorConfig.text}`}>
                                  {shout.sender_name}
                                </span>
                                {shout.sender_mssv && (
                                  <span className="text-[10px] text-white/40">
                                    ({shout.sender_mssv})
                                  </span>
                                )}
                                {shout.is_pinned && (
                                  <span className="inline-flex items-center gap-0.5 text-[9px] bg-amber-500/30 text-amber-300 px-1 rounded-[2px] font-bold">
                                    <Pin className="w-2.5 h-2.5" /> Ghim
                                  </span>
                                )}
                                <span className="text-[10px] text-white/40 ml-auto tabular-nums">
                                  {new Date(shout.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                </span>
                              </div>
                              <p className="text-sm font-semibold text-white/95 break-words">
                                {shout.text}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleLike(shout.id)}
                              className={`flex items-center gap-1 px-2 py-1 rounded-[2px] text-xs font-mono transition-all cursor-pointer ${
                                isUserLiked
                                  ? 'bg-rose-500/30 text-rose-300 border border-rose-500/50 font-bold'
                                  : 'bg-white/10 hover:bg-white/20 text-white/70 hover:text-white border border-white/10'
                              }`}
                              title={localLanguage !== 'vi' ? "Heart" : "Thả tim"}
                            >
                              <Heart className={`w-3 h-3 ${isUserLiked ? 'fill-rose-400 text-rose-400' : 'text-white/60'}`} />
                              <span className="tabular-nums">{shout.likes || 0}</span>
                            </button>

                            {isAdmin && (
                              <button
                                type="button"
                                onClick={async () => {
                                  if (confirm(localLanguage !== 'vi' ? 'Hide this shout from screen?' : 'Ẩn tiếng hô này khỏi màn hình?')) {
                                    await shoutService.hideShout(shout.id);
                                  }
                                }}
                                className="p-1 rounded-[2px] text-white/40 hover:text-rose-400 transition-colors cursor-pointer"
                                title={localLanguage !== 'vi' ? "Delete / Hide shout (Admin)" : "Xóa / Ẩn tiếng hô (Admin)"}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Modal Footer */}
        <div className="p-3 border-t border-white/10 bg-[#160832]/85 flex items-center justify-between text-xs text-white/60 font-mono pb-[max(0.75rem,env(safe-area-inset-bottom,0.75rem))] sm:pb-3">
          <div className="flex items-center gap-1.5 text-[11px]">
            <span className="w-2 h-2 rounded-[2px] bg-emerald-400" />
            <span>{activeMode === 'cheer' ? t("cheer_sync", localLanguage) : t("shout_sync", localLanguage)}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onClose();
            }}
            className="min-h-[40px] sm:min-h-[32px] px-3.5 py-1 rounded-[2px] bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            {localLanguage !== 'vi' ? 'Close' : 'Đóng'}
          </button>
        </div>
    </ResponsiveModal>
  );
};
