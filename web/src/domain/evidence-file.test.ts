import { describe, expect, it } from 'vitest';
import bundle from '../../../evidence/solana-foundation-2024-09.json';
import { importBundle } from '../services/storage';

describe('evidence/solana-foundation-2024-09.json', () => {
  const result = importBundle(JSON.stringify(bundle));

  it('passes the app validation gate', () => {
    expect(result.ok).toBe(true);
  });

  it('attributes every valued record to the registered source', () => {
    if (!result.ok) throw new Error(result.error);
    const [source] = result.sources;
    expect(source.url).toMatch(/^https:\/\/solana\.com\//);
    for (const r of result.records) {
      expect(r.sourceId).toBe(source.id);
      expect(r.evidenceClass).not.toBe('verified_measurement');
    }
  });
});
