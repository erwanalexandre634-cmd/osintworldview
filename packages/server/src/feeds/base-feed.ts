import { upsertFeedStatus } from '../db/queries.js';
import { broadcast } from '../ws/broadcast.js';
import type { FeedStatus } from '../types/index.js';

export abstract class BaseFeed {
  name: string;
  feedId: string;
  pollInterval: number;
  enabled: boolean = true;
  status: FeedStatus['status'] = 'offline';
  itemCount: number = 0;
  lastUpdate: number = 0;

  private timer: ReturnType<typeof setInterval> | null = null;
  private backoffMs: number = 1000;
  private maxBackoff: number = 60000;
  private consecutiveErrors: number = 0;

  // Simple in-memory cache
  protected cache = new Map<string, { data: unknown; expires: number }>();
  protected cacheTTL: number = 60000; // 1 minute default

  constructor(feedId: string, name: string, pollInterval: number) {
    this.feedId = feedId;
    this.name = name;
    this.pollInterval = pollInterval;
  }

  abstract fetch(): Promise<void>;

  async start(): Promise<void> {
    this.enabled = true;
    this.updateStatus('active');
    try {
      await this.fetch();
      this.consecutiveErrors = 0;
      this.backoffMs = 1000;
    } catch (err) {
      console.error(`[${this.name}] Initial fetch failed:`, err);
      this.handleError();
    }
    this.scheduleNext();
  }

  stop(): void {
    this.enabled = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.updateStatus('offline');
  }

  private scheduleNext(): void {
    if (!this.enabled) return;
    const interval = this.consecutiveErrors > 0
      ? Math.min(this.backoffMs * Math.pow(2, this.consecutiveErrors - 1), this.maxBackoff)
      : this.pollInterval;

    this.timer = setTimeout(async () => {
      try {
        await this.fetch();
        this.consecutiveErrors = 0;
        this.backoffMs = 1000;
        this.updateStatus('active');
      } catch (err) {
        console.error(`[${this.name}] Fetch error:`, err);
        this.handleError();
      }
      this.scheduleNext();
    }, interval);
  }

  private handleError(): void {
    this.consecutiveErrors++;
    if (this.consecutiveErrors >= 3) {
      this.updateStatus('degraded');
    }
    if (this.consecutiveErrors >= 6) {
      this.updateStatus('demo');
    }
  }

  protected updateStatus(status: FeedStatus['status']): void {
    this.status = status;
    const feedStatus: FeedStatus = {
      feedId: this.feedId,
      name: this.name,
      status,
      lastUpdate: this.lastUpdate,
      itemCount: this.itemCount,
      rateLimit: { remaining: 0, resetAt: 0 },
    };
    try {
      upsertFeedStatus(feedStatus);
      broadcast({ type: 'feed_status', payload: feedStatus, timestamp: Date.now() });
    } catch {
      // DB or WS might not be ready yet
    }
  }

  protected getCached<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (entry && entry.expires > Date.now()) {
      return entry.data as T;
    }
    this.cache.delete(key);
    return null;
  }

  protected setCache(key: string, data: unknown, ttl?: number): void {
    this.cache.set(key, { data, expires: Date.now() + (ttl || this.cacheTTL) });
  }
}
