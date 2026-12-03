import { SW_BG_SYNC_DB_NAME, SW_BG_SYNC_STORE_NAME } from './swCachePolicy';
import type { PendingSyncItem } from './offlineModeUtils';

export interface OutboxSyncRecord {
  id: string;
  dedupeKey: string;
  kind: 'client-progress' | 'http-request';
  payload: any;
  enqueuedAt: number;
  attempts: number;
  nextRetryAt?: number;
  lastError?: string;
}

const DB_VERSION = 1;
const MAX_OUTBOX_RECORDS = 300;

/**
 * Computes exponential backoff with randomized jitter to prevent thundering herd
 * when 500+ audience devices reconnect simultaneously.
 */
export function computeRetryDelayWithJitter(
  attempts: number,
  baseMs: number = 1200,
  maxMs: number = 45000,
  randomFn: () => number = Math.random
): number {
  const safeAttempts = Math.max(0, Math.min(8, Math.floor(attempts || 0)));
  const exp = Math.min(maxMs, baseMs * Math.pow(1.8, safeAttempts));
  const jitter = Math.floor(exp * (0.25 + randomFn() * 0.45));
  return Math.min(maxMs, Math.round(exp * 0.75 + jitter));
}

/**
 * Splits items into bounded chunks for Firestore writeBatch operations.
 */
export function chunkItems<T>(items: T[], chunkSize: number = 25): T[][] {
  if (!Array.isArray(items) || items.length === 0) return [];
  const safeSize = Math.max(1, Math.floor(chunkSize));
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    chunks.push(items.slice(i, i + safeSize));
  }
  return chunks;
}

/**
 * Filters pending items eligible for replay right now based on `nextRetryAt`.
 */
export function selectReadyPendingItems(
  queue: PendingSyncItem[],
  now: number = Date.now(),
  force: boolean = false
): PendingSyncItem[] {
  if (!Array.isArray(queue) || queue.length === 0) return [];
  if (force) return [...queue];
  return queue.filter((item) => !item.nextRetryAt || item.nextRetryAt <= now);
}

/**
 * Generates a randomized reconnect/flush jitter delay (ms) to stagger bulk client replays.
 */
export function computeBulkJitterMs(
  minMs: number = 150,
  maxMs: number = 1400,
  randomFn: () => number = Math.random
): number {
  const safeMin = Math.max(0, minMs);
  const safeMax = Math.max(safeMin, maxMs);
  return Math.round(safeMin + randomFn() * (safeMax - safeMin));
}

function openOutboxDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(SW_BG_SYNC_DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SW_BG_SYNC_STORE_NAME)) {
          const store = db.createObjectStore(SW_BG_SYNC_STORE_NAME, { keyPath: 'id' });
          store.createIndex('dedupeKey', 'dedupeKey', { unique: false });
          store.createIndex('enqueuedAt', 'enqueuedAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function upsertOutboxRecordInIndexedDb(item: {
  id: string;
  dedupeKey: string;
  payload: any;
  savedAt?: number;
  attempts?: number;
  nextRetryAt?: number;
  lastError?: string;
}): Promise<boolean> {
  const db = await openOutboxDb();
  if (!db) return false;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(SW_BG_SYNC_STORE_NAME, 'readwrite');
      const store = tx.objectStore(SW_BG_SYNC_STORE_NAME);
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const existing = Array.isArray(getAllReq.result) ? (getAllReq.result as OutboxSyncRecord[]) : [];
        const duplicateIds = new Set<string>();
        let latestExistingTs = 0;

        for (const row of existing) {
          if (row.id === item.id || (item.dedupeKey && row.dedupeKey === item.dedupeKey)) {
            latestExistingTs = Math.max(latestExistingTs, row.enqueuedAt || 0);
            duplicateIds.add(row.id);
          }
        }

        const incomingTs = typeof item.savedAt === 'number' ? item.savedAt : Date.now();
        // Enforce monotonic newest-wins when duplicate key exists
        if (duplicateIds.size > 0 && incomingTs < latestExistingTs) {
          return;
        }

        duplicateIds.forEach((dupId) => store.delete(dupId));

        const record: OutboxSyncRecord = {
          id: item.id,
          dedupeKey: item.dedupeKey,
          kind: 'client-progress',
          payload: item.payload,
          enqueuedAt: incomingTs,
          attempts: item.attempts ?? 0,
          nextRetryAt: item.nextRetryAt,
          lastError: item.lastError,
        };
        store.put(record);

        const kept = existing.filter((row) => !duplicateIds.has(row.id));
        kept.push(record);
        if (kept.length > MAX_OUTBOX_RECORDS) {
          kept.sort((a, b) => (a.enqueuedAt || 0) - (b.enqueuedAt || 0));
          const excess = kept.slice(0, kept.length - MAX_OUTBOX_RECORDS);
          for (const old of excess) {
            store.delete(old.id);
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    return true;
  } catch {
    return false;
  } finally {
    try {
      db.close();
    } catch {}
  }
}

export async function removeOutboxRecordsFromIndexedDb(keysOrIds: string[]): Promise<void> {
  if (!Array.isArray(keysOrIds) || keysOrIds.length === 0) return;
  const db = await openOutboxDb();
  if (!db) return;
  const targetSet = new Set(keysOrIds);
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(SW_BG_SYNC_STORE_NAME, 'readwrite');
      const store = tx.objectStore(SW_BG_SYNC_STORE_NAME);
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const rows = Array.isArray(getAllReq.result) ? (getAllReq.result as OutboxSyncRecord[]) : [];
        for (const row of rows) {
          if (targetSet.has(row.id) || (row.dedupeKey && targetSet.has(row.dedupeKey))) {
            store.delete(row.id);
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IDB cleanup error
  } finally {
    try {
      db.close();
    } catch {}
  }
}

export async function readAllClientProgressFromIndexedDb(): Promise<OutboxSyncRecord[]> {
  const db = await openOutboxDb();
  if (!db) return [];
  try {
    return await new Promise<OutboxSyncRecord[]>((resolve) => {
      const tx = db.transaction(SW_BG_SYNC_STORE_NAME, 'readonly');
      const store = tx.objectStore(SW_BG_SYNC_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? (req.result as OutboxSyncRecord[]) : [];
        resolve(rows.filter((r) => r.kind === 'client-progress'));
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  } finally {
    try {
      db.close();
    } catch {}
  }
}
