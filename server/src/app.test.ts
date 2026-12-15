import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';

const FAKE_KEY = 'test-key-not-real';

describe('loadConfig', () => {
  it('reports no key when unset', () => {
    expect(loadConfig({}).apiKey).toBeNull();
  });
  it('selects demo base URL and header by default', () => {
    const c = loadConfig({ COINGECKO_API_KEY: FAKE_KEY });
    expect(c.baseUrl).toBe('https://api.coingecko.com/api/v3');
    expect(c.authHeader).toBe('x-cg-demo-api-key');
  });
  it('selects pro base URL and header', () => {
    const c = loadConfig({ COINGECKO_API_KEY: FAKE_KEY, COINGECKO_PLAN: 'pro' });
    expect(c.baseUrl).toBe('https://pro-api.coingecko.com/api/v3');
    expect(c.authHeader).toBe('x-cg-pro-api-key');
  });
  it('uses keyless mode and the GeckoTerminal host when no key is set', () => {
    const c = loadConfig({ COINGECKO_PLAN: 'pro' });
    expect(c.mode).toBe('keyless');
    expect(c.authHeader).toBeNull();
    expect(c.onchainUrl('networks/solana/pools')).toBe('https://api.geckoterminal.com/api/v2/networks/solana/pools');
  });
  it('uses the /onchain path on keyed plans', () => {
    expect(loadConfig({ COINGECKO_API_KEY: FAKE_KEY }).onchainUrl('networks/solana/pools')).toBe('https://api.coingecko.com/api/v3/onchain/networks/solana/pools');
  });
  it('rejects an unknown plan', () => {
    expect(() => loadConfig({ COINGECKO_PLAN: 'free' })).toThrow();
  });
});

describe('GET /api/status', () => {
  it('shows unconfigured state without calling upstream', async () => {
    const fetchMock = vi.fn();
    const res = await request(createApp(loadConfig({}), fetchMock as unknown as typeof fetch)).get('/api/status');
    expect(res.body).toEqual({ configured: false, mode: 'keyless', reachable: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('pings upstream with the auth header and never returns the key', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    const res = await request(
      createApp(loadConfig({ COINGECKO_API_KEY: FAKE_KEY }), fetchMock as unknown as typeof fetch),
    ).get('/api/status');
    expect(res.body).toEqual({ configured: true, mode: 'demo', reachable: true });
    expect(JSON.stringify(res.body)).not.toContain(FAKE_KEY);
    expect(JSON.stringify(res.headers)).not.toContain(FAKE_KEY);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.coingecko.com/api/v3/ping');
    expect(init.headers['x-cg-demo-api-key']).toBe(FAKE_KEY);
  });

  it('reports unreachable when upstream fails', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('boom'));
    const res = await request(
      createApp(loadConfig({ COINGECKO_API_KEY: FAKE_KEY }), fetchMock as unknown as typeof fetch),
    ).get('/api/status');
    expect(res.body.reachable).toBe(false);
  });

  it('returns 404 JSON for unknown API routes', async () => {
    const res = await request(createApp(loadConfig({}))).get('/api/nope');
    expect(res.status).toBe(404);
  });
});
