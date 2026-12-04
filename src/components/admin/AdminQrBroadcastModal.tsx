import React from 'react';
import {
  Activity,
  Clock,
  X,
  QrCode,
  History,
  TrendingUp,
  RotateCcw,
  Sparkles,
  Check,
  Copy,
  Share2,
  Printer,
  Download,
  ScanLine,
  Users,
  Type,
  Pause,
  Play,
  Layers,
  Maximize2,
  ZoomOut,
  ZoomIn,
  Palette,
} from 'lucide-react';
import { GameState, QR_PALETTES, QrHistoryItem, QrPaletteId } from '../../types';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { vibrateTap } from '../../utils/hapticUtils';
import { soundFx } from '../../services/audioEffects';
import { CrossFadeQrCode } from '../CrossFadeQrCode';
import { QrDiagnosticOverlay, QrDiagnosticData } from '../QrDiagnosticOverlay';
import { ResponsiveModal } from '../ui/ResponsiveModal';

const QrScanTrendsChart = lazyWithRetry(
  () => import('../QrScanTrendsChart').then((m) => ({ default: m.QrScanTrendsChart })),
  'QrScanTrendsChart'
);

export interface AdminQrBroadcastModalProps {
  gameState: GameState;
  activeCount: number;
  isFirebaseConnected?: boolean;
  qrDataUrl: string;
  audienceJoinUrl: string;
  isCopiedJoinUrl: boolean;
  adminQrSize: number;
  adminQrCaption: string;
  qrAutoCloseSeconds: number;
  qrRemainingTime: number;
  isQrTimeoutPaused: boolean;
  qrModalTab: 'active' | 'history' | 'trends';
  setQrModalTab: React.Dispatch<React.SetStateAction<'active' | 'history' | 'trends'>>;
  showQrHistoryTab: boolean;
  setShowQrHistoryTab: React.Dispatch<React.SetStateAction<boolean>>;
  inspectHistoryItem: QrHistoryItem | null;
  setInspectHistoryItem: React.Dispatch<React.SetStateAction<QrHistoryItem | null>>;
  showAdminQrDiagnostics: boolean;
  setShowAdminQrDiagnostics: React.Dispatch<React.SetStateAction<boolean>>;
  adminQrDiagnosticData: QrDiagnosticData;
  onRetestQrGeneration: () => void;
  onToggleLiveQrModal: (forceState?: boolean) => void;
  onQrUserActivity: () => void;
  onClearQrHistory: () => void;
  onRestoreQrVersion: (item: QrHistoryItem) => void;
  onCopyAudienceLink: () => void;
  onNativeShareAudienceLink: () => void;
  onPrintStandee: () => void;
  onDownloadQrPng: () => void;
  onAdjustScanCounter: (delta: number) => void;
  onResetScanCounter: () => void;
  onUpdateQrCaption: (caption: string) => void;
  onToggleQrTimeoutPause: () => void;
  onSetQrTimeout: (seconds: number) => void;
  onToggleQrTransparentBg: (transparent: boolean) => void;
  onQrSizeChange: (size: number) => void;
  onSetQrPalette: (palette: QrPaletteId) => void;
  onTriggerHudToast: (key: string, text: string) => void;
}

