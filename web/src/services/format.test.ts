import { describe, expect, it } from 'vitest';
import { formatInt, formatPct, formatUsd } from './format';

describe('format', () => {
  it('shows null as Unavailable, never 0', () => {
    expect(formatUsd(null)).toBe('Unavailable');
    expect(formatUsd(null, { compact: true })).toBe('Unavailable');
    expect(formatPct(null)).toBe('Unavailable');
    expect(formatInt(null)).toBe('Unavailable');
  });
  it('does not round tiny positive compact amounts down to $0', () => {
    expect(formatUsd(0.0017, { compact: true })).toBe('<$0.01');
  });
  it('shows a reported zero as $0', () => {
    expect(formatUsd(0, { compact: true })).toBe('$0');
  });
  it('compacts large amounts', () => {
    expect(formatUsd(3_020_000_000, { compact: true })).toBe('$3.02B');
  });
});
