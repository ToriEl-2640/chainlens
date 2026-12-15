import { ChainDivider } from '../../components/ChainGraphic';
import { useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { StateBoundary } from '../../components/StateBoundary';
import {
  BOUNDARIES,
  BOUNDARY_LABEL,
  EVIDENCE_CLASSES,
  EVIDENCE_CLASS_LABEL,
  METRICS,
  METRIC_LABEL,
  allowedUnits,
  coverage,
  environmentalRecordSchema,
  formatRecordValue,
  researchSourceSchema,
  type EnvironmentalRecord,
  type Metric,
  type ResearchSource,
} from '../../domain/evidence';
import { SUPPORTED_NETWORKS } from '../../networks';
import { exportBundle, importBundle } from '../../services/storage';
import { useEvidence } from '../../services/useEvidence';

const input = 'w-full rounded-md border border-line bg-surface px-3 py-2';
type Errors = Record<string, string>;

function toErrors(issues: Array<{ path: Array<string | number>; message: string }>): Errors {
  const out: Errors = {};
  for (const i of issues) {
    const key = String(i.path[0] ?? 'form');
    out[key] ??= i.message;
  }
  return out;
}

export function EnvironmentPage() {
  const { records, sources, discarded, updateRecords, updateSources } = useEvidence();
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cells = coverage(SUPPORTED_NETWORKS.map((n) => n.id), records);
  const sourceById = new Map(sources.map((s) => [s.id, s]));

  function onExport() {
    const blob = new Blob([exportBundle(sources, records)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'chainlens-evidence.json';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function onImport(file: File | undefined) {
    if (!file) return;
    const result = importBundle(await file.text());
    if (!result.ok) {
      setMessage(result.error);
    } else {
      updateSources(result.sources);
      updateRecords(result.records);
      setMessage(`Imported ${result.sources.length} sources and ${result.records.length} records.`);
    }
    if (fileRef.current) fileRef.current.value = '';
  }

  return (
    <section className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold">Environmental Research</h1>
        <ChainDivider />
          <p className="max-w-2xl text-muted">
            Independently sourced evidence only. A value cannot be saved without its source, date, period, unit, methodology and boundary. Entries stay in this browser.
          </p>
        </div>
        <div className="flex gap-2">
          <button className="inline-flex items-center gap-1 rounded-md border border-line px-3 py-2 text-sm hover:bg-surface2" onClick={onExport}>
            <Download className="h-4 w-4" aria-hidden /> Export JSON
          </button>
          <button className="inline-flex items-center gap-1 rounded-md border border-line px-3 py-2 text-sm hover:bg-surface2" onClick={() => fileRef.current?.click()}>
            <Upload className="h-4 w-4" aria-hidden /> Import JSON
          </button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" aria-label="Import evidence file" onChange={(e) => void onImport(e.target.files?.[0])} />
        </div>
      </header>

      {message ? <p role="status" className="rounded-lg bg-infobg p-3 text-sm text-infoink">{message}</p> : null}
      {discarded > 0 ? <p role="alert" className="rounded-lg bg-warnbg p-3 text-sm text-warnink">{discarded} saved entries failed validation and were ignored.</p> : null}

      <div>
        <h2 className="mb-2 font-semibold">Evidence coverage</h2>
        <div className="overflow-x-auto rounded-lg border border-line" tabIndex={0} aria-label="Evidence coverage table">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-surface2">
              <tr>
                <th className="p-3">Network</th>
                <th className="p-3">Metric</th>
                <th className="p-3">Value</th>
                <th className="p-3">Evidence</th>
                <th className="p-3">Source</th>
              </tr>
            </thead>
            <tbody>
              {cells.map((c) => {
                const src = c.record?.sourceId ? sourceById.get(c.record.sourceId) : undefined;
                return (
                  <tr key={`${c.networkId}-${c.metric}`} className="border-t border-line">
                    <td className="p-3">{SUPPORTED_NETWORKS.find((n) => n.id === c.networkId)?.name}</td>
                    <td className="p-3">{METRIC_LABEL[c.metric]}</td>
                    <td className={`num p-3 ${c.record ? '' : 'text-muted'}`}>{formatRecordValue(c.record)}</td>
                    <td className="p-3">{c.record ? EVIDENCE_CLASS_LABEL[c.record.evidenceClass] : EVIDENCE_CLASS_LABEL.missing}</td>
                    <td className="p-3">
                      {src ? (
                        <a className="underline" href={src.url} target="_blank" rel="noopener noreferrer">{src.organisation}</a>
                      ) : (
                        <span className="text-muted">None</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <h2 className="font-semibold">Sources</h2>
          <StateBoundary status={sources.length === 0 ? 'empty' : 'ready'} emptyTitle="No sources registered" emptyHint="Add the original publication first, then attach records to it.">
            <ul className="space-y-2">
              {sources.map((s) => {
                const used = records.some((r) => r.sourceId === s.id);
                return (
                  <li key={s.id} className="flex items-start justify-between gap-2 rounded-lg border border-line bg-surface p-3 text-sm">
                    <span>
                      <a className="font-medium underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>
                      <br />
                      <span className="text-muted">{s.organisation} · published {s.publicationDate}</span>
                    </span>
                    <button
                      aria-label={`Delete source ${s.title}`}
                      title={used ? 'Remove the records that use this source first' : 'Delete source'}
                      disabled={used}
                      className="rounded-md p-1 hover:bg-surface2 disabled:opacity-40"
                      onClick={() => updateSources(sources.filter((x) => x.id !== s.id))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </StateBoundary>
          <SourceForm onAdd={(s) => updateSources([...sources, s])} />
        </div>

        <div className="space-y-3">
          <h2 className="font-semibold">Records</h2>
          <StateBoundary status={records.length === 0 ? 'empty' : 'ready'} emptyTitle="No records yet" emptyHint="Every metric currently reads Data unavailable.">
            <ul className="space-y-2">
              {records.map((r) => (
                <li key={r.id} className="flex items-start justify-between gap-2 rounded-lg border border-line bg-surface p-3 text-sm">
                  <span>
                    <strong>{METRIC_LABEL[r.metric]}</strong> · {formatRecordValue(r)}
                    <br />
                    <span className="text-muted">
                      {EVIDENCE_CLASS_LABEL[r.evidenceClass]} · {r.measurementPeriod ? `${r.measurementPeriod.start} to ${r.measurementPeriod.end}` : ''}
                    </span>
                  </span>
                  <button aria-label={`Delete ${METRIC_LABEL[r.metric]} record`} className="rounded-md p-1 hover:bg-surface2" onClick={() => updateRecords(records.filter((x) => x.id !== r.id))}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </StateBoundary>
          <RecordForm sources={sources} onAdd={(r) => updateRecords([...records, r])} />
        </div>
      </div>
    </section>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-muted">{label}</span>
      {children}
      {error ? <span role="alert" className="mt-1 block text-errink">{error}</span> : null}
    </label>
  );
}

function SourceForm({ onAdd }: { onAdd: (s: ResearchSource) => void }) {
  const [f, setF] = useState({ organisation: '', title: '', url: '', publicationDate: '' });
  const [errors, setErrors] = useState<Errors>({});
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = researchSourceSchema.safeParse({ ...f, id: crypto.randomUUID(), addedAt: new Date().toISOString() });
    if (!parsed.success) return setErrors(toErrors(parsed.error.issues));
    onAdd(parsed.data);
    setF({ organisation: '', title: '', url: '', publicationDate: '' });
    setErrors({});
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-line bg-surface p-4" aria-label="Add source">
      <h3 className="font-medium">Add a source</h3>
      <Field label="Organisation or author" error={errors.organisation}><input className={input} value={f.organisation} onChange={set('organisation')} /></Field>
      <Field label="Title" error={errors.title}><input className={input} value={f.title} onChange={set('title')} /></Field>
      <Field label="Original publication URL" error={errors.url}><input className={input} inputMode="url" value={f.url} onChange={set('url')} /></Field>
      <Field label="Publication date" error={errors.publicationDate}><input className={input} type="date" value={f.publicationDate} onChange={set('publicationDate')} /></Field>
      <button className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-brandink" type="submit">Add source</button>
    </form>
  );
}

function RecordForm({ sources, onAdd }: { sources: ResearchSource[]; onAdd: (r: EnvironmentalRecord) => void }) {
  const blank = {
    networkId: SUPPORTED_NETWORKS[0].id,
    metric: 'energy_consumption' as Metric,
    evidenceClass: 'published_estimate',
    value: '',
    unit: '',
    start: '',
    end: '',
    publicationDate: '',
    sourceId: '',
    boundary: '',
    methodology: '',
  };
  const [f, setF] = useState(blank);
  const [errors, setErrors] = useState<Errors>({});
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const units = allowedUnits(f.metric);
  const isConsensus = f.metric === 'consensus';

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const candidate = {
      id: crypto.randomUUID(),
      networkId: f.networkId,
      metric: f.metric,
      evidenceClass: f.evidenceClass,
      value: isConsensus || f.value.trim() === '' ? null : Number(f.value),
      textValue: isConsensus && f.value.trim() ? f.value.trim() : null,
      unit: isConsensus ? null : f.unit || null,
      measurementPeriod: f.start && f.end ? { start: f.start, end: f.end } : null,
      publicationDate: f.publicationDate || null,
      sourceId: f.sourceId || null,
      methodology: f.methodology.trim() || null,
      boundary: f.boundary || null,
      updatedAt: new Date().toISOString(),
    };
    const parsed = environmentalRecordSchema.safeParse(candidate);
    if (!parsed.success) return setErrors(toErrors(parsed.error.issues));
    onAdd(parsed.data);
    setF(blank);
    setErrors({});
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-line bg-surface p-4" aria-label="Add record">
      <h3 className="font-medium">Add a record</h3>
      {sources.length === 0 ? <p className="text-sm text-muted">Register a source first. Records cannot be saved without one.</p> : null}
      <Field label="Network"><select className={input} value={f.networkId} onChange={set('networkId')}>{SUPPORTED_NETWORKS.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}</select></Field>
      <Field label="Metric">
        <select className={input} value={f.metric} onChange={(e) => setF({ ...f, metric: e.target.value as Metric, unit: '', value: '' })}>
          {METRICS.map((m) => <option key={m} value={m}>{METRIC_LABEL[m]}</option>)}
        </select>
      </Field>
      <Field label="Evidence class" error={errors.evidenceClass}>
        <select className={input} value={f.evidenceClass} onChange={set('evidenceClass')}>
          {EVIDENCE_CLASSES.filter((c) => c !== 'missing').map((c) => <option key={c} value={c}>{EVIDENCE_CLASS_LABEL[c]}</option>)}
        </select>
      </Field>
      <Field label={isConsensus ? 'Consensus mechanism, as stated by the source' : 'Value as published'} error={errors.value ?? errors.textValue}>
        <input className={input} inputMode={isConsensus ? 'text' : 'decimal'} value={f.value} onChange={set('value')} />
      </Field>
      {!isConsensus ? (
        <Field label="Unit" error={errors.unit}>
          <select className={input} value={f.unit} onChange={set('unit')}>
            <option value="">Select a unit</option>
            {units.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </Field>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Period start" error={errors.measurementPeriod}><input className={input} type="date" value={f.start} onChange={set('start')} /></Field>
        <Field label="Period end"><input className={input} type="date" value={f.end} onChange={set('end')} /></Field>
      </div>
      <Field label="Publication date" error={errors.publicationDate}><input className={input} type="date" value={f.publicationDate} onChange={set('publicationDate')} /></Field>
      <Field label="Source" error={errors.sourceId}>
        <select className={input} value={f.sourceId} onChange={set('sourceId')}>
          <option value="">Select a source</option>
          {sources.map((s) => <option key={s.id} value={s.id}>{s.organisation}: {s.title}</option>)}
        </select>
      </Field>
      <Field label="System boundary" error={errors.boundary}>
        <select className={input} value={f.boundary} onChange={set('boundary')}>
          <option value="">Select a boundary</option>
          {BOUNDARIES.map((b) => <option key={b} value={b}>{BOUNDARY_LABEL[b]}</option>)}
        </select>
      </Field>
      <Field label="Methodology, as described by the source" error={errors.methodology}>
        <textarea className={input} rows={3} maxLength={2000} value={f.methodology} onChange={set('methodology')} />
      </Field>
      <button className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-brandink" type="submit">Add record</button>
    </form>
  );
}
