export type Quantity = 'energy' | 'emissions' | 'intensity' | 'share';

interface UnitDef {
  quantity: Quantity;
  /** Group within a quantity that can be converted between (intensity needs the same denominator). */
  group: string;
  /** Multiplier to the canonical unit of its group. */
  toCanonical: number;
}

export const UNITS = {
  kWh: { quantity: 'energy', group: 'energy', toCanonical: 0.001 },
  MWh: { quantity: 'energy', group: 'energy', toCanonical: 1 },
  GWh: { quantity: 'energy', group: 'energy', toCanonical: 1_000 },
  TWh: { quantity: 'energy', group: 'energy', toCanonical: 1_000_000 },
  kgCO2e: { quantity: 'emissions', group: 'emissions', toCanonical: 0.001 },
  tCO2e: { quantity: 'emissions', group: 'emissions', toCanonical: 1 },
  ktCO2e: { quantity: 'emissions', group: 'emissions', toCanonical: 1_000 },
  MtCO2e: { quantity: 'emissions', group: 'emissions', toCanonical: 1_000_000 },
  'gCO2e/kWh': { quantity: 'intensity', group: 'per_kwh', toCanonical: 1 },
  'gCO2e/transaction': { quantity: 'intensity', group: 'per_transaction', toCanonical: 1 },
  'kgCO2e/transaction': { quantity: 'intensity', group: 'per_transaction', toCanonical: 1_000 },
  '%': { quantity: 'share', group: 'share', toCanonical: 1 },
} as const satisfies Record<string, UnitDef>;

export type Unit = keyof typeof UNITS;

export const CANONICAL_UNIT: Record<string, Unit> = {
  energy: 'MWh',
  emissions: 'tCO2e',
  per_kwh: 'gCO2e/kWh',
  per_transaction: 'gCO2e/transaction',
  share: '%',
};

export class UnknownUnitError extends Error {
  constructor(unit: string) {
    super(`Unknown unit: ${unit}`);
    this.name = 'UnknownUnitError';
  }
}

export function isUnit(value: string): value is Unit {
  return Object.prototype.hasOwnProperty.call(UNITS, value);
}

export function unitDef(unit: string): UnitDef {
  if (!isUnit(unit)) throw new UnknownUnitError(unit);
  return UNITS[unit];
}

export function canonicalUnitFor(unit: string): Unit {
  return CANONICAL_UNIT[unitDef(unit).group] as Unit;
}

/** Converts a value to the canonical unit of its group. Throws on unknown units. */
export function toCanonical(value: number, unit: string): number {
  return value * unitDef(unit).toCanonical;
}

/** Converts between two units of the same group. Throws if they are not convertible. */
export function convert(value: number, from: string, to: string): number {
  const a = unitDef(from);
  const b = unitDef(to);
  if (a.group !== b.group) throw new Error(`Cannot convert ${from} to ${to}`);
  return (value * a.toCanonical) / b.toCanonical;
}

export function areConvertible(a: string, b: string): boolean {
  return isUnit(a) && isUnit(b) && UNITS[a].group === UNITS[b].group;
}

export function unitsForQuantity(quantity: Quantity): Unit[] {
  return (Object.keys(UNITS) as Unit[]).filter((u) => UNITS[u].quantity === quantity);
}