export const AdminQrBroadcastModal: React.FC<AdminQrBroadcastModalProps> = React.memo(({
  gameState,
  activeCount,
  isFirebaseConnected,
  qrDataUrl,
  audienceJoinUrl,
  isCopiedJoinUrl,
  adminQrSize,
  adminQrCaption,
  qrAutoCloseSeconds,
  qrRemainingTime,
  isQrTimeoutPaused,
  qrModalTab,
  setQrModalTab,
  showQrHistoryTab,
  setShowQrHistoryTab,
  inspectHistoryItem,
  setInspectHistoryItem,
  showAdminQrDiagnostics,
  setShowAdminQrDiagnostics,
  adminQrDiagnosticData,
  onRetestQrGeneration,
  onToggleLiveQrModal,
  onQrUserActivity,
  onClearQrHistory,
  onRestoreQrVersion,
  onCopyAudienceLink,
  onNativeShareAudienceLink,
  onPrintStandee,
  onDownloadQrPng,
  onAdjustScanCounter,
  onResetScanCounter,
  onUpdateQrCaption,
  onToggleQrTimeoutPause,
  onSetQrTimeout,
  onToggleQrTransparentBg,
  onQrSizeChange,
  onSetQrPalette,
  onTriggerHudToast,
}) => {
  return (
    <>
      <ResponsiveModal
        isOpen={Boolean(gameState.show_qr)}
        onClose={() => onToggleLiveQrModal(false)}
        maxWidth="5xl"
        zIndexClass="z-[999999]"
        closeButtonTitle="Đóng cửa sổ (Phím tắt: ESC hoặc Q)"
        panelClassName="border-sky-500/40 shadow-2xl shadow-sky-950/80 text-[#e5e5e5]"
        onMouseMove={onQrUserActivity}
        onTouchStart={onQrUserActivity}
        onPanelClick={onQrUserActivity}
        icon={<span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-400 animate-ping inline-block" />}
        title={
          <span className="text-[11px] sm:text-xs font-mono font-bold text-emerald-300 uppercase tracking-wider">
            Đang Chiếu Toàn Mạng (Live Broadcast)
          </span>
        }
        headerRight={
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              id="btn-admin-qr-toggle-diagnostics"
              onClick={() => {
                vibrateTap();
                soundFx.playClick();
                setShowAdminQrDiagnostics((prev) => {
                  const next = !prev;
                  onTriggerHudToast('D', next ? 'Mở Chẩn Đoán QR' : 'Đóng Chẩn Đoán QR');
                  return next;
                });
              }}
              className={`flex items-center gap-1 px-2 py-1 rounded-[2px] font-mono text-[11px] font-bold transition active:scale-95 cursor-pointer border ${
                showAdminQrDiagnostics
                  ? 'bg-sky-500 text-black border-sky-300 shadow-md shadow-sky-500/30 ring-1 ring-sky-300'
                  : adminQrDiagnosticData.status === 'error'
                  ? 'bg-rose-500/25 text-rose-300 border-rose-500/50 animate-pulse'
                  : 'bg-white/10 hover:bg-white/20 text-sky-300 border-sky-400/30'
              }`}
              title="Mở bảng kiểm tra chẩn đoán & trạng thái dịch vụ tạo QR (Phím D)"
            >
              <Activity className={`w-3.5 h-3.5 ${showAdminQrDiagnostics ? 'text-black animate-pulse' : 'text-sky-300'}`} />
              <span className="hidden sm:inline">Chẩn Đoán (Phím D)</span>
              <span className="sm:hidden">Debug</span>
            </button>

            {qrAutoCloseSeconds > 0 && (
              <div
                id="badge-qr-auto-close-countdown"
                className={`flex items-center gap-1 px-2 py-0.5 rounded-[2px] text-[10px] font-mono font-bold tabular-nums border transition ${
                  isQrTimeoutPaused
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                    : qrRemainingTime <= 10
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse'
                    : 'bg-sky-500/20 text-sky-300 border-sky-500/30'
                }`}
                title={isQrTimeoutPaused ? 'Đếm ngược đang tạm dừng' : `Tự động đóng sau ${qrRemainingTime} giây không hoạt động`}
              >
                <Clock className="w-3 h-3" />
                <span>{isQrTimeoutPaused ? 'TẠM DỪNG' : `${qrRemainingTime}s`}</span>
              </div>
            )}
          </div>
        }
      >
        <div className="text-center">
          <h3 className="text-lg font-bold text-white uppercase tracking-wider mb-1 flex items-center justify-center gap-2">
            <QrCode className="w-5 h-5 text-sky-400" />
            Mã QR Quét Tham Gia Trực Tiếp
          </h3>
          <p className="text-xs text-white/50 mb-3">
            Khán giả quét mã trên điện thoại để vào tham gia trả lời câu hỏi và bình chọn
          </p>

          {/* Mode Switcher Tabs: Active QR vs QR History vs Scan Trends */}
          <div className="flex items-center justify-center gap-1.5 p-1 mb-3.5 bg-black/40 border border-white/10 rounded-[2px]">
            <button
              type="button"
              id="btn-tab-active-qr"
              onClick={() => {
                vibrateTap();
                soundFx.playClick();
                setQrModalTab('active');
                setShowQrHistoryTab(false);
              }}
              className={`flex-1 py-1.5 px-2.5 rounded-[2px] font-mono text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                qrModalTab === 'active' && !showQrHistoryTab
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/50 shadow-sm'
                  : 'text-white/60 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <QrCode className="w-3.5 h-3.5 text-sky-400" />
              <span>Mã QR Hiện Tại</span>
            </button>

            <button
              type="button"
              id="btn-tab-qr-history"
              onClick={() => {
                vibrateTap();
                soundFx.playClick();
                setQrModalTab('history');
                setShowQrHistoryTab(true);
              }}
              className={`flex-1 py-1.5 px-2.5 rounded-[2px] font-mono text-xs font-bold tabular-nums transition flex items-center justify-center gap-1.5 cursor-pointer ${
                qrModalTab === 'history' || showQrHistoryTab
                  ? 'bg-amber-500/25 text-amber-200 border border-amber-400/50 shadow-sm'
                  : 'text-white/60 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <History className="w-3.5 h-3.5 text-amber-400" />
              <span>Lịch Sử ({Array.isArray(gameState.qr_history) ? gameState.qr_history.length : 0}/5)</span>
            </button>

            <button
              type="button"
              id="btn-tab-qr-trends"
              onClick={() => {
                vibrateTap();
                soundFx.playClick();
                setQrModalTab('trends');
                setShowQrHistoryTab(false);
              }}
              className={`flex-1 py-1.5 px-2.5 rounded-[2px] font-mono text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                qrModalTab === 'trends'
                  ? 'bg-gradient-to-r from-cyan-500/30 to-sky-500/30 text-cyan-200 border border-cyan-400/50 shadow-sm ring-1 ring-cyan-400/30'
                  : 'text-white/60 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
              <span>Xu Hướng Quét</span>
            </button>
          </div>

          {/* TAB CONTENT: TRENDS VIEW vs HISTORY VIEW vs ACTIVE QR VIEW */}
          {qrModalTab === 'trends' ? (
            <div className="animate-fadeIn">
              <React.Suspense fallback={<div className="p-6 text-center text-white/50 font-mono text-xs">Đang tải biểu đồ QR...</div>}>
                <QrScanTrendsChart
                  gameState={gameState}
                  onBackToCurrentQr={() => {
                    setQrModalTab('active');
                    setShowQrHistoryTab(false);
                  }}
                  onBackToHistory={() => {
                    setQrModalTab('history');
                    setShowQrHistoryTab(true);
                  }}
                />
              </React.Suspense>
            </div>
          ) : (showQrHistoryTab || qrModalTab === 'history') ? (
            <div className="animate-fadeIn space-y-3">
              <div className="p-3 rounded-[2px] bg-gradient-to-br from-amber-950/40 via-purple-950/30 to-black/50 border border-amber-500/40 text-left shadow-lg shadow-amber-950/30">
                <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-[2px] bg-amber-500/20 border border-amber-400/40 text-amber-300">
                      <History className="w-4 h-4 text-amber-400" />
                    </div>
                    <div>
                      <h4 className="text-xs font-mono font-bold text-amber-200 uppercase tracking-wider">
                        Lịch Sử 5 Phiên Bản Mã QR Gần Nhất
                      </h4>
                      <p className="text-[10px] text-white/50">
                        Tự động lưu trữ 5 phiên bản QR (màu sắc, kích thước, nền, caption) và khôi phục tức thì
                      </p>
                    </div>
                  </div>
                  {Array.isArray(gameState.qr_history) && gameState.qr_history.length > 0 && (
                    <button
                      type="button"
                      id="btn-clear-all-qr-history"
                      onClick={onClearQrHistory}
                      className="px-2 py-1 rounded-[2px] border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-[10px] font-mono font-bold transition cursor-pointer active:scale-95 flex items-center gap-1"
                      title="Xóa toàn bộ các bản ghi lịch sử QR"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Xóa Lịch Sử</span>
                    </button>
                  )}
                </div>
              </div>

              {(!Array.isArray(gameState.qr_history) || gameState.qr_history.length === 0) ? (
                <div className="p-8 text-center border border-white/10 rounded-[2px] bg-black/30 fluent-box">
                  <History className="w-8 h-8 text-white/20 mx-auto mb-2" />
                  <p className="text-xs text-white/60 font-mono">Chưa có lịch sử mã QR nào được lưu trữ.</p>
                  <p className="text-[10px] text-white/40 mt-1">
                    Khi bạn tùy chỉnh bảng màu, kích thước, nền hoặc tiêu đề phụ, hệ thống sẽ tự động lưu 5 phiên bản gần nhất tại đây.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 text-left max-h-[50vh] overflow-y-auto pr-1">
                  {gameState.qr_history.map((item, idx) => {
                    const isCurrentActive =
                      item.palette === (gameState.qr_color_palette || 'purple_gold') &&
                      item.size === (gameState.qr_code_size || 280) &&
                      Boolean(item.transparentBg) === Boolean(gameState.qr_transparent_bg) &&
                      (item.caption || '') === (gameState.qr_custom_caption || '');

                    const paletteObj = QR_PALETTES[item.palette as QrPaletteId] || QR_PALETTES.purple_gold;

                    const formattedTime = (() => {
                      if (!item.timestamp) return '';
                      const d = new Date(item.timestamp);
                      const hours = String(d.getHours()).padStart(2, '0');
                      const minutes = String(d.getMinutes()).padStart(2, '0');
                      const seconds = String(d.getSeconds()).padStart(2, '0');
                      const day = String(d.getDate()).padStart(2, '0');
                      const month = String(d.getMonth() + 1).padStart(2, '0');
                      return `${hours}:${minutes}:${seconds} - ${day}/${month}`;
                    })();

                    return (
                      <div
                        key={item.id || `qr_hist_${idx}`}
                        className={`p-2.5 rounded-[2px] border transition-all duration-150 relative overflow-hidden ${
                          isCurrentActive
                            ? 'bg-gradient-to-r from-sky-950/70 via-purple-950/50 to-black/70 border-sky-400/60 ring-1 ring-sky-400/40 shadow-md shadow-sky-950/40'
                            : 'bg-black/40 border-white/10 hover:border-white/25 hover:bg-white/5'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-14 h-14 rounded-[2px] border p-0.5 shrink-0 flex items-center justify-center relative overflow-hidden shadow-inner ${
                              item.transparentBg
                                ? 'bg-[linear-gradient(45deg,#242424_25%,transparent_25%),linear-gradient(-45deg,#242424_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#242424_75%)] bg-[size:6px_6px] bg-[#141414] border-emerald-400/40'
                                : 'bg-white border-white/20'
                            }`}
                          >
                            {item.dataUrl ? (
                              <img
                                src={item.dataUrl}
                                alt={`QR Version ${idx + 1}`}
                                className="w-full h-full object-contain cursor-pointer hover:scale-105 transition"
                                onClick={() => setInspectHistoryItem(item)}
                                title="Nhấn để xem chi tiết ảnh phóng to"
                              />
                            ) : (
                              <QrCode className="w-6 h-6 text-sky-400/50" />
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1 flex-wrap mb-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-[2px] bg-white/10 text-white/90 shrink-0 tabular-nums">
                                  #{idx + 1}
                                </span>
                                <span className="text-xs font-mono font-bold text-white truncate flex items-center gap-1">
                                  <span className="w-2 h-2 rounded-[2px] shrink-0 border border-white/30" style={{ backgroundColor: paletteObj.dotColor }} />
                                  <span className="truncate">{paletteObj.labelVi}</span>
                                </span>
                              </div>

                              <span className="text-[10px] font-mono text-white/50 flex items-center gap-1 shrink-0 tabular-nums">
                                <Clock className="w-2.5 h-2.5 text-amber-400/70" />
                                {formattedTime}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-mono text-white/70 mb-1">
                              <span className="px-1.5 py-0.2 rounded-[2px] bg-black/40 border border-white/10 tabular-nums">
                                {item.size}px
                              </span>
                              <span className={`px-1.5 py-0.2 rounded-[2px] border ${
                                item.transparentBg
                                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                                  : 'bg-white/5 text-white/60 border-white/10'
                              }`}>
                                {item.transparentBg ? 'Nền trong suốt' : 'Nền đặc'}
                              </span>
                            </div>

                            {item.caption && (
                              <div className="text-[10px] font-mono text-amber-200/90 truncate flex items-center gap-1 bg-amber-950/30 px-1.5 py-0.5 rounded-[2px] border border-amber-400/20">
                                <Sparkles className="w-2.5 h-2.5 text-amber-300 shrink-0" />
                                <span className="truncate">&ldquo;{item.caption}&rdquo;</span>
                              </div>
                            )}
                          </div>

                          <div className="shrink-0 pl-1">
                            {isCurrentActive ? (
                              <div className="px-2 py-1 rounded-[2px] bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono text-[10px] font-bold flex items-center gap-1 shadow-sm">
                                <span className="w-1.5 h-1.5 rounded-[2px] bg-emerald-400 animate-ping inline-block" />
                                <span>Đang Dùng</span>
                              </div>
                            ) : (
                              <button
                                type="button"
                                id={`btn-restore-qr-history-${idx}`}
                                onClick={() => onRestoreQrVersion(item)}
                                className="px-2.5 py-1.5 rounded-[2px] bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-mono font-bold text-xs flex items-center gap-1.5 transition active:scale-95 shadow-md shadow-amber-950/40 cursor-pointer"
                                title="Khôi phục lại phiên bản mã QR và bảng màu này"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Khôi phục</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    soundFx.playClick();
                    setQrModalTab('active');
                    setShowQrHistoryTab(false);
                  }}
                  className="w-full py-2 px-3 rounded-[2px] border border-sky-400/30 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 font-mono text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Quay lại Mã QR Hiện Tại</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    vibrateTap();
                    soundFx.playClick();
                    setQrModalTab('trends');
                    setShowQrHistoryTab(false);
                  }}
                  className="w-full py-2 px-3 rounded-[2px] border border-cyan-400/40 bg-gradient-to-r from-cyan-500/20 to-sky-500/20 hover:from-cyan-500/30 hover:to-sky-500/30 text-cyan-200 font-mono text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Xem Xu Hướng Quét</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start text-left">
                {/* LEFT COLUMN: Dynamic QR Code Presentation & Primary Actions */}
                <div className="md:col-span-5 flex flex-col items-center justify-start p-4 rounded-[2px] bg-black/40 border border-white/10 shadow-inner space-y-3">
                  <div
                    className={`p-3.5 sm:p-4 rounded-[2px] inline-block shadow-2xl border-2 border-sky-400/50 animate-qr-entrance transition-all duration-300 ease-out max-w-full overflow-hidden relative ${
                      gameState.qr_transparent_bg
                        ? 'bg-[linear-gradient(45deg,#242424_25%,transparent_25%),linear-gradient(-45deg,#242424_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#242424_75%)] bg-[size:16px_16px] bg-[#141414] ring-1 ring-emerald-400/30'
                        : 'bg-white'
                    }`}
                    style={{ maxWidth: '100%' }}
                  >
                    <CrossFadeQrCode
                      dataUrl={qrDataUrl}
                      alt="QR Code Khán Giả"
                      style={{
                        width: `${Math.min(adminQrSize, 340)}px`,
                        height: `${Math.min(adminQrSize, 340)}px`,
                        maxWidth: '75vw',
                        maxHeight: '44vh',
                      }}
                      loadingFallback={
                        <div
                          className="fluent-box-nested rounded-[2px] mx-auto flex items-center justify-center text-xs text-white/40 font-mono"
                          style={{
                            width: `${Math.min(adminQrSize, 340)}px`,
                            height: `${Math.min(adminQrSize, 340)}px`,
                          }}
                        >
                          Đang tạo mã QR...
                        </div>
                      }
                    />
                  </div>

                  {(adminQrCaption || gameState.qr_custom_caption) && (
                    <div
                      id="qr-modal-displayed-caption"
                      className="px-3 py-1.5 rounded-[2px] bg-gradient-to-r from-sky-950/90 via-indigo-950/90 to-sky-950/90 border border-sky-400/50 text-sky-200 font-mono font-bold text-xs tracking-wide text-center animate-fadeIn shadow-lg shadow-sky-950/60 inline-flex items-center gap-1.5 max-w-full break-words"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0 animate-pulse" />
                      <span className="truncate">{adminQrCaption || gameState.qr_custom_caption}</span>
                    </div>
                  )}

                  <div className="w-full fluent-box border border-white/15 rounded-[2px] p-2.5 flex items-center justify-between gap-2 shadow-sm">
                    <span className="text-xs font-mono text-sky-300 truncate text-left select-all flex-1 min-w-0">
                      {audienceJoinUrl || 'https://bti2027.app'}
                    </span>
                    <button
                      type="button"
                      onClick={onCopyAudienceLink}
                      className="px-2.5 py-1.5 fluent-box-nested hover:fluent-box-nested text-white rounded-[2px] text-xs font-mono font-bold flex items-center gap-1 shrink-0 transition cursor-pointer active:scale-95"
                    >
                      {isCopiedJoinUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{isCopiedJoinUrl ? 'Đã chép' : 'Sao chép'}</span>
                    </button>
                  </div>

                  <div className="w-full flex flex-col gap-2 pt-1">
                    {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                      <button
                        type="button"
                        id="btn-admin-native-share-qr"
                        onClick={onNativeShareAudienceLink}
                        className="w-full py-2 px-3 bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-bold text-xs uppercase tracking-wider rounded-[2px] transition shadow-lg shadow-sky-950/40 border border-sky-400/40 flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                      >
                        <Share2 className="w-3.5 h-3.5 text-white" />
                        <span>Chia Sẻ (Zalo / SMS)</span>
                      </button>
                    )}

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={onPrintStandee}
                        className="py-2.5 fluent-box-nested hover:fluent-box-nested text-sky-300 font-bold text-[11px] uppercase tracking-wider rounded-[2px] transition border border-sky-400/30 flex items-center justify-center gap-1 cursor-pointer active:scale-95 shadow-sm"
                        title="In Standee / Poster A4/A3 dán hội trường"
                      >
                        <Printer className="w-3.5 h-3.5 text-sky-400" />
                        <span>In Standee</span>
                      </button>

                      <button
                        type="button"
                        onClick={onDownloadQrPng}
                        className="py-2.5 fluent-box-nested hover:fluent-box-nested text-white font-bold text-[11px] uppercase tracking-wider rounded-[2px] transition border border-white/15 flex items-center justify-center gap-1 cursor-pointer active:scale-95 shadow-sm"
                        title="Tải ảnh mã QR PNG chất lượng cao"
                      >
                        <Download className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Tải Ảnh QR</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleLiveQrModal(false)}
                        className="py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] uppercase tracking-wider rounded-[2px] transition shadow-lg shadow-rose-950/40 border border-rose-400/50 flex items-center justify-center gap-1 cursor-pointer active:scale-95"
                        title="Đóng cửa sổ chiếu mã QR"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Tắt Chiếu</span>
                      </button>
                    </div>
                  </div>

                  <div className="w-full pt-1 border-t border-white/5 flex flex-col items-center gap-1.5">
                    {isFirebaseConnected ? (
                      <div
                        id="badge-admin-qr-firebase-online"
                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[2px] text-[10px] font-mono font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                        title="Hệ thống cơ sở dữ liệu thời gian thực đang kết nối ổn định"
                      >
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-[2px] bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex rounded-[2px] h-2 w-2 bg-emerald-400" />
                        </span>
                        <span>Firebase: Trực Tuyến (Live)</span>
                      </div>
                    ) : (
                      <div
                        id="badge-admin-qr-firebase-offline"
                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[2px] text-[10px] font-mono font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30"
                        title="Đang kết nối lại với Firebase..."
                      >
                        <span className="inline-flex rounded-[2px] h-2 w-2 bg-rose-500 animate-pulse" />
                        <span>Firebase: Ngoại Tuyến</span>
                      </div>
                    )}
                    <div className="text-[10px] font-mono text-white/30 flex items-center justify-center gap-1">
                      <span>Phím tắt:</span>
                      <kbd className="px-1 py-0.2 fluent-box-nested rounded-[2px] text-white/60">Q</kbd>
                      <span>/</span>
                      <kbd className="px-1 py-0.2 fluent-box-nested rounded-[2px] text-white/60">ESC</kbd>
                      <span>đóng/mở</span>
                    </div>
                  </div>
                </div>

                {/* RIGHT COLUMN: Interactive Control Center & Live Telemetry */}
                <div className="md:col-span-7 space-y-3">
                  <div
                    id="qr-modal-estimated-scans-card"
                    className="p-3 rounded-[2px] bg-gradient-to-br from-cyan-950/70 via-sky-950/50 to-indigo-950/70 border border-sky-500/40 shadow-lg shadow-sky-950/50 text-left"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-[2px] bg-sky-500/20 border border-sky-400/40 text-sky-300">
                          <ScanLine className="w-4 h-4 text-sky-400 animate-pulse" />
                        </div>
                        <div>
                          <div className="text-[11px] font-mono font-bold text-sky-200 uppercase tracking-wider flex items-center gap-1.5">
                            <span>Lượt Quét Ước Tính</span>
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-[2px] text-[9px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                              <span className="w-1.5 h-1.5 rounded-[2px] bg-emerald-400 animate-ping mr-1 inline-block" />
                              Firebase Sync
                            </span>
                          </div>
                          <p className="text-[10px] text-white/50">Đo lường mức độ tương tác &amp; lượt quét mã QR</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          id="btn-qr-modal-view-trends"
                          onClick={() => {
                            vibrateTap();
                            soundFx.playClick();
                            setQrModalTab('trends');
                            setShowQrHistoryTab(false);
                          }}
                          className="px-2 py-1 rounded-[2px] border border-cyan-400/50 bg-gradient-to-r from-cyan-500/20 to-sky-500/20 hover:from-cyan-500/30 hover:to-sky-500/30 text-cyan-200 text-[10px] font-mono font-bold transition cursor-pointer active:scale-95 flex items-center gap-1 shadow-sm"
                          title="Xem biểu đồ tần suất quét QR theo từng khung giờ trong ngày (Hourly Trends)"
                        >
                          <TrendingUp className="w-3 h-3 text-cyan-300 animate-pulse" />
                          <span>Xu Hướng</span>
                        </button>
                        <button
                          type="button"
                          id="btn-qr-modal-test-scan-1"
                          onClick={() => onAdjustScanCounter(1)}
                          className="px-2 py-1 rounded-[2px] border border-sky-400/30 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 text-[10px] font-mono font-bold transition cursor-pointer active:scale-95 flex items-center gap-1"
                          title="Mô phỏng thử nghiệm +1 lượt quét"
                        >
                          <span>+1 Thử</span>
                        </button>
                        <button
                          type="button"
                          id="btn-qr-modal-test-scan-5"
                          onClick={() => onAdjustScanCounter(5)}
                          className="px-2 py-1 rounded-[2px] border border-sky-400/30 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 text-[10px] font-mono font-bold transition cursor-pointer active:scale-95"
                          title="Thêm +5 lượt quét (Rehearsal/Calibration)"
                        >
                          +5
                        </button>
                        {Number(gameState.qr_scan_count) > 0 && (
                          <button
                            type="button"
                            id="btn-qr-modal-reset-scans"
                            onClick={onResetScanCounter}
                            className="px-2 py-1 rounded-[2px] border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-[10px] font-mono font-bold transition cursor-pointer active:scale-95 flex items-center gap-1"
                            title="Đặt lại bộ đếm lượt quét về 0"
                          >
                            <RotateCcw className="w-2.5 h-2.5" />
                            <span>Reset</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-left pt-1">
                      <div className="col-span-1 bg-black/40 border border-sky-400/30 rounded-[2px] p-2 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] font-mono text-white/50 block">Tổng Lượt Quét</span>
                          <span className="text-xl sm:text-2xl font-black font-mono tabular-nums text-sky-300 tracking-tight flex items-baseline gap-1">
                            {Number(gameState.qr_scan_count) || 0}
                            <span className="text-[10px] font-normal text-sky-400/70">lượt</span>
                          </span>
                        </div>
                        <ScanLine className="w-6 h-6 text-sky-400/30 shrink-0" />
                      </div>

                      <div className="col-span-1 bg-black/40 border border-white/10 rounded-[2px] p-2 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] font-mono text-white/50 block">Khán Giả Online</span>
                          <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-300 tracking-tight flex items-baseline gap-1">
                            {activeCount}
                            <span className="text-[10px] font-normal text-emerald-400/70">kết nối</span>
                          </span>
                        </div>
                        <Users className="w-5 h-5 text-emerald-400/30 shrink-0" />
                      </div>

                      <div className="col-span-2 sm:col-span-1 bg-black/40 border border-white/10 rounded-[2px] p-2 flex flex-col justify-center">
                        <span className="text-[10px] font-mono text-white/50 block mb-0.5">Trạng Thái</span>
                        <div className="flex items-center gap-1.5">
                          {!gameState.qr_scan_count || gameState.qr_scan_count === 0 ? (
                            <span className="text-[11px] font-mono font-bold text-amber-300/80 flex items-center gap-1">
                              <span className="w-2 h-2 rounded-[2px] bg-amber-400/60 inline-block" />
                              Sẵn sàng
                            </span>
                          ) : gameState.qr_scan_count < 15 ? (
                            <span className="text-[11px] font-mono font-bold text-sky-300 flex items-center gap-1">
                              <span className="w-2 h-2 rounded-[2px] bg-sky-400 animate-pulse inline-block" />
                              Đang kết nối
                            </span>
                          ) : gameState.qr_scan_count < 50 ? (
                            <span className="text-[11px] font-mono font-bold text-emerald-300 flex items-center gap-1">
                              <TrendingUp className="w-3 h-3 text-emerald-400" />
                              Tích cực
                            </span>
                          ) : (
                            <span className="text-[11px] font-mono font-bold text-amber-300 flex items-center gap-1">
                              <Sparkles className="w-3 h-3 text-amber-400" />
                              Sôi nổi!
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Custom Short Caption Input Field */}
                  <div className="p-2.5 fluent-box rounded-[2px] border border-white/10 text-left space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label htmlFor="input-modal-qr-custom-caption" className="flex items-center gap-1.5 text-xs font-mono font-bold text-white/90">
                        <Type className="w-3.5 h-3.5 text-sky-400" />
                        <span>Tiêu Đề Phụ Dưới Mã QR (Custom Caption):</span>
                      </label>
                      {(adminQrCaption || gameState.qr_custom_caption) && (
                        <button
                          type="button"
                          id="btn-clear-modal-qr-caption"
                          onClick={() => onUpdateQrCaption('')}
                          className="text-[10px] font-mono text-rose-300 hover:text-rose-200 transition underline cursor-pointer"
                        >
                          Xóa chữ
                        </button>
                      )}
                    </div>

                    <div className="relative flex items-center">
                      <input
                        id="input-modal-qr-custom-caption"
                        type="text"
                        maxLength={60}
                        value={adminQrCaption}
                        onChange={(e) => onUpdateQrCaption(e.target.value)}
                        placeholder="Ví dụ: Tham gia Vòng 1, Quét để bình chọn..."
                        className="w-full bg-black/40 border border-white/20 rounded-[2px] px-2.5 py-1.5 text-xs text-white font-mono placeholder:text-white/30 focus:border-sky-400 focus:outline-none focus:ring-1 focus:ring-sky-400/50 pr-12 transition"
                      />
                      <span className="absolute right-2 text-[10px] font-mono text-white/40 pointer-events-none tabular-nums">
                        {adminQrCaption.length}/60
                      </span>
                    </div>

                    <div className="flex items-center gap-1 flex-wrap pt-0.5">
                      <span className="text-[10px] font-mono text-white/40">Gợi ý:</span>
                      {[
                        'Tham gia Vòng 1',
                        'Tham gia VCNV',
                        'Tham gia Tăng Tốc',
                        'Bình chọn Khán Giả',
                        'Join for Round 1',
                      ].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => onUpdateQrCaption(preset)}
                          className={`px-1.5 py-0.5 rounded-[2px] text-[10px] font-mono border transition cursor-pointer ${
                            adminQrCaption === preset
                              ? 'bg-sky-500/30 text-sky-200 border-sky-400 font-bold shadow-sm'
                              : 'bg-white/5 hover:bg-sky-500/20 text-white/60 hover:text-sky-300 border-white/10'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Inactivity Auto-Close Timeout Setting */}
                  <div className="p-2.5 fluent-box rounded-[2px] border border-white/10 text-left space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-white/90">
                        <Clock className="w-3.5 h-3.5 text-amber-400" />
                        <span>Tự Động Đóng Khi Không Dùng (Timeout):</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-[2px] text-[10px] font-mono font-bold tabular-nums flex items-center gap-1 ${
                          qrAutoCloseSeconds === 0
                            ? 'bg-slate-500/20 text-slate-300 border border-slate-500/30'
                            : isQrTimeoutPaused
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : qrRemainingTime <= 10
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30 animate-pulse'
                            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        }`}>
                          {qrAutoCloseSeconds === 0 ? (
                            <span>Vô hạn</span>
                          ) : isQrTimeoutPaused ? (
                            <>
                              <Pause className="w-2.5 h-2.5 text-amber-400" />
                              <span>Tạm dừng ({qrRemainingTime}s)</span>
                            </>
                          ) : (
                            <>
                              <span className={`w-1.5 h-1.5 rounded-[2px] ${qrRemainingTime <= 10 ? 'bg-rose-400 animate-ping' : 'bg-emerald-400 animate-pulse'}`} />
                              <span>Đóng sau {qrRemainingTime}s</span>
                            </>
                          )}
                        </span>

                        {qrAutoCloseSeconds > 0 && (
                          <button
                            type="button"
                            id="btn-toggle-qr-timeout-pause"
                            onClick={onToggleQrTimeoutPause}
                            className="p-1 rounded-[2px] border border-white/15 bg-white/5 hover:bg-white/15 text-white/70 hover:text-white transition cursor-pointer text-[10px]"
                            title={isQrTimeoutPaused ? 'Tiếp tục đếm ngược tự đóng' : 'Tạm dừng đếm ngược tự đóng'}
                          >
                            {isQrTimeoutPaused ? <Play className="w-3 h-3 text-emerald-400" /> : <Pause className="w-3 h-3 text-amber-400" />}
                          </button>
                        )}
                      </div>
                    </div>

                    {qrAutoCloseSeconds > 0 && (
                      <div className="w-full bg-black/40 h-1.5 rounded-[2px] overflow-hidden border border-white/10 relative">
                        <div
                          className={`h-full transition-all duration-1000 ease-linear rounded-[2px] ${
                            isQrTimeoutPaused
                              ? 'bg-amber-400'
                              : qrRemainingTime <= 10
                              ? 'bg-rose-500 animate-pulse'
                              : qrRemainingTime <= 25
                              ? 'bg-amber-400'
                              : 'bg-emerald-400'
                          }`}
                          style={{
                            width: `${Math.max(0, Math.min(100, (qrRemainingTime / qrAutoCloseSeconds) * 100))}%`,
                          }}
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-white/5">
                      {[
                        { seconds: 0, label: 'Tắt', desc: 'Vô hạn' },
                        { seconds: 30, label: '30s', desc: 'Nhanh' },
                        { seconds: 60, label: '60s', desc: 'Chuẩn' },
                        { seconds: 120, label: '120s', desc: '2 phút' },
                      ].map((opt) => {
                        const isSelected = qrAutoCloseSeconds === opt.seconds;
                        return (
                          <button
                            key={opt.seconds}
                            type="button"
                            id={`btn-qr-timeout-${opt.seconds}`}
                            onClick={() => onSetQrTimeout(opt.seconds)}
                            className={`px-1.5 py-1.5 rounded-[2px] border text-center transition font-mono text-[10px] cursor-pointer flex flex-col items-center justify-center ${
                              isSelected
                                ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-bold shadow-sm'
                                : 'bg-black/30 border-white/10 hover:border-white/25 text-white/70 hover:text-white'
                            }`}
                            title={opt.seconds === 0 ? 'Tắt tính năng tự đóng' : `Tự động đóng sau ${opt.seconds} giây`}
                          >
                            <span className="font-bold">{opt.label}</span>
                            <span className="text-[9px] opacity-70">({opt.desc})</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Background Mode & QR Size Setting Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-2.5 fluent-box rounded-[2px] border border-white/10 text-left space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1 text-xs font-mono font-bold text-white/90">
                          <Layers className="w-3.5 h-3.5 text-amber-400" />
                          <span>Kiểu Nền:</span>
                        </div>
                        <span className="text-[10px] font-mono text-sky-300">
                          {gameState.qr_transparent_bg ? 'Trong Suốt' : 'Nền Đặc'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          id="btn-qr-bg-solid"
                          onClick={() => onToggleQrTransparentBg(false)}
                          className={`p-1.5 rounded-[2px] border text-left transition flex items-center gap-1.5 cursor-pointer ${
                            !gameState.qr_transparent_bg
                              ? 'bg-sky-500/20 border-sky-400 ring-1 ring-sky-400/50 text-white shadow-md'
                              : 'bg-black/30 border-white/10 hover:border-white/20 text-white/60 hover:text-white/90'
                          }`}
                          title="Nền màu đặc theo bảng màu"
                        >
                          <div className="w-4 h-4 rounded-[2px] border border-white/30 bg-white shadow-inner shrink-0 flex items-center justify-center">
                            {!gameState.qr_transparent_bg && <Check className="w-3 h-3 text-slate-900 stroke-[3]" />}
                          </div>
                          <span className="text-[10px] font-mono font-bold truncate">Nền Đặc</span>
                        </button>

                        <button
                          type="button"
                          id="btn-qr-bg-transparent"
                          onClick={() => onToggleQrTransparentBg(true)}
                          className={`p-1.5 rounded-[2px] border text-left transition flex items-center gap-1.5 cursor-pointer ${
                            gameState.qr_transparent_bg
                              ? 'bg-emerald-500/20 border-emerald-400 ring-1 ring-emerald-400/50 text-white shadow-md'
                              : 'bg-black/30 border-white/10 hover:border-white/20 text-white/60 hover:text-white/90'
                          }`}
                          title="Nền rỗng trong suốt cho OBS overlay"
                        >
                          <div className="w-4 h-4 rounded-[2px] border border-white/30 bg-[linear-gradient(45deg,#555_25%,transparent_25%),linear-gradient(-45deg,#555_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#555_75%),linear-gradient(-45deg,transparent_75%,#555_75%)] bg-[size:4px_4px] bg-[#222] shrink-0 flex items-center justify-center">
                            {gameState.qr_transparent_bg && <Check className="w-3 h-3 text-emerald-400 stroke-[3]" />}
                          </div>
                          <span className="text-[10px] font-mono font-bold truncate">Trong Suốt</span>
                        </button>
                      </div>
                    </div>

                    <div className="p-2.5 fluent-box rounded-[2px] border border-white/10 text-left space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1 text-xs font-mono font-bold text-white/90">
                          <Maximize2 className="w-3.5 h-3.5 text-sky-400" />
                          <span>Kích thước:</span>
                        </div>
                        <span className="text-sky-300 font-mono font-black text-xs tabular-nums">{adminQrSize}px</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <ZoomOut className="w-3 h-3 text-white/40 shrink-0" />
                        <input
                          type="range"
                          id="input-qr-size-slider"
                          min={180}
                          max={440}
                          step={10}
                          value={adminQrSize}
                          onChange={(e) => onQrSizeChange(Number(e.target.value))}
                          className="w-full h-1.5 bg-slate-700 rounded-[2px] appearance-none cursor-pointer accent-sky-400 hover:accent-sky-300 transition"
                          title={`Kéo để thay đổi kích thước hiển thị mã QR (${adminQrSize}px)`}
                        />
                        <ZoomIn className="w-3 h-3 text-white/40 shrink-0" />
                      </div>

                      <div className="grid grid-cols-4 gap-1 pt-0.5">
                        {[
                          { size: 190, label: '190' },
                          { size: 280, label: '280' },
                          { size: 360, label: '360' },
                          { size: 440, label: '440' },
                        ].map((preset) => {
                          const isPresetActive = Math.abs(adminQrSize - preset.size) <= 5;
                          return (
                            <button
                              key={preset.size}
                              type="button"
                              onClick={() => {
                                vibrateTap();
                                soundFx.playClick();
                                onQrSizeChange(preset.size);
                              }}
                              className={`px-1 py-0.5 rounded-[2px] border text-center transition font-mono text-[10px] tabular-nums cursor-pointer ${
                                isPresetActive
                                  ? 'bg-sky-500/25 border-sky-400 text-sky-200 font-bold shadow-sm'
                                  : 'bg-black/30 border-white/10 hover:border-white/25 text-white/70 hover:text-white'
                              }`}
                            >
                              {preset.label}px
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Quick Palette Picker in Modal */}
                  <div className="p-2.5 fluent-box rounded-[2px] border border-white/10 text-left">
                    <div className="text-[11px] font-mono font-bold text-white/80 mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <Palette className="w-3.5 h-3.5 text-amber-400" /> Bảng màu hiển thị:
                      </span>
                      <span className="text-amber-300 text-[10px]">
                        {(QR_PALETTES[(gameState.qr_color_palette as QrPaletteId) || 'purple_gold'] || QR_PALETTES.purple_gold).labelVi}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {(Object.keys(QR_PALETTES) as QrPaletteId[]).map((paletteKey) => {
                        const pal = QR_PALETTES[paletteKey];
                        const isSelected = ((gameState.qr_color_palette as QrPaletteId) || 'purple_gold') === paletteKey;
                        return (
                          <button
                            key={`modal-${paletteKey}`}
                            type="button"
                            onClick={() => onSetQrPalette(paletteKey)}
                            className={`p-1.5 rounded-[2px] border text-center transition flex flex-col items-center gap-1 cursor-pointer ${
                              isSelected
                                ? 'bg-amber-400/20 border-amber-400 ring-1 ring-amber-400'
                                : 'bg-black/30 border-white/10 hover:border-white/30'
                            }`}
                            title={pal.name}
                          >
                            <span className="w-3.5 h-3.5 rounded-[2px] shrink-0 shadow border border-white/40" style={{ backgroundColor: pal.dotColor }} />
                            <span className="text-[9px] font-mono font-semibold text-white/90 truncate w-full">
                              {pal.id === 'purple_gold' ? 'Tím BTI' : pal.id === 'ocean_teal' ? 'Đại dương' : pal.id === 'monochrome' ? 'Đơn sắc' : pal.id === 'emerald_mint' ? 'Ngọc bích' : 'Hồng ngọc'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Diagnostic Overlay for QR Generator Telemetry & Debugging */}
          <QrDiagnosticOverlay
            isOpen={showAdminQrDiagnostics}
            onClose={() => setShowAdminQrDiagnostics(false)}
            data={adminQrDiagnosticData}
            onRetest={onRetestQrGeneration}
          />
        </div>
      </ResponsiveModal>

      {/* MODAL: QR Code History Version Inspector / Zoom Preview */}
      <ResponsiveModal
        isOpen={Boolean(inspectHistoryItem)}
        onClose={() => setInspectHistoryItem(null)}
        maxWidth="sm"
        zIndexClass="z-[1000000]"
        panelClassName="border-sky-400/60"
        icon={<History className="w-4 h-4 text-amber-400" />}
        title={<span className="text-xs font-mono font-bold text-white">Chi Tiết Phiên Bản QR</span>}
      >
        {inspectHistoryItem && (
          <div className="text-center">
            <div
              className={`p-3 rounded-[2px] inline-block shadow-2xl mb-3 border-2 border-sky-400/50 ${
                inspectHistoryItem.transparentBg
                  ? 'bg-[linear-gradient(45deg,#242424_25%,transparent_25%),linear-gradient(-45deg,#242424_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#242424_75%)] bg-[size:12px_12px] bg-[#141414]'
                  : 'bg-white'
              }`}
            >
              {inspectHistoryItem.dataUrl ? (
                <img
                  src={inspectHistoryItem.dataUrl}
                  alt="QR Zoom"
                  className="w-48 h-48 sm:w-56 sm:h-56 object-contain mx-auto"
                />
              ) : (
                <QrCode className="w-48 h-48 text-sky-400/50 mx-auto" />
              )}
            </div>

            <div className="text-xs font-mono text-left space-y-1.5 p-2.5 rounded-[2px] bg-black/40 border border-white/10 mb-3">
              <div className="flex justify-between gap-2">
                <span className="text-white/50">Bảng màu:</span>
                <span className="text-white font-bold">{inspectHistoryItem.paletteName || inspectHistoryItem.palette}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-white/50">Kích thước:</span>
                <span className="text-sky-300 font-bold tabular-nums">{inspectHistoryItem.size}px</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-white/50">Kiểu nền:</span>
                <span className="text-white">{inspectHistoryItem.transparentBg ? 'Trong suốt (Alpha)' : 'Nền đặc'}</span>
              </div>
              {inspectHistoryItem.caption && (
                <div className="flex justify-between gap-2">
                  <span className="text-white/50">Tiêu đề phụ:</span>
                  <span className="text-amber-300 font-bold">{inspectHistoryItem.caption}</span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-white/50">Thời gian tạo:</span>
                <span className="text-white/70 tabular-nums">
                  {inspectHistoryItem.timestamp ? new Date(inspectHistoryItem.timestamp).toLocaleString('vi-VN') : 'N/A'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onRestoreQrVersion(inspectHistoryItem);
                  setInspectHistoryItem(null);
                }}
                className="flex-1 min-h-[44px] py-2 rounded-[2px] bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-mono font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Khôi phục phiên bản này</span>
              </button>
              <button
                type="button"
                onClick={() => setInspectHistoryItem(null)}
                className="min-h-[44px] px-3 py-2 rounded-[2px] border border-white/20 text-white font-mono text-xs hover:bg-white/10 cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        )}
      </ResponsiveModal>
    </>
  );
});
