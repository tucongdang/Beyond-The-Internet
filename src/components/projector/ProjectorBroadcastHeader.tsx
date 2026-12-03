import React from 'react';
import { Users, Maximize2, Minimize2 } from 'lucide-react';
import { GameState, PingInfo } from '../../types';
import { ProjectorConnectionBadge } from './ProjectorConnectionBadge';
import { getUnifiedStageStatus } from '../../utils/statusPresentation';

export interface ProjectorBroadcastHeaderProps {
  gameState: GameState;
  activeCount: number;
  totalVotes: number;
  themeName: string;
  themeBadges: {
    activeBadge: string;
    lockedBadge: string;
    revealBadge: string;
  };
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isOnline: boolean;
  pingInfo?: PingInfo | null;
  onRetryConnection?: () => void;
  stageWidthClass?: string;
}

export const ProjectorBroadcastHeader: React.FC<ProjectorBroadcastHeaderProps> = React.memo(({
  gameState,
  activeCount,
  totalVotes,
  themeName,
  isFullscreen,
  onToggleFullscreen,
  isOnline,
  pingInfo,
  onRetryConnection,
  stageWidthClass = 'max-w-[95vw]',
}) => {
  const stageStatus = getUnifiedStageStatus({
    status: gameState.status,
    eventSchedule: gameState.event_schedule,
    panicMode: Boolean(gameState.panic_mode),
    language: 'vi',
  });

  return (
    <header
      id="projector-broadcast-header"
      className={`relative z-20 w-full ${stageWidthClass} mx-auto py-2.5 px-4 sm:px-5 flex items-center justify-between gap-4 shrink-0 rounded-[4px] border border-white/10 bg-[#120628]/85 backdrop-blur-md transition-colors duration-300`}
    >
      {/* Brand & Stage Meta */}
      <div className="min-w-0 flex flex-col">
        <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#F7CAC9]/85 font-semibold truncate">
          STAGE MATRIX · {themeName.toUpperCase()}
          {gameState.event_schedule?.match_name ? ` · ${gameState.event_schedule.match_name}` : ''}
        </div>
        <h1 className="text-base sm:text-lg font-black tracking-tight text-white truncate">
          {gameState.event_schedule?.title || 'Beyond The Internet 2027'}
        </h1>
      </div>

      {/* Real-time Status, Voters & Fullscreen Controls */}
      <div className="flex items-center gap-3 sm:gap-4 flex-wrap justify-end shrink-0">
        <ProjectorConnectionBadge
          isOnline={isOnline}
          pingInfo={pingInfo}
          onRetryConnection={onRetryConnection}
        />

        <span className="h-4 w-px bg-white/10 hidden sm:inline-block" aria-hidden="true" />

        <div className="inline-flex items-center gap-1.5 font-mono text-xs text-white/70 whitespace-nowrap">
          <Users className="w-3.5 h-3.5 text-purple-300 shrink-0" />
          <span className="hidden sm:inline">Khán giả:</span>
          <strong className="text-white font-bold tabular-nums">
            {totalVotes}/{activeCount}
          </strong>
        </div>

        <span className="h-4 w-px bg-white/10 hidden sm:inline-block" aria-hidden="true" />

        <div
          data-stage-tone={stageStatus.tone}
          className={`inline-flex items-center gap-2 font-mono font-bold uppercase tracking-wider text-xs whitespace-nowrap ${stageStatus.textColorClass}`}
        >
          <span className={`w-2 h-2 rounded-full shrink-0 ${stageStatus.dotColorClass}`} />
          <span>{stageStatus.label}</span>
        </div>

        {/* Native Fullscreen Button */}
        <button
          type="button"
          onClick={onToggleFullscreen}
          id="btn-projector-toggle-fullscreen"
          className="px-2.5 py-1.5 rounded-[3px] border border-white/15 bg-white/[0.04] hover:bg-white/10 text-white/80 hover:text-white transition flex items-center gap-1.5 text-xs font-mono font-semibold cursor-pointer whitespace-nowrap"
          title={isFullscreen ? 'Thoát toàn màn hình (Phím F)' : 'Phóng toàn màn hình máy chiếu (Phím F)'}
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden md:inline">Thu nhỏ [F]</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden md:inline">Toàn màn hình [F]</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
});
ProjectorBroadcastHeader.displayName = 'ProjectorBroadcastHeader';
