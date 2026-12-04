import React, { useState, useEffect, useMemo } from 'react';
import { workerComputeService } from '../services/workerComputeService';
import {
  Clock,
  Calendar,
  MapPin,
  Radio,
  Users,
  QrCode,
  Wifi,
  ShieldCheck,
  Trophy,
  Award,
  Crown
} from 'lucide-react';
import { GameState, QR_PALETTES, QrPaletteId } from '../types';
import { CrossFadeQrCode } from './CrossFadeQrCode';
import { AnnouncerOverlay } from './AnnouncerOverlay';
import { RotatingSplitBackground } from './RotatingSplitBackground';
import { syncService } from '../services/syncService';
import { BrandLogo } from './BrandLogo';

interface ProjectorWaitingRoomProps {
  gameState: GameState;
  activeCount: number;
  qrDataUrl?: string;
  audienceJoinUrl?: string;
  isPanic?: boolean;
}

export const ProjectorWaitingRoom: React.FC<ProjectorWaitingRoomProps> = React.memo(({
  gameState,
  activeCount,
  qrDataUrl: parentQrDataUrl,
  audienceJoinUrl: parentAudienceJoinUrl,
  isPanic = false
}) => {
  const schedule = gameState.event_schedule;
  const scheduledTime = schedule?.scheduled_start_time || Date.now() + 3600000;
  const isConcluded = Boolean(schedule?.enabled && schedule.status === 'CONCLUDED');
  const isPanicMode = isPanic || Boolean(gameState.panic_mode);

  const [currentTime, setCurrentTime] = useState<number>(Date.now());
  const [internalQrDataUrl, setInternalQrDataUrl] = useState<string>('');
  const [internalAudienceUrl, setInternalAudienceUrl] = useState<string>('');
  const [currentPing, setCurrentPing] = useState<{ latency: number; quality: string }>({
    latency: 18,
    quality: 'EXCELLENT'
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(syncService.getSynchronizedNow());
    }, 250);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    let audienceUrl = parentAudienceJoinUrl;
    if (!audienceUrl) {
      audienceUrl = window.location.origin + window.location.pathname;
      if (audienceUrl.includes('ais-dev-')) {
        audienceUrl = audienceUrl.replace('ais-dev-', 'ais-pre-');
      }
    }
    setInternalAudienceUrl(audienceUrl);

    const activePaletteId = (gameState.qr_color_palette as QrPaletteId) || 'purple_gold';
    const palette = QR_PALETTES[activePaletteId] || QR_PALETTES.purple_gold;
    const isTransparent = Boolean(gameState.qr_transparent_bg);
    const targetQrUrl = audienceUrl + (audienceUrl.includes('?') ? '&' : '?') + 'src=qr';

    workerComputeService
      .generateQrDataUrl({
        text: targetQrUrl,
        width: 480,
        margin: 2,
        dark: palette.dark,
        light: isTransparent ? '#00000000' : palette.light,
        errorCorrectionLevel: 'H'
      })
      .then(url => {
        if (!cancelled) setInternalQrDataUrl(url);
      })
      .catch(err => console.error('ProjectorWaitingRoom QR generation error:', err));

    return () => {
      cancelled = true;
    };
  }, [gameState.qr_color_palette, gameState.qr_transparent_bg, parentAudienceJoinUrl]);

  const activeQrDataUrl = parentQrDataUrl || internalQrDataUrl;
  const audienceJoinUrl = parentAudienceJoinUrl || internalAudienceUrl;

  useEffect(() => {
    const unsubscribe = syncService.subscribeToPing((info) => {
      setCurrentPing({
        latency: info.latencyMs,
        quality: info.quality
      });
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  const diffMs = Math.max(0, scheduledTime - currentTime);
  const isTimeReached = currentTime >= scheduledTime;

  const matchBreak = gameState.match_break;
  const isBreakActive = Boolean(matchBreak?.active);

  const breakCountdown = useMemo(() => {
    if (!isBreakActive || !matchBreak) {
      return { mins: 0, secs: 0, totalSecs: 0, isPaused: false };
    }
    const total = matchBreak.duration_seconds || 0;
    if (total <= 0) {
      return { mins: 0, secs: 0, totalSecs: 0, isPaused: false };
    }

    if (matchBreak.is_paused) {
      const rem = Math.max(0, matchBreak.paused_remaining_seconds ?? total);
      return {
        mins: Math.floor(rem / 60),
        secs: rem % 60,
        totalSecs: rem,
        isPaused: true
      };
    }

    const elapsedMs = Math.max(0, currentTime - (matchBreak.start_time || currentTime));
    const elapsedSec = Math.floor(elapsedMs / 1000);
    const rem = Math.max(0, total - elapsedSec);

    return {
      mins: Math.floor(rem / 60),
      secs: rem % 60,
      totalSecs: rem,
      isPaused: false
    };
  }, [isBreakActive, matchBreak, currentTime]);

  const countdown = useMemo(() => {
    if (diffMs <= 0) {
      return { days: 0, hours: 0, minutes: 0, seconds: 0 };
    }
    const totalSeconds = Math.floor(diffMs / 1000);
    const days = Math.floor(totalSeconds / (3600 * 24));
    const hours = Math.floor((totalSeconds % (3600 * 24)) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return { days, hours, minutes, seconds };
  }, [diffMs]);

  const formattedScheduledDate = useMemo(() => {
    try {
      const d = new Date(scheduledTime);
      return {
        dateStr: d.toLocaleDateString('vi-VN', {
          weekday: 'long',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric'
        }),
        timeStr: d.toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit'
        })
      };
    } catch {
      return { dateStr: 'Hôm nay', timeStr: '19:30' };
    }
  }, [scheduledTime]);

  const eventTitle = schedule?.title || 'Beyond The Internet 2027';
  const eventLocation = schedule?.location || 'Hội trường Trực tiếp & Nền tảng Đấu trường Trực tuyến';
  const briefingNote = schedule?.briefing_note || 'Chào mừng quý đại biểu, thầy cô và các bạn khán giả! Vui lòng quét mã QR trên màn hình để tham gia đấu trường tương tác.';

  const stageLabel = isConcluded
    ? 'ĐÃ BẾ MẠC'
    : isPanicMode
    ? 'TẠM DỪNG NHẬN ĐÁP ÁN'
    : schedule?.status === 'SCHEDULED' && !isTimeReached
    ? 'CHỜ KHAI MẠC'
    : 'SẴN SÀNG TRANH TÀI';

  const stageToneClass = isConcluded
    ? 'text-purple-300'
    : isPanicMode
    ? 'text-rose-300'
    : schedule?.status === 'SCHEDULED' && !isTimeReached
    ? 'text-amber-300'
    : 'text-emerald-300';

  return (
    <div
      id="projector-waiting-room"
      className="w-full h-full min-h-[100dvh] flex flex-col justify-between p-4 sm:p-6 lg:p-8 fluent-mica-canvas text-[#F5EFF9] relative overflow-hidden select-none animate-fadeIn"
    >
      {(isBreakActive || (schedule?.status === 'SCHEDULED' && !isTimeReached)) && (
        <RotatingSplitBackground durationSeconds={10} darkColor="#190839" lightColor="#F7CAC9" opacity={0.08} isFixed={true} />
      )}

      {/* Fluent Acrylic Stage Header Bar (3px radius) */}
      <header className="relative z-10 w-full flex flex-wrap items-center justify-between gap-4 shrink-0 px-4 py-3 sm:px-6 rounded-[3px] fluent-acrylic-subpanel">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[2px] bg-[#F7CAC9] flex items-center justify-center text-[#190839] shrink-0">
            {isConcluded ? (
              <Crown className="w-5 h-5" />
            ) : (
              <Radio className="w-5 h-5" />
            )}
          </div>
          <div>
            <div className="text-[10px] sm:text-xs font-mono font-bold tracking-[0.18em] text-[#F7CAC9] uppercase">
              {isConcluded ? 'Lễ Bế Mạc & Vinh Danh Chung Cuộc' : 'Màn Chiếu Sân Khấu Chính · BTI 2027'}
            </div>
            <h1 className="text-sm sm:text-lg font-black text-white tracking-tight flex items-center gap-2">
              <span>{eventTitle}</span>
              {schedule?.match_name && (
                <>
                  <span className="text-white/30 font-normal">·</span>
                  <span className="text-xs font-mono font-bold text-[#F7CAC9]">
                    {schedule.match_name}
                  </span>
                </>
              )}
            </h1>
          </div>
        </div>

        {/* Unboxed Stage Telemetry */}
        <div className="flex flex-wrap items-center gap-3.5 text-xs font-mono">
          <div className="flex items-center gap-1.5 text-[#E2D9F3] tabular-nums">
            <Users className="w-4 h-4 text-[#F7CAC9]" />
            <span>Khán giả:</span>
            <strong className="text-amber-300 font-bold text-sm">{activeCount}</strong>
          </div>

          <span className="hidden md:inline text-white/25" aria-hidden="true">·</span>

          <div className="hidden md:flex items-center gap-1.5 text-emerald-400 tabular-nums">
            <Wifi className="w-3.5 h-3.5" />
            <span>{currentPing.latency} ms · Trực tiếp</span>
          </div>

          <span className="text-white/25" aria-hidden="true">·</span>

          <div className={`font-bold uppercase tracking-wider ${stageToneClass}`}>
            {stageLabel}
          </div>
        </div>
      </header>

      {/* Main Center Stage Body */}
      {isConcluded ? (
        <main className="relative z-10 flex-1 my-auto w-full max-w-5xl mx-auto flex flex-col items-center justify-center text-center py-8 sm:py-12 animate-fadeIn">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-[4px] fluent-acrylic-panel border-amber-400/45 flex items-center justify-center mb-6">
            <Trophy className="w-12 h-12 sm:w-14 sm:h-14 text-amber-300" />
          </div>

          <div className="inline-flex items-center gap-2 text-xs font-mono font-bold tracking-widest uppercase text-amber-300 mb-3">
            <Award className="w-4 h-4 text-amber-300" />
            <span>Lễ Bế Mạc &amp; Tổng Kết Chung Cuộc · BTI 2027</span>
          </div>

          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight mb-5 [text-wrap:balance]">
            SỰ KIỆN ĐÃ KHÉP LẠI <span className="text-[#F7CAC9]">THÀNH CÔNG RỰC RỠ</span>
          </h2>

          <div className="max-w-2xl mx-auto p-6 rounded-[4px] fluent-acrylic-panel">
            <p className="text-base sm:text-lg text-[#F5EFF9]/90 font-medium leading-relaxed italic">
              &ldquo;{schedule?.concluding_message || 'Ban Tổ Chức trân trọng cảm ơn toàn thể quý thầy cô, đại biểu và các bạn khán giả đã tham gia và cổ vũ nhiệt tình!'}&rdquo;
            </p>
          </div>
        </main>
      ) : (
        <main className="relative z-10 flex-1 my-auto w-full max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center justify-center py-4 sm:py-6">
          {/* Left Column: Event Hero & Countdown (7 Cols) */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-5 sm:space-y-6 text-left">
            <div className="text-xs font-mono font-bold tracking-widest uppercase text-amber-300">
              {isBreakActive
                ? 'Đang Tạm Nghỉ Giữa Trận · Đếm Ngược Hội Ý'
                : isPanicMode
                ? 'Chế Độ Tạm Nghỉ · Vui Lòng Chờ Hiệu Lệnh Từ MC'
                : schedule?.status === 'SCHEDULED' && !isTimeReached
                ? 'Đếm Ngược Giờ G Khai Mạc Đấu Trường'
                : 'Đấu Trường Học Thuật Thời Gian Thực'}
            </div>

            <div>
              {schedule?.match_name && (
                <div className="inline-flex items-center gap-2 text-amber-300 font-mono text-xs sm:text-sm font-bold uppercase tracking-wider mb-3">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <span>{schedule.match_name}</span>
                  {schedule.match_subtitle && (
                    <>
                      <span className="text-white/25" aria-hidden="true">·</span>
                      <span className="text-white/75 font-normal lowercase first-letter:uppercase">
                        {schedule.match_subtitle}
                      </span>
                    </>
                  )}
                </div>
              )}
              {isBreakActive && matchBreak?.title ? (
                <h2 className="text-3xl sm:text-5xl lg:text-6xl font-black text-amber-300 tracking-tight leading-tight [text-wrap:balance]">
                  {matchBreak.title}
                </h2>
              ) : (
                <div className="py-1 flex items-center justify-start">
                  <BrandLogo variant="square" size="xl" />
                </div>
              )}
              <p className="text-sm sm:text-base lg:text-lg text-[#B6A6D8] mt-3 font-normal leading-relaxed max-w-2xl">
                {isBreakActive ? (matchBreak?.subtitle || 'Trận đấu đang tạm dừng ít phút. Các thí sinh và khán giả vui lòng giữ nguyên vị trí.') : briefingNote}
              </p>
            </div>

            {/* Unboxed Event Meta Line */}
            <div className="flex flex-wrap items-center gap-4 font-mono text-xs sm:text-sm text-[#E2D9F3]">
              <div className="flex items-center gap-2 tabular-nums">
                <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{formattedScheduledDate.timeStr} · {formattedScheduledDate.dateStr}</span>
              </div>
              <span className="text-white/25" aria-hidden="true">·</span>
              <div className="flex items-center gap-2 text-sky-300">
                <MapPin className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="truncate max-w-xs">{eventLocation}</span>
              </div>
            </div>

            {/* Fluent Acrylic Digital LED Countdown (4px container, 2px digit tiles) */}
            {isBreakActive && (matchBreak?.duration_seconds || 0) > 0 ? (
              <div className="w-full p-4 sm:p-5 rounded-[4px] fluent-acrylic-panel border-amber-400/50">
                <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2">
                  <div className="flex items-center gap-2 text-xs font-mono text-amber-300 uppercase font-bold tracking-wider">
                    <Clock className="w-4 h-4 text-amber-400" />
                    <span>Thời gian giải lao còn lại</span>
                  </div>
                  <div className="text-[11px] font-mono text-amber-300/75 font-bold">
                    Đồng bộ cùng sân khấu
                  </div>
                </div>

                <div className="flex items-center justify-center gap-4 sm:gap-6 text-center py-2">
                  <div className="p-4 sm:p-5 rounded-[2px] fluent-acrylic-subpanel flex-1 max-w-[180px]">
                    <div className="text-4xl sm:text-6xl lg:text-7xl font-black font-mono text-amber-300 tracking-tight tabular-nums">
                      {String(breakCountdown.mins).padStart(2, '0')}
                    </div>
                    <div className="text-[10px] sm:text-xs font-mono text-white/55 uppercase font-bold mt-2">
                      Phút
                    </div>
                  </div>

                  <span className="text-3xl sm:text-5xl font-mono font-bold text-amber-400">:</span>

                  <div className="p-4 sm:p-5 rounded-[2px] fluent-acrylic-subpanel border-amber-400/40 flex-1 max-w-[180px]">
                    <div className="text-4xl sm:text-6xl lg:text-7xl font-black font-mono text-yellow-300 tracking-tight tabular-nums">
                      {String(breakCountdown.secs).padStart(2, '0')}
                    </div>
                    <div className="text-[10px] sm:text-xs font-mono text-amber-300/80 uppercase font-bold mt-2">
                      Giây
                    </div>
                  </div>
                </div>
              </div>
            ) : schedule?.status === 'SCHEDULED' && !isTimeReached ? (
              <div className="w-full p-4 sm:p-5 rounded-[4px] fluent-acrylic-panel">
                <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2">
                  <div className="flex items-center gap-2 text-xs font-mono text-amber-300 uppercase font-bold tracking-wider">
                    <Clock className="w-4 h-4 text-amber-400" />
                    <span>Đếm ngược tới giờ khai mạc</span>
                  </div>
                  <div className="text-[11px] font-mono text-white/50">
                    Giờ chuẩn sân khấu
                  </div>
                </div>

                <div className="grid grid-cols-4 divide-x divide-white/10 rounded-[2px] fluent-acrylic-subpanel text-center">
                  <div className="p-3 sm:p-4">
                    <div className="text-3xl sm:text-5xl lg:text-6xl font-black font-mono text-white tracking-tight tabular-nums">
                      {String(countdown.days).padStart(2, '0')}
                    </div>
                    <div className="text-[10px] sm:text-xs font-mono text-white/50 uppercase font-bold mt-1.5">Ngày</div>
                  </div>
                  <div className="p-3 sm:p-4">
                    <div className="text-3xl sm:text-5xl lg:text-6xl font-black font-mono text-amber-300 tracking-tight tabular-nums">
                      {String(countdown.hours).padStart(2, '0')}
                    </div>
                    <div className="text-[10px] sm:text-xs font-mono text-white/50 uppercase font-bold mt-1.5">Giờ</div>
                  </div>
                  <div className="p-3 sm:p-4">
                    <div className="text-3xl sm:text-5xl lg:text-6xl font-black font-mono text-sky-300 tracking-tight tabular-nums">
                      {String(countdown.minutes).padStart(2, '0')}
                    </div>
                    <div className="text-[10px] sm:text-xs font-mono text-white/50 uppercase font-bold mt-1.5">Phút</div>
                  </div>
                  <div className="p-3 sm:p-4">
                    <div className="text-3xl sm:text-5xl lg:text-6xl font-black font-mono text-emerald-400 tracking-tight tabular-nums">
                      {String(countdown.seconds).padStart(2, '0')}
                    </div>
                    <div className="text-[10px] sm:text-xs font-mono text-emerald-400/80 uppercase font-bold mt-1.5">Giây</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="w-full p-4 rounded-[3px] fluent-acrylic-subpanel border-emerald-500/40 flex items-center justify-center gap-3 text-emerald-400 font-mono font-bold text-base sm:text-lg">
                <span>ĐÃ ĐẾN GIỜ KHAI MẠC · SẴN SÀNG KHỞI TRANH</span>
              </div>
            )}
          </div>

          {/* Right Column: QR Code Portal (Fluent Acrylic 4px) */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center">
            <div className="w-full max-w-sm p-6 sm:p-7 rounded-[4px] fluent-acrylic-panel border-[#F7CAC9]/35 flex flex-col items-center text-center">
              <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold tracking-wider uppercase text-[#F7CAC9] mb-3">
                <QrCode className="w-3.5 h-3.5 text-[#F7CAC9]" />
                <span>Cổ Vũ &amp; Bình Chọn Trực Tiếp</span>
              </div>

              <h3 className="text-lg sm:text-xl font-bold text-white mb-2">
                Quét Mã Để Tham Gia
              </h3>

              <p className="text-xs text-[#B6A6D8] mb-5 leading-relaxed">
                Mở Camera hoặc ứng dụng Zalo trên điện thoại quét mã QR bên dưới để tham gia đấu trường.
              </p>

              <div className="p-3.5 bg-white rounded-[2px] border-2 border-[#F7CAC9]/60 mb-4">
                {activeQrDataUrl ? (
                  <CrossFadeQrCode
                    dataUrl={activeQrDataUrl}
                    alt="Mã QR tham gia khán giả"
                    sizeClass="w-48 h-48 sm:w-56 sm:h-56"
                    className="block object-contain"
                  />
                ) : (
                  <div className="w-48 h-48 sm:w-56 sm:h-56 flex items-center justify-center bg-slate-100 text-slate-400 font-mono text-xs">
                    Đang tạo mã QR...
                  </div>
                )}
              </div>

              {audienceJoinUrl && (
                <div className="w-full px-3 py-1.5 rounded-[2px] bg-[#100526] border border-white/10 text-[11px] font-mono text-[#F7CAC9] truncate select-all">
                  {audienceJoinUrl}
                </div>
              )}

              <div className="mt-3 text-[10px] font-mono text-[#B6A6D8]/80 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Không cần cài đặt ứng dụng · Chạy trực tiếp trên trình duyệt</span>
              </div>
            </div>
          </div>
        </main>
      )}

      <footer className="relative z-10 w-full mt-auto shrink-0">
        <div className="text-center text-[10px] sm:text-xs font-mono text-[#B6A6D8]/50 uppercase tracking-widest pt-2">
          Beyond The Internet 2027 · Đấu Trường Học Thuật Trực Tiếp
        </div>
      </footer>

      <AnnouncerOverlay overlay={gameState.announcer_overlay} mode="waiting" />
    </div>
  );
});

