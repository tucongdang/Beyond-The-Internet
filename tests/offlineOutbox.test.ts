import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  chunkItems,
  computeBulkJitterMs,
  computeRetryDelayWithJitter,
  selectReadyPendingItems,
} from '../src/utils/offlineOutbox.ts';
import {
  markFailedSyncItems,
  removeSyncedItemsFromQueue,
  resolveAutoQueueDecision,
  upsertPendingSyncItem,
  type PendingSyncItem,
} from '../src/utils/offlineModeUtils.ts';

after(() => {
  setTimeout(() => process.exit(0), 50).unref();
});

describe('offlineOutbox utilities and auto-resync queueing', () => {
  it('computes exponential backoff with jitter bounded by maxMs', () => {
    const low0 = computeRetryDelayWithJitter(0, 1200, 45000, () => 0);
    const high0 = computeRetryDelayWithJitter(0, 1200, 45000, () => 1);
    assert.equal(low0, 1200);
    assert.ok(high0 > low0 && high0 <= 45000);

    const attempt2 = computeRetryDelayWithJitter(2, 1200, 45000, () => 0.5);
    const attempt5 = computeRetryDelayWithJitter(5, 1200, 45000, () => 0.5);
    assert.ok(attempt5 > attempt2);

    const capped = computeRetryDelayWithJitter(20, 1200, 10000, () => 1);
    assert.equal(capped, 10000);
  });

  it('splits items into bounded chunks for Firestore batching', () => {
    assert.deepEqual(chunkItems([], 25), []);
    assert.deepEqual(chunkItems([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
    assert.deepEqual(chunkItems(['a', 'b'], 0), [['a'], ['b']]);
  });

  it('filters ready pending items by nextRetryAt unless forced', () => {
    const now = 10_000;
    const queue: PendingSyncItem[] = [
      {
        id: 'due_none',
        dedupeKey: 'response:Q1:u1',
        type: 'response',
        questionId: 'Q1',
        uid: 'u1',
        payload: {},
        savedAt: 1000,
        attempts: 0,
      },
      {
        id: 'due_past',
        dedupeKey: 'response:Q2:u1',
        type: 'response',
        questionId: 'Q2',
        uid: 'u1',
        payload: {},
        savedAt: 2000,
        attempts: 1,
        nextRetryAt: 9_500,
      },
      {
        id: 'future_wait',
        dedupeKey: 'response:Q3:u1',
        type: 'response',
        questionId: 'Q3',
        uid: 'u1',
        payload: {},
        savedAt: 3000,
        attempts: 2,
        nextRetryAt: 15_000,
      },
    ];

    const ready = selectReadyPendingItems(queue, now, false);
    assert.deepEqual(
      ready.map((i) => i.id),
      ['due_none', 'due_past']
    );

    const forced = selectReadyPendingItems(queue, now, true);
    assert.equal(forced.length, 3);
  });

  it('computes randomized bulk reconnect jitter within [minMs, maxMs]', () => {
    assert.equal(computeBulkJitterMs(150, 1400, () => 0), 150);
    assert.equal(computeBulkJitterMs(150, 1400, () => 1), 1400);
    assert.equal(computeBulkJitterMs(150, 1400, () => 0.5), 775);
    assert.equal(computeBulkJitterMs(500, 200, () => 0.5), 500);
  });

  it('resolves auto-queue resilience decisions on network drop and transient failure', () => {
    assert.equal(
      resolveAutoQueueDecision({
        isOfflineModeEnabled: false,
        isNetworkConnected: true,
        isTransientFailure: false,
      }),
      'SYNC_ONLINE'
    );

    assert.equal(
      resolveAutoQueueDecision({
        isOfflineModeEnabled: false,
        isNetworkConnected: true,
        isTransientFailure: true,
      }),
      'QUEUE_LOCALLY'
    );

    assert.equal(
      resolveAutoQueueDecision({
        isOfflineModeEnabled: false,
        isNetworkConnected: false,
      }),
      'QUEUE_LOCALLY'
    );

    assert.equal(
      resolveAutoQueueDecision({
        isOfflineModeEnabled: true,
        isNetworkConnected: false,
      }),
      'QUEUE_LOCALLY'
    );
  });

  it('deduplicates monotonically, marks failures with backoff, and removes synced items', () => {
    let queue: PendingSyncItem[] = [];
    queue = upsertPendingSyncItem(queue, {
      id: 'item_1',
      type: 'response',
      questionId: 'KD_01',
      uid: 'u1',
      payload: { choice: 'A' },
      savedAt: 2000,
    });
    // Older update for same question+user is ignored
    queue = upsertPendingSyncItem(queue, {
      id: 'item_old',
      type: 'response',
      questionId: 'KD_01',
      uid: 'u1',
      payload: { choice: 'B' },
      savedAt: 1500,
    });
    assert.equal(queue.length, 1);
    assert.equal(queue[0].payload.choice, 'A');

    // Newer update replaces previous one
    queue = upsertPendingSyncItem(queue, {
      id: 'item_2',
      type: 'response',
      questionId: 'KD_01',
      uid: 'u1',
      payload: { choice: 'C' },
      savedAt: 3000,
    });
    assert.equal(queue.length, 1);
    assert.equal(queue[0].id, 'item_2');

    const failed = markFailedSyncItems(queue, { item_2: 'network timeout' }, 5000);
    assert.equal(failed[0].attempts, 1);
    assert.equal(failed[0].lastError, 'network timeout');
    assert.ok((failed[0].nextRetryAt || 0) > 5000);

    const cleared = removeSyncedItemsFromQueue(failed, ['item_2']);
    assert.equal(cleared.length, 0);
  });
});
