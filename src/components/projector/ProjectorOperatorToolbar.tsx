import React from 'react';
import {
  Scaling,
  Pin,
  PinOff,
  X,
  ZoomOut,
  ZoomIn,
  RotateCcw,
  Shield,
  Maximize2,
  Minimize2,
  CloudUpload,
  LayoutGrid,
} from 'lucide-react';

export type ProjectorLayoutMode = 'FLUID' | 'WIDESCREEN' | 'COMPACT';

export const PROJECTOR_LAYOUT_MODE_META: Record<
  ProjectorLayoutMode,
  { label: string; shortLabel: string; description: string }
> = {
  FLUID: {
    label: 'Linh hoạt (Mặc định)',
    shortLabel: 'Linh hoạt',
    description: 'Tự co giãn theo khung hình, giữ chữ sắc nét không bị crop mép',
  },
  WIDESCREEN: {
    label: 'Sân khấu LED Rộng',
    shortLabel: 'Rộng LED',
    description: 'Mở rộng tối đa bề ngang cho màn LED 16:9 / 21:9',
  },
  COMPACT: {
    label: 'Cô đọng (4:3 / Thuyết trình)',
    shortLabel: 'Cô đọng',
    description: 'Gom gọn trọng tâm, tăng khoảng thở dọc cho nội dung dài',
  },
};

export interface ProjectorOperatorToolbarProps {
  isVisible: boolean;
  isPinned: boolean;
  isMouseActive: boolean;
  viewportDim: { width: number; height: number; aspect: string };
  localScale: number;
  layoutMode: ProjectorLayoutMode;
  overscanMargin: number;
  isFullscreen: boolean;
  onTogglePin: () => void;
  onHide: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onSetScale: (scale: number) => void;
  onResetZoom: () => void;
  onSetLayoutMode: (mode: ProjectorLayoutMode) => void;
  onCycleOverscan: () => void;
  onToggleFullscreen: () => void;
  onSyncToCloud: () => void;
}

