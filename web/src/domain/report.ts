import { EVIDENCE_CLASS_LABEL, METRICS, METRIC_LABEL, BOUNDARY_LABEL, formatRecordValue, hasValue, type EnvironmentalRecord, type ResearchSource } from './evidence';
import type { Cell } from './csv';
import type { MarketHistory, MarketSnapshot, PoolActivity } from '../services/api';
import { formatPct, formatUsd } from '../services/format';

export interface Fetched<T> {
  data: T;
  retrievedAt: string;
  stale: boolean;
}

export interface ReportInput {
  networkId: string;
  networkName: string;
  periodDays: number;
  generatedAt: string;
  accessMode: 'keyless' | 'demo' | 'pro';
  market: Fetched<MarketSnapshot> | null;
  history: Fetched<MarketHistory> | null;
  pools: Fetched<PoolActivity[]> | null;
  records: EnvironmentalRecord[];
  sources: ResearchSource[];
}

export interface ReportTable {
  headers: string[];
  rows: string[][];
}
export interface ReportSection {
  id: string;
  title: string;
  paragraphs: string[];
  table?: ReportTable;
}
export interface Report {
  title: string;
  generatedAt: string;
  sections: ReportSection[];
  references: Array<{ label: string; url: string }>;
  csv: { headers: string[]; rows: Cell[][] };
}

