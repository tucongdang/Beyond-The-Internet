import React from 'react';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';
import { PingInfo } from '../../types';
import { getUnifiedConnectionStatus } from '../../utils/statusPresentation';

export interface ProjectorConnectionBadgeProps {
  isOnline: boolean;
  pingInfo?: PingInfo | null;
  onRetryConnection?: () => void;
  className?: string;
}

export const ProjectorConnectionBadge: React.FC<ProjectorConnectionBadgeProps> = React.memo(({
  isOnline,
  pingInfo,
  onRetryConnection,
  className = '',
}) => {
  const latencyMs = pingInfo?.latencyMs;
  const quality = pingInfo?.quality || (isOnline ? 'good' : 'offline');
  const connStatus = getUnifiedConnectionStatus({ isOnline, language: 'vi' });

  const qualityTextClass =
    !isOnline || quality === 'offline'
      ? connStatus.textColorClass
      : quality === 'poor'
      ? 'text-amber-300'
      : quality === 'fair'
      ? 'text-amber-200'
      : connStatus.textColorClass;

  return (
    <div
      id="projector-connection-badge"
      className={`inline-flex items-center gap-1.5 font-mono text-xs tracking-wide whitespace-nowrap ${qualityTextClass} ${className}`}
      title={isOnline ? `Độ trễ máy chủ: ${latencyMs ?? '--'}ms` : 'Mất kết nối mạng - Đang tự động kết nối lại'}
    >
      {isOnline ? (
        <>
          <Wifi className="w-3.5 h-3.5 shrink-0" />
          <span className="font-semibold tabular-nums">
            {typeof latencyMs === 'number' ? `${latencyMs}ms` : connStatus.shortLabel}
          </span>
        </>
      ) : (
        <>
          <WifiOff className="w-3.5 h-3.5 shrink-0 text-rose-400" />
          <span className="font-bold text-rose-300">{connStatus.shortLabel}</span>
          {onRetryConnection && (
            <button
              type="button"
              onClick={onRetryConnection}
              className="ml-0.5 p-1 hover:bg-rose-900/50 rounded-[3px] border border-rose-500/30 text-rose-200 transition cursor-pointer"
              title="Thử kết nối lại ngay"
              aria-label="Thử kết nối lại ngay"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          )}
        </>
      )}
    </div>
  );
});
ProjectorConnectionBadge.displayName = 'ProjectorConnectionBadge';
