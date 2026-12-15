import { type EnvironmentalRecord, hasValue } from './evidence';
import { areConvertible, unitDef } from './units';

export type IncompatibilityReason =
  | 'missing_value'
  | 'metric_mismatch'
  | 'unit_incompatible'
  | 'boundary_mismatch'
  | 'period_no_overlap'
  | 'evidence_class_mismatch';

export const REASON_TEXT: Record<IncompatibilityReason, string> = {
  missing_value: 'At least one side has no sourced value.',
  metric_mismatch: 'The records describe different metrics.',
  unit_incompatible: 'The units cannot be converted to one another (for example different denominators).',
  boundary_mismatch: 'The studies use different system boundaries.',
  period_no_overlap: 'The measurement periods do not overlap.',
  evidence_class_mismatch: 'One is a measurement and the other an estimate or calculation.',
};

export type ComparisonResult = { ok: true; warnings: IncompatibilityReason[] } | { ok: false; reasons: IncompatibilityReason[] };

/**
 * Decides whether two environmental records may be shown side by side.
 * Blocking reasons withhold the comparison. Evidence-class mismatch is a warning.
 */
export function canCompare(a: EnvironmentalRecord, b: EnvironmentalRecord): ComparisonResult {
  if (!hasValue(a) || !hasValue(b)) return { ok: false, reasons: ['missing_value'] };

  const reasons: IncompatibilityReason[] = [];
  if (a.metric !== b.metric) {
    return { ok: false, reasons: ['metric_mismatch'] };
  }
  if (a.metric !== 'consensus') {
    if (!a.unit || !b.unit || !areConvertible(a.unit, b.unit) || unitDef(a.unit).quantity !== unitDef(b.unit).quantity) {
      reasons.push('unit_incompatible');
    }
  }
  if (a.boundary !== b.boundary) reasons.push('boundary_mismatch');
  if (!a.measurementPeriod || !b.measurementPeriod || a.measurementPeriod.start > b.measurementPeriod.end || b.measurementPeriod.start > a.measurementPeriod.end) {
    reasons.push('period_no_overlap');
  }
  if (reasons.length > 0) return { ok: false, reasons };

  const warnings: IncompatibilityReason[] = [];
  const measured = (c: string) => c === 'verified_measurement';
  if (measured(a.evidenceClass) !== measured(b.evidenceClass)) warnings.push('evidence_class_mismatch');
  return { ok: true, warnings };
}
