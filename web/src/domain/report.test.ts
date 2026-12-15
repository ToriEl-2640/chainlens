import { describe, expect, it } from 'vitest';
import { csvCell, toCsv } from './csv';
import { buildReport, type ReportInput } from './report';
import type { EnvironmentalRecord, ResearchSource } from './evidence';

const base: ReportInput = {
  networkId: 'net-a',
  networkName: 'Net A',
  periodDays: 30,
  generatedAt: '2026-01-01T00:00:00.000Z',
  accessMode: 'demo',
  market: { data: { networkId: 'net-a', name: 'Net A', symbol: 'AAA', priceUsd: 2, marketCapUsd: null, volume24hUsd: 10, change24hPct: null, lastUpdated: null }, retrievedAt: '2026-01-01T00:00:00.000Z', stale: false },
  history: { data: { days: 30, points: [{ t: Date.UTC(2025, 11, 1), priceUsd: 1, marketCapUsd: null, volumeUsd: null }, { t: Date.UTC(2025, 11, 2), priceUsd: 2, marketCapUsd: null, volumeUsd: null }] }, retrievedAt: '2026-01-01T00:00:00.000Z', stale: false },
  pools: { data: [{ address: 'P1', name: '=HYPERLINK("x") / AAA', dex: null, liquidityUsd: 5, volume24hUsd: null, buys24h: null, sells24h: null, priceChange24hPct: null, createdAt: null }], retrievedAt: '2026-01-01T00:00:00.000Z', stale: false },
  records: [],
  sources: [],
};
const section = (r: ReturnType<typeof buildReport>, id: string) => r.sections.find((s) => s.id === id)!;

describe('csv', () => {
  it('quotes commas, quotes and newlines', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('a\nb')).toBe('"a\nb"');
  });
  it('neutralises formula injection in text but leaves numbers alone', () => {
    for (const s of ['=1+1', '+1', '-1', '@SUM(A1)', '\tx']) expect(csvCell(s).startsWith("'") || csvCell(s).startsWith('"\'')).toBe(true);
    expect(csvCell(-1.5)).toBe('-1.5');
    expect(csvCell(null)).toBe('');
  });
  it('joins rows with CRLF', () => {
    expect(toCsv(['a', 'b'], [[1, 'x']])).toBe('a,b\r\n1,x\r\n');
  });
});

describe('buildReport', () => {
  it('has all required sections', () => {
    const r = buildReport(base);
    expect(r.sections.map((s) => s.id)).toEqual(['summary', 'overview', 'activity', 'environment', 'history', 'methodology', 'limitations']);
    expect(r.generatedAt).toBe(base.generatedAt);
  });

  it('states that no environmental claim is made when there is no evidence, and never shows 0', () => {
    const r = buildReport(base);
    expect(section(r, 'summary').paragraphs.join(' ')).toMatch(/makes no statement about its energy use or emissions/);
    expect(section(r, 'environment').table!.rows.every((row) => row[1] === 'Data unavailable')).toBe(true);
    expect(r.csv.rows.some((row) => row[0] === 'environment')).toBe(false);
    expect(section(r, 'limitations').paragraphs.join(' ')).toMatch(/No environmental evidence/);
  });

  it('shows unavailable market fields as "Unavailable", not zero', () => {
    const text = section(buildReport(base), 'summary').paragraphs.join(' ');
    expect(text).toContain('market capitalisation of Unavailable');
  });

  it('notes missing CoinGecko data and keyless access in limitations', () => {
    const r = buildReport({ ...base, market: null, history: null, pools: null, accessMode: 'keyless' });
    const lim = section(r, 'limitations').paragraphs.join(' ');
    expect(lim).toMatch(/Market data was unavailable/);
    expect(lim).toMatch(/Historical market data was unavailable/);
    expect(lim).toMatch(/On-chain pool data was unavailable/);
    expect(lim).toMatch(/keyless/);
  });

  it('calculates history change only from provided values', () => {
    expect(section(buildReport(base), 'history').paragraphs[0]).toMatch(/\+100\.00%/);
  });

  it('includes sourced records, their references and csv rows', () => {
    const source: ResearchSource = { id: 's1', organisation: 'Org', title: 'Study', url: 'https://example.org/s', publicationDate: '2025-01-01', addedAt: '' };
    const rec: EnvironmentalRecord = { id: 'r', networkId: 'net-a', metric: 'energy_consumption', evidenceClass: 'published_estimate', value: 5, textValue: null, unit: 'MWh', measurementPeriod: { start: '2024-01-01', end: '2024-12-31' }, publicationDate: '2025-01-01', sourceId: 's1', methodology: 'm', boundary: 'ecosystem', updatedAt: '' };
    const r = buildReport({ ...base, records: [rec], sources: [source] });
    expect(r.references.map((x) => x.url)).toContain('https://example.org/s');
    expect(section(r, 'environment').table!.rows[0]).toContain('5 MWh');
    expect(r.csv.rows.find((x) => x[0] === 'environment')).toEqual(['environment', 'Energy consumption', 5, 'MWh', 'Org https://example.org/s', '2025-01-01']);
  });

  it('ignores records for other networks', () => {
    const rec = { id: 'r', networkId: 'other', metric: 'energy_consumption', evidenceClass: 'published_estimate', value: 5, textValue: null, unit: 'MWh', measurementPeriod: { start: '2024-01-01', end: '2024-12-31' }, publicationDate: '2025-01-01', sourceId: 's1', methodology: 'm', boundary: 'ecosystem', updatedAt: '' } as EnvironmentalRecord;
    expect(section(buildReport({ ...base, records: [rec] }), 'environment').table!.rows[0][1]).toBe('Data unavailable');
  });

  it('serialises untrusted text safely in csv', () => {
    const csv = toCsv(buildReport(base).csv.headers, buildReport(base).csv.rows);
    expect(csv).not.toMatch(/(^|,)=HYPERLINK/m);
  });
});
