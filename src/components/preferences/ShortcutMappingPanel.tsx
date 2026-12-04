import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  RotateCcw,
  Check,
  X,
  SlidersHorizontal,
  Download,
  Upload,
  Radio,
  Zap,
  Layers,
  AlertTriangle,
  Edit3,
} from 'lucide-react';
import {
  shortcutService,
  ShortcutDefinition,
  ShortcutCategory,
  ShortcutProfileId,
  KeyCombo,
} from '../../services/shortcutService';
import { soundFx } from '../../services/audioEffects';

interface ShortcutMappingPanelProps {
  isActive?: boolean;
  onClose?: () => void;
  onTriggerHudToast?: (keyLabel: string, actionDesc: string) => void;
  forceLanguage?: 'vi' | 'en';
}

export const ShortcutMappingPanel: React.FC<ShortcutMappingPanelProps> = ({
  isActive = true,
  onClose,
  forceLanguage,
}) => {
  const isEn = forceLanguage === 'en';
  const [shortcuts, setShortcuts] = useState<ShortcutDefinition[]>(() => shortcutService.getAllShortcuts());
  const [activeProfile, setActiveProfile] = useState<ShortcutProfileId>(() => shortcutService.getActiveProfile());
  const [isServiceEnabled, setIsServiceEnabled] = useState<boolean>(() => shortcutService.isEnabled());
  const [selectedCategory, setSelectedCategory] = useState<ShortcutCategory | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [activePressedShortcutId, setActivePressedShortcutId] = useState<string | null>(null);

  const [editingShortcut, setEditingShortcut] = useState<ShortcutDefinition | null>(null);
  const [recordedCombo, setRecordedCombo] = useState<KeyCombo | null>(null);
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = shortcutService.subscribe(() => {
      setShortcuts(shortcutService.getAllShortcuts());
      setActiveProfile(shortcutService.getActiveProfile());
      setIsServiceEnabled(shortcutService.isEnabled());
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!isActive) return;

    const handleModalKeyDown = (e: KeyboardEvent) => {
      if (editingShortcut) {
        e.preventDefault();
        e.stopPropagation();

        if (e.key === 'Escape') {
          setEditingShortcut(null);
          setRecordedCombo(null);
          setConflictWarning(null);
          soundFx.playClick();
          return;
        }

        if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) {
          return;
        }

        const newCombo = shortcutService.parseKeyComboFromEvent(e);
        setRecordedCombo(newCombo);
        soundFx.playClick();

        const conflicting = shortcuts.find(
          (s) =>
            s.id !== editingShortcut.id &&
            s.currentCombos.some((c) => shortcutService.matchesEvent(c, e))
        );

        if (conflicting) {
          setConflictWarning(
            `Trùng với [${conflicting.name}] (${conflicting.currentCombos
              .map((c) => c.label || c.key)
              .join(', ')})`
          );
          soundFx.playWarning();
        } else {
          setConflictWarning(null);
        }
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'Escape' && onClose) {
        e.preventDefault();
        e.stopPropagation();
        soundFx.playClick();
        onClose();
        return;
      }

      const matched = shortcuts.find((s) =>
        s.currentCombos.some((c) => shortcutService.matchesEvent(c, e))
      );

      if (matched) {
        setActivePressedShortcutId(matched.id);
        soundFx.playClick();
        setTimeout(() => {
          setActivePressedShortcutId((prev) => (prev === matched.id ? null : prev));
        }, 1200);
      }
    };

    window.addEventListener('keydown', handleModalKeyDown, true);
    return () => window.removeEventListener('keydown', handleModalKeyDown, true);
  }, [isActive, editingShortcut, shortcuts, onClose]);

  const showToastFeedback = (msg: string) => {
    setFeedbackMessage(msg);
    setTimeout(() => setFeedbackMessage(null), 3000);
  };

  const handleSwitchProfile = (profileId: ShortcutProfileId) => {
    soundFx.playClick();
    shortcutService.setActiveProfile(profileId);
    showToastFeedback(
      `Đã chuyển sang cấu hình: ${
        profileId === 'BROADCAST_HOST'
          ? 'Live Broadcast Host (Phím 1-4 & Space)'
          : profileId === 'CLASSIC_OLYMPIA'
          ? 'Olympia Cổ Điển'
          : 'Tùy Chỉnh (Custom)'
      }`
    );
  };

  const handleToggleEnable = () => {
    const next = !isServiceEnabled;
    shortcutService.setEnabled(next);
    soundFx.playClick();
    showToastFeedback(next ? 'Đã kích hoạt hệ thống phím tắt' : 'Đã tạm tắt hệ thống phím tắt');
  };

  const handleResetDefaults = () => {
    soundFx.playWarning();
    shortcutService.resetToDefaults(activeProfile);
    showToastFeedback('Đã khôi phục phím tắt về mặc định ban đầu');
  };

  const handleStartEditing = (shortcut: ShortcutDefinition) => {
    soundFx.playClick();
    setEditingShortcut(shortcut);
    setRecordedCombo(null);
    setConflictWarning(null);
  };

  const handleSaveRecordedCombo = () => {
    if (!editingShortcut || !recordedCombo) return;
    soundFx.playCorrect();
    shortcutService.updateShortcutCombos(editingShortcut.id, [recordedCombo]);
    showToastFeedback(`Đã gán [${recordedCombo.label}] cho "${editingShortcut.name}"`);
    setEditingShortcut(null);
    setRecordedCombo(null);
    setConflictWarning(null);
  };

  const handleExportConfig = () => {
    try {
      const data = {
        profile: activeProfile,
        shortcuts: shortcuts.map((s) => ({ id: s.id, combos: s.currentCombos })),
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bti-shortcuts-${activeProfile.toLowerCase()}-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      soundFx.playCorrect();
      showToastFeedback('Đã xuất file cấu hình phím tắt JSON thành công!');
    } catch (e) {
      console.error(e);
    }
  };

  const handleImportConfig = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const raw = event.target?.result as string;
        const parsed = JSON.parse(raw);
        if (parsed.shortcuts && Array.isArray(parsed.shortcuts)) {
          parsed.shortcuts.forEach((item: { id: string; combos: KeyCombo[] }) => {
            if (item.id && item.combos) {
              shortcutService.updateShortcutCombos(item.id, item.combos);
            }
          });
          if (parsed.profile) {
            shortcutService.setActiveProfile(parsed.profile);
          }
          soundFx.playCorrect();
          showToastFeedback('Đã nạp thành công cấu hình phím tắt!');
        }
      } catch {
        soundFx.playError();
        showToastFeedback('Lỗi: File JSON cấu hình không hợp lệ');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const filteredShortcuts = useMemo(() => {
    return shortcuts.filter((s) => {
      const matchCategory = selectedCategory === 'ALL' || s.category === selectedCategory;
      const query = searchQuery.trim().toLowerCase();
      const matchSearch =
        !query ||
        s.name.toLowerCase().includes(query) ||
        s.description.toLowerCase().includes(query) ||
        s.currentCombos.some((c) => (c.label || c.key).toLowerCase().includes(query));
      return matchCategory && matchSearch;
    });
  }, [shortcuts, selectedCategory, searchQuery]);

  return (
    <div className="space-y-3 text-left">
      {/* Profile Switcher & Master Toggle */}
      <div className="p-3 rounded-[3px] fluent-acrylic-subpanel border border-white/10 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => handleSwitchProfile('BROADCAST_HOST')}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-[2px] text-xs font-bold transition flex items-center gap-1.5 border cursor-pointer ${
                activeProfile === 'BROADCAST_HOST'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white border-purple-400 shadow-md shadow-purple-950/50'
                  : 'bg-white/5 text-white/75 border-white/10 hover:text-white'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>🎬 Live Broadcast Host</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchProfile('CLASSIC_OLYMPIA')}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-[2px] text-xs font-bold transition flex items-center gap-1.5 border cursor-pointer ${
                activeProfile === 'CLASSIC_OLYMPIA'
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white border-blue-400 shadow-md shadow-blue-950/50'
                  : 'bg-white/5 text-white/75 border-white/10 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>🏛️ Olympia Cổ Điển</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchProfile('CUSTOM')}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-[2px] text-xs font-bold transition flex items-center gap-1.5 border cursor-pointer ${
                activeProfile === 'CUSTOM'
                  ? 'bg-gradient-to-r from-amber-600 to-orange-600 text-white border-amber-400 shadow-md shadow-amber-950/50'
                  : 'bg-white/5 text-white/75 border-white/10 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{isEn ? 'Custom' : 'Tùy Chỉnh'}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleEnable}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-[2px] border text-[11px] font-mono font-bold transition flex items-center gap-1.5 cursor-pointer ${
                isServiceEnabled
                  ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40 hover:bg-emerald-900/60'
                  : 'bg-rose-950/80 text-rose-300 border-rose-500/40 hover:bg-rose-900/60'
              }`}
              title={isServiceEnabled ? 'Đang kích hoạt phím tắt - Bấm để tạm dừng' : 'Đang tắt phím tắt - Bấm để bật lại'}
            >
              <Zap className={`w-3.5 h-3.5 ${isServiceEnabled ? 'fill-current text-emerald-400' : 'text-rose-400'}`} />
              <span>{isServiceEnabled ? 'HOTKEYS: ON' : 'HOTKEYS: OFF'}</span>
            </button>

            <button
              type="button"
              onClick={handleResetDefaults}
              className="min-h-[36px] px-2.5 py-1.5 rounded-[2px] bg-white/5 hover:bg-white/10 text-white/75 hover:text-white text-[11px] font-mono transition flex items-center gap-1 border border-white/10 cursor-pointer"
              title="Khôi phục tất cả phím tắt về mặc định"
            >
              <RotateCcw className="w-3 h-3 text-amber-400" />
              <span className="hidden md:inline">Mặc định</span>
            </button>

            <button
              type="button"
              onClick={handleExportConfig}
              className="min-w-[36px] min-h-[36px] p-1.5 rounded-[2px] bg-white/5 hover:bg-white/10 text-white/75 hover:text-white transition border border-white/10 flex items-center justify-center cursor-pointer"
              title="Xuất file cấu hình phím tắt JSON"
            >
              <Download className="w-3.5 h-3.5" />
            </button>

            <label
              className="min-w-[36px] min-h-[36px] p-1.5 rounded-[2px] bg-white/5 hover:bg-white/10 text-white/75 hover:text-white transition border border-white/10 cursor-pointer flex items-center justify-center"
              title="Nạp file cấu hình phím tắt JSON"
            >
              <Upload className="w-3.5 h-3.5" />
              <input type="file" accept=".json" onChange={handleImportConfig} className="hidden" />
            </label>
          </div>
        </div>

        {/* Search & Category Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm chức năng, phím tắt (Space, 1, khóa...)"
              className="w-full min-h-[38px] pl-9 pr-8 py-1.5 rounded-[2px] bg-black/50 border border-white/15 text-white text-base sm:text-xs placeholder:text-white/35 focus:border-purple-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-white/40 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 overflow-x-auto custom-scrollbar pb-0.5 sm:pb-0">
            {(
              [
                { id: 'ALL', label: 'Tất Cả' },
                { id: 'HOST_CONTROL', label: '⚡ Host' },
                { id: 'NAVIGATION', label: '🧭 Điều Hướng' },
                { id: 'OVERLAY_TOOLS', label: '📺 Màn Chiếu' },
                { id: 'TABS', label: '📑 Tab' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(tab.id);
                  soundFx.playClick();
                }}
                className={`min-h-[34px] px-2.5 py-1 rounded-[2px] text-[11px] font-mono transition shrink-0 cursor-pointer ${
                  selectedCategory === tab.id
                    ? 'bg-purple-600 text-white font-bold shadow'
                    : 'text-white/65 hover:text-white hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {feedbackMessage && (
        <div className="p-2.5 rounded-[2px] bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 text-xs font-mono flex items-center gap-2 animate-fadeIn">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{feedbackMessage}</span>
        </div>
      )}

      {/* LIVE TESTER NOTICE */}
      <div className="p-2.5 rounded-[2px] border border-sky-500/30 bg-sky-950/30 flex items-center gap-2 text-xs text-sky-200">
        <Zap className="w-4 h-4 text-sky-400 animate-pulse shrink-0" />
        <span>
          <strong>Kiểm tra phím trực tiếp:</strong> Bấm{' '}
          <kbd className="px-1.5 py-0.5 bg-black/60 rounded-[2px] border border-sky-400/40 font-mono font-bold text-sky-300">Space</kbd>,{' '}
          <kbd className="px-1.5 py-0.5 bg-black/60 rounded-[2px] border border-sky-400/40 font-mono font-bold text-sky-300">1</kbd>–
          <kbd className="px-1.5 py-0.5 bg-black/60 rounded-[2px] border border-sky-400/40 font-mono font-bold text-sky-300">4</kbd>{' '}
          trên màn hình này để xem phản hồi.
        </span>
      </div>

      {filteredShortcuts.length === 0 ? (
        <div className="p-8 text-center text-white/40 space-y-2 fluent-acrylic-subpanel rounded-[3px]">
          <Search className="w-8 h-8 mx-auto text-white/20" />
          <p className="text-sm">Không tìm thấy phím tắt phù hợp với "{searchQuery}"</p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('ALL');
            }}
            className="min-h-[36px] px-3 py-1 bg-white/10 hover:bg-white/20 text-white text-xs rounded-[2px] cursor-pointer"
          >
            Xóa bộ lọc
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {filteredShortcuts.map((shortcut) => {
            const isActivated = activePressedShortcutId === shortcut.id;
            const isHost = shortcut.isHostCommand;

            return (
              <div
                key={shortcut.id}
                className={`p-3 rounded-[3px] border transition-all duration-200 flex items-center justify-between gap-3 ${
                  isActivated
                    ? 'border-purple-400 bg-purple-950/80 shadow-lg shadow-purple-900/60 ring-2 ring-purple-400 scale-[1.01]'
                    : isHost
                    ? 'fluent-acrylic-subpanel border-purple-500/35 hover:border-purple-400/60'
                    : 'fluent-acrylic-subpanel border-white/10 hover:border-white/25'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {isHost && <span className="w-2 h-2 rounded-[2px] bg-emerald-400 animate-pulse shrink-0" />}
                    <strong className="text-xs sm:text-sm text-white font-semibold truncate block">
                      {shortcut.name}
                    </strong>
                  </div>
                  <p className="text-[11px] text-white/55 line-clamp-1 mt-0.5">{shortcut.description}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="flex items-center gap-1 flex-wrap justify-end">
                    {shortcut.currentCombos.map((combo, idx) => (
                      <kbd
                        key={idx}
                        className={`px-2.5 py-1 rounded-[2px] font-mono text-xs font-bold border transition-transform ${
                          isActivated
                            ? 'bg-purple-500 text-slate-950 border-white shadow-md scale-110'
                            : isHost
                            ? 'bg-purple-950/90 text-purple-200 border-purple-400/50 shadow-sm'
                            : 'bg-black/60 text-sky-200 border-white/15'
                        }`}
                      >
                        {combo.label || combo.key}
                      </kbd>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleStartEditing(shortcut)}
                    className="min-w-[36px] min-h-[36px] p-1.5 rounded-[2px] text-white/50 hover:text-white hover:bg-white/10 transition flex items-center justify-center cursor-pointer"
                    title="Đổi phím tắt này"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center gap-2 text-white/55 text-[11px] font-mono pt-1">
        <span className="w-1.5 h-1.5 rounded-[2px] bg-emerald-400 shrink-0" />
        <span>Phím tắt tự động ngưng kích hoạt khi đang gõ chữ trong ô nhập liệu (Input/Textarea)</span>
      </div>

      {/* KEY RECORDER MODAL OVERLAY */}
      {editingShortcut && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0D0420]/75 backdrop-blur-[24px] p-4 animate-fadeIn"
          onClick={() => setEditingShortcut(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="remapping-modal-title"
        >
          <div
            className="fluent-acrylic-panel border border-purple-500/60 bg-[#12062A]/90 backdrop-blur-[24px] saturate-150 w-full max-w-md rounded-[4px] p-5 text-white shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-purple-400" />
                <h4 id="remapping-modal-title" className="text-sm font-bold uppercase tracking-wider text-white">
                  Gán Phím Tắt Mới
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setEditingShortcut(null)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-[2px] text-white/50 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] text-white/60 font-mono uppercase block">
                Chức năng đang cấu hình:
              </label>
              <div className="p-2.5 rounded-[2px] bg-black/50 border border-white/15">
                <strong className="text-sm text-purple-200 block">{editingShortcut.name}</strong>
                <p className="text-xs text-white/50 mt-0.5">{editingShortcut.description}</p>
              </div>
            </div>

            <div className="p-6 rounded-[3px] border-2 border-dashed border-purple-400/60 bg-purple-950/30 text-center space-y-2">
              <p className="text-xs text-white/60">Hãy nhấn tổ hợp phím mong muốn trên bàn phím của bạn:</p>

              <div className="py-2">
                {recordedCombo ? (
                  <kbd className="px-4 py-2 rounded-[2px] bg-purple-600 text-white font-mono text-lg font-bold border border-white/40 shadow-lg inline-block animate-bounce">
                    {recordedCombo.label}
                  </kbd>
                ) : (
                  <div className="text-sm text-purple-300 font-mono animate-pulse">[Đang chờ nhấn phím...]</div>
                )}
              </div>

              <p className="text-[10px] text-white/40">
                (Hỗ trợ các phím đơn như Space, 1, 2, N, B hoặc tổ hợp Ctrl, Shift, Alt)
              </p>
            </div>

            {conflictWarning && (
              <div className="p-2 rounded-[2px] bg-rose-950/80 border border-rose-500/50 text-rose-200 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{conflictWarning}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingShortcut(null)}
                className="min-h-[40px] px-4 py-2 rounded-[2px] fluent-acrylic-subpanel text-white/75 hover:text-white text-xs font-mono cursor-pointer"
              >
                Hủy Bỏ (ESC)
              </button>
              <button
                type="button"
                onClick={handleSaveRecordedCombo}
                disabled={!recordedCombo}
                className="min-h-[40px] px-5 py-2 rounded-[2px] bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-md"
              >
                Lưu Phím Mới
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
