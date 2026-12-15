import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, ArrowRight, BookOpen, Coins, FileText, Globe2, Leaf, Library, Plug } from 'lucide-react';
import { ApiPanel } from '../../components/ApiPanel';
import { AttributionLine } from '../../components/Attribution';
import { ChainGraphic } from '../../components/ChainGraphic';
import { FlagList } from '../../components/FlagList';
import { CountUp, Reveal, usePrefersReducedMotion } from '../../components/motion';
import { StateBoundary } from '../../components/StateBoundary';
import { coverage, METRICS } from '../../domain/evidence';
import type { DataQualityFlag } from '../../domain/flags';
import { SUPPORTED_NETWORKS } from '../../networks';
import { historySchema, marketSchema, poolsSchema, useApi } from '../../services/api';
import { formatInt, formatUsd } from '../../services/format';
import { useEvidence } from '../../services/useEvidence';
import { useStatus } from '../../services/useStatus';

export function OverviewPage() {
  const status = useStatus();
  const reduced = usePrefersReducedMotion();
  const { records, sources, discarded } = useEvidence();
  const market = useApi('/api/market/solana', marketSchema);
  const pools = useApi('/api/onchain/solana/pools', poolsSchema);
  const history = useApi('/api/market/solana/history?days=30', historySchema);

  const cells = coverage(SUPPORTED_NETWORKS.map((n) => n.id), records);
  const covered = cells.filter((c) => c.record).length;
  const valuedRecords = records.filter((r) => r.evidenceClass !== 'missing').length;

  const flags: DataQualityFlag[] = [];
  if (status.state === 'ready') {
    if (!status.status.configured) {
      flags.push({ code: 'not_configured', severity: 'info', subject: 'CoinGecko', message: "No API key is configured. The server uses CoinGecko's keyless public API, which has very low shared rate limits." });
    } else if (status.status.reachable === false) {
      flags.push({ code: 'api_error', severity: 'error', subject: 'CoinGecko', message: 'The CoinGecko API could not be reached or rejected the key.' });
    }
  }
  if (covered === 0) {
    flags.push({ code: 'missing_environmental_data', severity: 'info', subject: 'Environmental evidence', message: 'No sourced environmental records have been registered yet. Missing values are shown as "Data unavailable".' });
  }
  if (discarded > 0) {
    flags.push({ code: 'stale', severity: 'warning', subject: 'Saved research data', message: `${discarded} saved entries failed validation and were ignored.` });
  }

  const volume = market.status === 'ready' ? market.data.volume24hUsd : null;
  const poolCount = pools.status === 'ready' ? pools.data.length : null;

  return (
    <section className="space-y-8">
      <div className="overflow-hidden rounded-2xl bg-brand text-brandink">
        <div className="grid items-center gap-4 p-6 md:grid-cols-2 md:p-10">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest opacity-75">Blockchain sustainability intelligence</p>
            <h1 className="mt-2 font-serif text-3xl font-semibold leading-tight md:text-5xl">See Beyond the Blockchain.</h1>
            <p className="mt-3 opacity-90">
              Explore blockchain ecosystems through market intelligence, on-chain analytics, and environmental research.
            </p>
            <p className="mt-2 text-sm italic opacity-70">Understand the environmental footprint of blockchain.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/explorer" className="inline-flex items-center gap-2 rounded-md bg-brandink px-4 py-2 text-sm font-medium text-brand transition hover:opacity-90">
                Explore the Platform <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link to="/methodology" className="inline-flex items-center gap-2 rounded-md border border-current px-4 py-2 text-sm font-medium transition hover:bg-white/10">
                <BookOpen className="h-4 w-4" aria-hidden /> Discover Our Methodology
              </Link>
            </div>
          </div>
          <ChainGraphic className="mx-auto w-full max-w-md" />
        </div>
      </div>

      <h2 className="font-serif text-xl font-semibold">Blockchain Intelligence Overview</h2>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Reveal delay={0}>
          <Metric icon={<Globe2 className="h-4 w-4" aria-hidden />} label="Networks tracked">
            <CountUp value={SUPPORTED_NETWORKS.length} format={(n) => formatInt(n === null ? null : Math.round(n))} />
          </Metric>
        </Reveal>
        <Reveal delay={90}>
          <Metric icon={<Coins className="h-4 w-4" aria-hidden />} label="Solana DEX pools retrieved" note={pools.status === 'loading' ? 'Loading…' : pools.status === 'error' ? 'Unavailable right now' : undefined}>
            <CountUp value={poolCount} format={(n) => formatInt(n === null ? null : Math.round(n))} />
          </Metric>
        </Reveal>
        <Reveal delay={180}>
          <Metric icon={<Activity className="h-4 w-4" aria-hidden />} label="SOL 24h trading volume (USD)" note={market.status === 'loading' ? 'Loading…' : undefined}>
            <CountUp value={volume} format={(n) => formatUsd(n, { compact: true })} />
          </Metric>
        </Reveal>
        <Reveal delay={270}>
          <Metric icon={<Leaf className="h-4 w-4" aria-hidden />} label="Sourced environmental records">
            <CountUp value={valuedRecords} format={(n) => formatInt(n === null ? null : Math.round(n))} />
          </Metric>
        </Reveal>
      </div>

      <AttributionLine />

      <Reveal>
        <ApiPanel title="Market activity: SOL price, last 30 days (USD)" state={history} emptyWhen={(h) => h.points.length === 0}>
          {(h) => (
            <div role="img" aria-label="SOL price over the last 30 days. Open the Network Explorer for a data table.">
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={h.points.map((p) => ({ x: new Date(p.t).toISOString().slice(0, 10), y: p.priceUsd }))} margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="ov-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" />
                  <XAxis dataKey="x" tick={{ fill: 'var(--muted)', fontSize: 12 }} minTickGap={32} />
                  <YAxis tick={{ fill: 'var(--muted)', fontSize: 12 }} domain={['auto', 'auto']} width={64} tickFormatter={(v: number) => formatUsd(v)} />
                  <Tooltip formatter={(v: number) => formatUsd(v)} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', color: 'var(--ink)' }} />
                  <Area type="monotone" dataKey="y" name="Price (USD)" stroke="var(--accent)" strokeWidth={2} fill="url(#ov-fill)" isAnimationActive={!reduced} animationDuration={1400} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </ApiPanel>
      </Reveal>

      <div className="grid gap-4 md:grid-cols-2">
        <Reveal>
          <Explainer icon={<Activity className="h-5 w-5" aria-hidden />} title="Market and ecosystem activity" to="/explorer" cta="Open the explorer">
            Price, volume and Solana DEX pools from the CoinGecko API. These describe trading activity. They do not measure energy use or emissions.
          </Explainer>
        </Reveal>
        <Reveal delay={120}>
          <Explainer icon={<Leaf className="h-5 w-5" aria-hidden />} title="Environmental evidence" to="/environment" cta="Review the evidence">
            Independently sourced estimates, each with its period, method and boundary. Anything unsourced reads "Data unavailable", never zero.
          </Explainer>
        </Reveal>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Reveal>
          <Card icon={<Plug className="h-4 w-4" aria-hidden />} title="CoinGecko connection">
            <StateBoundary status={status.state === 'ready' ? 'ready' : status.state} errorMessage="The ChainLens server is not responding.">
              {status.state === 'ready' ? (
                <p className="font-medium">
                  {status.status.mode === 'keyless'
                    ? 'Keyless public API (shared, low rate limits)'
                    : status.status.reachable
                      ? `Connected (${status.status.mode} plan)`
                      : 'Configured, not reachable'}
                </p>
              ) : null}
            </StateBoundary>
          </Card>
        </Reveal>
        <Reveal delay={100}>
          <Card icon={<Leaf className="h-4 w-4" aria-hidden />} title="Environmental evidence coverage">
            <p className="num text-2xl font-semibold">
              {covered} <span className="text-base font-normal text-muted">of {cells.length} metric slots sourced</span>
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface2" role="img" aria-label={`${covered} of ${cells.length} metric slots sourced`}>
              <div className="h-full rounded-full bg-accent transition-all duration-1000" style={{ width: `${(covered / cells.length) * 100}%` }} />
            </div>
            <p className="mt-2 text-sm text-muted">
              <Link className="underline" to="/environment">Manage evidence</Link>
            </p>
          </Card>
        </Reveal>
        <Reveal delay={200}>
          <Card icon={<Library className="h-4 w-4" aria-hidden />} title="Registered sources">
            <p className="num text-2xl font-semibold">{sources.length}</p>
            <p className="text-sm text-muted">{METRICS.length} metrics tracked per network</p>
          </Card>
        </Reveal>
      </div>

      <div>
        <h2 className="mb-2 font-semibold">Data-quality flags</h2>
        <FlagList flags={flags} />
      </div>

      <div>
        <h2 className="mb-2 flex items-center gap-2 font-semibold"><FileText className="h-4 w-4" aria-hidden /> Recent reports</h2>
        <StateBoundary status="empty" emptyTitle="No reports yet" emptyHint="Reports are generated on demand and are not stored. Open Research Reports to create one.">{null}</StateBoundary>
      </div>

      <p className="text-sm text-muted">
        ChainLens does not compute a sustainability score. Market and on-chain figures describe activity, not energy use or emissions.
      </p>
    </section>
  );
}

function Metric({ icon, label, note, children }: { icon: ReactNode; label: string; note?: string; children: ReactNode }) {
  return (
    <div className="cl-card h-full rounded-xl border border-line bg-surface p-4">
      <p className="flex items-center gap-2 text-sm text-muted">
        <span className="rounded-md bg-sage p-1.5 text-accent">{icon}</span> {label}
      </p>
      <p className="num mt-2 font-mono text-2xl font-semibold">{children}</p>
      {note ? <p className="text-xs text-muted">{note}</p> : null}
    </div>
  );
}

function Card({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="cl-card h-full rounded-xl border border-line bg-surface p-4">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-medium text-muted">
        <span className="rounded-md bg-sage p-1.5 text-accent">{icon}</span> {title}
      </h2>
      {children}
    </div>
  );
}

function Explainer({ icon, title, to, cta, children }: { icon: ReactNode; title: string; to: string; cta: string; children: ReactNode }) {
  return (
    <div className="cl-card h-full rounded-xl border border-line bg-surface p-5">
      <span className="inline-flex rounded-lg bg-sage p-2 text-accent">{icon}</span>
      <h2 className="mt-3 font-serif text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-muted">{children}</p>
      <Link to={to} className="mt-3 inline-flex items-center gap-1 text-sm font-medium underline">
        {cta} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
      </Link>
    </div>
  );
}
