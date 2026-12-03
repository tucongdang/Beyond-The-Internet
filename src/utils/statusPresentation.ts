import type { EventScheduleConfig, GameStatus } from '../types';

export type UnifiedStatusTone =
  | 'live'
  | 'locked'
  | 'reveal'
  | 'standby'
  | 'waiting'
  | 'concluded'
  | 'panic';

export interface UnifiedStageStatusInfo {
  code: GameStatus | 'WAITING_ROOM' | 'CONCLUDED' | 'PANIC';
  tone: UnifiedStatusTone;
  labelVi: string;
  labelEn: string;
  label: string;
  shortLabel: string;
  isLiveActive: boolean;
  textColorClass: string;
  dotColorClass: string;
  badgeClass: string;
}

export interface UnifiedStageStatusOptions {
  status: GameStatus;
  eventSchedule?: EventScheduleConfig | null;
  panicMode?: boolean;
  language?: 'vi' | 'en';
}

export function getUnifiedStageStatus({
  status,
  eventSchedule,
  panicMode = false,
  language = 'vi',
}: UnifiedStageStatusOptions): UnifiedStageStatusInfo {
  const isEn = language === 'en';

  if (panicMode) {
    return {
      code: 'PANIC',
      tone: 'panic',
      labelVi: 'Khóa Khẩn Cấp',
      labelEn: 'Emergency Lock',
      label: isEn ? 'Emergency Lock' : 'Khóa Khẩn Cấp',
      shortLabel: isEn ? 'PANIC' : 'KHẨN CẤP',
      isLiveActive: false,
      textColorClass: 'text-rose-300',
      dotColorClass: 'bg-rose-400',
      badgeClass: 'bg-rose-500/15 text-rose-200 border-rose-500/40',
    };
  }

  if (eventSchedule?.enabled && eventSchedule.status === 'SCHEDULED') {
    return {
      code: 'WAITING_ROOM',
      tone: 'waiting',
      labelVi: 'Phòng Chờ Khai Mạc',
      labelEn: 'Waiting Room',
      label: isEn ? 'Waiting Room' : 'Phòng Chờ Khai Mạc',
      shortLabel: isEn ? 'WAITING' : 'PHÒNG CHỜ',
      isLiveActive: false,
      textColorClass: 'text-amber-300',
      dotColorClass: 'bg-amber-400',
      badgeClass: 'bg-amber-500/15 text-amber-200 border-amber-500/40',
    };
  }

  if (eventSchedule?.enabled && eventSchedule.status === 'CONCLUDED') {
    return {
      code: 'CONCLUDED',
      tone: 'concluded',
      labelVi: 'Đã Bế Mạc',
      labelEn: 'Concluded',
      label: isEn ? 'Concluded' : 'Đã Bế Mạc',
      shortLabel: isEn ? 'ENDED' : 'ĐÃ BẾ MẠC',
      isLiveActive: false,
      textColorClass: 'text-emerald-300',
      dotColorClass: 'bg-emerald-400',
      badgeClass: 'bg-emerald-500/15 text-emerald-200 border-emerald-500/40',
    };
  }

  switch (status) {
    case 'ACTIVE':
      return {
        code: 'ACTIVE',
        tone: 'live',
        labelVi: 'Đang Mở Trả Lời',
        labelEn: 'Live Voting',
        label: isEn ? 'Live Voting' : 'Đang Mở Trả Lời',
        shortLabel: 'LIVE',
        isLiveActive: true,
        textColorClass: 'text-emerald-300',
        dotColorClass: 'bg-emerald-400',
        badgeClass: 'bg-emerald-500/15 text-emerald-200 border-emerald-500/40',
      };
    case 'LOCKED':
      return {
        code: 'LOCKED',
        tone: 'locked',
        labelVi: 'Đã Khóa Bình Chọn',
        labelEn: 'Voting Locked',
        label: isEn ? 'Voting Locked' : 'Đã Khóa Bình Chọn',
        shortLabel: isEn ? 'LOCKED' : 'ĐÃ KHÓA',
        isLiveActive: false,
        textColorClass: 'text-amber-300',
        dotColorClass: 'bg-amber-400',
        badgeClass: 'bg-amber-500/15 text-amber-200 border-amber-500/40',
      };
    case 'REVEAL':
      return {
        code: 'REVEAL',
        tone: 'reveal',
        labelVi: 'Công Bố Đáp Án',
        labelEn: 'Answer Reveal',
        label: isEn ? 'Answer Reveal' : 'Công Bố Đáp Án',
        shortLabel: isEn ? 'REVEAL' : 'ĐÁP ÁN',
        isLiveActive: false,
        textColorClass: 'text-sky-300',
        dotColorClass: 'bg-sky-400',
        badgeClass: 'bg-sky-500/15 text-sky-200 border-sky-500/40',
      };
    case 'STANDBY':
    default:
      return {
        code: 'STANDBY',
        tone: 'standby',
        labelVi: 'Màn Hình Chờ',
        labelEn: 'Standby',
        label: isEn ? 'Standby' : 'Màn Hình Chờ',
        shortLabel: 'STANDBY',
        isLiveActive: false,
        textColorClass: 'text-white/70',
        dotColorClass: 'bg-white/40',
        badgeClass: 'bg-white/10 text-white/75 border-white/15',
      };
  }
}

export interface UnifiedConnectionStatusInfo {
  label: string;
  shortLabel: string;
  tone: 'online' | 'offline' | 'local' | 'reconnecting';
  textColorClass: string;
  dotColorClass: string;
}

export function getUnifiedConnectionStatus(options: {
  isOnline: boolean;
  offlineMode?: boolean;
  isConfigured?: boolean;
  language?: 'vi' | 'en';
}): UnifiedConnectionStatusInfo {
  const { isOnline, offlineMode = false, isConfigured = true, language = 'vi' } = options;
  const isEn = language === 'en';

  if (offlineMode) {
    return {
      label: isEn ? 'Offline Backup' : 'Dự phòng ngoại tuyến',
      shortLabel: isEn ? 'BACKUP' : 'NGOẠI TUYẾN',
      tone: 'offline',
      textColorClass: 'text-amber-300',
      dotColorClass: 'bg-amber-400',
    };
  }

  if (!isOnline) {
    return {
      label: isEn ? 'Disconnected' : 'Mất kết nối',
      shortLabel: isEn ? 'OFFLINE' : 'MẤT MẠNG',
      tone: 'reconnecting',
      textColorClass: 'text-rose-300',
      dotColorClass: 'bg-rose-400',
    };
  }

  if (!isConfigured) {
    return {
      label: isEn ? 'Local Demo' : 'Chế độ cục bộ',
      shortLabel: 'LOCAL',
      tone: 'local',
      textColorClass: 'text-amber-300',
      dotColorClass: 'bg-amber-400',
    };
  }

  return {
    label: isEn ? 'Synced' : 'Trực tuyến',
    shortLabel: isEn ? 'ONLINE' : 'TRỰC TUYẾN',
    tone: 'online',
    textColorClass: 'text-emerald-300',
    dotColorClass: 'bg-emerald-400',
  };
}
