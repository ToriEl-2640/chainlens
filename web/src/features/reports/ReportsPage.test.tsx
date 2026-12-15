import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReportsPage } from './ReportsPage';

const meta = { source: 'coingecko', mode: 'keyless', retrievedAt: '2026-01-01T00:00:00.000Z', stale: false, staleReason: null };
const ok = (data: unknown) => new Response(JSON.stringify({ data, meta }));

afterEach(() => vi.unstubAllGlobals());

describe('ReportsPage', () => {
  it('generates a report that states missing environmental evidence and offers exports', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/api/status')) return new Response(JSON.stringify({ configured: false, mode: 'keyless', reachable: null }));
      if (url.includes('/history')) return ok({ days: 30, points: [] });
      if (url.includes('/onchain/')) return ok([]);
      return ok({ networkId: 'solana', name: 'Solana', symbol: 'SOL', priceUsd: 10, marketCapUsd: null, volume24hUsd: null, change24hPct: null, lastUpdated: null });
    }));
    localStorage.clear();
    render(<MemoryRouter><ReportsPage /></MemoryRouter>);
    const btn = await screen.findByRole('button', { name: 'Generate report' });
    await waitFor(() => expect(btn).toBeEnabled());
    fireEvent.click(btn);
    const report = await screen.findByRole('article', { name: 'Research report' });
    expect(report).toHaveTextContent('makes no statement about its energy use or emissions');
    expect(report).toHaveTextContent('Historical market data was unavailable');
    expect(screen.getByRole('button', { name: /Export CSV/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Save as PDF/ })).toBeInTheDocument();
  });
});
