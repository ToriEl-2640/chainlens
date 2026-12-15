import { Router } from 'express';
import type { AppConfig } from './config';
import type { CoinGeckoClient, Fetched } from './coingecko/client';
import { HTTP_STATUS, PUBLIC_MESSAGE, UpstreamError } from './coingecko/errors';
import {
  normaliseHistory,
  normaliseMarket,
  normaliseOhlcv,
  normalisePools,
  normaliseToken,
} from './coingecko/normalise';
import { marketChartSchema, marketsSchema, ohlcvSchema, poolsSchema, tokenSchema } from './coingecko/schemas';

/** Networks the integration supports. Anything else is rejected before reaching CoinGecko. */
const NETWORKS: Record<string, { coinId: string; onchainId: string }> = {
  solana: { coinId: 'solana', onchainId: 'solana' },
};
const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const DAYS = new Set(['7', '30', '90']);
const TIMEFRAMES = new Set(['day', 'hour']);

const TTL = { market: 60_000, history: 300_000, pools: 60_000, ohlcv: 300_000, token: 300_000 };

function envelope<T>(f: Fetched<T>, config: AppConfig) {
  return {
    data: f.data,
    meta: { source: 'coingecko', mode: config.mode, retrievedAt: f.retrievedAt, stale: f.stale, staleReason: f.staleReason ?? null },
  };
}

export function createApiRouter(config: AppConfig, client: CoinGeckoClient) {
  const r = Router();
  const q = (params: Record<string, string>) => new URLSearchParams(params).toString();

  r.param('network', (req, res, next, value) => {
    if (!Object.hasOwn(NETWORKS, value)) return void res.status(404).json({ error: { code: 'unsupported_network', message: 'Network not supported.' } });
    next();
  });
  r.param('address', (req, res, next, value) => {
    if (!SOLANA_ADDRESS.test(value)) return void res.status(400).json({ error: { code: 'invalid_address', message: 'Invalid address.' } });
    next();
  });

  r.get('/market/:network', wrap(async (req) => {
    const n = NETWORKS[req.params.network];
    const f = await client.get('market', `${config.baseUrl}/coins/markets?${q({ vs_currency: 'usd', ids: n.coinId })}`, marketsSchema, TTL.market);
    const snap = normaliseMarket(req.params.network, f.data);
    if (!snap) throw new UpstreamError('not_found');
    return envelope({ ...f, data: snap }, config);
  }));

  r.get('/market/:network/history', wrap(async (req) => {
    const days = String(req.query.days ?? '30');
    if (!DAYS.has(days)) return bad('days must be 7, 30 or 90');
    const n = NETWORKS[req.params.network];
    const url = `${config.baseUrl}/coins/${n.coinId}/market_chart?${q({ vs_currency: 'usd', days, interval: 'daily' })}`;
    const f = await client.get('market', url, marketChartSchema, TTL.history);
    return envelope({ ...f, data: { days: Number(days), points: normaliseHistory(f.data) } }, config);
  }));

  r.get('/onchain/:network/pools', wrap(async (req) => {
    const n = NETWORKS[req.params.network];
    const f = await client.get('onchain', config.onchainUrl(`networks/${n.onchainId}/pools?page=1`), poolsSchema, TTL.pools);
    return envelope({ ...f, data: normalisePools(f.data) }, config);
  }));

  r.get('/onchain/:network/pools/:address/ohlcv', wrap(async (req) => {
    const timeframe = String(req.query.timeframe ?? 'day');
    if (!TIMEFRAMES.has(timeframe)) return bad('timeframe must be day or hour');
    const n = NETWORKS[req.params.network];
    const path = `networks/${n.onchainId}/pools/${req.params.address}/ohlcv/${timeframe}?${q({ aggregate: '1', limit: '60', currency: 'usd' })}`;
    const f = await client.get('onchain', config.onchainUrl(path), ohlcvSchema, TTL.ohlcv);
    return envelope({ ...f, data: { timeframe, candles: normaliseOhlcv(f.data) } }, config);
  }));

  r.get('/onchain/:network/tokens/:address', wrap(async (req) => {
    const n = NETWORKS[req.params.network];
    const f = await client.get('onchain', config.onchainUrl(`networks/${n.onchainId}/tokens/${req.params.address}`), tokenSchema, TTL.token);
    return envelope({ ...f, data: normaliseToken(f.data) }, config);
  }));

  return r;
}

class BadRequest {
  constructor(public message: string) {}
}
function bad(message: string): never {
  throw new BadRequest(message);
}

type Handler = (req: import('express').Request) => Promise<unknown>;

function wrap(handler: Handler): import('express').RequestHandler {
  return async (req, res) => {
    try {
      res.json(await handler(req));
    } catch (err) {
      if (err instanceof BadRequest) return void res.status(400).json({ error: { code: 'bad_request', message: err.message } });
      if (err instanceof UpstreamError) {
        if (err.retryAfterSec) res.set('Retry-After', String(err.retryAfterSec));
        return void res.status(HTTP_STATUS[err.code]).json({ error: { code: err.code, message: PUBLIC_MESSAGE[err.code], retryAfterSec: err.retryAfterSec ?? null } });
      }
      console.error('Route error', err instanceof Error ? err.name : 'unknown');
      res.status(500).json({ error: { code: 'internal', message: 'Something went wrong' } });
    }
  };
}
