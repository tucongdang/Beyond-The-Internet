import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { workerComputeService } from '../services/workerComputeService';
import {
  Share2,
  Copy,
  Check,
  Download,
  Smartphone,
  Sparkles,
  Radio,
  Clock,
  ScanLine,
  Maximize2,
  Minimize2,
  Activity,
  RotateCcw
} from 'lucide-react';
import { soundFx } from '../services/audioEffects';
import { syncService } from '../services/syncService';
import { vibrateTap, vibrateCopy, vibrateShare, vibrateSuccess } from '../utils/hapticUtils';
import { QR_PALETTES, QrPaletteId } from '../types';
import { CrossFadeQrCode } from './CrossFadeQrCode';
import { ResponsiveModal } from './ui/ResponsiveModal';

interface ShareGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameTitle?: string;
  roundName?: string;
}

export const ShareGameModal: React.FC<ShareGameModalProps> = React.memo(({
  isOpen,
  onClose,
  gameTitle = 'Beyond The Internet 2027',
  roundName
}) => {
  const { localLanguage } = useLanguage();

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [shareUrl, setShareUrl] = useState<string>('');
  const [, setIsGenerating] = useState<boolean>(true);
  const [isFirebaseConnected, setIsFirebaseConnected] = useState<boolean>(true);
  const [qrPaletteId, setQrPaletteId] = useState<QrPaletteId>('purple_gold');
  const [isTransparentBg, setIsTransparentBg] = useState<boolean>(false);
  const [qrCustomCaption, setQrCustomCaption] = useState<string>('');
  const [estimatedScans, setEstimatedScans] = useState<number>(0);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(60);
  const [displayMode, setDisplayMode] = useState<'compact' | 'fullscreen'>('compact');
  const [showDiagnostics, setShowDiagnostics] = useState<boolean>(false);
  const [previewRecentQr, setPreviewRecentQr] = useState<{ caption?: string; roundName?: string; url?: string } | null>(null);
  const qrPassReqIdRef = useRef(0);

  const diagnosticData = {
    status: isFirebaseConnected ? 'ok' : 'error'
  };

  // Inactivity auto-close timer (60s default for broadcast protection)
  useEffect(() => {
    if (!isOpen) return;
    setSecondsRemaining(60);

    const timer = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          onClose();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, onClose]);

  // Reset inactivity timer on interaction
  const handleUserActivity = useCallback(() => {
    setSecondsRemaining(60);
  }, []);

  // Subscribe to real-time Firebase connection and state status
  useEffect(() => {
    const unsubConn = syncService.subscribeToConnection((connected) => {
      setIsFirebaseConnected(connected);
    });
    const unsubState = syncService.subscribeToState((state) => {
      if (state.qr_color_palette) {
        setQrPaletteId(state.qr_color_palette as QrPaletteId);
      }
      if (state.qr_transparent_bg !== undefined) {
        setIsTransparentBg(Boolean(state.qr_transparent_bg));
      }
      if (state.qr_custom_caption !== undefined) {
        setQrCustomCaption(state.qr_custom_caption);
      }
      if (state.qr_scan_count !== undefined) {
        setEstimatedScans(Number(state.qr_scan_count) || 0);
      }
    });
    return () => {
      unsubConn();
      unsubState();
    };
  }, []);

  // Fast, responsive QR generator function
  const runQrGenerationPass = useCallback((overrideMode?: 'compact' | 'fullscreen') => {
    if (typeof window === 'undefined' || !isOpen) return;

    const activeMode = overrideMode || displayMode;
    let url = window.location.origin + window.location.pathname;
    if (url.includes('ais-dev-')) {
      url = url.replace('ais-dev-', 'ais-pre-');
    }
    setShareUrl(url);

    const targetQrUrl = url + (url.includes('?') ? '&' : '?') + 'src=qr';
    const palette = QR_PALETTES[qrPaletteId] || QR_PALETTES.purple_gold;
    const qrWidth = activeMode === 'fullscreen' ? 600 : 360;

    setIsGenerating(true);

    if (!targetQrUrl || targetQrUrl.trim() === '') {
      setIsGenerating(false);
      return;
    }

    const passId = ++qrPassReqIdRef.current;

    workerComputeService
      .generateQrDataUrl({
        text: targetQrUrl,
        width: qrWidth,
        margin: 2,
        dark: palette.dark,
        light: isTransparentBg ? '#00000000' : palette.light,
        errorCorrectionLevel: 'H'
      })
      .then((dataUrl) => {
        if (passId !== qrPassReqIdRef.current) return;
        setQrDataUrl(dataUrl);
        setIsGenerating(false);
      })
      .catch((err: any) => {
        if (passId !== qrPassReqIdRef.current) return;
        console.error('Failed to generate QR code:', err);
        setIsGenerating(false);
      });
  }, [isOpen, displayMode, qrPaletteId, isTransparentBg]);

  // Compute join URL and generate QR code
  useEffect(() => {
    runQrGenerationPass();
  }, [runQrGenerationPass]);

  // Handle escape key to close or 'f' to toggle fullscreen
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        vibrateTap();
        onClose();
      } else if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        // Toggle compact / fullscreen mode
        e.preventDefault();
        vibrateTap();
        soundFx.playClick();
        setDisplayMode((prev) => (prev === 'compact' ? 'fullscreen' : 'compact'));
      } else if ((e.key === 'd' || e.key === 'D') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        // Toggle diagnostics
        e.preventDefault();
        vibrateTap();
        soundFx.playClick();
        setShowDiagnostics((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleCopyLink = useCallback(async () => {
    if (!shareUrl) return;
    try {
      soundFx.playClick();
      vibrateCopy();
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.error('Could not copy text: ', err);
    }
  }, [shareUrl]);

  const handleNativeShare = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.share) return;
    try {
      soundFx.playClick();
      vibrateShare();
      await navigator.share({
        title: gameTitle || 'BTI 2027 - Đấu Trường Trực Tiếp',
        text: `Tham gia trực tiếp đấu trường tương tác ${gameTitle || 'BTI 2027'} ngay bây giờ!`,
        url: shareUrl
      });
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.error('Lỗi khi chia sẻ qua Web Share API:', err);
      }
    }
  }, [gameTitle, shareUrl]);

  const handleDownloadQr = useCallback(() => {
    if (!qrDataUrl) return;
    soundFx.playClick();
    vibrateSuccess();
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `BTI2027_Join_QRCode_${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [qrDataUrl]);

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleSafeClose = useCallback(() => {
    soundFx.playClick();
    vibrateTap();
    onClose();
  }, [onClose]);

  const headerControls = (
    <div className="flex items-center gap-1.5 flex-wrap justify-end">
      <button
        id="btn-toggle-share-diagnostics"
        type="button"
        onClick={() => {
          vibrateTap();
          soundFx.playClick();
          setShowDiagnostics((prev) => !prev);
        }}
        className={`min-h-[36px] flex items-center gap-1 px-2.5 py-1 rounded-[2px] font-mono text-[11px] font-bold transition cursor-pointer border ${
          showDiagnostics
            ? 'bg-sky-500 text-[#0D0420] border-sky-400'
            : diagnosticData.status === 'error'
            ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
            : 'bg-[#160832] hover:bg-white/10 text-sky-300 border-white/15'
        }`}
        title={localLanguage !== 'vi' ? 'Toggle diagnostics & QR status (Key D)' : 'Mở bảng kiểm tra chẩn đoán & trạng thái dịch vụ tạo QR (Phím D)'}
      >
        <Activity className={`w-3.5 h-3.5 ${showDiagnostics ? 'text-[#0D0420]' : 'text-sky-300'}`} />
        <span className="hidden sm:inline">{localLanguage !== 'vi' ? 'Diagnostics (D)' : 'Chẩn Đoán (D)'}</span>
        <span className="sm:hidden">Debug</span>
      </button>

      <button
        id="btn-toggle-share-display-mode"
        type="button"
        onClick={() => {
          vibrateTap();
          soundFx.playClick();
          setDisplayMode((prev) => (prev === 'compact' ? 'fullscreen' : 'compact'));
        }}
        className={`min-h-[36px] flex items-center gap-1 px-2.5 py-1 rounded-[2px] font-mono text-[11px] font-bold transition cursor-pointer border ${
          displayMode === 'fullscreen'
            ? 'bg-[#F7CAC9] text-[#190839] border-[#F7CAC9]'
            : 'bg-[#160832] hover:bg-white/10 text-[#F7CAC9] border-white/15'
        }`}
        title={
          displayMode === 'fullscreen'
            ? (localLanguage !== 'vi' ? 'Compact mode (Key F)' : 'Thu gọn (Phím F)')
            : (localLanguage !== 'vi' ? 'Fullscreen mode (Key F)' : 'Toàn màn hình máy chiếu (Phím F)')
        }
      >
        {displayMode === 'fullscreen' ? (
          <>
            <Minimize2 className="w-3.5 h-3.5" />
            <span className="text-[10px] hidden sm:inline">{localLanguage !== 'vi' ? 'Compact' : 'Thu Gọn'}</span>
          </>
        ) : (
          <>
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="text-[10px] hidden sm:inline">{localLanguage !== 'vi' ? 'Fullscreen' : 'Phóng To'}</span>
          </>
        )}
      </button>

      <div
        id="badge-share-modal-timeout"
        className={`min-h-[36px] flex items-center gap-1 px-2 py-1 rounded-[2px] text-[10px] font-mono font-bold border tabular-nums ${
          secondsRemaining <= 10
            ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
            : 'bg-[#160832] text-[#B6A6D8] border-white/15'
        }`}
        title={localLanguage !== 'vi' ? `Auto-closing in ${secondsRemaining}s of inactivity` : `Tự động đóng sau ${secondsRemaining}s không hoạt động`}
      >
        <Clock className="w-3 h-3 text-[#F7CAC9]" />
        <span>{secondsRemaining}s</span>
      </div>
    </div>
  );

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={handleSafeClose}
      maxWidth={displayMode === 'fullscreen' ? '4xl' : 'md'}
      zIndexClass="z-[60]"
      language={localLanguage === 'en' ? 'en' : 'vi'}
      ariaLabelledBy="share-game-title"
      onMouseMove={handleUserActivity}
      onTouchStart={handleUserActivity}
      onPanelClick={handleUserActivity}
      panelClassName={displayMode === 'fullscreen' ? 'min-h-[85vh]' : ''}
      bodyClassName="flex flex-col items-center select-none space-y-3"
      icon={
        <div className="w-8 h-8 rounded-[2px] bg-[#160832] border border-[#F7CAC9]/30 flex items-center justify-center text-[#F7CAC9]">
          <Radio className="w-4 h-4" />
        </div>
      }
      title={
        displayMode === 'fullscreen'
          ? (localLanguage !== 'vi' ? 'Fullscreen Broadcast · Live' : 'Toàn Màn Hình · Trực Tiếp')
          : (localLanguage !== 'vi' ? 'Invite Audience · Live' : 'Mời Khán Giả · Trực Tiếp')
      }
      headerRight={headerControls}
    >
      {/* Modal Title & Round Info */}
      <div className="text-center px-2 shrink-0">
        <h3 className={`font-black tracking-tight text-white ${
          displayMode === 'fullscreen' ? 'text-xl sm:text-2xl md:text-3xl' : 'text-lg sm:text-xl'
        }`}>
          {localLanguage !== 'vi' ? 'Scan Code to Join Arena' : 'Quét Mã Tham Gia Đấu Trường'}
        </h3>
        {roundName && (
          <p className="text-xs sm:text-sm text-[#F7CAC9] font-mono mt-0.5 truncate max-w-md mx-auto">
            {localLanguage !== 'vi' ? 'Round:' : 'Vòng thi:'} {roundName}
          </p>
        )}
      </div>

      {/* Diagnostics Panel */}
      {showDiagnostics && (
        <div
          id="panel-share-modal-diagnostics"
          className="w-full p-2.5 rounded-[2px] bg-[#100526] border border-sky-400/35 text-left font-mono text-[11px] space-y-1 text-sky-200 shrink-0"
        >
          <div className="flex items-center justify-between text-xs font-bold text-sky-300 border-b border-white/10 pb-1">
            <span>{localLanguage === 'en' ? 'Diagnostics & Broadcast Telemetry' : 'Bảng Kiểm Tra Chẩn Đoán'}</span>
            <span className={isFirebaseConnected ? 'text-emerald-400' : 'text-rose-400'}>
              {isFirebaseConnected ? 'Firebase OK' : 'Firebase Disconnected'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 pt-0.5 text-[10px] tabular-nums">
            <div className="truncate"><span className="text-[#B6A6D8]">Target:</span> {shareUrl}</div>
            <div><span className="text-[#B6A6D8]">Palette:</span> {qrPaletteId}</div>
            <div><span className="text-[#B6A6D8]">Mode:</span> {displayMode}</div>
            <div><span className="text-[#B6A6D8]">Scans:</span> {estimatedScans}</div>
          </div>
        </div>
      )}

      {/* Replay Banner when viewing a Recent QR */}
      {previewRecentQr && (
        <div
          id="banner-share-modal-recent-qr-replay"
          className="w-full p-2.5 rounded-[2px] bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs flex items-center justify-between gap-2 text-left shrink-0"
        >
          <div className="min-w-0">
            <span className="text-[10px] uppercase font-bold text-amber-400 block tracking-wider">
              {localLanguage !== 'vi' ? 'Reviewing previous broadcast QR' : 'Đang xem lại mã từ lịch sử broadcast'}
            </span>
            <span className="font-bold truncate text-white block text-[11px]">
              {previewRecentQr.caption || previewRecentQr.roundName || previewRecentQr.url}
            </span>
          </div>
          <button
            type="button"
            id="btn-share-modal-return-live-qr"
            onClick={() => {
              soundFx.playClick();
              vibrateTap();
              setPreviewRecentQr(null);
            }}
            className="min-h-[36px] px-2.5 py-1 rounded-[2px] bg-amber-500 hover:bg-amber-400 text-[#0D0420] font-bold text-[10px] shrink-0 transition cursor-pointer flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{localLanguage !== 'vi' ? 'Live QR' : 'Về Mã Live'}</span>
          </button>
        </div>
      )}

      {/* QR Code Container */}
      <div className="relative shrink-0">
        <div className={`p-3 sm:p-4 rounded-[2px] border border-[#F7CAC9]/40 relative ${
          isTransparentBg ? 'bg-[#100526]' : 'bg-white'
        }`}>
          <CrossFadeQrCode
            dataUrl={qrDataUrl}
            alt="QR Code to Join Game"
            sizeClass={
              displayMode === 'fullscreen'
                ? 'w-64 h-64 sm:w-80 sm:h-80 md:w-[380px] md:h-[380px] lg:w-[420px] lg:h-[420px]'
                : 'w-48 h-48 sm:w-56 sm:h-56'
            }
            loadingFallback={
              <div className={`${
                displayMode === 'fullscreen'
                  ? 'w-64 h-64 sm:w-80 sm:h-80 md:w-[380px] md:h-[380px] lg:w-[420px] lg:h-[420px]'
                  : 'w-48 h-48 sm:w-56 sm:h-56'
              } flex flex-col items-center justify-center text-slate-800 gap-2`}>
                <div className="w-8 h-8 border-4 border-[#F7CAC9] border-t-transparent rounded-full animate-spin" />
                <span className="text-xs font-mono font-bold">
                  {localLanguage !== 'vi' ? 'Generating QR...' : 'Đang tạo mã QR...'}
                </span>
              </div>
            }
          />
        </div>
      </div>

      {/* Custom Short Caption below QR Code */}
      {qrCustomCaption && (
        <div
          id="share-modal-custom-caption"
          className="px-3 py-1 rounded-[2px] bg-[#100526] border border-[#F7CAC9]/35 text-[#F7CAC9] font-mono font-bold text-xs tracking-wide text-center inline-flex items-center gap-1.5 max-w-xs break-words"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="truncate">{qrCustomCaption}</span>
        </div>
      )}

      {/* Realtime Connection & Estimated Scans Status */}
      <div className="flex items-center justify-center gap-2 flex-wrap shrink-0 tabular-nums">
        <div
          id="badge-share-modal-scans"
          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[2px] text-[11px] font-mono font-semibold bg-[#100526] text-sky-300 border border-white/15"
          title={localLanguage !== 'vi' ? 'Total audience scans joining the arena' : 'Tổng số lượt khán giả quét mã QR tham gia đấu trường'}
        >
          <ScanLine className="w-3 h-3 text-sky-400" />
          <span>
            {localLanguage !== 'vi' ? 'Estimated scans:' : 'Ước tính quét:'} <strong className="text-white font-bold tabular-nums">{estimatedScans}</strong> {localLanguage !== 'vi' ? 'scans' : 'lượt'}
          </span>
        </div>

        {isFirebaseConnected ? (
          <div
            id="badge-share-modal-firebase-online"
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[2px] text-[11px] font-mono font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
            title={localLanguage !== 'vi' ? 'Live arena is online and real-time sync is active' : 'Đấu trường trực tuyến và đồng bộ dữ liệu thời gian thực đang hoạt động ổn định'}
          >
            <span className="inline-flex rounded-full h-2 w-2 bg-emerald-400" />
            <span>{localLanguage !== 'vi' ? 'Connection: Smooth' : 'Đường truyền: Mượt mà'}</span>
          </div>
        ) : (
          <div
            id="badge-share-modal-firebase-offline"
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[2px] text-[11px] font-mono font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30"
            title={localLanguage !== 'vi' ? 'Reconnecting to server...' : 'Đang kết nối lại chút nhé...'}
          >
            <span className="inline-flex rounded-full h-2 w-2 bg-rose-500" />
            <span>{localLanguage !== 'vi' ? 'Reconnecting...' : 'Đang kết nối lại...'}</span>
          </div>
        )}
      </div>

      {/* Quick Instructions */}
      <div className="w-full bg-[#100526] border border-white/10 rounded-[2px] p-2.5 sm:p-3 text-left text-xs space-y-1 shrink-0">
        <div className="flex items-center gap-2 text-[#F7CAC9] font-bold">
          <Smartphone className="w-3.5 h-3.5 text-[#F7CAC9] shrink-0" />
          <span>{localLanguage !== 'vi' ? 'Instructions for new audience:' : 'Hướng dẫn cho khán giả mới:'}</span>
        </div>
        <ol className="text-[11px] text-[#E2DBEC] space-y-0.5 pl-5 list-decimal leading-relaxed font-sans">
          <li>{localLanguage !== 'vi' ? 'Open Phone Camera or Scanner app to scan the QR code.' : 'Mở Camera điện thoại hoặc Zalo để quét mã QR.'}</li>
          <li>{localLanguage !== 'vi' ? 'Enter your Name & Student ID to receive a personal identifier.' : 'Nhập Họ tên & MSSV để nhận mã định danh cá nhân.'}</li>
          <li>{localLanguage !== 'vi' ? 'Start voting and interacting live with the MC!' : 'Bắt đầu bình chọn và tương tác trực tiếp cùng MC!'}</li>
        </ol>
      </div>

      {/* URL Box & Actions */}
      <div className="w-full space-y-2 shrink-0">
        <div className="flex items-center gap-2 p-1.5 rounded-[2px] bg-[#100526] border border-white/15">
          <div className="flex-1 min-w-0 px-2 font-mono text-xs text-sky-300 truncate select-all">
            {shareUrl}
          </div>
          <button
            id="btn-copy-game-url"
            type="button"
            onClick={handleCopyLink}
            className={`min-h-[36px] px-3 py-1.5 rounded-[2px] text-xs font-bold font-mono transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
              copied
                ? 'bg-emerald-500 text-[#0D0420]'
                : 'bg-[#160832] hover:bg-white/10 text-[#F7CAC9] border border-[#F7CAC9]/30'
            }`}
            title={localLanguage !== 'vi' ? 'Copy link to clipboard' : 'Sao chép liên kết vào bộ nhớ tạm'}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>{localLanguage !== 'vi' ? 'Copied!' : 'Đã chép!'}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy URL</span>
              </>
            )}
          </button>
        </div>

        <div className="flex flex-col gap-2 pt-0.5">
          {canNativeShare && (
            <button
              id="btn-native-share"
              type="button"
              onClick={handleNativeShare}
              className="w-full min-h-[44px] py-2.5 px-3 rounded-[2px] bg-[#100526] hover:bg-white/10 text-sky-300 border border-sky-400/35 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
              title={localLanguage !== 'vi' ? 'Share via system apps' : 'Chia sẻ link qua các ứng dụng hệ thống trên thiết bị di động'}
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>{localLanguage !== 'vi' ? 'Share via App (SMS / AirDrop)' : 'Chia sẻ qua ứng dụng (Zalo / SMS / AirDrop)'}</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              id="btn-copy-url-primary"
              type="button"
              onClick={handleCopyLink}
              className={`min-h-[44px] py-2.5 px-3 rounded-[2px] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer ${
                copied
                  ? 'bg-emerald-500 text-[#0D0420]'
                  : 'bg-[#F7CAC9] hover:bg-[#FCEEEC] text-[#190839]'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>{localLanguage !== 'vi' ? 'Copied!' : 'Đã sao chép!'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>{localLanguage !== 'vi' ? 'Copy Join Link' : 'Sao Chép Link Tham Gia'}</span>
                </>
              )}
            </button>

            <button
              id="btn-download-qr"
              type="button"
              onClick={handleDownloadQr}
              disabled={!qrDataUrl}
              className="min-h-[44px] py-2.5 px-3 rounded-[2px] bg-[#100526] hover:bg-white/10 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 border border-white/15 transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{localLanguage !== 'vi' ? 'Download QR' : 'Tải ảnh QR'}</span>
            </button>
          </div>
        </div>
      </div>
    </ResponsiveModal>
  );
});
