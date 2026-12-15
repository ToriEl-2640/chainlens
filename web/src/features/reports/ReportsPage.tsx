import { ChainDivider } from '../../components/ChainGraphic';
import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { StateBoundary } from '../../components/StateBoundary';
import { toCsv } from '../../domain/csv';
import { buildReport, type Fetched, type Report } from '../../domain/report';
import { SUPPORTED_NETWORKS } from '../../networks';
import { historySchema, marketSchema, poolsSchema, useApi, type ApiState } from '../../services/api';
import { useEvidence } from '../../services/useEvidence';
import { useStatus } from '../../services/useStatus';

function fetched<T>(s: ApiState<T>): Fetched<T> | null {
  return s.status === 'ready' ? { data: s.data, retrievedAt: s.meta.retrievedAt, stale: s.meta.stale } : null;
}

export function ReportsPage() {
  const [networkId, setNetworkId] = useState(SUPPORTED_NETWORKS[0].id);
  const [days, setDays] = useState(30);
  const [report, setReport] = useState<Report | null>(null);
  const status = useStatus();
  const { records, sources } = useEvidence();
  const market = useApi(`/api/market/${networkId}`, marketSchema);
  const history = useApi(`/api/market/${networkId}/history?days=${days}`, historySchema);
  const pools = useApi(`/api/onchain/${networkId}/pools`, poolsSchema);

  const network = SUPPORTED_NETWORKS.find((n) => n.id === networkId)!;
  const loading = market.status === 'loading' || history.status === 'loading' || pools.status === 'loading';

  function generate() {
    setReport(
      buildReport({
        networkId,
        networkName: network.name,
        periodDays: days,
        generatedAt: new Date().toISOString(),
        accessMode: status.state === 'ready' ? status.status.mode : 'keyless',
        market: fetched(market),
        history: fetched(history),
        pools: fetched(pools),
        records,
        sources,
      }),
    );
  }

  function downloadCsv() {
    if (!report) return;
    const blob = new Blob([toCsv(report.csv.headers, report.csv.rows)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `chainlens-${networkId}-${report.generatedAt.slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <section className="space-y-6">
      <header className="no-print">
        <h1 className="font-serif text-2xl font-semibold">Research Reports</h1>
        <ChainDivider />
        <p className="max-w-2xl text-muted">Generates a structured report from the data currently loaded. Nothing is estimated: unavailable data is stated as unavailable.</p>
      </header>

      <form className="no-print flex flex-wrap items-end gap-4 rounded-lg border border-line bg-surface p-4" onSubmit={(e) => { e.preventDefault(); generate(); }} aria-label="Report options">
        <label className="text-sm">
          <span className="mb-1 block text-muted">Network</span>
          <select className="rounded-md border border-line bg-surface px-3 py-2" value={networkId} onChange={(e) => { setNetworkId(e.target.value); setReport(null); }}>
            {SUPPORTED_NETWORKS.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-muted">Historical period</span>
          <select className="rounded-md border border-line bg-surface px-3 py-2" value={days} onChange={(e) => { setDays(Number(e.target.value)); setReport(null); }}>
            {[7, 30, 90].map((d) => <option key={d} value={d}>Last {d} days</option>)}
          </select>
        </label>
        <button type="submit" disabled={loading} className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-brandink disabled:opacity-50">
          {loading ? 'Loading data…' : 'Generate report'}
        </button>
      </form>

      {loading ? <p role="status" className="no-print text-sm text-muted">Waiting for CoinGecko data. In keyless mode this can take around 15 seconds.</p> : null}

      {report ? (
        <>
          <div className="no-print flex gap-2">
            <button className="inline-flex items-center gap-1 rounded-md border border-line px-3 py-2 text-sm hover:bg-surface2" onClick={downloadCsv}>
              <Download className="h-4 w-4" aria-hidden /> Export CSV
            </button>
            <button className="inline-flex items-center gap-1 rounded-md border border-line px-3 py-2 text-sm hover:bg-surface2" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden /> Save as PDF
            </button>
          </div>
          <ReportView report={report} />
        </>
      ) : (
        <div className="no-print">
          <StateBoundary status="empty" emptyTitle="No report generated yet" emptyHint="Choose a network and period, then generate.">{null}</StateBoundary>
        </div>
      )}
    </section>
  );
}

function ReportView({ report }: { report: Report }) {
  return (
    <article className="report space-y-6 rounded-lg border border-line bg-surface p-6" aria-label="Research report">
      <header>
        <h2 className="font-serif text-2xl font-semibold">{report.title}</h2>
        <p className="text-sm text-muted">Generated {new Date(report.generatedAt).toLocaleString()} ({report.generatedAt})</p>
      </header>
      {report.sections.map((s) => (
        <section key={s.id} aria-labelledby={`sec-${s.id}`}>
          <h3 id={`sec-${s.id}`} className="mb-2 font-semibold">{s.title}</h3>
          {s.paragraphs.map((p) => <p key={p} className="mb-2 text-sm">{p}</p>)}
          {s.table ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-surface2"><tr>{s.table.headers.map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
                <tbody>
                  {s.table.rows.map((r, i) => (
                    <tr key={i} className="border-t border-line">{r.map((c, j) => <td key={j} className="p-2">{c}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      ))}
      <section>
        <h3 className="mb-2 font-semibold">References</h3>
        <ul className="list-disc pl-5 text-sm">
          {report.references.map((r) => (
            <li key={r.url}><a className="underline" href={r.url} target="_blank" rel="noopener noreferrer">{r.label}</a> <span className="text-muted">{r.url}</span></li>
          ))}
        </ul>
      </section>
    </article>
  );
}
