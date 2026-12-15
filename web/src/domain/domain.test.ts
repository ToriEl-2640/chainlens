import { describe, expect, it } from 'vitest';
import { canCompare } from './comparability';
import {
  coverage,
  environmentalRecordSchema,
  formatRecordValue,
  makeMissingRecord,
  type EnvironmentalRecord,
} from './evidence';
import { convert, toCanonical, UnknownUnitError } from './units';
import { exportBundle, importBundle, loadRecords, saveRecords, type KeyValueStore } from '../services/storage';

// Synthetic values for validation tests only. They are never rendered as seed data.
function rec(over: Partial<EnvironmentalRecord> = {}): EnvironmentalRecord {
  return {
    id: 'r1',
    networkId: 'net-a',
    metric: 'energy_consumption',
    evidenceClass: 'published_estimate',
    value: 10,
    textValue: null,
    unit: 'MWh',
    measurementPeriod: { start: '2024-01-01', end: '2024-12-31' },
    publicationDate: '2025-02-01',
    sourceId: 's1',
    methodology: 'Synthetic test methodology',
    boundary: 'network_protocol',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...over,
  };
}

describe('units', () => {
  it('converts within a group', () => {
    expect(convert(1, 'GWh', 'MWh')).toBe(1000);
    expect(convert(1500, 'kgCO2e', 'tCO2e')).toBeCloseTo(1.5);
    expect(convert(2, 'kgCO2e/transaction', 'gCO2e/transaction')).toBe(2000);
  });
  it('round-trips', () => {
    expect(convert(convert(3.7, 'TWh', 'kWh'), 'kWh', 'TWh')).toBeCloseTo(3.7);
  });
  it('refuses unrelated groups and unknown units', () => {
    expect(() => convert(1, 'MWh', 'tCO2e')).toThrow();
    expect(() => convert(1, 'gCO2e/kWh', 'gCO2e/transaction')).toThrow();
    expect(() => toCanonical(1, 'horsepower')).toThrow(UnknownUnitError);
  });
});

describe('environmentalRecordSchema', () => {
  it('accepts a fully sourced record', () => {
    expect(environmentalRecordSchema.safeParse(rec()).success).toBe(true);
  });
  it.each(['sourceId', 'publicationDate', 'measurementPeriod', 'methodology', 'boundary', 'unit'] as const)(
    'rejects a valued record without %s',
    (field) => {
      expect(environmentalRecordSchema.safeParse(rec({ [field]: null })).success).toBe(false);
    },
  );
  it('rejects a valued record marked missing', () => {
    expect(environmentalRecordSchema.safeParse(rec({ evidenceClass: 'missing' })).success).toBe(false);
  });
  it('rejects a non-missing record without a value', () => {
    expect(environmentalRecordSchema.safeParse(rec({ value: null })).success).toBe(false);
  });
  it('rejects unknown units and unit/metric mismatches', () => {
    expect(environmentalRecordSchema.safeParse(rec({ unit: 'hp' })).success).toBe(false);
    expect(environmentalRecordSchema.safeParse(rec({ unit: 'tCO2e' })).success).toBe(false);
  });
  it('rejects negative values and inverted periods', () => {
    expect(environmentalRecordSchema.safeParse(rec({ value: -1 })).success).toBe(false);
    expect(environmentalRecordSchema.safeParse(rec({ measurementPeriod: { start: '2025-01-01', end: '2024-01-01' } })).success).toBe(false);
  });
  it('accepts a missing placeholder', () => {
    expect(environmentalRecordSchema.safeParse(makeMissingRecord('net-a', 'carbon_emissions')).success).toBe(true);
  });
  it('requires a sourced text value for consensus', () => {
    const base = rec({ metric: 'consensus', value: null, unit: null, textValue: 'Synthetic' });
    expect(environmentalRecordSchema.safeParse(base).success).toBe(true);
    expect(environmentalRecordSchema.safeParse({ ...base, sourceId: null }).success).toBe(false);
  });
});

describe('missing data handling', () => {
  it('renders "Data unavailable", never 0', () => {
    expect(formatRecordValue(null)).toBe('Data unavailable');
    expect(formatRecordValue(makeMissingRecord('n', 'energy_consumption'))).toBe('Data unavailable');
    expect(formatRecordValue(makeMissingRecord('n', 'energy_consumption'))).not.toMatch(/0/);
  });
  it('coverage has no record for networks without sourced data', () => {
    const cells = coverage(['net-a', 'net-b'], [rec()]);
    expect(cells.find((c) => c.networkId === 'net-a' && c.metric === 'energy_consumption')?.record).not.toBeNull();
    expect(cells.filter((c) => c.networkId === 'net-b').every((c) => c.record === null)).toBe(true);
  });
});

describe('canCompare', () => {
  it('allows compatible records', () => {
    expect(canCompare(rec(), rec({ id: 'r2', networkId: 'net-b', unit: 'GWh' }))).toEqual({ ok: true, warnings: [] });
  });
  it('withholds on each incompatibility', () => {
    const r = (x: Partial<EnvironmentalRecord>) => canCompare(rec(), rec({ id: 'r2', ...x }));
    expect(r({ boundary: 'ecosystem' })).toEqual({ ok: false, reasons: ['boundary_mismatch'] });
    expect(r({ measurementPeriod: { start: '2020-01-01', end: '2020-12-31' } })).toEqual({ ok: false, reasons: ['period_no_overlap'] });
    expect(r({ metric: 'carbon_emissions', unit: 'tCO2e' })).toEqual({ ok: false, reasons: ['metric_mismatch'] });
    expect(r({ value: null, evidenceClass: 'missing' })).toEqual({ ok: false, reasons: ['missing_value'] });
  });
  it('rejects different intensity denominators', () => {
    const a = rec({ metric: 'carbon_intensity', unit: 'gCO2e/kWh' });
    const b = rec({ id: 'r2', metric: 'carbon_intensity', unit: 'gCO2e/transaction' });
    expect(canCompare(a, b)).toEqual({ ok: false, reasons: ['unit_incompatible'] });
  });
  it('warns when measurement meets estimate', () => {
    const res = canCompare(rec({ evidenceClass: 'verified_measurement' }), rec({ id: 'r2' }));
    expect(res).toEqual({ ok: true, warnings: ['evidence_class_mismatch'] });
  });
  it('never returns ranking information', () => {
    const res = canCompare(rec(), rec({ id: 'r2' }));
    expect(Object.keys(res).sort()).toEqual(['ok', 'warnings']);
  });
});

describe('storage', () => {
  const memory = (): KeyValueStore & { data: Record<string, string> } => {
    const data: Record<string, string> = {};
    return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
  };
  it('discards corrupted entries and keeps valid ones', () => {
    const s = memory();
    saveRecords(s, [rec()]);
    const arr = JSON.parse(s.data['chainlens.records.v1']);
    arr.push({ id: 'bad', metric: 'energy_consumption' });
    s.data['chainlens.records.v1'] = JSON.stringify(arr);
    const res = loadRecords(s);
    expect(res.items).toHaveLength(1);
    expect(res.discarded).toBe(1);
  });
  it('survives non-JSON storage', () => {
    const s = memory();
    s.data['chainlens.records.v1'] = '{not json';
    expect(loadRecords(s)).toEqual({ items: [], discarded: 1 });
  });
  it('import is all-or-nothing and checks source references', () => {
    expect(importBundle('nope').ok).toBe(false);
    const json = exportBundle([], [rec()]);
    expect(importBundle(json).ok).toBe(false);
  });
});
