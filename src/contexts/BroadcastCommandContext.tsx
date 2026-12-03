import React, { createContext, useContext, useMemo, useState, useEffect } from 'react';
import { GameState, UserResponse } from '../types';
import { syncService, FirestoreAdminSyncStatus } from '../services/syncService';

interface BroadcastCommandContextType {
  gameState: GameState;
  activeCount: number;
  currentResponses: Record<string, UserResponse>;
  allResponses: Record<string, Record<string, UserResponse>>;
  onStartQuestion: () => void;
  onLockVoting: () => void;
  onRevealResults: () => void;
  onReturnToStandby: () => void;
  onNavigateNextQuestion: () => void;
  onNavigatePrevQuestion: () => void;
  onCycleMasterState: () => void;
  onClearCurrentResponses: () => void;
  notify: (msg: string, intent?: 'success' | 'warning' | 'error') => void;
}

const DEFAULT_SYNC_STATUS: FirestoreAdminSyncStatus = {
  phase: 'IDLE',
  actionKey: null,
  actionLabel: null,
  pendingCount: 0,
  startedAt: null,
  lastSyncedAt: null,
  lastLatencyMs: null,
  errorMessage: null,
  isFirestoreConnected: false,
};

const BroadcastCommandContext = createContext<BroadcastCommandContextType | null>(null);
const BroadcastSyncStatusContext = createContext<FirestoreAdminSyncStatus>(DEFAULT_SYNC_STATUS);

interface BroadcastSyncStatusBridgeProps {
  children?: React.ReactNode;
  override?: FirestoreAdminSyncStatus;
}

const BroadcastSyncStatusBridge: React.FC<BroadcastSyncStatusBridgeProps> = React.memo(({ children, override }) => {
  const [syncStatus, setSyncStatus] = useState<FirestoreAdminSyncStatus>(() =>
    override ?? syncService.getAdminSyncStatus()
  );

  useEffect(() => {
    if (override) {
      setSyncStatus(override);
      return;
    }
    return syncService.subscribeToAdminSyncStatus((next) => {
      setSyncStatus(next);
    });
  }, [override]);

  const effectiveStatus = override ?? syncStatus;

  return (
    <BroadcastSyncStatusContext.Provider value={effectiveStatus}>
      {children}
    </BroadcastSyncStatusContext.Provider>
  );
});

BroadcastSyncStatusBridge.displayName = 'BroadcastSyncStatusBridge';

interface BroadcastCommandProviderProps {
  children?: React.ReactNode;
  gameState: GameState;
  activeCount: number;
  currentResponses: Record<string, UserResponse>;
  allResponses: Record<string, Record<string, UserResponse>>;
  notify: (msg: string, intent?: 'success' | 'warning' | 'error') => void;
  onStartQuestion: () => void;
  onLockVoting: () => void;
  onRevealResults: () => void;
  onReturnToStandby: () => void;
  onNavigateNextQuestion: () => void;
  onNavigatePrevQuestion: () => void;
  onCycleMasterState: () => void;
  onClearCurrentResponses: () => void;
  syncStatusOverride?: FirestoreAdminSyncStatus;
}

export const BroadcastCommandProvider: React.FC<BroadcastCommandProviderProps> = ({
  children,
  gameState,
  activeCount,
  currentResponses,
  allResponses,
  notify,
  onStartQuestion,
  onLockVoting,
  onRevealResults,
  onReturnToStandby,
  onNavigateNextQuestion,
  onNavigatePrevQuestion,
  onCycleMasterState,
  onClearCurrentResponses,
  syncStatusOverride,
}) => {
  const value = useMemo(() => ({
    gameState,
    activeCount,
    currentResponses,
    allResponses,
    onStartQuestion,
    onLockVoting,
    onRevealResults,
    onReturnToStandby,
    onNavigateNextQuestion,
    onNavigatePrevQuestion,
    onCycleMasterState,
    onClearCurrentResponses,
    notify,
  }), [
    gameState,
    activeCount,
    currentResponses,
    allResponses,
    onStartQuestion,
    onLockVoting,
    onRevealResults,
    onReturnToStandby,
    onNavigateNextQuestion,
    onNavigatePrevQuestion,
    onCycleMasterState,
    onClearCurrentResponses,
    notify,
  ]);

  return (
    <BroadcastCommandContext.Provider value={value}>
      <BroadcastSyncStatusBridge override={syncStatusOverride}>
        {children}
      </BroadcastSyncStatusBridge>
    </BroadcastCommandContext.Provider>
  );
};

export const useBroadcastCommand = (): BroadcastCommandContextType => {
  const context = useContext(BroadcastCommandContext);
  if (!context) {
    throw new Error('useBroadcastCommand must be used within a BroadcastCommandProvider');
  }
  return context;
};

export const useBroadcastSyncStatus = (): FirestoreAdminSyncStatus => {
  return useContext(BroadcastSyncStatusContext);
};
