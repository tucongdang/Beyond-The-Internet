import React from 'react';
import {
  Keyboard,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { AdminUser, GameState, UserResponse } from '../../types';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { HostPacingToaster, PacingToastItem } from '../HostPacingToaster';
import { AudienceActivityFeed } from '../AudienceActivityFeed';
import { AdminContextMenu } from '../AdminContextMenu';
import { ConfirmDialog } from '../ui/ConfirmDialog';

const ProjectorView = lazyWithRetry(() => import('../ProjectorView').then((m) => ({ default: m.ProjectorView })), 'ProjectorView');
const EmergencyPollControl = lazyWithRetry(() => import('../EmergencyPollControl').then((m) => ({ default: m.EmergencyPollControl })), 'EmergencyPollControl');
const SystemPreferencesHubModal = lazyWithRetry(() => import('../SystemPreferencesHubModal').then((m) => ({ default: m.SystemPreferencesHubModal })), 'SystemPreferencesHubModal');
const AnnouncerControlModal = lazyWithRetry(() => import('../AnnouncerControlModal').then((m) => ({ default: m.AnnouncerControlModal })), 'AnnouncerControlModal');
const LightShowControlModal = lazyWithRetry(() => import('../LightShowControlModal').then((m) => ({ default: m.LightShowControlModal })), 'LightShowControlModal');
const AdminSurveyControlModal = lazyWithRetry(() => import('../AdminSurveyControlModal').then((m) => ({ default: m.AdminSurveyControlModal })), 'AdminSurveyControlModal');
const AdminEventScheduleModal = lazyWithRetry(() => import('../AdminEventScheduleModal').then((m) => ({ default: m.AdminEventScheduleModal })), 'AdminEventScheduleModal');
const AdminContestantsModal = lazyWithRetry(() => import('../AdminContestantsModal').then((m) => ({ default: m.AdminContestantsModal })), 'AdminContestantsModal');
const MatchBreakModal = lazyWithRetry(() => import('../MatchBreakModal').then((m) => ({ default: m.MatchBreakModal })), 'MatchBreakModal');
const AiMcCoPilotModal = lazyWithRetry(() => import('../AiMcCoPilotModal').then((m) => ({ default: m.AiMcCoPilotModal })), 'AiMcCoPilotModal');
const AiTranslationModal = lazyWithRetry(() => import('../AiTranslationModal').then((m) => ({ default: m.AiTranslationModal })), 'AiTranslationModal');
const AdminApprovalModal = lazyWithRetry(() => import('../AdminApprovalModal').then((m) => ({ default: m.AdminApprovalModal })), 'AdminApprovalModal');
const AdminAssistantPanel = lazyWithRetry(() => import('../AdminAssistantPanel').then((m) => ({ default: m.AdminAssistantPanel })), 'AdminAssistantPanel');

export interface AdminConfirmDialogState {
  isOpen: boolean;
  title: string;
  content: string;
  confirmLabel: string;
  onConfirm: () => void;
}

export interface AdminOverlayShellProps {
  gameState: GameState;
  activeCount: number;
  currentResponses: Record<string, UserResponse>;
  allResponses: Record<string, Record<string, UserResponse>>;
  adminUser?: AdminUser | null;
  activeAdminTab: any;
  onViewChange?: (view: 'landing' | 'audience' | 'admin' | 'projector') => void;
  showShortcutsModal: boolean;
  setShowShortcutsModal: (v: boolean) => void;
  shortcutHudToast: { text: string; key: string } | null;
  triggerHudToast: (key: string, text: string) => void;
  showResetCountdown: boolean;
  resetTimer: number;
  isResetReady: boolean;
  onCancelReset: () => void;
  onExecuteReset: () => void;
  showEmergencyPollModal: boolean;
  setShowEmergencyPollModal: (v: boolean) => void;
  relaunchDraft: any;
  onClearRelaunchDraft: () => void;
  onOpenPollHistoryTab: () => void;
  showAudioSettingsModal: boolean;
  setShowAudioSettingsModal: (v: boolean) => void;
  showAnnouncerModal: boolean;
  setShowAnnouncerModal: (v: boolean) => void;
  showLightShowModal: boolean;
  setShowLightShowModal: (v: boolean) => void;
  showSurveyModal: boolean;
  setShowSurveyModal: (v: boolean) => void;
  showEventScheduleModal: boolean;
  setShowEventScheduleModal: (v: boolean) => void;
  showContestantsModal: boolean;
  setShowContestantsModal: (v: boolean) => void;
  showMatchBreakModal: boolean;
  setShowMatchBreakModal: (v: boolean) => void;
  openConfirm: (title: string, content: string, onConfirm: () => void, confirmLabel?: string) => void;
  showMcCoPilotModal: boolean;
  setShowMcCoPilotModal: (v: boolean) => void;
  pacingToasts: PacingToastItem[];
  onDismissPacingToast: (id: string) => void;
  onLockVoting: () => void;
  snapshotFlash: boolean;
  confirmDialog: AdminConfirmDialogState;
  closeConfirm: () => void;
  projectorCaptureRef: React.RefObject<HTMLDivElement | null>;
  shouldMountVirtualStage: boolean;
  contextMenuState: { isOpen: boolean; x: number; y: number };
  contextMenuPosition: { x: number; y: number };
  onCloseContextMenu: () => void;
  onStartQuestion: () => void;
  onRevealResults: () => void;
  onReturnToStandby: () => void;
  onNavigateNext: () => void;
  onNavigatePrev: () => void;
  onContextToggleLiveQr: () => void;
  onContextOpenAnnouncer: () => void;
  onContextOpenEmergencyPoll: () => void;
  onOpenShortcutsModal: () => void;
  onContextSnapSnapshot: () => void;
  onContextSwitchTab: (tab: any) => void;
  onContextCopyQuestionText: () => void;
  onCopyAudienceLink: () => void;
  onContextForceResync: () => void;
  onContextExportCsv: () => void;
  onPlaySoundEffect: (fx: any) => void;
  toastMessage: { message: string; intent: 'success' | 'warning' | 'error' } | null;
  setToastMessage: React.Dispatch<React.SetStateAction<{ message: string; intent: 'success' | 'warning' | 'error' } | null>>;
  isAiTranslateModalOpen: boolean;
  setIsAiTranslateModalOpen: (v: boolean) => void;
  isApprovalModalOpen: boolean;
  setIsApprovalModalOpen: (v: boolean) => void;
}

export const AdminOverlayShell: React.FC<AdminOverlayShellProps> = React.memo(({
  gameState,
  activeCount,
  currentResponses,
  allResponses,
  adminUser,
  activeAdminTab,
  onViewChange,
  showShortcutsModal,
  setShowShortcutsModal,
  shortcutHudToast,
  triggerHudToast,
  showResetCountdown,
  resetTimer,
  isResetReady,
  onCancelReset,
  onExecuteReset,
  showEmergencyPollModal,
  setShowEmergencyPollModal,
  relaunchDraft,
  onClearRelaunchDraft,
  onOpenPollHistoryTab,
  showAudioSettingsModal,
  setShowAudioSettingsModal,
  showAnnouncerModal,
  setShowAnnouncerModal,
  showLightShowModal,
  setShowLightShowModal,
  showSurveyModal,
  setShowSurveyModal,
  showEventScheduleModal,
  setShowEventScheduleModal,
  showContestantsModal,
  setShowContestantsModal,
  showMatchBreakModal,
  setShowMatchBreakModal,
  openConfirm,
  showMcCoPilotModal,
  setShowMcCoPilotModal,
  pacingToasts,
  onDismissPacingToast,
  onLockVoting,
  snapshotFlash,
  confirmDialog,
  closeConfirm,
  projectorCaptureRef,
  shouldMountVirtualStage,
  contextMenuState,
  contextMenuPosition,
  onCloseContextMenu,
  onStartQuestion,
  onRevealResults,
  onReturnToStandby,
  onNavigateNext,
  onNavigatePrev,
  onContextToggleLiveQr,
  onContextOpenAnnouncer,
  onContextOpenEmergencyPoll,
  onOpenShortcutsModal,
  onContextSnapSnapshot,
  onContextSwitchTab,
  onContextCopyQuestionText,
  onCopyAudienceLink,
  onContextForceResync,
  onContextExportCsv,
  onPlaySoundEffect,
  toastMessage,
  setToastMessage,
  isAiTranslateModalOpen,
  setIsAiTranslateModalOpen,
  isApprovalModalOpen,
  setIsApprovalModalOpen,
}) => {
  return (
    <>
      {(showShortcutsModal || showAudioSettingsModal) && (
        <React.Suspense fallback={null}>
          <SystemPreferencesHubModal
            isOpen={showShortcutsModal || showAudioSettingsModal}
            initialTab={showShortcutsModal ? 'shortcuts' : 'audio'}
            includeShortcutsTab={true}
            forceLanguage="vi"
            onClose={() => {
              setShowShortcutsModal(false);
              setShowAudioSettingsModal(false);
            }}
            onTriggerHudToast={triggerHudToast}
          />
        </React.Suspense>
      )}

      {shortcutHudToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-2.5 bg-[#190839]/90 border border-purple-500/50 rounded-[3px] shadow-2xl backdrop-blur-[24px] saturate-150 animate-fadeIn text-white font-mono text-xs">
          <div className="w-7 h-7 rounded-[2px] fluent-box-nested text-purple-300 border border-purple-500/30 flex items-center justify-center font-bold">
            <Keyboard className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 text-[10px] fluent-box-nested border border-purple-500/40 rounded-[2px] text-purple-200 font-bold">
                {shortcutHudToast.key}
              </kbd>
              <span className="text-[10px] text-white/40 uppercase font-mono">Phím tắt thực thi</span>
            </div>
            <p className="text-xs font-semibold text-purple-100 mt-0.5 font-sans">
              {shortcutHudToast.text}
            </p>
          </div>
        </div>
      )}

      {/* Safe Reset Countdown Modal */}
      <ConfirmDialog
        isOpen={showResetCountdown}
        onClose={onCancelReset}
        onConfirm={onExecuteReset}
        tone="danger"
        hideCloseButton={true}
        language={gameState.language || 'vi'}
        icon={<AlertTriangle className="w-5 h-5" />}
        title={gameState.language === 'en' ? 'Confirm Full Match Reset' : 'Xác Nhận Reset Toàn Bộ Trận Đấu'}
        description={
          gameState.language === 'en'
            ? 'This permanently clears all audience responses, total scores, and round breakdowns, returning all screens to Standby.'
            : 'Hành động này sẽ xóa vĩnh viễn toàn bộ phản hồi, điểm tổng và điểm thành phần của tất cả khán giả. Màn chiếu và thiết bị sẽ quay về Màn hình chờ.'
        }
        cancelLabel={gameState.language === 'en' ? 'Cancel' : 'Hủy Bỏ'}
        confirmLabel={gameState.language === 'en' ? 'Confirm Reset' : 'Xác Nhận Xóa'}
        isConfirmDisabled={!isResetReady}
      >
        <div className="py-3 px-4 rounded-[2px] border border-rose-500/20 bg-rose-950/20 text-center">
          {resetTimer > 0 ? (
            <div className="space-y-1">
              <div className="text-3xl font-black text-rose-400 font-mono tabular-nums tracking-widest">
                {resetTimer}s
              </div>
              <div className="text-[11px] font-mono text-white/55 uppercase tracking-wider">
                {gameState.language === 'en' ? 'Safety countdown active...' : 'Đang đếm ngược xác thực an toàn...'}
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="text-2xl font-black text-emerald-400 font-mono tracking-widest">
                READY
              </div>
              <div className="text-[11px] font-mono text-emerald-300/85 uppercase tracking-wider font-semibold">
                {gameState.language === 'en' ? 'Safety lock unlocked' : 'Đã mở khóa xác nhận xóa'}
              </div>
            </div>
          )}
        </div>
      </ConfirmDialog>

      {showEmergencyPollModal && (
        <React.Suspense fallback={null}>
          <EmergencyPollControl
            gameState={gameState}
            allResponses={allResponses}
            activeAudienceCount={activeCount}
            isOpen={showEmergencyPollModal}
            onClose={() => setShowEmergencyPollModal(false)}
            onOpenHistoryTab={onOpenPollHistoryTab}
            initialDraft={relaunchDraft}
            onClearInitialDraft={onClearRelaunchDraft}
          />
        </React.Suspense>
      )}


      {showAnnouncerModal && (
        <React.Suspense fallback={null}>
          <AnnouncerControlModal
            isOpen={showAnnouncerModal}
            onClose={() => setShowAnnouncerModal(false)}
            gameState={gameState}
          />
        </React.Suspense>
      )}

      {showLightShowModal && (
        <React.Suspense fallback={null}>
          <LightShowControlModal
            isOpen={showLightShowModal}
            onClose={() => setShowLightShowModal(false)}
            gameState={gameState}
          />
        </React.Suspense>
      )}

      {showSurveyModal && (
        <React.Suspense fallback={null}>
          <AdminSurveyControlModal
            isOpen={showSurveyModal}
            onClose={() => setShowSurveyModal(false)}
            gameState={gameState}
            activeAudienceCount={activeCount}
          />
        </React.Suspense>
      )}

      {showEventScheduleModal && (
        <React.Suspense fallback={null}>
          <AdminEventScheduleModal
            isOpen={showEventScheduleModal}
            onClose={() => setShowEventScheduleModal(false)}
            gameState={gameState}
            activeAudienceCount={activeCount}
            triggerToast={(msg) => triggerHudToast('EVENT', msg)}
          />
        </React.Suspense>
      )}

      {showContestantsModal && (
        <React.Suspense fallback={null}>
          <AdminContestantsModal
            isOpen={showContestantsModal}
            onClose={() => setShowContestantsModal(false)}
            gameState={gameState}
            triggerToast={(msg) => triggerHudToast('CONTESTANT', msg)}
          />
        </React.Suspense>
      )}

      {showMatchBreakModal && (
        <React.Suspense fallback={null}>
          <MatchBreakModal
            isOpen={showMatchBreakModal}
            onClose={() => setShowMatchBreakModal(false)}
            gameState={gameState}
            activeCount={activeCount}
            triggerHudToast={(title, msg) => triggerHudToast(title, msg)}
            openConfirm={openConfirm}
          />
        </React.Suspense>
      )}

      {showMcCoPilotModal && (
        <React.Suspense fallback={null}>
          <AiMcCoPilotModal
            isOpen={showMcCoPilotModal}
            onClose={() => setShowMcCoPilotModal(false)}
            gameState={gameState}
            responses={currentResponses || allResponses[gameState.question_id] || {}}
          />
        </React.Suspense>
      )}

      <React.Suspense fallback={null}>
        <AdminAssistantPanel
          gameState={gameState}
          responses={currentResponses || allResponses[gameState.question_id] || {}}
          activeCount={activeCount}
          onStartQuestion={onStartQuestion}
          onLockVoting={onLockVoting}
          onRevealResults={onRevealResults}
          onReturnToStandby={onReturnToStandby}
          onNavigateNext={onNavigateNext}
          onNavigatePrev={onNavigatePrev}
          triggerHudToast={triggerHudToast}
        />
      </React.Suspense>

      <HostPacingToaster
        toasts={pacingToasts}
        onDismiss={onDismissPacingToast}
        onQuickLock={onLockVoting}
        isGameActive={gameState.status === 'ACTIVE'}
      />

      <AudienceActivityFeed gameState={gameState} allResponses={allResponses} />

      {snapshotFlash && (
        <div className="fixed inset-0 z-[9999] bg-white/70 pointer-events-none transition-opacity duration-300 animate-fadeOut" />
      )}

      {/* Global Confirm Dialog */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        onClose={closeConfirm}
        onConfirm={() => {
          confirmDialog.onConfirm();
          closeConfirm();
        }}
        tone="danger"
        language={gameState.language || 'vi'}
        title={confirmDialog.title}
        description={confirmDialog.content}
        confirmLabel={confirmDialog.confirmLabel}
      />

      <div
        ref={projectorCaptureRef}
        id="projector-virtual-capture-stage"
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-99999px',
          top: '0',
          width: '1280px',
          minHeight: '720px',
          height: 'auto',
          zIndex: -9999,
          pointerEvents: 'none',
          opacity: 1,
          transform: 'translateZ(0)',
          contain: 'paint layout',
        }}
      >
        {shouldMountVirtualStage && (
          <React.Suspense fallback={null}>
            <ProjectorView
              gameState={gameState}
              responses={currentResponses}
              allResponses={allResponses}
              activeCount={activeCount}
              isVirtual={true}
            />
          </React.Suspense>
        )}
      </div>

      <AdminContextMenu
        isOpen={contextMenuState.isOpen}
        position={contextMenuPosition}
        onClose={onCloseContextMenu}
        gameState={gameState}
        activeAdminTab={activeAdminTab}
        onStartQuestion={onStartQuestion}
        onLockVoting={onLockVoting}
        onRevealResults={onRevealResults}
        onReturnToStandby={onReturnToStandby}
        onNavigateNext={onNavigateNext}
        onNavigatePrev={onNavigatePrev}
        onToggleLiveQr={onContextToggleLiveQr}
        onOpenAnnouncer={onContextOpenAnnouncer}
        onOpenEmergencyPoll={onContextOpenEmergencyPoll}
        onOpenShortcuts={onOpenShortcutsModal}
        onSnapSnapshot={onContextSnapSnapshot}
        onSwitchTab={onContextSwitchTab}
        onViewChange={onViewChange}
        onCopyQuestionText={onContextCopyQuestionText}
        onCopyAudienceLink={onCopyAudienceLink}
        onForceResync={onContextForceResync}
        onExportCsv={onContextExportCsv}
        onPlaySoundEffect={onPlaySoundEffect}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-6 right-6 z-[350] px-4 py-3 rounded-[3px] shadow-2xl flex items-center gap-2.5 animate-fadeIn text-sm border backdrop-blur-[24px] saturate-150 ${
            toastMessage.intent === 'error'
              ? 'bg-rose-950/95 border-rose-500/60 text-rose-100'
              : toastMessage.intent === 'warning'
              ? 'bg-amber-950/95 border-amber-500/60 text-amber-100'
              : 'bg-emerald-950/95 border-emerald-500/50 text-emerald-100'
          }`}
        >
          {toastMessage.intent === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : toastMessage.intent === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="font-medium">{toastMessage.message}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Đóng thông báo"
            className="ml-1 p-0.5 rounded hover:bg-white/10 text-white/60 hover:text-white transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {isAiTranslateModalOpen && (
        <React.Suspense fallback={null}>
          <AiTranslationModal
            isOpen={isAiTranslateModalOpen}
            onClose={() => setIsAiTranslateModalOpen(false)}
            gameState={gameState}
          />
        </React.Suspense>
      )}

      {isApprovalModalOpen && (
        <React.Suspense fallback={null}>
          <AdminApprovalModal
            isOpen={isApprovalModalOpen}
            onClose={() => setIsApprovalModalOpen(false)}
            currentUser={adminUser}
          />
        </React.Suspense>
      )}
    </>
  );
});
