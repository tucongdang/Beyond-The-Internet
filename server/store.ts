import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { StoredAdminUser, StoredAudienceUser } from './types';

/**
 * High-concurrency in-memory indexed store with coalesced atomic async disk persistence.
 * Eliminates blocking fs.readFileSync/writeFileSync calls on hot request paths and
 * prevents torn JSON writes when hundreds of users authenticate simultaneously.
 */
export class AsyncJsonUserStore<T> {
  private readonly filePath: string;
  private records: T[] = [];
  private loaded = false;
  private dirty = false;
  private flushTimer: NodeJS.Timeout | null = null;
  private flushInFlight: Promise<void> | null = null;
  private readonly indexes = new Map<string, Map<string, T>>();
  private readonly keyExtractors: Record<string, (item: T) => string | undefined>;
  private readonly persistToDisk: boolean;

  constructor(
    filePath: string,
    keyExtractors: Record<string, (item: T) => string | undefined>,
    options: { persistToDisk?: boolean } = {}
  ) {
    this.filePath = filePath;
    this.keyExtractors = keyExtractors;
    this.persistToDisk = options.persistToDisk !== false;
    for (const indexName of Object.keys(keyExtractors)) {
      this.indexes.set(indexName, new Map<string, T>());
    }
    this.ensureLoadedSyncOnce();
  }

  private ensureLoadedSyncOnce(): void {
    if (this.loaded) return;
    this.loaded = true;
    if (!this.persistToDisk) return;
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.records = parsed;
          this.rebuildIndexes();
        }
      }
    } catch (err) {
      console.error(`[Store] Failed loading ${this.filePath}:`, err);
    }
  }

  private rebuildIndexes(): void {
    for (const map of this.indexes.values()) {
      map.clear();
    }
    for (const item of this.records) {
      this.indexItem(item);
    }
  }

  private indexItem(item: T): void {
    for (const [indexName, extractor] of Object.entries(this.keyExtractors)) {
      const rawKey = extractor(item);
      if (rawKey) {
        this.indexes.get(indexName)?.set(rawKey, item);
      }
    }
  }

  public list(): T[] {
    return this.records;
  }

  public findByIndex(indexName: string, key: string): T | undefined {
    if (!key) return undefined;
    return this.indexes.get(indexName)?.get(key);
  }

  public upsert(item: T): void {
    const primaryKeyName = Object.keys(this.keyExtractors)[0];
    const primaryKey = primaryKeyName ? this.keyExtractors[primaryKeyName](item) : undefined;
    const existing = primaryKey ? this.findByIndex(primaryKeyName, primaryKey) : undefined;

    if (!existing) {
      this.records.push(item);
    }
    this.rebuildIndexes();
    this.scheduleFlush();
  }

  public deleteWhere(predicate: (item: T) => boolean): number {
    const initialLen = this.records.length;
    this.records = this.records.filter((item) => !predicate(item));
    const removed = initialLen - this.records.length;
    if (removed > 0) {
      this.rebuildIndexes();
      this.scheduleFlush();
    }
    return removed;
  }

  public markDirty(): void {
    this.rebuildIndexes();
    this.scheduleFlush();
  }

  private scheduleFlush(): void {
    if (!this.persistToDisk) return;
    this.dirty = true;
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      void this.flushNow();
    }, 50);
    this.flushTimer.unref?.();
  }

  public async flushNow(): Promise<void> {
    if (!this.persistToDisk) return;
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    if (this.flushInFlight) {
      await this.flushInFlight;
      if (this.dirty) {
        return this.flushNow();
      }
      return;
    }
    if (!this.dirty) return;

    const run = async () => {
      while (this.dirty) {
        this.dirty = false;
        const snapshot = JSON.stringify(this.records, null, 2);
        const dir = path.dirname(this.filePath);
        const tmpFile = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
        try {
          await fsp.mkdir(dir, { recursive: true });
          await fsp.writeFile(tmpFile, snapshot, 'utf-8');
          await fsp.rename(tmpFile, this.filePath);
        } catch (err) {
          console.error(`[Store] Atomic write failed for ${this.filePath}:`, err);
          try {
            await fsp.unlink(tmpFile);
          } catch {
            // Ignore cleanup failure
          }
        }
      }
    };

    this.flushInFlight = run().finally(() => {
      this.flushInFlight = null;
    });
    return this.flushInFlight;
  }
}

