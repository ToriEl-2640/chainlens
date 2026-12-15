import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, BookOpen, FileText, Leaf, Library, Plug } from 'lucide-react';
import { ChainGraphic } from '../../components/ChainGraphic';
import { FlagList } from '../../components/FlagList';
import { StateBoundary } from '../../components/StateBoundary';
import { coverage, METRICS } from '../../domain/evidence';
import type { DataQualityFlag } from '../../domain/flags';
import { SUPPORTED_NETWORKS } from '../../networks';
import { useEvidence } from '../../services/useEvidence';
import { useStatus } from '../../services/useStatus';

export function OverviewPage() {
  const status = useStatus();
  const { records, sources, discarded } = useEvidence();
  const cells = coverage(SUPPORTED_NETWORKS.map((n) => n.id), records);
  const covered = cells.filter((c) => c.record).length;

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

  return (
    <section className="space-y-8">
      <div className="overflow-hidden rounded-2xl bg-brand text-brandink">
        <div className="grid items-center gap-4 p-6 md:grid-cols-2 md:p-10">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest opacity-75">Blockchain sustainability intelligence</p>
            <h1 className="mt-2 font-serif text-3xl font-semibold leading-tight md:text-4xl">Understand the environmental footprint of blockchain.</h1>
            <p className="mt-3 opacity-90">
              A research workspace that keeps market activity and environmental evidence apart, so one is never mistaken for the other.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/explorer" className="inline-flex items-center gap-2 rounded-md bg-brandink px-4 py-2 text-sm font-medium text-brand hover:opacity-90">
                Explore Solana <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link to="/methodology" className="inline-flex items-center gap-2 rounded-md border border-current px-4 py-2 text-sm font-medium hover:bg-white/10">
                <BookOpen className="h-4 w-4" aria-hidden /> Read the methodology
              </Link>
            </div>
          </div>
          <ChainGraphic className="mx-auto w-full max-w-md" />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Explainer icon={<Activity className="h-5 w-5" aria-hidden />} title="Market and ecosystem activity" to="/explorer" cta="Open the explorer">
          Price, volume and Solana DEX pools from the CoinGecko API. These describe trading activity. They do not measure energy use or emissions.
        </Explainer>
        <Explainer icon={<Leaf className="h-5 w-5" aria-hidden />} title="Environmental evidence" to="/environment" cta="Review the evidence">
          Independently sourced estimates, each with its period, method and boundary. Anything unsourced reads "Data unavailable", never zero.
        </Explainer>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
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
        <Card icon={<Leaf className="h-4 w-4" aria-hidden />} title="Environmental evidence coverage">
          <p className="num text-2xl font-semibold">
            {covered} <span className="text-base font-normal text-muted">of {cells.length} metric slots sourced</span>
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface2" role="img" aria-label={`${covered} of ${cells.length} metric slots sourced`}>
            <div className="h-full rounded-full bg-accent" style={{ width: `${(covered / cells.length) * 100}%` }} />
          </div>
          <p className="mt-2 text-sm text-muted">
            <Link className="underline" to="/environment">Manage evidence</Link>
          </p>
        </Card>
        <Card icon={<Library className="h-4 w-4" aria-hidden />} title="Registered sources">
          <p className="num text-2xl font-semibold">{sources.length}</p>
          <p className="text-sm text-muted">{METRICS.length} metrics tracked per network</p>
        </Card>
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

function Card({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-medium text-muted">
        <span className="rounded-md bg-sage p-1.5 text-accent">{icon}</span> {title}
      </h2>
      {children}
    </div>
  );
}

function Explainer({ icon, title, to, cta, children }: { icon: ReactNode; title: string; to: string; cta: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <span className="inline-flex rounded-lg bg-sage p-2 text-accent">{icon}</span>
      <h2 className="mt-3 font-serif text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-muted">{children}</p>
      <Link to={to} className="mt-3 inline-flex items-center gap-1 text-sm font-medium underline">
        {cta} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
      </Link>
    </div>
  );
}
