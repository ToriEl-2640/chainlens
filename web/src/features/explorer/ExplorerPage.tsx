import { ChainDivider } from '../../components/ChainGraphic';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Coins, Landmark, Percent, Repeat } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart } from 'recharts';
import { ApiPanel } from '../../components/ApiPanel';
import { CountUp, Reveal, usePrefersReducedMotion } from '../../components/motion';
import { StateBoundary } from '../../components/StateBoundary';
import { SUPPORTED_NETWORKS } from '../../networks';
import { historySchema, marketSchema, ohlcvSchema, poolsSchema, useApi, type PoolActivity } from '../../services/api';
import { formatInt, formatPct, formatUsd } from '../../services/format';
import { useStatus } from '../../services/useStatus';

export function ExplorerPage() {
  const status = useStatus();
  const [networkId, setNetworkId] = useState(SUPPORTED_NETWORKS[0].id);
  const [days, setDays] = useState(30);
  const [pool, setPool] = useState<PoolActivity | null>(null);

  const market = useApi(`/api/market/${networkId}`, marketSchema);
  const history = useApi(`/api/market/${networkId}/history?days=${days}`, historySchema);
  const pools = useApi(`/api/onchain/${networkId}/pools`, poolsSchema);

  return (
    <section className="space-y-6">
      <header className="space-y-2">
        <h1 className="font-serif text-2xl font-semibold">Network Explorer</h1>
        <ChainDivider />
        <label className="block text-sm text-muted" htmlFor="network">Network</label>
        <select id="network" value={networkId} onChange={(e) => { setNetworkId(e.target.value); setPool(null); }} className="rounded-md border border-line bg-surface px-3 py-2">
          {SUPPORTED_NETWORKS.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
        </select>
        {status.state === 'ready' && status.status.mode === 'keyless' ? (
          <p role="note" className="rounded-md bg-infobg p-3 text-sm text-infoink">
            This server uses CoinGecko's keyless public API, which has very low shared rate limits. Panels may load slowly or show a rate-limit message. Add a Demo API key to the server for steadier access.
          </p>
        ) : null}
        <p className="text-sm text-muted">
          These are market and ecosystem activity indicators. They do not measure energy use or emissions.
        </p>
      </header>

      <Reveal>
      <ApiPanel title="Market snapshot" state={market}>
        {(m) => (
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat icon={<Coins className="h-4 w-4" aria-hidden />} label={`${m.symbol} price (USD)`} value={m.priceUsd} format={(n) => formatUsd(n)} />
            <Stat icon={<Landmark className="h-4 w-4" aria-hidden />} label="Market capitalisation (USD)" value={m.marketCapUsd} format={(n) => formatUsd(n, { compact: true })} />
            <Stat icon={<Repeat className="h-4 w-4" aria-hidden />} label="24h trading volume (USD)" value={m.volume24hUsd} format={(n) => formatUsd(n, { compact: true })} />
            <Stat icon={<Percent className="h-4 w-4" aria-hidden />} label="24h price change" value={m.change24hPct} format={(n) => formatPct(n)} tone={m.change24hPct === null ? undefined : m.change24hPct < 0 ? 'down' : 'up'} />
          </dl>
        )}
      </ApiPanel>
      </Reveal>

      <div>
        <div className="mb-2 flex items-center gap-2" role="group" aria-label="History period">
          <span className="text-sm text-muted">History:</span>
          {[7, 30, 90].map((d) => (
            <button key={d} aria-pressed={days === d} onClick={() => setDays(d)} className={`rounded-md border border-line px-3 py-1 text-sm ${days === d ? 'bg-brand text-brandink' : 'hover:bg-surface2'}`}>
              {d} days
            </button>
          ))}
        </div>
        <ApiPanel title={`Price history, last ${days} days (USD)`} state={history} emptyWhen={(h) => h.points.length === 0}>
          {(h) => (
            <ChartWithTable
              label="Price history"
              rows={h.points.map((p) => ({ x: new Date(p.t).toISOString().slice(0, 10), y: p.priceUsd, extra: p.volumeUsd }))}
              yLabel="Price (USD)"
              extraLabel="24h volume (USD)"
              kind="line"
            />
          )}
        </ApiPanel>
      </div>

      <ApiPanel title="Top Solana DEX pools" source="onchain" state={pools} emptyWhen={(p) => p.length === 0} emptyTitle="No pools returned">
        {(list) => (
          <div className="overflow-x-auto" tabIndex={0} aria-label="Pools table">
            <table className="w-full min-w-[720px] text-left text-sm">
              <caption className="sr-only">Top pools by network. Select a pool to see its price history.</caption>
              <thead className="bg-surface2">
                <tr>
                  <th className="p-2">Pool</th>
                  <th className="p-2">DEX</th>
                  <th className="p-2 text-right">Liquidity (USD)</th>
                  <th className="p-2 text-right">24h volume (USD)</th>
                  <th className="p-2 text-right">24h buys / sells</th>
                  <th className="p-2 text-right">24h price change</th>
                </tr>
              </thead>
              <tbody>
                {list.map((p, idx) => (
                  <tr key={p.address} style={{ animationDelay: `${Math.min(idx, 20) * 45}ms` }} className={`cl-row border-t border-line ${pool?.address === p.address ? 'bg-sage/40' : ''}`}>
                    <td className="p-2">
                      <button className="text-left font-medium underline" aria-label={`View history for ${p.name}`} onClick={() => setPool(p)}>{p.name}</button>
                    </td>
                    <td className="p-2">{p.dex ?? 'Unavailable'}</td>
                    <td className="num p-2 text-right">{formatUsd(p.liquidityUsd, { compact: true })}</td>
                    <td className="num p-2 text-right">{formatUsd(p.volume24hUsd, { compact: true })}</td>
                    <td className="num p-2 text-right">{p.buys24h === null || p.sells24h === null ? 'Unavailable' : `${formatInt(p.buys24h)} / ${formatInt(p.sells24h)}`}</td>
                    <td className="num p-2 text-right">{formatPct(p.priceChange24hPct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ApiPanel>

      {pool ? <PoolDetail key={pool.address} networkId={networkId} pool={pool} /> : (
        <StateBoundary status="empty" emptyTitle="No pool selected" emptyHint="Select a pool above to load its price and volume history.">{null}</StateBoundary>
      )}
    </section>
  );
}

function PoolDetail({ networkId, pool }: { networkId: string; pool: PoolActivity }) {
  // Young pools only have one or two daily candles, so default them to hourly data.
  const ageDays = pool.createdAt ? (Date.now() - Date.parse(pool.createdAt)) / 86_400_000 : Infinity;
  const [timeframe, setTimeframe] = useState<'day' | 'hour'>(ageDays < 7 ? 'hour' : 'day');
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const ohlcv = useApi(`/api/onchain/${networkId}/pools/${pool.address}/ohlcv?timeframe=${timeframe}`, ohlcvSchema);

  useEffect(() => {
    ref.current?.scrollIntoView?.({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }, [reduced]);

  const label = timeframe === 'hour' ? 'hourly' : 'daily';
  return (
    <div ref={ref} className="scroll-mt-4 space-y-2">
      <div className="flex items-center gap-2" role="group" aria-label="Pool history resolution">
        <span className="text-sm text-muted">Resolution:</span>
        {(['hour', 'day'] as const).map((tf) => (
          <button key={tf} aria-pressed={timeframe === tf} onClick={() => setTimeframe(tf)} className={`rounded-md border border-line px-3 py-1 text-sm ${timeframe === tf ? 'bg-brand text-brandink' : 'hover:bg-surface2'}`}>
            {tf === 'hour' ? 'Hourly' : 'Daily'}
          </button>
        ))}
      </div>
      <ApiPanel title={`${pool.name}: ${label} price and volume`} source="onchain" state={ohlcv} emptyWhen={(o) => o.candles.length === 0} emptyTitle="No history for this pool">
        {(o) => (
          <>
            {o.candles.length < 3 ? (
              <p role="note" className="mb-2 rounded-md bg-infobg p-2 text-sm text-infoink">
                Only {o.candles.length} {label} data point{o.candles.length === 1 ? '' : 's'} available for this pool. It is probably new. Try the {timeframe === 'day' ? 'hourly' : 'daily'} view.
              </p>
            ) : null}
            <ChartWithTable
              label={`${pool.name} ${label} close`}
              rows={o.candles.map((c) => ({ x: stamp(c.t, timeframe), y: c.close, extra: c.volumeUsd }))}
              yLabel="Close (USD)"
              extraLabel="Volume (USD)"
              kind="line"
            />
          </>
        )}
      </ApiPanel>
    </div>
  );
}

function stamp(unixSeconds: number, timeframe: 'day' | 'hour'): string {
  const iso = new Date(unixSeconds * 1000).toISOString();
  return timeframe === 'hour' ? `${iso.slice(5, 10)} ${iso.slice(11, 16)}` : iso.slice(0, 10);
}

function Stat({ icon, label, value, format, tone }: { icon: ReactNode; label: string; value: number | null; format: (n: number | null) => string; tone?: 'up' | 'down' }) {
  return (
    <div className="cl-card rounded-lg bg-surface2 p-3">
      <dt className="flex items-center gap-2 text-sm text-muted">
        <span className="rounded-md bg-sage p-1 text-accent">{icon}</span> {label}
      </dt>
      <dd className={`num mt-1 font-mono text-xl font-semibold ${tone === 'down' ? 'text-errink' : ''}`}><CountUp value={value} format={format} /></dd>
    </div>
  );
}

interface Row { x: string; y: number | null; extra: number | null }

function ChartWithTable({ label, rows, yLabel, extraLabel }: { label: string; rows: Row[]; yLabel: string; extraLabel: string; kind: 'line' }) {
  const [table, setTable] = useState(false);
  const reduced = usePrefersReducedMotion();
  const axis = 'var(--muted)';
  return (
    <div>
      <button className="mb-2 rounded-md border border-line px-2 py-1 text-sm hover:bg-surface2" aria-pressed={table} onClick={() => setTable((t) => !t)}>
        {table ? 'Show chart' : 'Show data table'}
      </button>
      {table ? (
        <div className="max-h-72 overflow-auto" tabIndex={0} aria-label={`${label} data`}>
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-surface2"><tr><th className="p-2">Date</th><th className="p-2 text-right">{yLabel}</th><th className="p-2 text-right">{extraLabel}</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.x} className="border-t border-line">
                  <td className="p-2">{r.x}</td>
                  <td className="num p-2 text-right">{formatUsd(r.y)}</td>
                  <td className="num p-2 text-right">{formatUsd(r.extra, { compact: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4" role="img" aria-label={`${label} chart. Use the data table button for exact values.`}>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={rows} margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
              <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" />
              <XAxis dataKey="x" tick={{ fill: axis, fontSize: 12 }} minTickGap={24} />
              <YAxis tick={{ fill: axis, fontSize: 12 }} domain={['auto', 'auto']} width={64} tickFormatter={(v: number) => formatUsd(v)} />
              <Tooltip formatter={(v: number) => formatUsd(v)} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', color: 'var(--ink)' }} />
              <Line type="monotone" dataKey="y" name={yLabel} stroke="var(--accent)" strokeWidth={2} dot={rows.length < 20} connectNulls={false} isAnimationActive={!reduced} animationDuration={1200} />
            </LineChart>
          </ResponsiveContainer>
          <ResponsiveContainer width="100%" height={120}>
            <BarChart data={rows} margin={{ left: 8, right: 8, top: 0, bottom: 0 }}>
              <XAxis dataKey="x" hide />
              <YAxis tick={{ fill: axis, fontSize: 12 }} width={64} tickFormatter={(v: number) => formatUsd(v, { compact: true })} />
              <Tooltip formatter={(v: number) => formatUsd(v, { compact: true })} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', color: 'var(--ink)' }} />
              <Bar dataKey="extra" name={extraLabel} fill="var(--accent)" opacity={0.6} isAnimationActive={!reduced} animationDuration={900} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
