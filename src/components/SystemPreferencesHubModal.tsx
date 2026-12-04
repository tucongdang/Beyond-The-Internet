import React, { useEffect, useState } from 'react';
import {
  Volume2,
  Zap,
  WifiOff,
  Cloud,
  Keyboard,
  SlidersHorizontal,
} from 'lucide-react';
import { ResponsiveModal } from './ui/ResponsiveModal';
import { AudioSettingsPanel } from './preferences/AudioSettingsPanel';
import { BatterySaverPanel } from './preferences/BatterySaverPanel';
import { ShortcutMappingPanel } from './preferences/ShortcutMappingPanel';
import { OfflineModePanel } from './OfflineModePanel';
import { useLanguage } from '../hooks/useLanguage';
import { useBatterySaver } from '../utils/batterySaverUtils';
import { useOfflineSyncState } from '../utils/offlineModeUtils';
import { syncService } from '../services/syncService';
import { soundFx } from '../services/audioEffects';
import { vibrateTap } from '../utils/hapticUtils';
import { UserInfo } from '../types';

export type SystemPreferencesTab = 'audio' | 'battery' | 'offline' | 'shortcuts';

export interface SystemPreferencesHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: SystemPreferencesTab;
  includeShortcutsTab?: boolean;
  user?: UserInfo | null;
  forceLanguage?: 'vi' | 'en';
  isFirebaseConnected?: boolean;
  onTriggerHudToast?: (keyLabel: string, actionDesc: string) => void;
}

