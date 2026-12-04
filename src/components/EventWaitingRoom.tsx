import React, { useState, useEffect, useMemo } from 'react';
import {
  Clock,
  Calendar,
  MapPin,
  Volume2,
  Wifi,
  Sun,
  Radio,
  UserCheck,
  UserPlus,
  Info,
  ChevronRight,
  CheckCircle2,
  Trophy,
  Zap,
  Lock
} from 'lucide-react';
import { GameState, UserInfo } from '../types';
import { soundFx } from '../services/audioEffects';
import { RotatingSplitBackground } from './RotatingSplitBackground';
import { vibrateTap, vibrateSuccess } from '../utils/hapticUtils';
import { syncService } from '../services/syncService';
import { getUserDisplayUid } from '../utils/uidUtils';
import { BrandLogo } from './BrandLogo';

interface EventWaitingRoomProps {
  gameState: GameState;
  user: UserInfo | null;
  activeCount?: number;
  onOpenRegister: () => void;
  onOpenProfile?: () => void;
  isWakeLockSupported?: boolean;
  isWakeLockLocked?: boolean;
  onToggleWakeLock?: () => void;
}

export const EventWaitingRoom: React.FC<EventWaitingRoomProps> = React.memo(({
  gameState,
  user,
  activeCount = 1,
  onOpenRegister,
  onOpenProfile,
  isWakeLockSupported = true,
  isWakeLockLocked = false,
  onToggleWakeLock
}) => {
  const schedule = gameState.event_schedule;
  const scheduledTime = schedule?.scheduled_start_time || Date.now() + 3600000;

  const [currentTime, setCurrentTime] = useState(Date.now());
  const [testedAudio, setTestedAudio] = useState(false);
  const [currentPing, setCurrentPing] = useState<{ latency: number; quality: string }>({
    latency: 24,
    quality: 'EXCELLENT'
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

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
        dateStr: d.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }),
        timeStr: d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
      };
    } catch {
      return { dateStr: 'Hôm nay', timeStr: '19:30' };
    }
  }, [scheduledTime]);

  const handleTestAudio = () => {
    soundFx.playTing();
    vibrateSuccess();
    setTestedAudio(true);
    setTimeout(() => setTestedAudio(false), 3500);
  };

  const eventTitle = schedule?.title || 'Beyond The Internet 2027';
  const eventLocation = schedule?.location || 'Hội trường chính & Sàn đấu trực tuyến BTI 2027';
  const briefingNote = schedule?.briefing_note || 'Chào mừng bạn đến với Beyond The Internet 2027! Hãy ổn định chỗ ngồi, kiểm tra nhanh âm thanh và sẵn sàng bùng nổ cùng các vòng thi nhé.';

  return (
    <div id="event-waiting-room" className="min-h-[calc(100dvh-5rem)] fluent-mica-canvas p-3 sm:p-5 md:p-8 flex flex-col items-center justify-center relative">
      {(!isTimeReached && schedule?.status === 'SCHEDULED') && (
        <RotatingSplitBackground durationSeconds={10} darkColor="#190839" lightColor="#F7CAC9" opacity={0.08} isFixed={true} />
      )}

      <div className="max-w-3xl w-full space-y-4 sm:space-y-5 relative z-10">

        {/* Top Header Card */}
        <div className="fluent-acrylic-panel rounded-[4px] p-5 sm:p-7">
          <div className="flex flex-col items-center text-center">
            <div className="mb-4">
              <BrandLogo variant="square" size="lg" />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 mb-3 text-xs font-mono font-bold tracking-wider text-amber-300">
              <span>PHÒNG CHỜ KHAI MẠC</span>
              <span className="text-white/35">·</span>
              <span>SẮP DIỄN RA</span>
              {schedule?.match_name && (
                <>
                  <span className="text-white/35">·</span>
                  <span className="text-[#F7CAC9] inline-flex items-center gap-1">
                    <Trophy className="w-3.5 h-3.5 text-amber-300" />
                    <span>{schedule.match_name}</span>
                  </span>
                </>
              )}
            </div>

            {eventTitle.trim().toLowerCase() !== 'beyond the internet 2027' && (
              <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-white tracking-tight leading-tight mb-2">
                {eventTitle}
              </h1>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5 text-xs sm:text-sm text-[#B6A6D8] font-medium mb-4 tabular-nums">
              <span className="flex items-center gap-1.5 text-sky-300">
                <Calendar className="w-4 h-4 text-sky-400 shrink-0" />
                <span>{formattedScheduledDate.timeStr} · {formattedScheduledDate.dateStr}</span>
              </span>
              <span className="hidden sm:inline text-white/25">·</span>
              <span className="flex items-center gap-1.5 text-[#E2D9F3]">
                <MapPin className="w-4 h-4 text-[#E39A96] shrink-0" />
                <span>{eventLocation}</span>
              </span>
            </div>

            <div className="inline-flex items-center gap-2 text-xs font-mono text-emerald-400 tabular-nums pt-3 border-t border-white/10">
              <Radio className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{activeCount} khán giả đang có mặt trong phòng chờ</span>
            </div>
          </div>
        </div>

        {/* Countdown Timer Centerpiece */}
        <div className="fluent-acrylic-panel rounded-[4px] p-5 sm:p-6 border-[#F7CAC9]/25 text-center">
          <div className="flex items-center justify-center gap-2 text-[11px] font-mono uppercase tracking-widest text-amber-300 font-bold mb-4">
            <Clock className="w-4 h-4 text-amber-300 shrink-0" />
            <span>ĐỒNG HỒ ĐẾM NGƯỢC ĐẾN GIỜ KHAI MẠC</span>
          </div>

          {!isTimeReached ? (
            <div className="grid grid-cols-4 divide-x divide-white/10 fluent-acrylic-subpanel rounded-[3px] max-w-lg mx-auto mb-4">
              <div className="py-3 px-2 sm:py-4 sm:px-3 flex flex-col items-center">
                <span className="text-2xl sm:text-4xl font-black font-mono text-white tracking-tight tabular-nums">
                  {String(countdown.days).padStart(2, '0')}
                </span>
                <span className="text-[10px] sm:text-xs font-bold font-mono text-white/50 uppercase mt-1">Ngày</span>
              </div>
              <div className="py-3 px-2 sm:py-4 sm:px-3 flex flex-col items-center">
                <span className="text-2xl sm:text-4xl font-black font-mono text-amber-300 tracking-tight tabular-nums">
                  {String(countdown.hours).padStart(2, '0')}
                </span>
                <span className="text-[10px] sm:text-xs font-bold font-mono text-white/50 uppercase mt-1">Giờ</span>
              </div>
              <div className="py-3 px-2 sm:py-4 sm:px-3 flex flex-col items-center">
                <span className="text-2xl sm:text-4xl font-black font-mono text-sky-300 tracking-tight tabular-nums">
                  {String(countdown.minutes).padStart(2, '0')}
                </span>
                <span className="text-[10px] sm:text-xs font-bold font-mono text-white/50 uppercase mt-1">Phút</span>
              </div>
              <div className="py-3 px-2 sm:py-4 sm:px-3 flex flex-col items-center">
                <span className="text-2xl sm:text-4xl font-black font-mono text-emerald-400 tracking-tight tabular-nums">
                  {String(countdown.seconds).padStart(2, '0')}
                </span>
                <span className="text-[10px] sm:text-xs font-bold font-mono text-emerald-400/80 uppercase mt-1">Giây</span>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-[3px] bg-amber-500/10 border border-amber-400/35 text-amber-200 mb-4 max-w-lg mx-auto">
              <div className="font-black text-base sm:text-lg mb-1">ĐÃ ĐẾN GIỜ KHAI MẠC!</div>
              <p className="text-xs text-amber-100/80">
                Chương trình đang chuẩn bị mở màn. Ban Tổ Chức sẽ kích hoạt hiệu lệnh &ldquo;Bắt đầu&rdquo; ngay ít phút nữa!
              </p>
            </div>
          )}

          <div className="flex items-start sm:items-center justify-center gap-2 pt-3 border-t border-white/10 text-sky-200/90 text-xs text-left sm:text-center max-w-xl mx-auto">
            <Lock className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5 sm:mt-0" />
            <span>
              <strong>Đề thi được bảo mật đến phút chót:</strong> Ngay khi MC phát hiệu lệnh bắt đầu trên sân khấu, màn hình của bạn sẽ tự động mở câu hỏi mà không cần tải lại trang.
            </span>
          </div>
        </div>

        {/* Two-Column Bento: Profile & Device Readiness */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Card 1: Profile */}
          <div className="fluent-acrylic-panel rounded-[4px] p-4 sm:p-5 space-y-3 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5 mb-3">
                <div className="flex items-center gap-2 text-xs font-bold font-mono text-[#F5EFF9] uppercase tracking-wider">
                  <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Hồ Sơ Tham Gia</span>
                </div>
                <span className={`text-[11px] font-mono font-bold ${user ? 'text-emerald-400' : 'text-amber-300'}`}>
                  {user ? 'ĐÃ GHI DANH' : 'CHƯA GHI DANH'}
                </span>
              </div>

              {user ? (
                <div className="space-y-3 text-xs">
                  <div className="divide-y divide-white/10 font-mono">
                    <div className="flex justify-between items-center py-2 text-[#B6A6D8]">
                      <span>Họ và tên</span>
                      <span className="font-bold text-white text-sm">{user.name}</span>
                    </div>
                    {user.mssv && (
                      <div className="flex justify-between items-center py-2 text-[#B6A6D8]">
                        <span>MSSV / Mã số</span>
                        <span className="font-bold text-sky-300 tabular-nums">{user.mssv}</span>
                      </div>
                    )}
                    {user.teamName && (
                      <div className="flex justify-between items-center py-2 text-[#B6A6D8]">
                        <span>Thí sinh cổ vũ</span>
                        <span className="font-bold text-amber-300">{user.teamName}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center py-2 text-[#B6A6D8]">
                      <span>Mã định danh (UID)</span>
                      <span className="font-mono text-xs font-bold text-[#F7CAC9] tracking-wider tabular-nums">
                        {getUserDisplayUid(user)}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#B6A6D8]/80 leading-relaxed">
                    Điểm số và câu trả lời của bạn sẽ được lưu tự động vào bảng vàng vinh danh khi sự kiện bắt đầu.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 py-2 text-center">
                  <p className="text-xs text-[#B6A6D8] leading-relaxed">
                    Bạn đang ở chế độ khách vãng lai. Hãy ghi danh ngay để lưu thành tích, cạnh tranh xếp hạng và tham gia bốc thăm trúng thưởng!
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      vibrateTap();
                      onOpenRegister();
                    }}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-[3px] bg-[#F7CAC9] hover:bg-white text-[#190839] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Ghi Danh Tham Gia Ngay</span>
                  </button>
                </div>
              )}
            </div>

            {user && onOpenProfile && (
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  vibrateTap();
                  onOpenProfile();
                }}
                className="w-full min-h-[44px] py-2 px-3 rounded-[3px] fluent-acrylic-subpanel hover:bg-white/10 text-[#E2D9F3] hover:text-white text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <span>Chỉnh sửa hồ sơ cá nhân</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Card 2: Device Readiness */}
          <div className="fluent-acrylic-panel rounded-[4px] p-4 sm:p-5 space-y-3 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5 mb-3">
                <div className="flex items-center gap-2 text-xs font-bold font-mono text-[#F5EFF9] uppercase tracking-wider">
                  <Zap className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>Kiểm Tra Nhanh</span>
                </div>
                <span className="text-[11px] font-mono text-emerald-400 inline-flex items-center gap-1.5 font-bold">
                  <span className="w-1.5 h-1.5 rounded-[2px] bg-emerald-400" />
                  ĐÃ KẾT NỐI
                </span>
              </div>

              <div className="divide-y divide-white/10 text-xs">
                <div className="py-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#E2D9F3]">
                    <Wifi className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Tốc độ phản hồi</span>
                  </div>
                  <span className="font-mono font-bold text-emerald-400 tabular-nums">
                    {currentPing.latency} ms · Ổn định
                  </span>
                </div>

                <div className="py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[#E2D9F3]">
                    <Volume2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Thử loa / Chuông</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleTestAudio}
                    className={`min-h-[44px] px-3 py-1.5 rounded-[3px] font-mono text-[11px] font-bold transition flex items-center gap-1.5 cursor-pointer ${
                      testedAudio
                        ? 'bg-emerald-600 text-white'
                        : 'fluent-acrylic-subpanel hover:bg-white/10 text-amber-300 border-amber-400/35'
                    }`}
                  >
                    {testedAudio ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Đã Phát
                      </>
                    ) : (
                      <>Bấm Thử Loa</>
                    )}
                  </button>
                </div>

                {isWakeLockSupported && onToggleWakeLock && (
                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[#E2D9F3]">
                      <Sun className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                      <span>Giữ màn hình sáng</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        vibrateTap();
                        onToggleWakeLock();
                      }}
                      className={`min-h-[44px] px-3 py-1.5 rounded-[3px] font-mono text-[11px] font-bold transition cursor-pointer ${
                        isWakeLockLocked
                          ? 'bg-amber-500 text-slate-950'
                          : 'fluent-acrylic-subpanel text-white/80 hover:text-white'
                      }`}
                    >
                      {isWakeLockLocked ? 'Đang Bật' : 'Bật Giữ Sáng'}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2.5 border-t border-white/10 text-[11px] text-[#B6A6D8]/75 text-center">
              Khuyến khích giữ màn hình bật và không thoát trình duyệt trong suốt buổi thi.
            </div>
          </div>
        </div>

        {/* Organizer Briefing */}
        <div className="fluent-acrylic-panel rounded-[4px] p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold font-mono text-[#F7CAC9] uppercase tracking-wider">
            <Info className="w-4 h-4 shrink-0" />
            <span>Lời Nhắn Từ Ban Tổ Chức</span>
          </div>
          <p className="text-xs sm:text-sm text-[#E2D9F3] leading-relaxed font-normal">
            &ldquo;{briefingNote}&rdquo;
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2.5 border-t border-white/10 text-[11px] text-[#B6A6D8] tabular-nums">
            <div className="fluent-acrylic-subpanel rounded-[3px] px-2.5 py-1.5 flex items-center gap-2">
              <span className="font-mono font-bold text-sky-400 shrink-0">01</span>
              <span className="truncate">Khởi động</span>
            </div>
            <div className="fluent-acrylic-subpanel rounded-[3px] px-2.5 py-1.5 flex items-center gap-2">
              <span className="font-mono font-bold text-amber-400 shrink-0">02</span>
              <span className="truncate">Vượt chướng ngại vật</span>
            </div>
            <div className="fluent-acrylic-subpanel rounded-[3px] px-2.5 py-1.5 flex items-center gap-2">
              <span className="font-mono font-bold text-rose-400 shrink-0">03</span>
              <span className="truncate">Tăng tốc bứt phá</span>
            </div>
            <div className="fluent-acrylic-subpanel rounded-[3px] px-2.5 py-1.5 flex items-center gap-2">
              <span className="font-mono font-bold text-emerald-400 shrink-0">04</span>
              <span className="truncate">Về đích</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}, (prev, next) => {
  const prevSch = prev.gameState?.event_schedule;
  const nextSch = next.gameState?.event_schedule;
  return (
    prev.activeCount === next.activeCount &&
    prev.isWakeLockSupported === next.isWakeLockSupported &&
    prev.isWakeLockLocked === next.isWakeLockLocked &&
    prev.user?.uid === next.user?.uid &&
    prev.user?.name === next.user?.name &&
    prev.user?.mssv === next.user?.mssv &&
    prevSch?.enabled === nextSch?.enabled &&
    prevSch?.scheduled_start_time === nextSch?.scheduled_start_time &&
    prevSch?.status === nextSch?.status &&
    prevSch?.title === nextSch?.title &&
    prevSch?.location === nextSch?.location
  );
});