export const ProjectorOperatorToolbar: React.FC<ProjectorOperatorToolbarProps> = React.memo(({
  isVisible,
  isPinned,
  isMouseActive,
  viewportDim,
  localScale,
  layoutMode,
  overscanMargin,
  isFullscreen,
  onTogglePin,
  onHide,
  onZoomIn,
  onZoomOut,
  onSetScale,
  onResetZoom,
  onSetLayoutMode,
  onCycleOverscan,
  onToggleFullscreen,
  onSyncToCloud,
}) => {
  return (
    <div
      className={`fixed bottom-3 right-3 sm:right-6 z-50 transition-all duration-300 ${
        isVisible || isPinned || isMouseActive
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-25 hover:opacity-100 translate-y-1 hover:translate-y-0'
      }`}
    >
      {isVisible || isPinned ? (
        <div className="bg-[#0f0524]/95 border border-purple-500/35 rounded-[4px] p-3 shadow-2xl backdrop-blur-xl flex flex-col gap-2.5 max-w-xl text-white">
          <div className="flex items-center justify-between gap-3 pb-2 border-b border-white/10 text-xs font-mono">
            <div className="flex items-center gap-2">
              <Scaling className="w-4 h-4 text-purple-300" />
              <span className="font-bold uppercase tracking-wider text-purple-200 whitespace-nowrap">
                ĐIỀU KHIỂN MÀN CHIẾU
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-white/60">
              <span className="font-semibold text-white/80 tabular-nums whitespace-nowrap">
                {viewportDim.width}×{viewportDim.height} ({viewportDim.aspect})
              </span>
              <button
                type="button"
                onClick={onTogglePin}
                className={`p-1.5 rounded-[3px] hover:bg-white/10 transition cursor-pointer ${
                  isPinned ? 'text-purple-200 bg-purple-500/20' : 'text-white/50 hover:text-white'
                }`}
                title={isPinned ? 'Đang ghim thanh điều khiển' : 'Ghim thanh điều khiển (không tự ẩn)'}
                aria-label={isPinned ? 'Bỏ ghim thanh điều khiển' : 'Ghim thanh điều khiển'}
              >
                {isPinned ? <Pin className="w-3.5 h-3.5" /> : <PinOff className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={onHide}
                className="p-1.5 rounded-[3px] hover:bg-white/10 text-white/50 hover:text-white transition cursor-pointer"
                title="Ẩn thanh điều khiển (Phím tắt: T)"
                aria-label="Ẩn thanh điều khiển"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Segmented Layout Mode Selector */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono text-white/60 flex items-center gap-1 whitespace-nowrap">
              <LayoutGrid className="w-3 h-3 text-purple-300" />
              Bố cục:
            </span>
            <div className="inline-flex items-center p-0.5 rounded-[3px] bg-white/[0.04] border border-white/10 gap-0.5">
              {(['FLUID', 'WIDESCREEN', 'COMPACT'] as ProjectorLayoutMode[]).map((mode) => {
                const isActive = layoutMode === mode;
                const meta = PROJECTOR_LAYOUT_MODE_META[mode];
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onSetLayoutMode(mode)}
                    title={`${meta.label} — ${meta.description} [Phím: D]`}
                    className={`px-2.5 py-1 rounded-[2px] text-[11px] font-mono font-semibold transition cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-white/75 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {meta.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Manual Fine-Tune Scale Controls */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-mono text-white/60 mr-0.5 whitespace-nowrap">Thu phóng:</span>

            <button
              type="button"
              onClick={onZoomOut}
              disabled={localScale <= 0.7}
              className="w-7 h-7 rounded-[3px] border border-white/10 bg-white/[0.05] hover:bg-white/15 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center text-white transition cursor-pointer"
              title="Thu nhỏ (-5%) [Phím: -]"
              aria-label="Thu nhỏ"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>

            <div className="inline-flex items-center p-0.5 rounded-[3px] bg-white/[0.04] border border-white/10 gap-0.5 flex-wrap">
              {[0.85, 0.90, 0.95, 1.00, 1.05, 1.10, 1.20].map((s) => {
                const isActive = Math.abs(localScale - s) < 0.02;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onSetScale(s)}
                    className={`px-2 py-1 rounded-[2px] text-[10px] font-mono font-semibold tabular-nums transition cursor-pointer ${
                      isActive
                        ? 'bg-purple-600 text-white'
                        : 'text-white/70 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {Math.round(s * 100)}%
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onZoomIn}
              disabled={localScale >= 1.35}
              className="w-7 h-7 rounded-[3px] border border-white/10 bg-white/[0.05] hover:bg-white/15 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center text-white transition cursor-pointer"
              title="Phóng to (+5%) [Phím: +]"
              aria-label="Phóng to"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onResetZoom}
              className="px-2 py-1 rounded-[3px] bg-white/[0.05] hover:bg-white/15 text-white/80 hover:text-white text-[10px] font-mono font-semibold flex items-center gap-1 transition cursor-pointer border border-white/10 tabular-nums"
              title="Đặt lại 100% [Phím: 0]"
            >
              <RotateCcw className="w-3 h-3" />
              <span>100%</span>
            </button>
          </div>

          {/* Quick Actions Row */}
          <div className="flex items-center gap-1.5 pt-2 border-t border-white/10 flex-wrap">
            <button
              type="button"
              onClick={onCycleOverscan}
              className={`px-2.5 py-1.5 rounded-[3px] text-xs font-mono font-semibold flex items-center gap-1.5 transition cursor-pointer border whitespace-nowrap ${
                overscanMargin > 0
                  ? 'bg-amber-500 text-black border-amber-400'
                  : 'bg-white/[0.05] hover:bg-white/15 text-white/75 border-white/10'
              }`}
              title="Viền an toàn chống cắt mép máy chiếu (Overscan)"
            >
              <Shield className="w-3.5 h-3.5" />
              <span className="tabular-nums">Viền: {overscanMargin}%</span>
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              className="px-2.5 py-1.5 rounded-[3px] bg-white/[0.05] hover:bg-white/15 text-white text-xs font-mono font-semibold flex items-center gap-1.5 transition cursor-pointer border border-white/10 whitespace-nowrap"
              title="Bật/Tắt chế độ toàn màn hình [Phím: F hoặc F11]"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}</span>
            </button>

            <button
              type="button"
              onClick={onSyncToCloud}
              className="px-2.5 py-1.5 rounded-[3px] bg-purple-500/25 hover:bg-purple-500/40 text-purple-100 text-xs font-mono font-semibold flex items-center gap-1.5 transition cursor-pointer border border-purple-400/30 whitespace-nowrap"
              title="Lưu bố cục và tỉ lệ này lên máy chủ để các màn chiếu khác cùng nhận"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>Lưu đồng bộ</span>
            </button>
          </div>

          {/* Hotkey Legend Footer */}
          <div className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-2 text-[10px] font-mono text-white/45">
            <span>Phím tắt:</span>
            <span>[D] Bố cục · [F] Toàn màn · [L] BXH · [B] Biểu đồ · [P] Chụp · [T] Ẩn</span>
          </div>
        </div>
      ) : null}
    </div>
  );
});
ProjectorOperatorToolbar.displayName = 'ProjectorOperatorToolbar';
