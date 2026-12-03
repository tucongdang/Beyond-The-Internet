import React from 'react';
import {
  Play,
  Lock,
  CheckCircle2,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Zap,
  Radio,
  Loader2,
  RefreshCw,
  AlertTriangle,
  Cloud,
  CloudOff,
  Keyboard,
  Volume2,
  Smartphone,
} from 'lucide-react';
import { useBroadcastCommand, useBroadcastSyncStatus } from '../../contexts/BroadcastCommandContext';
import { FirestoreAdminSyncStatus } from '../../services/syncService';
import { soundFx } from '../../services/audioEffects';
import { vibrateTap, vibrateSuccess, vibrateWarning, vibrateImpact } from '../../utils/hapticUtils';

const FirestoreSyncStatusIndicator: React.FC<{ syncStatus: FirestoreAdminSyncStatus }> = React.memo(({ syncStatus }) => {
  const {
    phase,
    actionKey,
    actionLabel,
    pendingCount,
    lastLatencyMs,
    errorMessage,
    isFirestoreConnected,
  } = syncStatus;

  const isQueued = phase === 'QUEUED';
  const isSyncing = phase === 'SYNCING';
  const isSynced = phase === 'SYNCED';
  const isError = phase === 'ERROR';

  const containerStyle = isError
    ? 'border-rose-500/50 bg-rose-950/40 text-rose-200'
    : isSyncing
    ? 'border-sky-400/50 bg-sky-950/45 text-sky-200 shadow-[0_0_16px_rgba(56,189,248,0.16)]'
    : isQueued
    ? 'border-amber-500/45 bg-amber-950/35 text-amber-200'
    : isSynced
    ? 'border-emerald-500/45 bg-emerald-950/35 text-emerald-200'
    : isFirestoreConnected
    ? 'border-white/10 bg-slate-950/60 text-white/75'
    : 'border-amber-500/25 bg-slate-950/60 text-amber-200/80';

  return (
    <div
      id="broadcast-firestore-sync-indicator"
      role="status"
      aria-live="polite"
      data-sync-phase={phase}
      data-sync-action={actionKey || ''}
      className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[2px] border font-mono text-[11px] transition-colors ${containerStyle}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {isError ? (
          <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
        ) : isSyncing ? (
          <RefreshCw className="w-3.5 h-3.5 text-sky-300 animate-spin shrink-0" />
        ) : isQueued ? (
          <Loader2 className="w-3.5 h-3.5 text-amber-300 animate-spin shrink-0" />
        ) : isSynced ? (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        ) : isFirestoreConnected ? (
          <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        ) : (
          <CloudOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        )}

        <span className="truncate">
          {isError ? (
            <>
              <strong className="text-rose-300">Lỗi đồng bộ Firestore</strong>
              {actionLabel ? ` (${actionLabel})` : ''}: {errorMessage || 'Vui lòng kiểm tra kết nối'}
            </>
          ) : isSyncing ? (
            <>
              <strong className="text-sky-200">Đang đồng bộ Firestore:</strong>{' '}
              <span className="text-white">{actionLabel || 'Cập nhật trạng thái'}</span>
            </>
          ) : isQueued ? (
            <>
              <strong className="text-amber-200">Đang xếp hàng gửi Firestore:</strong>{' '}
              <span className="text-white">{actionLabel || 'Cập nhật trạng thái'}</span>
            </>
          ) : isSynced ? (
            <>
              <strong className="text-emerald-300">Đã đồng bộ Firestore:</strong>{' '}
              <span className="text-white">{actionLabel || 'Hoàn tất'}</span>
            </>
          ) : isFirestoreConnected ? (
            <span>Firestore trực tuyến · Sẵn sàng điều phối</span>
          ) : (
            <span>Chế độ cục bộ · Chưa kết nối Firestore</span>
          )}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0 tabular-nums text-[10px]">
        {(isQueued || isSyncing) && pendingCount > 0 && (
          <span className="px-1.5 py-0.5 rounded-[2px] bg-white/10 border border-white/15 text-white font-bold">
            {pendingCount} tác vụ
          </span>
        )}
        {lastLatencyMs !== null && (isSynced || phase === 'IDLE') && (
          <span className="px-1.5 py-0.5 rounded-[2px] bg-white/5 border border-white/10 text-white/75">
            {lastLatencyMs} ms
          </span>
        )}
        <span
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] border font-bold uppercase ${
            isError
              ? 'border-rose-500/40 text-rose-300'
              : isSyncing
              ? 'border-sky-400/50 text-sky-300'
              : isQueued
              ? 'border-amber-400/50 text-amber-300'
              : isSynced
              ? 'border-emerald-400/50 text-emerald-300'
              : isFirestoreConnected
              ? 'border-emerald-500/30 text-emerald-400'
              : 'border-amber-500/30 text-amber-300'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isError
                ? 'bg-rose-400'
                : isSyncing
                ? 'bg-sky-300 animate-ping'
                : isQueued
                ? 'bg-amber-300 animate-pulse'
                : isSynced || isFirestoreConnected
                ? 'bg-emerald-400'
                : 'bg-amber-400'
            }`}
          />
          <span>
            {isError
              ? 'ERROR'
              : isSyncing
              ? 'SYNCING'
              : isQueued
              ? 'QUEUED'
              : isSynced
              ? 'SYNCED'
              : isFirestoreConnected
              ? 'ONLINE'
              : 'LOCAL'}
          </span>
        </span>
      </div>
    </div>
  );
});

FirestoreSyncStatusIndicator.displayName = 'FirestoreSyncStatusIndicator';

export const BroadcastCommandCenter: React.FC = React.memo(() => {
  const {
    gameState,
    activeCount,
    currentResponses,
    onStartQuestion,
    onLockVoting,
    onRevealResults,
    onReturnToStandby,
    onNavigateNextQuestion,
    onNavigatePrevQuestion,
    onCycleMasterState,
    onClearCurrentResponses,
  } = useBroadcastCommand();

  const syncStatus = useBroadcastSyncStatus();
  const [showHotkeysHud, setShowHotkeysHud] = React.useState(false);
  const isActivelySyncing = syncStatus.phase === 'QUEUED' || syncStatus.phase === 'SYNCING';
  const isActionSyncing = (key: string) => isActivelySyncing && syncStatus.actionKey === key;

  const submittedCount = Object.keys(currentResponses || {}).length;
  const status = gameState.status || 'STANDBY';

  const startSyncing = isActionSyncing('START_QUESTION');
  const lockSyncing = isActionSyncing('LOCK_VOTING');
  const revealSyncing = isActionSyncing('REVEAL_RESULTS');
  const standbySyncing = isActionSyncing('RETURN_STANDBY');
  const loadSyncing = isActionSyncing('LOAD_QUESTION');
  const clearSyncing = isActionSyncing('CLEAR_RESPONSES');

  return (
    <div id="broadcast-command-center" className="border border-sky-500/25 rounded-[2px] p-4 bg-[#120726]/95 space-y-3.5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2.5 border-b border-white/10 gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Radio className="w-4 h-4 text-sky-400 shrink-0" />
          <div className="flex items-center gap-2 flex-wrap font-mono text-xs min-w-0">
            <h2 className="font-bold uppercase tracking-wider text-sky-300 whitespace-nowrap">
              Broadcast Command Center
            </h2>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="text-white/65 whitespace-nowrap tabular-nums">
              {activeCount} thiết bị
            </span>
          </div>
        </div>

        {/* Unboxed Inline Stats & Hotkeys HUD Trigger */}
        <div className="flex items-center gap-2 text-xs font-mono tabular-nums whitespace-nowrap shrink-0">
          <span className="text-white/60">
            Câu <strong className="text-sky-300">{gameState.question_id || 'STANDBY'}</strong>
          </span>
          <span className="text-white/25" aria-hidden="true">·</span>
          <span className="text-white/60">
            Nộp <strong className="text-emerald-400">{submittedCount}</strong>
          </span>
          <span className="text-white/25" aria-hidden="true">·</span>
          <button
            type="button"
            id="btn-cmd-toggle-hotkeys"
            aria-expanded={showHotkeysHud}
            onClick={() => {
              vibrateTap();
              setShowHotkeysHud((prev) => !prev);
            }}
            className={`px-2 py-1 rounded-[2px] border text-[11px] font-mono flex items-center gap-1.5 transition cursor-pointer ${
              showHotkeysHud
                ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                : 'bg-white/5 hover:bg-white/10 border-white/15 text-white/70 hover:text-white'
            }`}
            title="Bật/Tắt Bảng tra cứu phím tắt đạo diễn"
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Phím tắt HUD</span>
          </button>
        </div>
      </div>

      {/* Real-time Firestore Write Sync Indicator */}
      <FirestoreSyncStatusIndicator syncStatus={syncStatus} />

      {/* Main Lifecycle Action Bar with 1-Touch Keycaps */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {/* STANDBY / START */}
        <button
          type="button"
          id="btn-cmd-start-question"
          aria-busy={startSyncing}
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            onStartQuestion();
          }}
          className={`p-3 rounded-[2px] border text-left transition flex flex-col justify-between gap-1.5 cursor-pointer ${
            startSyncing
              ? 'bg-emerald-600/35 border-emerald-400 text-white ring-1 ring-emerald-400/50'
              : status === 'STANDBY'
              ? 'bg-emerald-600/30 border-emerald-500 text-white shadow-lg shadow-emerald-950/50'
              : 'fluent-box-nested border-white/10 text-white/70 hover:border-white/30'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-bold flex items-center gap-1.5">
              <span>1. Start</span>
              <kbd className="px-1 py-0.2 rounded-[2px] bg-black/40 border border-emerald-400/30 text-[9px] text-emerald-300 font-normal">
                Space / 1
              </kbd>
            </span>
            {startSyncing ? (
              <Loader2 className="w-4 h-4 text-emerald-300 animate-spin" />
            ) : (
              <Play className="w-4 h-4 text-emerald-400" />
            )}
          </div>
          <div>
            <p className="text-xs sm:text-sm font-black text-white">BẮT ĐẦU</p>
            <p className="text-[10px] text-white/50">
              {startSyncing ? 'Đang đồng bộ...' : 'Kích hoạt đồng hồ'}
            </p>
          </div>
        </button>

        {/* LOCKED */}
        <button
          type="button"
          id="btn-cmd-lock-voting"
          aria-busy={lockSyncing}
          onClick={() => {
            soundFx.playClick();
            vibrateWarning();
            onLockVoting();
          }}
          className={`p-3 rounded-[2px] border text-left transition flex flex-col justify-between gap-1.5 cursor-pointer ${
            lockSyncing
              ? 'bg-amber-600/35 border-amber-400 text-white ring-1 ring-amber-400/50'
              : status === 'ACTIVE'
              ? 'bg-amber-600/30 border-amber-500 text-white shadow-lg shadow-amber-950/50'
              : 'fluent-box-nested border-white/10 text-white/70 hover:border-white/30'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 font-bold flex items-center gap-1.5">
              <span>2. Lock</span>
              <kbd className="px-1 py-0.2 rounded-[2px] bg-black/40 border border-amber-400/30 text-[9px] text-amber-300 font-normal">
                Space / 2
              </kbd>
            </span>
            {lockSyncing ? (
              <Loader2 className="w-4 h-4 text-amber-300 animate-spin" />
            ) : (
              <Lock className="w-4 h-4 text-amber-400" />
            )}
          </div>
          <div>
            <p className="text-xs sm:text-sm font-black text-white">KHÓA VOTE</p>
            <p className="text-[10px] text-white/50">
              {lockSyncing ? 'Đang đồng bộ...' : 'Ngừng nhận đáp án'}
            </p>
          </div>
        </button>

        {/* REVEAL */}
        <button
          type="button"
          id="btn-cmd-reveal-results"
          aria-busy={revealSyncing}
          onClick={() => {
            soundFx.playClick();
            vibrateSuccess();
            onRevealResults();
          }}
          className={`p-3 rounded-[2px] border text-left transition flex flex-col justify-between gap-1.5 cursor-pointer ${
            revealSyncing
              ? 'bg-blue-600/35 border-blue-400 text-white ring-1 ring-blue-400/50'
              : status === 'LOCKED'
              ? 'bg-blue-600/30 border-blue-500 text-white shadow-lg shadow-blue-950/50'
              : 'fluent-box-nested border-white/10 text-white/70 hover:border-white/30'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-blue-400 font-bold flex items-center gap-1.5">
              <span>3. Reveal</span>
              <kbd className="px-1 py-0.2 rounded-[2px] bg-black/40 border border-blue-400/30 text-[9px] text-blue-300 font-normal">
                R / 3
              </kbd>
            </span>
            {revealSyncing ? (
              <Loader2 className="w-4 h-4 text-blue-300 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-blue-400" />
            )}
          </div>
          <div>
            <p className="text-xs sm:text-sm font-black text-white">CÔNG BỐ</p>
            <p className="text-[10px] text-white/50">
              {revealSyncing ? 'Đang đồng bộ...' : 'Hiển thị đáp án đúng'}
            </p>
          </div>
        </button>

        {/* RETURN TO STANDBY */}
        <button
          type="button"
          id="btn-cmd-return-standby"
          aria-busy={standbySyncing}
          onClick={() => {
            soundFx.playClick();
            vibrateTap();
            onReturnToStandby();
          }}
          className={`p-3 rounded-[2px] border text-left transition flex flex-col justify-between gap-1.5 cursor-pointer ${
            standbySyncing
              ? 'bg-purple-600/35 border-purple-400 text-white ring-1 ring-purple-400/50'
              : status === 'REVEAL'
              ? 'bg-purple-600/30 border-purple-500 text-white shadow-lg shadow-purple-950/50'
              : 'fluent-box-nested border-white/10 text-white/70 hover:border-white/30'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-purple-300 font-bold flex items-center gap-1.5">
              <span>4. Reset</span>
              <kbd className="px-1 py-0.2 rounded-[2px] bg-black/40 border border-purple-400/30 text-[9px] text-purple-300 font-normal">
                S / 4
              </kbd>
            </span>
            {standbySyncing ? (
              <Loader2 className="w-4 h-4 text-purple-200 animate-spin" />
            ) : (
              <RotateCcw className="w-4 h-4 text-purple-300" />
            )}
          </div>
          <div>
            <p className="text-xs sm:text-sm font-black text-white">VỀ CHỜ</p>
            <p className="text-[10px] text-white/50">
              {standbySyncing ? 'Đang đồng bộ...' : 'Chuẩn bị câu sau'}
            </p>
          </div>
        </button>
      </div>

      {/* Quick Hotkeys HUD Drawer */}
      {showHotkeysHud && (
        <div id="broadcast-hotkeys-hud" className="p-3 rounded-[2px] border border-sky-400/30 bg-slate-950/85 space-y-2.5 text-xs font-mono animate-fadeIn">
          <div className="flex items-center justify-between text-[11px] text-sky-300 font-bold border-b border-white/10 pb-1.5">
            <span className="flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5 text-sky-400" />
              BẢNG PHÍM TẮT ĐẠO DIỄN SÂN KHẤU (QUICK HOTKEYS HUD)
            </span>
            <span className="text-[10px] text-white/50">Kích hoạt trực tiếp từ bàn phím</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <div className="flex items-center gap-2 p-1.5 rounded-[2px] bg-white/5 border border-white/10">
              <kbd className="px-1.5 py-0.5 rounded-[2px] bg-sky-500/20 border border-sky-400/50 text-sky-200 font-bold">Space</kbd>
              <span className="text-white/80">Khởi động / Khóa</span>
            </div>
            <div className="flex items-center gap-2 p-1.5 rounded-[2px] bg-white/5 border border-white/10">
              <kbd className="px-1.5 py-0.5 rounded-[2px] bg-blue-500/20 border border-blue-400/50 text-blue-200 font-bold">R</kbd>
              <span className="text-white/80">Công bố đáp án</span>
            </div>
            <div className="flex items-center gap-2 p-1.5 rounded-[2px] bg-white/5 border border-white/10">
              <kbd className="px-1.5 py-0.5 rounded-[2px] bg-purple-500/20 border border-purple-400/50 text-purple-200 font-bold">S</kbd>
              <span className="text-white/80">Về màn hình chờ</span>
            </div>
            <div className="flex items-center gap-2 p-1.5 rounded-[2px] bg-white/5 border border-white/10">
              <kbd className="px-1.5 py-0.5 rounded-[2px] bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-bold">N / P</kbd>
              <span className="text-white/80">Câu tiếp / trước</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/5 text-[10px] text-white/60">
            <span>Mẹo: Nhấn nút [Cycle State] để tự động chuyển tiếp chu trình điều phối theo nhịp.</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundFx.playReveal();
                  vibrateSuccess();
                }}
                className="px-2 py-0.5 rounded-[2px] bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center gap-1 cursor-pointer"
              >
                <Volume2 className="w-3 h-3 text-sky-300" />
                <span>Test Âm thanh</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  vibrateImpact();
                }}
                className="px-2 py-0.5 rounded-[2px] bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center gap-1 cursor-pointer"
              >
                <Smartphone className="w-3 h-3 text-amber-300" />
                <span>Test Rung Haptic</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Secondary Sub-Bar: Navigation & Quick Resets */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            id="btn-cmd-prev-question"
            aria-busy={loadSyncing}
            onClick={() => {
              soundFx.playClick();
              vibrateTap();
              onNavigatePrevQuestion();
            }}
            className="px-3 py-1.5 fluent-box hover:bg-white/10 text-white rounded-[2px] border border-white/10 flex items-center gap-1 transition cursor-pointer"
          >
            {loadSyncing ? <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-300" /> : <ChevronLeft className="w-3.5 h-3.5" />}
            <span>Câu trước</span>
          </button>

          <button
            type="button"
            id="btn-cmd-next-question"
            aria-busy={loadSyncing}
            onClick={() => {
              soundFx.playClick();
              vibrateTap();
              onNavigateNextQuestion();
            }}
            className="px-3 py-1.5 fluent-box hover:bg-white/10 text-white rounded-[2px] border border-white/10 flex items-center gap-1 transition cursor-pointer"
          >
            <span>Câu tiếp</span>
            {loadSyncing ? <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-300" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            id="btn-cmd-clear-responses"
            aria-busy={clearSyncing}
            onClick={() => {
              soundFx.playClick();
              vibrateTap();
              onClearCurrentResponses();
            }}
            className={`px-3 py-1.5 fluent-box-nested hover:bg-rose-500/20 text-rose-300 rounded-[2px] border flex items-center gap-1.5 transition cursor-pointer font-mono text-[11px] ${
              clearSyncing ? 'border-rose-400 ring-1 ring-rose-400/50' : 'border-rose-500/30'
            }`}
            title="Xóa toàn bộ phản hồi của câu hỏi hiện tại"
          >
            {clearSyncing ? <Loader2 className="w-3 h-3 animate-spin" /> : <RotateCcw className="w-3 h-3" />}
            <span>{clearSyncing ? 'Đang xóa trên Firestore...' : 'Xóa votes câu này'}</span>
          </button>

          <button
            type="button"
            id="btn-cmd-cycle-state"
            onClick={() => {
              soundFx.playClick();
              vibrateTap();
              onCycleMasterState();
            }}
            className="px-3 py-1.5 bg-sky-600/30 hover:bg-sky-600/50 text-sky-200 rounded-[2px] border border-sky-400/40 flex items-center gap-1.5 transition cursor-pointer font-mono text-[11px] font-bold"
            title="Chu kỳ chuyển trạng thái (Space)"
          >
            <Zap className="w-3 h-3 text-sky-300" />
            <span>Cycle State (Space)</span>
          </button>
        </div>
      </div>
    </div>
  );
});

BroadcastCommandCenter.displayName = 'BroadcastCommandCenter';
