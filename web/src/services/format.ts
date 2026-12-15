const UNAVAILABLE = 'Unavailable';

export function formatUsd(n: number | null, opts: { compact?: boolean } = {}): string {
  if (n === null) return UNAVAILABLE;
  if (opts.compact) return new Intl.NumberFormat('en', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 }).format(n);
  const digits = Math.abs(n) >= 1 ? 2 : 6;
  return new Intl.NumberFormat('en', { style: 'currency', currency: 'USD', maximumFractionDigits: digits }).format(n);
}

export function formatPct(n: number | null): string {
  if (n === null) return UNAVAILABLE;
  return `${n > 0 ? '+' : ''}${n.toFixed(2)}%`;
}

export function formatInt(n: number | null): string {
  return n === null ? UNAVAILABLE : new Intl.NumberFormat('en').format(n);
}
