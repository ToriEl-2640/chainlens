import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { CoinGeckoClient } from './coingecko/client';
import { UpstreamError } from './coingecko/errors';
import { loadConfig } from './config';

const schema = z.object({ n: z.number() });
const URL = 'https://api.coingecko.com/api/v3/x';
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });

function setup(responses: Response[], env: Record<string, string> = {}) {
  let t = 1_000_000;
  const fetchImpl = vi.fn(async () => responses.shift() ?? json({ n: 99 }));
  const sleep = vi.fn(async (ms: number) => void (t += ms));
  const client = new CoinGeckoClient(loadConfig(env), { fetchImpl: fetchImpl as unknown as typeof fetch, now: () => t, sleep });
  return { client, fetchImpl, sleep, advance: (ms: number) => void (t += ms) };
}

describe('CoinGeckoClient', () => {
  it('caches within the TTL and refetches after', async () => {
    const { client, fetchImpl, advance } = setup([json({ n: 1 }), json({ n: 2 })], { COINGECKO_API_KEY: 'test-key-not-real' });
    expect((await client.get('market', URL, schema, 1000)).data.n).toBe(1);
    expect((await client.get('market', URL, schema, 1000)).data.n).toBe(1);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    advance(1500);
    expect((await client.get('market', URL, schema, 1000)).data.n).toBe(2);
  });

  it('shares one upstream call between concurrent identical requests', async () => {
    const { client, fetchImpl } = setup([json({ n: 1 })]);
    await Promise.all([client.get('market', URL, schema, 1000), client.get('market', URL, schema, 1000)]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('sends the plan header only when a key exists', async () => {
    const keyed = setup([json({ n: 1 })], { COINGECKO_API_KEY: 'test-key-not-real' });
    await keyed.client.get('market', URL, schema, 1);
    expect((keyed.fetchImpl.mock.calls[0] as unknown[])[1]).toMatchObject({ headers: { 'x-cg-demo-api-key': 'test-key-not-real' } });
    const keyless = setup([json({ n: 1 })]);
    await keyless.client.get('market', URL, schema, 1);
    const headers = ((keyless.fetchImpl.mock.calls[0] as unknown[])[1] as { headers: Record<string, string> }).headers;
    expect(Object.keys(headers)).toEqual(['accept']);
  });

  it('spaces calls to the same host in keyless mode', async () => {
    const { client, sleep } = setup([json({ n: 1 }), json({ n: 2 })]);
    await client.get('market', URL + '1', schema, 1);
    await client.get('market', URL + '2', schema, 1);
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(sleep.mock.calls[0][0]).toBeGreaterThan(10_000);
  });

  it('maps 429 to rate_limited, honours Retry-After and blocks further calls during cooldown', async () => {
    const { client, fetchImpl } = setup([json({}, 429, { 'retry-after': '30' })], { COINGECKO_API_KEY: 'test-key-not-real' });
    await expect(client.get('market', URL, schema, 1)).rejects.toMatchObject({ code: 'rate_limited', retryAfterSec: 30 });
    await expect(client.get('market', URL + '2', schema, 1)).rejects.toMatchObject({ code: 'rate_limited' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it.each([
    [401, 'forbidden'],
    [403, 'forbidden'],
    [404, 'not_found'],
    [500, 'unavailable'],
  ])('maps HTTP %i to %s', async (status, code) => {
    const { client } = setup([json({}, status)], { COINGECKO_API_KEY: 'test-key-not-real' });
    await expect(client.get('market', URL, schema, 1)).rejects.toMatchObject({ code });
  });

  it('rejects responses that fail validation and does not cache them', async () => {
    const { client, fetchImpl } = setup([json({ n: 'oops' }), json({ n: 5 })], { COINGECKO_API_KEY: 'test-key-not-real' });
    await expect(client.get('market', URL, schema, 1000)).rejects.toMatchObject({ code: 'invalid_response' });
    expect((await client.get('market', URL, schema, 1000)).data.n).toBe(5);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('serves stale cached data when the live call fails', async () => {
    const { client, advance } = setup([json({ n: 1 }), json({}, 500)], { COINGECKO_API_KEY: 'test-key-not-real' });
    await client.get('market', URL, schema, 1000);
    advance(5000);
    const res = await client.get('market', URL, schema, 1000);
    expect(res).toMatchObject({ data: { n: 1 }, stale: true, staleReason: 'unavailable' });
  });

  it('throws UpstreamError instances', async () => {
    const { client } = setup([json({}, 500)]);
    await expect(client.get('market', URL, schema, 1)).rejects.toBeInstanceOf(UpstreamError);
  });
});
