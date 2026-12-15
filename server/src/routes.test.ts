import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';

const KEY = 'test-key-not-real';
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const ADDR = 'So11111111111111111111111111111111111111112';

// Synthetic payloads in the shape of CoinGecko responses. Values are obviously fake.
const markets = [{ id: 'solana', name: 'Solana', symbol: 'sol', current_price: 1.5, market_cap: 2, total_volume: 3, price_change_percentage_24h: null, last_updated: '2026-01-01T00:00:00Z' }];
const pools = { data: [{ id: 'solana_p', attributes: { address: 'P1', name: 'AAA / SOL', reserve_in_usd: '100.5', volume_usd: { h24: '7' }, transactions: { h24: { buys: 3, sells: 4 } }, price_change_percentage: { h24: null }, pool_created_at: null }, relationships: { dex: { data: { id: 'dexid' } } } }] };

function app(responder: (url: string) => Response, env: Record<string, string> = { COINGECKO_API_KEY: KEY }) {
  const fetchImpl = vi.fn(async (url: string) => responder(String(url)));
  return { a: createApp(loadConfig(env), fetchImpl as unknown as typeof fetch), fetchImpl };
}

describe('market routes', () => {
  it('returns a normalised snapshot with metadata, keeping null as null', async () => {
    const { a } = app(() => json(markets));
    const res = await request(a).get('/api/market/solana');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ networkId: 'solana', symbol: 'SOL', priceUsd: 1.5, change24hPct: null });
    expect(res.body.meta).toMatchObject({ source: 'coingecko', mode: 'demo', stale: false });
    expect(JSON.stringify(res.body)).not.toContain(KEY);
  });

  it('rejects unsupported networks and bad params before calling upstream', async () => {
    const { a, fetchImpl } = app(() => json(markets));
    expect((await request(a).get('/api/market/ethereum')).status).toBe(404);
    expect((await request(a).get('/api/market/solana/history?days=1;drop')).status).toBe(400);
    expect((await request(a).get('/api/onchain/solana/tokens/not-an-address')).status).toBe(400);
    expect((await request(a).get(`/api/onchain/solana/pools/${ADDR}/ohlcv?timeframe=week`)).status).toBe(400);
    expect((await request(a).get('/api/market/__proto__')).status).toBe(404);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('merges history series by timestamp', async () => {
    const { a } = app(() => json({ prices: [[1, 10], [2, 11]], market_caps: [[1, 100]], total_volumes: [[2, 5]] }));
    const res = await request(a).get('/api/market/solana/history?days=7');
    expect(res.body.data.points).toEqual([
      { t: 1, priceUsd: 10, marketCapUsd: 100, volumeUsd: null },
      { t: 2, priceUsd: 11, marketCapUsd: null, volumeUsd: 5 },
    ]);
  });
});

describe('on-chain routes', () => {
  it('normalises pools and parses string numbers, with missing values as null', async () => {
    const { a, fetchImpl } = app(() => json(pools));
    const res = await request(a).get('/api/onchain/solana/pools');
    expect(res.body.data[0]).toMatchObject({ address: 'P1', dex: 'dexid', liquidityUsd: 100.5, volume24hUsd: 7, buys24h: 3, priceChange24hPct: null });
    expect(String(fetchImpl.mock.calls[0][0])).toBe('https://api.coingecko.com/api/v3/onchain/networks/solana/pools?page=1');
  });

  it('uses the GeckoTerminal host in keyless mode', async () => {
    const { a, fetchImpl } = app(() => json(pools), {});
    await request(a).get('/api/onchain/solana/pools');
    expect(String(fetchImpl.mock.calls[0][0])).toBe('https://api.geckoterminal.com/api/v2/networks/solana/pools?page=1');
  });

  it('normalises OHLCV candles', async () => {
    const { a } = app(() => json({ data: { attributes: { ohlcv_list: [[2, 1, 2, 0.5, 1.5, 9], [1, 1, 1, 1, 1, 1]] } } }));
    const res = await request(a).get(`/api/onchain/solana/pools/${ADDR}/ohlcv?timeframe=day`);
    expect(res.body.data.candles.map((c: { t: number }) => c.t)).toEqual([1, 2]);
  });
});

describe('failure handling', () => {
  it('maps upstream 429 to a 429 with Retry-After and a plain message', async () => {
    const { a } = app(() => new Response('{}', { status: 429, headers: { 'retry-after': '12' } }));
    const res = await request(a).get('/api/market/solana');
    expect(res.status).toBe(429);
    expect(res.headers['retry-after']).toBe('12');
    expect(res.body.error.code).toBe('rate_limited');
  });

  it('maps an invalid upstream payload to 502 without leaking it', async () => {
    const { a } = app(() => json({ surprise: '<script>x</script>' }));
    const res = await request(a).get('/api/market/solana');
    expect(res.status).toBe(502);
    expect(JSON.stringify(res.body)).not.toContain('script');
  });

  it('never exposes the key or upstream URLs in error bodies', async () => {
    const { a } = app(() => json({}, 403));
    const res = await request(a).get('/api/onchain/solana/pools');
    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body) + JSON.stringify(res.headers)).not.toMatch(new RegExp(`${KEY}|coingecko\\.com`));
  });
});