export interface ServerStores {
  adminUsers: AsyncJsonUserStore<StoredAdminUser>;
  audienceUsers: AsyncJsonUserStore<StoredAudienceUser>;
  flushAll: () => Promise<void>;
}

export function createServerStores(options: { dataDir?: string; persistToDisk?: boolean } = {}): ServerStores {
  const dataDir = options.dataDir || path.join(process.cwd(), '.data');
  const persistToDisk = options.persistToDisk !== false;

  const adminUsers = new AsyncJsonUserStore<StoredAdminUser>(
    path.join(dataDir, 'admin_users.json'),
    {
      id: (u) => u.id,
      username: (u) => u.username?.toLowerCase().trim(),
      email: (u) => u.email?.toLowerCase().trim(),
    },
    { persistToDisk }
  );

  const audienceUsers = new AsyncJsonUserStore<StoredAudienceUser>(
    path.join(dataDir, 'audience_users.json'),
    {
      uid: (u) => u.uid,
      mssv: (u) => u.mssv?.toLowerCase().trim(),
      username: (u) => u.username?.toLowerCase().trim(),
      email: (u) => u.email?.toLowerCase().trim(),
      anonymizedUid: (u) => u.anonymizedUid?.toLowerCase().trim(),
    },
    { persistToDisk }
  );

  return {
    adminUsers,
    audienceUsers,
    flushAll: async () => {
      await Promise.all([adminUsers.flushNow(), audienceUsers.flushNow()]);
    },
  };
}

/**
 * Short-lived TTL cache for idempotency keys (e.g., SW Background Sync response bursts)
 * and response coalescing (e.g., concurrent identical translation/explanation requests).
 */
export class BoundedTtlCache<V> {
  private readonly entries = new Map<string, { value: V; expiresAt: number }>();
  private readonly maxEntries: number;

  constructor(maxEntries = 2000) {
    this.maxEntries = maxEntries;
  }

  public get(key: string): V | undefined {
    const hit = this.entries.get(key);
    if (!hit) return undefined;
    if (hit.expiresAt < Date.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return hit.value;
  }

  public set(key: string, value: V, ttlMs: number): void {
    const now = Date.now();
    if (this.entries.size >= this.maxEntries) {
      for (const [k, entry] of this.entries.entries()) {
        if (entry.expiresAt < now || this.entries.size >= this.maxEntries) {
          this.entries.delete(k);
        }
        if (this.entries.size < this.maxEntries * 0.85) break;
      }
    }
    this.entries.set(key, { value, expiresAt: now + ttlMs });
  }
}

/**
 * Bounded concurrency semaphore to prevent Gemini API bursts during auditorium traffic spikes.
 */
export class AsyncSemaphore {
  private active = 0;
  private readonly queue: Array<() => void> = [];
  private readonly maxConcurrent: number;
  private readonly maxQueueSize: number;

  constructor(maxConcurrent = 12, maxQueueSize = 120) {
    this.maxConcurrent = maxConcurrent;
    this.maxQueueSize = maxQueueSize;
  }

  public async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.active >= this.maxConcurrent) {
      if (this.queue.length >= this.maxQueueSize) {
        const err: any = new Error('AI queue is temporarily at capacity');
        err.status = 429;
        throw err;
      }
      await new Promise<void>((resolve) => {
        this.queue.push(resolve);
      });
    }
    this.active++;
    try {
      return await task();
    } finally {
      this.active--;
      const next = this.queue.shift();
      if (next) next();
    }
  }
}
