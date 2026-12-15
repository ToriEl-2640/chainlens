import { useCallback, useEffect, useState } from 'react';
import { z } from 'zod';

const metaSchema = z.object({
  source: z.literal('coingecko'),
  mode: z.enum(['keyless', 'demo', 'pro']),
  retrievedAt: z.string(),
  stale: z.boolean(),
  staleReason: z.string().nullable(),
});
export type ApiMeta = z.infer<typeof metaSchema>;

const nn = z.number().nullable();

export const marketSchema = z.object({
  networkId: z.string(),
  name: z.string(),
  symbol: z.string(),
  priceUsd: nn,
  marketCapUsd: nn,
  volume24hUsd: nn,
  change24hPct: nn,
  lastUpdated: z.string().nullable(),
});
export type MarketSnapshot = z.infer<typeof marketSchema>;

export const historySchema = z.object({
  days: z.number(),
  points: z.array(z.object({ t: z.number(), priceUsd: nn, marketCapUsd: nn, volumeUsd: nn })),
});
export type MarketHistory = z.infer<typeof historySchema>;

export const poolsSchema = z.array(
  z.object({
    address: z.string(),
    name: z.string(),
    dex: z.string().nullable(),
    liquidityUsd: nn,
    volume24hUsd: nn,
    buys24h: nn,
    sells24h: nn,
    priceChange24hPct: nn,
    createdAt: z.string().nullable(),
  }),
);
export type PoolActivity = z.infer<typeof poolsSchema>[number];

export const ohlcvSchema = z.object({
  timeframe: z.string(),
  candles: z.array(z.object({ t: z.number(), open: z.number(), high: z.number(), low: z.number(), close: z.number(), volumeUsd: z.number() })),
});
export type OhlcvSeries = z.infer<typeof ohlcvSchema>;

const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string(), retryAfterSec: z.number().nullable().optional() }) });

export class ApiError extends Error {
  constructor(public code: string, message: string, public retryAfterSec: number | null = null) {
    super(message);
  }
}

export async function fetchApi<T>(path: string, schema: z.ZodType<T, z.ZodTypeDef, unknown>, signal?: AbortSignal): Promise<{ data: T; meta: ApiMeta }> {
  let res: Response;
  try {
    res = await fetch(path, { signal });
  } catch {
    throw new ApiError('network', 'The ChainLens server could not be reached.');
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const e = errorSchema.safeParse(body);
    if (e.success) throw new ApiError(e.data.error.code, e.data.error.message, e.data.error.retryAfterSec ?? null);
    throw new ApiError('unknown', 'Something went wrong.');
  }
  const envelope = z.object({ data: z.unknown(), meta: metaSchema }).safeParse(body);
  const data = envelope.success ? schema.safeParse(envelope.data.data) : null;
  if (!envelope.success || !data?.success) throw new ApiError('invalid_response', 'The server returned data in an unexpected format.');
  return { data: data.data, meta: envelope.data.meta };
}

export type ApiState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: ApiError }
  | { status: 'ready'; data: T; meta: ApiMeta };

/** Loads `path` (null disables). Re-runs when the path changes. */
export function useApi<T>(path: string | null, schema: z.ZodType<T, z.ZodTypeDef, unknown>): ApiState<T> & { reload: () => void } {
  const [state, setState] = useState<ApiState<T>>({ status: 'loading' });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    setState({ status: 'loading' });
    fetchApi(path, schema, controller.signal)
      .then((r) => setState({ status: 'ready', ...r }))
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: 'error', error: e instanceof ApiError ? e : new ApiError('unknown', 'Something went wrong.') });
      });
    return () => controller.abort();
    // schema objects are module constants
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}
