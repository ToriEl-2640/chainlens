import type { z } from 'zod';
import type { marketChartSchema, marketsSchema, ohlcvSchema, poolsSchema, tokenSchema } from './schemas';

/** Converts API number-or-string values to a finite number, or null. Never returns 0 for missing data. */
export function toNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export interface MarketSnapshot {
  networkId: string;
  name: string;
  symbol: string;
  priceUsd: number | null;
  marketCapUsd: number | null;
  volume24hUsd: number | null;
  change24hPct: number | null;
  lastUpdated: string | null;
}

export function normaliseMarket(networkId: string, raw: z.infer<typeof marketsSchema>): MarketSnapshot | null {
  const c = raw[0];
  if (!c) return null;
  return {
    networkId,
    name: c.name,
    symbol: c.symbol.toUpperCase(),
    priceUsd: c.current_price,
    marketCapUsd: c.market_cap,
    volume24hUsd: c.total_volume,
    change24hPct: c.price_change_percentage_24h ?? null,
    lastUpdated: c.last_updated ?? null,
  };
}

export interface MarketPoint {
  t: number;
  priceUsd: number | null;
  marketCapUsd: number | null;
  volumeUsd: number | null;
}

export function normaliseHistory(raw: z.infer<typeof marketChartSchema>): MarketPoint[] {
  const byT = new Map<number, MarketPoint>();
  const point = (t: number) => {
    let p = byT.get(t);
    if (!p) byT.set(t, (p = { t, priceUsd: null, marketCapUsd: null, volumeUsd: null }));
    return p;
  };
  for (const [t, v] of raw.prices) point(t).priceUsd = v;
  for (const [t, v] of raw.market_caps) point(t).marketCapUsd = v;
  for (const [t, v] of raw.total_volumes) point(t).volumeUsd = v;
  return [...byT.values()].sort((a, b) => a.t - b.t);
}

export interface PoolActivity {
  address: string;
  name: string;
  dex: string | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  buys24h: number | null;
  sells24h: number | null;
  priceChange24hPct: number | null;
  createdAt: string | null;
}

export function normalisePools(raw: z.infer<typeof poolsSchema>): PoolActivity[] {
  return raw.data.map((p) => {
    const a = p.attributes;
    return {
      address: a.address,
      name: a.name,
      dex: p.relationships?.dex?.data?.id ?? null,
      liquidityUsd: toNumber(a.reserve_in_usd),
      volume24hUsd: toNumber(a.volume_usd?.h24),
      buys24h: a.transactions?.h24?.buys ?? null,
      sells24h: a.transactions?.h24?.sells ?? null,
      priceChange24hPct: toNumber(a.price_change_percentage?.h24),
      createdAt: a.pool_created_at ?? null,
    };
  });
}

export interface Candle {
  /** Unix seconds. */
  t: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volumeUsd: number;
}

export function normaliseOhlcv(raw: z.infer<typeof ohlcvSchema>): Candle[] {
  return raw.data.attributes.ohlcv_list
    .map(([t, open, high, low, close, volumeUsd]) => ({ t, open, high, low, close, volumeUsd }))
    .sort((a, b) => a.t - b.t);
}

export interface TokenData {
  address: string;
  name: string;
  symbol: string;
  priceUsd: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
}

export function normaliseToken(raw: z.infer<typeof tokenSchema>): TokenData {
  const a = raw.data.attributes;
  return {
    address: a.address,
    name: a.name,
    symbol: a.symbol,
    priceUsd: toNumber(a.price_usd),
    fdvUsd: toNumber(a.fdv_usd),
    marketCapUsd: toNumber(a.market_cap_usd),
    liquidityUsd: toNumber(a.total_reserve_in_usd),
    volume24hUsd: toNumber(a.volume_usd?.h24),
  };
}
