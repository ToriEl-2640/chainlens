import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExplorerPage } from './ExplorerPage';

const meta: Record<string, unknown> = { source: 'coingecko', mode: 'keyless', retrievedAt: '2026-01-01T00:00:00.000Z', stale: false, staleReason: null };
const ok = (data: unknown, m = meta) => new Response(JSON.stringify({ data, meta: m }), { status: 200 });

// Synthetic values for UI wiring tests only.
const market = { networkId: 'solana', name: 'Solana', symbol: 'SOL', priceUsd: 12.34, marketCapUsd: null, volume24hUsd: 5e9, change24hPct: -1.5, lastUpdated: null };
const pools = [{ address: 'P1', name: 'AAA / SOL', dex: null, liquidityUsd: 1000, volume24hUsd: null, buys24h: null, sells24h: null, priceChange24hPct: null, createdAt: null }];

function mockFetch(overrides: Record<string, () => Response> = {}) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    for (const [k, v] of Object.entries(overrides)) if (url.includes(k)) return v();
    if (url.includes('/api/status')) return new Response(JSON.stringify({ configured: false, mode: 'keyless', reachable: null }));
    if (url.includes('/history')) return ok({ days: 30, points: [{ t: 1, priceUsd: 1, marketCapUsd: null, volumeUsd: null }] });
    if (url.includes('/onchain/solana/pools')) return ok(pools);
    if (url.includes('/api/market/')) return ok(market);
    return new Response('{}', { status: 404 });
  }));
}
afterEach(() => vi.unstubAllGlobals());

describe('ExplorerPage', () => {
  it('shows live values, "Unavailable" for nulls, attribution and the keyless notice', async () => {
    mockFetch();
    render(<ExplorerPage />);
    const snapshot = await screen.findByRole('region', { name: 'Market snapshot' });
    await within(snapshot).findByText('$12.34');
    expect(within(snapshot).getByText('Unavailable')).toBeInTheDocument(); // null market cap, not 0
    expect(within(snapshot).getByText('CoinGecko')).toBeInTheDocument();
    expect(await screen.findByRole('note')).toHaveTextContent(/keyless public API/);
    const table = await screen.findByLabelText('Pools table');
    expect(within(table).getAllByText('Unavailable').length).toBeGreaterThanOrEqual(4);
    expect(within(table).queryByText('$0.00')).toBeNull();
    const poolsPanel = screen.getByRole('region', { name: 'Top Solana DEX pools' });
    expect(within(poolsPanel).getByText('GeckoTerminal')).toBeInTheDocument();
  });

  it('shows a plain rate-limit message with retry', async () => {
    mockFetch({
      '/api/market/solana': () => new Response(JSON.stringify({ error: { code: 'rate_limited', message: 'CoinGecko is limiting requests right now. Please try again shortly.', retryAfterSec: 30 } }), { status: 429 }),
    });
    render(<ExplorerPage />);
    const snapshot = await screen.findByRole('region', { name: 'Market snapshot' });
    await waitFor(() => expect(within(snapshot).getByRole('alert')).toHaveTextContent(/limiting requests.*30s/));
    expect(within(snapshot).getByRole('button', { name: /Retry/ })).toBeInTheDocument();
  });

  it('flags stale data', async () => {
    mockFetch({ '/api/market/solana': () => ok(market, { ...meta, stale: true, staleReason: 'rate_limited' }) });
    render(<ExplorerPage />);
    const snapshot = await screen.findByRole('region', { name: 'Market snapshot' });
    expect(await within(snapshot).findByRole('status')).toHaveTextContent(/last saved copy/);
  });

  it('rejects malformed server data instead of rendering it', async () => {
    mockFetch({ '/api/market/solana': () => ok({ priceUsd: 'not-a-number' }) });
    render(<ExplorerPage />);
    const snapshot = await screen.findByRole('region', { name: 'Market snapshot' });
    await waitFor(() => expect(within(snapshot).getByRole('alert')).toHaveTextContent(/unexpected format/));
  });
});

describe('pool detail', () => {
  const recentIso = new Date(Date.now() - 3 * 3600_000).toISOString();
  const young = [{ address: 'P1', name: 'NEW / SOL', dex: 'x', liquidityUsd: 10, volume24hUsd: 20, buys24h: 1, sells24h: 2, priceChange24hPct: 1, createdAt: recentIso }];

  function stub(candles: unknown[]) {
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      calls.push(url);
      if (url.includes('/api/status')) return new Response(JSON.stringify({ configured: true, mode: 'demo', reachable: true }));
      if (url.includes('/ohlcv')) return ok({ timeframe: 'hour', candles });
      if (url.includes('/history')) return ok({ days: 30, points: [] });
      if (url.includes('/onchain/solana/pools')) return ok(young);
      return ok(market);
    }));
    return calls;
  }

  it('loads hourly data for a young pool and warns when there are few points', async () => {
    const calls = stub([{ t: 1_700_000_000, open: 1, high: 2, low: 1, close: 1.5, volumeUsd: 9 }]);
    render(<ExplorerPage />);
    fireEvent.click(await screen.findByRole('button', { name: /View history for NEW \/ SOL/ }));
    const panel = await screen.findByRole('region', { name: /NEW \/ SOL: hourly price and volume/ });
    expect(calls.some((u) => u.includes('/ohlcv?timeframe=hour'))).toBe(true);
    expect(await within(panel).findByRole('note')).toHaveTextContent(/Only 1 hourly data point/);
    expect(within(panel).getByText('GeckoTerminal')).toBeInTheDocument();
  });

  it('switches to daily on request', async () => {
    const calls = stub([{ t: 1_700_000_000, open: 1, high: 2, low: 1, close: 1.5, volumeUsd: 9 }]);
    render(<ExplorerPage />);
    fireEvent.click(await screen.findByRole('button', { name: /View history for NEW \/ SOL/ }));
    await screen.findByRole('region', { name: /hourly price and volume/ });
    fireEvent.click(screen.getByRole('button', { name: 'Daily' }));
    await waitFor(() => expect(calls.some((u) => u.includes('/ohlcv?timeframe=day'))).toBe(true));
  });
});
