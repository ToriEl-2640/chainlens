import type { ZodType, ZodTypeDef } from 'zod';
import type { AppConfig } from '../config';
import { UpstreamError } from './errors';

export type FetchLike = typeof fetch;
export type Kind = 'market' | 'onchain';

export interface Fetched<T> {
  data: T;
  retrievedAt: string;
  /** True when a cached copy was served because the live call failed. */
  stale: boolean;
  staleReason?: string;
}

interface CacheEntry {
  data: unknown;
  at: number;
}

export interface ClientDeps {
  fetchImpl?: FetchLike;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  /** Longest a request will queue for the rate limiter before giving up. */
  maxQueueMs?: number;
}

export class CoinGeckoClient {
  private cache = new Map<string, CacheEntry>();
  private inflight = new Map<string, Promise<unknown>>();
  private nextSlot: Record<Kind, number> = { market: 0, onchain: 0 };
  private cooldownUntil: Record<Kind, number> = { market: 0, onchain: 0 };
  private fetchImpl: FetchLike;
  private now: () => number;
  private sleep: (ms: number) => Promise<void>;
  private maxQueueMs: number;

  constructor(
    private config: AppConfig,
    deps: ClientDeps = {},
  ) {
    this.fetchImpl = deps.fetchImpl ?? fetch;
    this.now = deps.now ?? Date.now;
    this.sleep = deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.maxQueueMs = deps.maxQueueMs ?? 30_000;
  }

  /**
   * GET with validation, caching, per-host throttling and stale-on-error.
   * `url` is the full upstream URL (no secrets in it: the key travels in a header).
   */
  async get<T>(kind: Kind, url: string, schema: ZodType<T, ZodTypeDef, unknown>, ttlMs: number): Promise<Fetched<T>> {
    const ttl = ttlMs * this.config.ttlScale;
    const cached = this.cache.get(url);
    if (cached && this.now() - cached.at < ttl) {
      return { data: cached.data as T, retrievedAt: new Date(cached.at).toISOString(), stale: false };
    }
    let pending = this.inflight.get(url) as Promise<T> | undefined;
    if (!pending) {
      pending = this.fetchUpstream(kind, url, schema).finally(() => this.inflight.delete(url));
      this.inflight.set(url, pending);
    }
    try {
      const data = await pending;
      const entry = this.cache.get(url)!;
      return { data, retrievedAt: new Date(entry.at).toISOString(), stale: false };
    } catch (err) {
      if (cached && err instanceof UpstreamError) {
        return { data: cached.data as T, retrievedAt: new Date(cached.at).toISOString(), stale: true, staleReason: err.code };
      }
      throw err;
    }
  }

  private async fetchUpstream<T>(kind: Kind, url: string, schema: ZodType<T, ZodTypeDef, unknown>): Promise<T> {
    const t = this.now();
    if (this.cooldownUntil[kind] > t) {
      throw new UpstreamError('rate_limited', Math.ceil((this.cooldownUntil[kind] - t) / 1000));
    }
    // Reserve a slot so calls to the same host are spaced out.
    const slot = Math.max(t, this.nextSlot[kind]);
    if (slot - t > this.maxQueueMs) throw new UpstreamError('rate_limited', Math.ceil((slot - t) / 1000));
    this.nextSlot[kind] = slot + this.config.minIntervalMs;
    if (slot > t) await this.sleep(slot - t);

    const headers: Record<string, string> = { accept: 'application/json' };
    if (this.config.authHeader && this.config.apiKey) headers[this.config.authHeader] = this.config.apiKey;

    let res: Response;
    try {
      res = await this.fetchImpl(url, { headers, signal: AbortSignal.timeout(10_000) });
    } catch {
      throw new UpstreamError('unavailable');
    }
    if (res.status === 429) {
      const header = Number(res.headers.get('retry-after'));
      const secs = Number.isFinite(header) && header > 0 ? header : 60;
      this.cooldownUntil[kind] = this.now() + secs * 1000;
      throw new UpstreamError('rate_limited', secs);
    }
    if (res.status === 401 || res.status === 403) throw new UpstreamError('forbidden');
    if (res.status === 404) throw new UpstreamError('not_found');
    if (!res.ok) throw new UpstreamError('unavailable');

    let json: unknown;
    try {
      json = await res.json();
    } catch {
      throw new UpstreamError('invalid_response');
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) throw new UpstreamError('invalid_response');
    this.cache.set(url, { data: parsed.data, at: this.now() });
    return parsed.data;
  }
}