export const SystemPreferencesHubModal: React.FC<SystemPreferencesHubModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'audio',
  includeShortcutsTab = false,
  user,
  forceLanguage,
  isFirebaseConnected: externalConnected,
  onTriggerHudToast,
}) => {
  const { localLanguage } = useLanguage();
  const effectiveLang: 'vi' | 'en' = (forceLanguage || localLanguage) === 'en' ? 'en' : 'vi';
  const isEn = effectiveLang === 'en';

  const [activeTab, setActiveTab] = useState<SystemPreferencesTab>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const { isBatterySaver } = useBatterySaver();
  const { isOfflineMode, pendingCount } = useOfflineSyncState();
  const isConnected =
    typeof externalConnected === 'boolean'
      ? externalConnected
      : syncService.getIsFirebaseConnected();

  const showShortcuts = includeShortcutsTab || initialTab === 'shortcuts';

  const tabs: Array<{
    id: SystemPreferencesTab;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    badge?: string;
  }> = [
    {
      id: 'audio',
      label: isEn ? 'Audio & Subtitles' : 'Âm Thanh & Phụ Đề',
      shortLabel: isEn ? 'Audio' : 'Âm thanh',
      icon: <Volume2 className="w-3.5 h-3.5 stroke-[2.25]" />,
    },
    {
      id: 'battery',
      label: isEn ? 'Battery Saver' : 'Tiết Kiệm Pin',
      shortLabel: isEn ? 'Battery' : 'Tiết kiệm pin',
      icon: <Zap className="w-3.5 h-3.5 stroke-[2.25]" />,
      badge: isBatterySaver ? 'ON' : undefined,
    },
    {
      id: 'offline',
      label: isEn ? 'Offline & Sync' : 'Ngoại Tuyến & Đồng Bộ',
      shortLabel: isEn ? 'Offline' : 'Ngoại tuyến',
      icon:
        isOfflineMode || !isConnected ? (
          <WifiOff className="w-3.5 h-3.5 stroke-[2.25]" />
        ) : (
          <Cloud className="w-3.5 h-3.5 stroke-[2.25]" />
        ),
      badge:
        pendingCount > 0
          ? String(pendingCount)
          : isOfflineMode
          ? 'ON'
          : undefined,
    },
  ];

  if (showShortcuts) {
    tabs.push({
      id: 'shortcuts',
      label: isEn ? 'Shortcuts & Macro' : 'Phím Tắt & Macro',
      shortLabel: isEn ? 'Shortcuts' : 'Phím tắt',
      icon: <Keyboard className="w-3.5 h-3.5 stroke-[2.25]" />,
    });
  }

  const headerMeta = (() => {
    switch (activeTab) {
      case 'battery':
        return {
          title: isEn ? 'System Preferences · Battery Saver' : 'Thiết Lập Hệ Thống · Tiết Kiệm Pin',
          subtitle: isEn
            ? 'Optimize battery life & reduce graphics animations'
            : 'Tối ưu thời lượng pin · Giảm hiệu ứng đồ họa nền',
          icon: (
            <div
              className={`w-9 h-9 rounded-[3px] flex items-center justify-center border ${
                isBatterySaver
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'fluent-acrylic-subpanel border-white/15 text-amber-300'
              }`}
            >
              <Zap className="w-4 h-4 stroke-[2.25]" />
            </div>
          ),
        };
      case 'offline':
        return {
          title: isEn ? 'System Preferences · Offline Sync' : 'Thiết Lập Hệ Thống · Ngoại Tuyến',
          subtitle: isEn
            ? 'Local answer backup & auto-sync on reconnect'
            : 'Lưu tiến trình cục bộ · Tự đồng bộ khi có mạng',
          icon: (
            <div
              className={`w-9 h-9 rounded-[3px] flex items-center justify-center border ${
                !isConnected
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                  : isOfflineMode
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'fluent-acrylic-subpanel border-sky-400/40 text-sky-300'
              }`}
            >
              {!isConnected ? (
                <WifiOff className="w-4 h-4 stroke-[2.25]" />
              ) : (
                <Cloud className="w-4 h-4 stroke-[2.25]" />
              )}
            </div>
          ),
        };
      case 'shortcuts':
        return {
          title: isEn ? 'System Preferences · Shortcuts & Macro' : 'Thiết Lập Hệ Thống · Phím Tắt Studio',
          subtitle: isEn
            ? 'Keyboard broadcast controls · Press Esc to close'
            : 'Điều phối Broadcast Host · Nhấn Esc để đóng',
          icon: (
            <div className="w-9 h-9 rounded-[3px] fluent-acrylic-subpanel border border-[#F7CAC9]/35 flex items-center justify-center text-[#F7CAC9]">
              <Keyboard className="w-4 h-4 stroke-[2.25]" />
            </div>
          ),
        };
      case 'audio':
      default:
        return {
          title: isEn ? 'System Preferences · Audio & Subtitles' : 'Thiết Lập Hệ Thống · Âm Thanh & Phụ Đề',
          subtitle: isEn
            ? 'SFX mixer, AI narration voice & ambient subtitles'
            : 'Bộ trộn SFX · Giọng đọc AI & phụ đề thông minh',
          icon: (
            <div className="w-9 h-9 rounded-[3px] fluent-acrylic-subpanel border border-[#F7CAC9]/35 flex items-center justify-center text-[#F7CAC9]">
              <SlidersHorizontal className="w-4 h-4 stroke-[2.25]" />
            </div>
          ),
        };
    }
  })();

  const handleSelectTab = (tabId: SystemPreferencesTab) => {
    if (tabId === activeTab) return;
    vibrateTap();
    soundFx.playClick();
    setActiveTab(tabId);
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth={activeTab === 'shortcuts' ? '4xl' : '2xl'}
      language={effectiveLang}
      zIndexClass="z-[95]"
      ariaLabelledBy="system-preferences-hub-title"
      title={headerMeta.title}
      subtitle={headerMeta.subtitle}
      icon={headerMeta.icon}
      panelClassName="bg-[#12062A]/90 backdrop-blur-[24px] saturate-150"
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-mono text-[#B6A6D8] tabular-nums truncate">
            {activeTab === 'shortcuts'
              ? isEn
                ? 'Press Esc to close'
                : 'Nhấn Esc để đóng'
              : isEn
              ? 'Preferences are saved automatically'
              : 'Mọi thay đổi được lưu tự động'}
          </p>
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              soundFx.playClick();
              onClose();
            }}
            className="min-h-[44px] sm:min-h-[38px] px-5 py-2 rounded-[3px] bg-[#F7CAC9] hover:bg-[#FCEEEC] text-[#190839] font-bold text-xs tracking-wider uppercase shadow-md transition cursor-pointer shrink-0"
          >
            {isEn ? 'Done' : 'Xong'}
          </button>
        </div>
      }
    >
      {/* Sticky Fluent Segmented Tab Bar */}
      <div
        role="tablist"
        aria-label={isEn ? 'Preference categories' : 'Danh mục thiết lập hệ thống'}
        className="sticky -top-4 z-20 -mx-4 sm:-mx-6 px-4 sm:px-6 py-2.5 mb-4 bg-[#14072E]/95 backdrop-blur-[24px] saturate-150 border-b border-white/10"
      >
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 p-1 rounded-[3px] bg-black/30 border border-white/10">
          {tabs.map((tab) => {
            const isActiveTab = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActiveTab}
                onClick={() => handleSelectTab(tab.id)}
                className={`flex-1 min-w-[calc(50%-0.25rem)] sm:min-w-0 min-h-[44px] sm:min-h-[36px] px-2.5 py-1.5 rounded-[2px] text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer border ${
                  isActiveTab
                    ? 'bg-[#F7CAC9]/18 border-[#F7CAC9]/55 text-[#F7CAC9] shadow-sm'
                    : 'bg-transparent border-transparent text-[#B6A6D8] hover:text-white hover:bg-white/5'
                }`}
              >
                {tab.icon}
                <span className="truncate">{tab.shortLabel}</span>
                {tab.badge && (
                  <span
                    className={`ml-0.5 px-1.5 py-0.5 rounded-[2px] text-[9px] font-mono font-black tabular-nums leading-none ${
                      isActiveTab
                        ? 'bg-[#F7CAC9] text-[#190839]'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content Panels */}
      <div role="tabpanel">
        {activeTab === 'audio' && (
          <AudioSettingsPanel isActive={isOpen && activeTab === 'audio'} forceLanguage={effectiveLang} />
        )}
        {activeTab === 'battery' && (
          <BatterySaverPanel isActive={isOpen && activeTab === 'battery'} forceLanguage={effectiveLang} />
        )}
        {activeTab === 'offline' && (
          <OfflineModePanel
            user={user}
            forceLanguage={effectiveLang}
            isFirebaseConnected={isConnected}
            compact
          />
        )}
        {activeTab === 'shortcuts' && (
          <ShortcutMappingPanel
            isActive={isOpen && activeTab === 'shortcuts'}
            onClose={onClose}
            onTriggerHudToast={onTriggerHudToast}
            forceLanguage={effectiveLang}
          />
        )}
      </div>
    </ResponsiveModal>
  );
};
