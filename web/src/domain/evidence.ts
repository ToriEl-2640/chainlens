import { z } from 'zod';
import { isUnit, unitDef, unitsForQuantity, type Quantity, type Unit } from './units';

export const EVIDENCE_CLASSES = [
  'verified_measurement',
  'published_estimate',
  'derived_calculation',
  'unverified_claim',
  'missing',
] as const;
export type EvidenceClass = (typeof EVIDENCE_CLASSES)[number];

export const EVIDENCE_CLASS_LABEL: Record<EvidenceClass, string> = {
  verified_measurement: 'Verified measurement',
  published_estimate: 'Published estimate',
  derived_calculation: 'Derived calculation',
  unverified_claim: 'Unverified claim',
  missing: 'Missing information',
};

export const METRICS = ['energy_consumption', 'carbon_emissions', 'carbon_intensity', 'energy_mix', 'consensus'] as const;
export type Metric = (typeof METRICS)[number];

export const METRIC_LABEL: Record<Metric, string> = {
  energy_consumption: 'Energy consumption',
  carbon_emissions: 'Carbon emissions',
  carbon_intensity: 'Carbon intensity',
  energy_mix: 'Energy mix',
  consensus: 'Consensus mechanism',
};

export const METRIC_QUANTITY: Record<Exclude<Metric, 'consensus'>, Quantity> = {
  energy_consumption: 'energy',
  carbon_emissions: 'emissions',
  carbon_intensity: 'intensity',
  energy_mix: 'share',
};

export const BOUNDARIES = ['network_protocol', 'network_plus_hardware', 'ecosystem', 'other'] as const;
export type Boundary = (typeof BOUNDARIES)[number];
export const BOUNDARY_LABEL: Record<Boundary, string> = {
  network_protocol: 'Protocol / validator nodes only',
  network_plus_hardware: 'Nodes plus supporting hardware',
  ecosystem: 'Wider ecosystem',
  other: 'Other (see methodology)',
};

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid date');
const httpUrl = z.string().url().refine((u) => /^https?:\/\//i.test(u), 'URL must start with http:// or https://');
const text = (max: number) => z.string().trim().max(max);

export const researchSourceSchema = z.object({
  id: z.string().min(1),
  organisation: text(200).min(1, 'Organisation is required'),
  title: text(300).min(1, 'Title is required'),
  url: httpUrl,
  publicationDate: isoDate,
  addedAt: z.string(),
});
export type ResearchSource = z.infer<typeof researchSourceSchema>;

export const measurementPeriodSchema = z
  .object({ start: isoDate, end: isoDate })
  .refine((p) => p.start <= p.end, 'Period start must not be after its end');

const baseRecordSchema = z.object({
  id: z.string().min(1),
  networkId: z.string().min(1),
  metric: z.enum(METRICS),
  evidenceClass: z.enum(EVIDENCE_CLASSES),
  value: z.number().finite().nullable(),
  textValue: text(200).nullable().default(null),
  unit: z.string().nullable(),
  measurementPeriod: measurementPeriodSchema.nullable(),
  publicationDate: isoDate.nullable(),
  sourceId: z.string().nullable(),
  methodology: text(2000).nullable(),
  boundary: z.enum(BOUNDARIES).nullable(),
  updatedAt: z.string(),
});

/**
 * The single validation gate for environmental records. The form, the importer
 * and the repository all use it. A record carrying a value must be fully sourced.
 */
export const environmentalRecordSchema = baseRecordSchema.superRefine((r, ctx) => {
  const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
  const hasValue = r.metric === 'consensus' ? !!r.textValue : r.value !== null;

  if (r.evidenceClass === 'missing') {
    if (r.value !== null || r.textValue) issue('evidenceClass', 'A record marked missing must not carry a value');
    return;
  }
  if (!hasValue) {
    issue(r.metric === 'consensus' ? 'textValue' : 'value', 'A value is required unless the evidence class is "missing"');
    return;
  }
  const required: Array<[string, unknown]> = [
    ['sourceId', r.sourceId],
    ['publicationDate', r.publicationDate],
    ['measurementPeriod', r.measurementPeriod],
    ['methodology', r.methodology && r.methodology.length > 0 ? r.methodology : null],
    ['boundary', r.boundary],
  ];
  if (r.metric !== 'consensus') required.push(['unit', r.unit]);
  for (const [path, v] of required) {
    if (v === null || v === undefined || v === '') issue(path, 'Required for any record that carries a value');
  }

  if (r.metric !== 'consensus' && r.unit) {
    if (!isUnit(r.unit)) {
      issue('unit', `Unrecognised unit "${r.unit}"`);
    } else {
      const expected = METRIC_QUANTITY[r.metric];
      if (unitDef(r.unit).quantity !== expected) {
        issue('unit', `Unit ${r.unit} does not fit ${METRIC_LABEL[r.metric]}`);
      }
    }
    if (r.metric === 'energy_mix' && r.value !== null && (r.value < 0 || r.value > 100)) {
      issue('value', 'A share must be between 0 and 100');
    } else if (r.value !== null && r.value < 0) {
      issue('value', 'Value must not be negative');
    }
  }
});
export type EnvironmentalRecord = z.infer<typeof environmentalRecordSchema>;

export function allowedUnits(metric: Metric): Unit[] {
  return metric === 'consensus' ? [] : unitsForQuantity(METRIC_QUANTITY[metric]);
}

export function hasValue(r: EnvironmentalRecord): boolean {
  return r.evidenceClass !== 'missing' && (r.metric === 'consensus' ? !!r.textValue : r.value !== null);
}

export function makeMissingRecord(networkId: string, metric: Metric, now = new Date()): EnvironmentalRecord {
  return {
    id: `missing-${networkId}-${metric}`,
    networkId,
    metric,
    evidenceClass: 'missing',
    value: null,
    textValue: null,
    unit: null,
    measurementPeriod: null,
    publicationDate: null,
    sourceId: null,
    methodology: null,
    boundary: null,
    updatedAt: now.toISOString(),
  };
}

export interface CoverageCell {
  networkId: string;
  metric: Metric;
  record: EnvironmentalRecord | null;
}

/** For every network and metric, the valued records available (or null). Never fabricates a value. */
export function coverage(networkIds: string[], records: EnvironmentalRecord[]): CoverageCell[] {
  return networkIds.flatMap((networkId) =>
    METRICS.map((metric) => ({
      networkId,
      metric,
      record: records.find((r) => r.networkId === networkId && r.metric === metric && hasValue(r)) ?? null,
    })),
  );
}

/** Formats a record's value for display. Missing values read "Data unavailable", never 0. */
export function formatRecordValue(r: EnvironmentalRecord | null): string {
  if (!r || !hasValue(r)) return 'Data unavailable';
  if (r.metric === 'consensus') return r.textValue ?? 'Data unavailable';
  return `${new Intl.NumberFormat('en', { maximumFractionDigits: 4 }).format(r.value as number)} ${r.unit}`;
}