const day = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Pure function: same input, same report. Contains no environmental figures except sourced records. */
export function buildReport(i: ReportInput): Report {
  const envRecords = i.records.filter((r) => r.networkId === i.networkId && hasValue(r));
  const sourceById = new Map(i.sources.map((s) => [s.id, s]));
  const used = [...new Set(envRecords.map((r) => r.sourceId).filter((x): x is string => !!x))].flatMap((id) => sourceById.get(id) ?? []);
  const limitations: string[] = [];

  // --- history (derived from CoinGecko values only) ---
  let historyLine: string;
  const pts = i.history?.data.points.filter((p) => p.priceUsd !== null) ?? [];
  if (pts.length >= 2) {
    const a = pts[0];
    const b = pts[pts.length - 1];
    const pct = ((b.priceUsd! - a.priceUsd!) / a.priceUsd!) * 100;
    historyLine = `Between ${day(a.t)} and ${day(b.t)} the price moved from ${formatUsd(a.priceUsd)} to ${formatUsd(b.priceUsd)} (${formatPct(pct)}). This is a calculation from CoinGecko daily values.`;
  } else {
    historyLine = 'Historical price data was not available when this report was generated.';
    limitations.push('Historical market data was unavailable.');
  }

  // --- executive summary ---
  const summary: string[] = [];
  if (i.market) {
    const m = i.market.data;
    summary.push(`At retrieval, ${m.name} (${m.symbol}) traded at ${formatUsd(m.priceUsd)} with a market capitalisation of ${formatUsd(m.marketCapUsd, { compact: true })} and 24-hour trading volume of ${formatUsd(m.volume24hUsd, { compact: true })}.`);
  } else {
    summary.push(`CoinGecko market data for ${i.networkName} was not available when this report was generated.`);
    limitations.push('Market data was unavailable.');
  }
  if (i.pools) summary.push(`${i.pools.data.length} Solana DEX pools were retrieved as ecosystem activity indicators.`);
  else limitations.push('On-chain pool data was unavailable.');
  summary.push(
    envRecords.length > 0
      ? `${envRecords.length} sourced environmental record(s) are registered for ${i.networkName}. They come from the references listed below, and CoinGecko did not verify them.`
      : `No sourced environmental records are registered for ${i.networkName}, so this report makes no statement about its energy use or emissions.`,
  );
  if (envRecords.length === 0) limitations.push('No environmental evidence has been registered.');
  if (i.market?.stale || i.history?.stale || i.pools?.stale) limitations.push('Some CoinGecko data was served from a saved copy and may be out of date.');
  if (i.accessMode === 'keyless') limitations.push('Data was retrieved through CoinGecko\'s keyless public API, which is rate-limited and not intended for production.');

  const sections: ReportSection[] = [
    { id: 'summary', title: 'Executive summary', paragraphs: summary },
    {
      id: 'overview',
      title: 'Network overview',
      paragraphs: [`${i.networkName} is analysed through CoinGecko market data and on-chain DEX data. The report period for historical data is the last ${i.periodDays} days.`],
    },
    {
      id: 'activity',
      title: 'Market and ecosystem activity',
      paragraphs: ['These figures describe market and trading activity. They are not measurements of energy use or emissions.'],
      table: i.pools
        ? {
            headers: ['Pool', 'DEX', 'Liquidity (USD)', '24h volume (USD)', '24h buys', '24h sells'],
            rows: i.pools.data.map((p) => [p.name, p.dex ?? 'Unavailable', formatUsd(p.liquidityUsd, { compact: true }), formatUsd(p.volume24hUsd, { compact: true }), p.buys24h === null ? 'Unavailable' : String(p.buys24h), p.sells24h === null ? 'Unavailable' : String(p.sells24h)]),
          }
        : undefined,
    },
    {
      id: 'environment',
      title: 'Environmental evidence',
      paragraphs: envRecords.length === 0 ? ['Data unavailable. No sourced records have been registered for any metric.'] : ['Each value below is reproduced from the cited source with its stated period, methodology and boundary.'],
      table: {
        headers: ['Metric', 'Value', 'Evidence class', 'Period', 'Boundary', 'Source'],
        rows: METRICS.map((metric) => {
          const r = envRecords.find((x) => x.metric === metric) ?? null;
          const src = r?.sourceId ? sourceById.get(r.sourceId) : undefined;
          return [
            METRIC_LABEL[metric],
            formatRecordValue(r),
            r ? EVIDENCE_CLASS_LABEL[r.evidenceClass] : EVIDENCE_CLASS_LABEL.missing,
            r?.measurementPeriod ? `${r.measurementPeriod.start} to ${r.measurementPeriod.end}` : 'Data unavailable',
            r?.boundary ? BOUNDARY_LABEL[r.boundary] : 'Data unavailable',
            src ? `${src.organisation} (${src.publicationDate})` : 'None',
          ];
        }),
      },
    },
    { id: 'history', title: 'Historical comparisons', paragraphs: [historyLine] },
    {
      id: 'methodology',
      title: 'Methodology',
      paragraphs: [
        'Market and on-chain figures were retrieved from the CoinGecko API at the times shown below. Environmental figures are entered by researchers from independent publications and validated for source, date, period, unit, methodology and boundary before use.',
        'ChainLens does not estimate energy or emissions from price, volume, market capitalisation, liquidity or transaction counts.',
      ],
    },
    { id: 'limitations', title: 'Data limitations', paragraphs: limitations.length ? limitations : ['No data-quality flags were raised for this report.'] },
  ];

  const references = [
    { label: 'Data provided by CoinGecko', url: 'https://www.coingecko.com' },
    { label: 'On-chain data provided by GeckoTerminal', url: 'https://www.geckoterminal.com' },
    ...used.map((s) => ({ label: `${s.organisation}: ${s.title} (${s.publicationDate})`, url: s.url })),
  ];

  const retrieved = (f: { retrievedAt: string } | null) => f?.retrievedAt ?? null;
  const rows: Cell[][] = [];
  if (i.market) {
    const m = i.market.data;
    rows.push(
      ['market', 'price', m.priceUsd, 'USD', 'CoinGecko API', retrieved(i.market)],
      ['market', 'market_cap', m.marketCapUsd, 'USD', 'CoinGecko API', retrieved(i.market)],
      ['market', 'volume_24h', m.volume24hUsd, 'USD', 'CoinGecko API', retrieved(i.market)],
    );
  }
  for (const p of i.pools?.data ?? []) {
    rows.push(['pool', `${p.name} (${p.address}) liquidity`, p.liquidityUsd, 'USD', 'CoinGecko API (on-chain)', retrieved(i.pools)], ['pool', `${p.name} (${p.address}) volume_24h`, p.volume24hUsd, 'USD', 'CoinGecko API (on-chain)', retrieved(i.pools)]);
  }
  for (const pt of i.history?.data.points ?? []) rows.push(['history', `price ${day(pt.t)}`, pt.priceUsd, 'USD', 'CoinGecko API', retrieved(i.history)]);
  for (const r of envRecords) {
    const src = r.sourceId ? sourceById.get(r.sourceId) : undefined;
    rows.push(['environment', METRIC_LABEL[r.metric], r.metric === 'consensus' ? r.textValue : r.value, r.unit, `${src?.organisation ?? ''} ${src?.url ?? ''}`.trim(), r.publicationDate]);
  }

  return {
    title: `${i.networkName} research report`,
    generatedAt: i.generatedAt,
    sections,
    references,
    csv: { headers: ['section', 'item', 'value', 'unit', 'source', 'retrieved_or_published'], rows },
  };
}
