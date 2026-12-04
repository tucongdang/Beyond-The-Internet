import React, { useState, useEffect } from 'react';
import {
  BatteryCharging,
  BatteryWarning,
  BatteryFull,
  BatteryMedium,
  ShieldAlert,
  Sparkles,
  Smartphone,
  Vibrate,
  Eye,
  CheckCircle2,
  Power,
} from 'lucide-react';
import {
  useBatterySaver,
  getAutoBatterySaverEnabled,
  setAutoBatterySaverEnabled,
} from '../../utils/batterySaverUtils';
import { useLanguage } from '../../hooks/useLanguage';
import { vibrateTap, vibrateSuccess } from '../../utils/hapticUtils';

interface BatteryManager extends EventTarget {
  charging: boolean;
  chargingTime: number;
  dischargingTime: number;
  level: number;
  addEventListener(
    type: 'chargingchange' | 'levelchange' | 'chargingtimechange' | 'dischargingtimechange',
    listener: (this: BatteryManager, ev: Event) => any
  ): void;
  removeEventListener(
    type: 'chargingchange' | 'levelchange' | 'chargingtimechange' | 'dischargingtimechange',
    listener: (this: BatteryManager, ev: Event) => any
  ): void;
}

interface BatteryState {
  supported: boolean;
  charging: boolean;
  level: number;
  chargingTime: number;
  dischargingTime: number;
}

interface BatterySaverPanelProps {
  isActive?: boolean;
  forceLanguage?: 'vi' | 'en';
}

