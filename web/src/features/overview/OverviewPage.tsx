import { Link } from 'react-router-dom';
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
      flags.push({ code: 'not_configured', severity: 'info', subject: 'CoinGecko', message: 'No API key is configured. The server uses CoinGecko\'s keyless public API, which has very low shared rate limits.' });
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
    <section className="space-y-6">
      <header>
        <h1 className="font-serif text-2xl font-semibold">Overview</h1>
        <p className="text-muted">Research workspace for blockchain sustainability evidence.</p>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        <Card title="CoinGecko connection">
          <StateBoundary status={status.state === 'ready' ? 'ready' : status.state} errorMessage="The ChainLens server is not responding.">
            {status.state === 'ready' ? (
              <p>
                {status.status.mode === 'keyless'
                  ? 'Keyless public API (shared, low rate limits)'
                  : status.status.reachable
                    ? `Connected (${status.status.mode} plan)`
                    : 'Configured, not reachable'}
              </p>
            ) : null}
          </StateBoundary>
        </Card>
        <Card title="Environmental evidence coverage">
          <p className="num">
            {covered} of {cells.length} metric slots sourced
          </p>
          <p className="text-sm text-muted">
            <Link className="underline" to="/environment">Manage evidence</Link>
          </p>
        </Card>
        <Card title="Registered sources">
          <p className="num">{sources.length}</p>
          <p className="text-sm text-muted">{METRICS.length} metrics tracked per network</p>
        </Card>
      </div>

      <div>
        <h2 className="mb-2 font-semibold">Data-quality flags</h2>
        <FlagList flags={flags} />
      </div>

      <div>
        <h2 className="mb-2 font-semibold">Recent reports</h2>
        <StateBoundary status="empty" emptyTitle="No reports yet" emptyHint="Reports are generated on demand and are not stored. Open Research Reports to create one.">{null}</StateBoundary>
      </div>

      <p className="text-sm text-muted">
        ChainLens does not compute a sustainability score. Market and on-chain figures describe activity, not energy use or emissions.
      </p>
    </section>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <h2 className="mb-1 text-sm font-medium text-muted">{title}</h2>
      {children}
    </div>
  );
}