export const BatterySaverPanel: React.FC<BatterySaverPanelProps> = ({
  isActive = true,
  forceLanguage,
}) => {
  const { localLanguage } = useLanguage();
  const effectiveLanguage = forceLanguage || localLanguage;
  const { isBatterySaver, toggleBatterySaver } = useBatterySaver();
  const [autoEnable, setAutoEnable] = useState<boolean>(getAutoBatterySaverEnabled());

  const [batteryState, setBatteryState] = useState<BatteryState>({
    supported: false,
    charging: false,
    level: 1,
    chargingTime: 0,
    dischargingTime: Infinity,
  });

  useEffect(() => {
    if (!isActive) return;

    let isMounted = true;

    const updateBatteryInfo = (bm: BatteryManager) => {
      if (!isMounted) return;
      setBatteryState({
        supported: true,
        charging: bm.charging,
        level: bm.level,
        chargingTime: bm.chargingTime,
        dischargingTime: bm.dischargingTime,
      });
    };

    if (
      typeof navigator !== 'undefined' &&
      'getBattery' in navigator &&
      typeof (navigator as any).getBattery === 'function'
    ) {
      (navigator as any)
        .getBattery()
        .then((bm: BatteryManager) => {
          if (!isMounted) return;
          updateBatteryInfo(bm);
          const handleChange = () => updateBatteryInfo(bm);
          bm.addEventListener('chargingchange', handleChange);
          bm.addEventListener('levelchange', handleChange);
        })
        .catch(() => {
          if (isMounted) {
            setBatteryState((prev) => ({ ...prev, supported: false }));
          }
        });
    }

    return () => {
      isMounted = false;
    };
  }, [isActive]);

  const handleToggleAuto = () => {
    vibrateTap();
    const nextVal = !autoEnable;
    setAutoEnable(nextVal);
    setAutoBatterySaverEnabled(nextVal);
  };

  const handleToggleMain = () => {
    vibrateSuccess();
    toggleBatterySaver();
  };

  const percent = Math.round(batteryState.level * 100);
  const isCharging = batteryState.charging;

  const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds) || seconds <= 0) return null;
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (effectiveLanguage === 'en') {
      return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
    }
    return hrs > 0 ? `${hrs} giờ ${mins} phút` : `${mins} phút`;
  };

  const timeStr = isCharging
    ? formatTime(batteryState.chargingTime)
    : formatTime(batteryState.dischargingTime);

  return (
    <div id="battery-saver-modal-content" className="space-y-3.5 text-left">
      {/* Real-time Battery Status Card */}
      {batteryState.supported && (
        <div className="p-3.5 sm:p-4 rounded-[3px] fluent-acrylic-subpanel flex items-center justify-between border border-white/10">
          <div className="flex items-center gap-3">
            <div className="relative">
              {isCharging ? (
                <BatteryCharging className="w-7 h-7 sm:w-8 sm:h-8 text-emerald-400 stroke-[2.25]" />
              ) : percent <= 20 ? (
                <BatteryWarning className="w-7 h-7 sm:w-8 sm:h-8 text-rose-400 stroke-[2.25]" />
              ) : percent <= 60 ? (
                <BatteryMedium className="w-7 h-7 sm:w-8 sm:h-8 text-amber-300 stroke-[2.25]" />
              ) : (
                <BatteryFull className="w-7 h-7 sm:w-8 sm:h-8 text-emerald-400 stroke-[2.25]" />
              )}
            </div>
            <div>
              <div className="text-[11px] font-medium text-white/60">
                {effectiveLanguage === 'en' ? 'Device Battery Status' : 'Trạng thái Pin thiết bị'}
              </div>
              <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-white flex items-center gap-2">
                <span>{percent}%</span>
                <span className="text-xs font-sans font-normal text-white/55">
                  (
                  {isCharging
                    ? effectiveLanguage === 'en'
                      ? '⚡ Charging'
                      : '⚡ Đang sạc nguồn'
                    : effectiveLanguage === 'en'
                    ? 'On battery'
                    : 'Dùng nguồn pin'}
                  )
                </span>
              </div>
              {timeStr && (
                <div className="text-[10px] sm:text-[11px] text-emerald-300/85 font-mono tabular-nums mt-0.5">
                  {isCharging
                    ? effectiveLanguage === 'en'
                      ? 'Full in:'
                      : 'Dự kiến đầy sau:'
                    : effectiveLanguage === 'en'
                    ? 'Estimated remaining:'
                    : 'Ước tính sử dụng:'}{' '}
                  ~{timeStr}
                </div>
              )}
            </div>
          </div>

          <div className="w-16 flex flex-col items-end gap-1">
            <div className="w-full h-2.5 bg-white/10 rounded-[2px] overflow-hidden p-[1px]">
              <div
                className={`h-full rounded-[2px] transition-all duration-500 ${
                  isCharging
                    ? 'bg-emerald-400'
                    : percent <= 20
                    ? 'bg-rose-500'
                    : percent <= 50
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
                }`}
                style={{ width: `${Math.max(8, percent)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Big Master Toggle Switch Button */}
      <button
        type="button"
        role="switch"
        aria-checked={isBatterySaver}
        onClick={handleToggleMain}
        className={`w-full min-h-[68px] p-4 rounded-[3px] border transition-all duration-200 flex items-center justify-between gap-3 text-left cursor-pointer ${
          isBatterySaver
            ? 'bg-emerald-950/50 border-emerald-400'
            : 'fluent-acrylic-subpanel border-white/10 hover:border-white/25'
        }`}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className={`w-11 h-11 rounded-[3px] flex items-center justify-center transition-all shrink-0 ${
              isBatterySaver ? 'bg-emerald-400 text-black' : 'bg-white/10 text-white'
            }`}
          >
            <Power className="w-6 h-6 stroke-[2.25]" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm sm:text-base text-white flex items-center gap-2">
              <span>
                {isBatterySaver
                  ? effectiveLanguage === 'en'
                    ? 'Battery Saver: ACTIVE'
                    : 'Tiết Kiệm Pin: ĐANG BẬT'
                  : effectiveLanguage === 'en'
                  ? 'Enable Battery Saver'
                  : 'Bật Chế Độ Tiết Kiệm Pin'}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-white/65 mt-0.5 leading-snug">
              {isBatterySaver
                ? effectiveLanguage === 'en'
                  ? 'Eye-friendly dark background on, heavy effects paused to save battery.'
                  : 'Đang bật nền tối dịu mắt, giảm hiệu ứng chuyển động để giữ pin lâu nhất.'
                : effectiveLanguage === 'en'
                ? 'Tap to keep your phone cool and save battery during the show.'
                : 'Chạm để giữ máy mát và tiết kiệm pin tối đa suốt chương trình.'}
            </p>
          </div>
        </div>

        <div
          className={`w-11 h-6 rounded-[2px] transition-colors p-1 flex items-center shrink-0 ${
            isBatterySaver ? 'bg-emerald-400 justify-end' : 'bg-gray-700 justify-start'
          }`}
        >
          <div className={`w-4 h-4 rounded-[2px] shadow-md ${isBatterySaver ? 'bg-black' : 'bg-white'}`} />
        </div>
      </button>

      {/* Detailed Features List */}
      <div className="space-y-2">
        <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400/90 font-mono px-0.5">
          {effectiveLanguage === 'en' ? 'How it saves your battery:' : 'Cách chế độ này bảo vệ pin cho bạn:'}
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div className="p-2.5 sm:p-3 rounded-[3px] fluent-acrylic-subpanel border border-white/10 flex items-start gap-2.5">
            <Eye className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5 stroke-[2.25]" />
            <div>
              <div className="font-bold text-white">
                {effectiveLanguage === 'en' ? 'Eye-Friendly Deep Dark' : 'Nền tối sâu dịu mắt'}
              </div>
              <div className="text-[11px] text-white/60 leading-tight mt-0.5">
                {effectiveLanguage === 'en'
                  ? 'Dim bright background pixels to save maximum battery and reduce eye strain.'
                  : 'Tắt bớt điểm sáng màn hình giúp tiết kiệm pin tối đa và đỡ mỏi mắt.'}
              </div>
            </div>
          </div>

          <div className="p-2.5 sm:p-3 rounded-[3px] fluent-acrylic-subpanel border border-white/10 flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0 mt-0.5 stroke-[2.25]" />
            <div>
              <div className="font-bold text-white">
                {effectiveLanguage === 'en' ? 'Streamlined Light Effects' : 'Tinh gọn hiệu ứng ánh sáng'}
              </div>
              <div className="text-[11px] text-white/60 leading-tight mt-0.5">
                {effectiveLanguage === 'en'
                  ? 'Pause glass blur and background motion so your phone runs lighter.'
                  : 'Tạm tắt các lớp kính mờ và chuyển động nền để máy chạy nhẹ nhàng hơn.'}
              </div>
            </div>
          </div>

          <div className="p-2.5 sm:p-3 rounded-[3px] fluent-acrylic-subpanel border border-white/10 flex items-start gap-2.5">
            <Vibrate className="w-4 h-4 text-sky-300 shrink-0 mt-0.5 stroke-[2.25]" />
            <div>
              <div className="font-bold text-white">
                {effectiveLanguage === 'en' ? 'Gentle Touch Vibration' : 'Rung chạm vừa đủ'}
              </div>
              <div className="text-[11px] text-white/60 leading-tight mt-0.5">
                {effectiveLanguage === 'en'
                  ? 'Shorten vibration feedback when tapping answers to save power.'
                  : 'Rút gọn nhịp rung khi bấm chọn đáp án để đỡ hao pin.'}
              </div>
            </div>
          </div>

          <div className="p-2.5 sm:p-3 rounded-[3px] fluent-acrylic-subpanel border border-white/10 flex items-start gap-2.5">
            <Smartphone className="w-4 h-4 text-rose-300 shrink-0 mt-0.5 stroke-[2.25]" />
            <div>
              <div className="font-bold text-white">
                {effectiveLanguage === 'en' ? 'Faster Touch Response' : 'Tăng tốc phản hồi'}
              </div>
              <div className="text-[11px] text-white/60 leading-tight mt-0.5">
                {effectiveLanguage === 'en'
                  ? 'Keep your phone cool and snappy while waiting for new stage questions.'
                  : 'Giúp máy luôn mát và mượt mà khi chờ câu hỏi mới từ sân khấu.'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Auto-activation threshold setting */}
      <div className="p-3 sm:p-3.5 rounded-[3px] fluent-acrylic-subpanel flex items-center justify-between gap-3 border border-emerald-500/25">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="w-4 h-4 text-emerald-400 shrink-0 stroke-[2.25]" />
          <div>
            <div className="text-xs font-bold text-white">
              {effectiveLanguage === 'en' ? 'Auto-enable when Battery < 20%' : 'Tự động bật khi Pin dưới 20%'}
            </div>
            <div className="text-[11px] text-white/60">
              {effectiveLanguage === 'en'
                ? 'Automatically activate when device reaches low battery'
                : 'Tự động kích hoạt khi thiết bị chạm ngưỡng pin yếu'}
            </div>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={autoEnable}
          aria-label="Tự động bật khi pin dưới 20%"
          onClick={handleToggleAuto}
          className={`w-11 h-6 rounded-[2px] transition-colors p-1 flex items-center shrink-0 cursor-pointer ${
            autoEnable ? 'bg-emerald-400 justify-end' : 'bg-gray-700 justify-start'
          }`}
        >
          <div className={`w-4 h-4 rounded-[2px] shadow ${autoEnable ? 'bg-black' : 'bg-white'}`} />
        </button>
      </div>

      {/* Energy Saving Tips */}
      <div className="p-3 rounded-[3px] fluent-acrylic-subpanel border border-white/10 text-xs space-y-1.5">
        <div className="font-bold text-emerald-300 flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>{effectiveLanguage === 'en' ? 'Event Battery Tips:' : 'Mẹo dùng pin lâu nhất tại sự kiện:'}</span>
        </div>
        <ul className="text-[11px] text-white/75 space-y-1 pl-5 list-disc">
          <li>{effectiveLanguage === 'en' ? 'Lower screen brightness to 40-50%.' : 'Giảm độ sáng màn hình điện thoại xuống mức 40-50%.'}</li>
          <li>{effectiveLanguage === 'en' ? 'Lock screen when the official session is paused.' : 'Khóa màn hình khi chưa đến giờ làm bài thi chính thức.'}</li>
          <li>{effectiveLanguage === 'en' ? 'Use Battery Saver mode when attending long shows.' : 'Sử dụng chế độ Tiết kiệm Pin này khi tham gia suốt buổi sự kiện dài.'}</li>
        </ul>
      </div>
    </div>
  );
};
