import { z } from 'zod';
import {
  environmentalRecordSchema,
  researchSourceSchema,
  type EnvironmentalRecord,
  type ResearchSource,
} from '../domain/evidence';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const KEYS = { records: 'chainlens.records.v1', sources: 'chainlens.sources.v1' } as const;

export interface LoadResult<T> {
  items: T[];
  /** Number of stored entries discarded because they failed validation. */
  discarded: number;
}

function load<T>(store: KeyValueStore, key: string, schema: z.ZodType<T, z.ZodTypeDef, unknown>): LoadResult<T> {
  const raw = store.getItem(key);
  if (!raw) return { items: [], discarded: 0 };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { items: [], discarded: 1 };
  }
  if (!Array.isArray(parsed)) return { items: [], discarded: 1 };
  const items: T[] = [];
  let discarded = 0;
  for (const entry of parsed) {
    const r = schema.safeParse(entry);
    if (r.success) items.push(r.data);
    else discarded += 1;
  }
  return { items, discarded };
}

export const loadRecords = (s: KeyValueStore) => load<EnvironmentalRecord>(s, KEYS.records, environmentalRecordSchema);
export const loadSources = (s: KeyValueStore) => load<ResearchSource>(s, KEYS.sources, researchSourceSchema);
export const saveRecords = (s: KeyValueStore, items: EnvironmentalRecord[]) => s.setItem(KEYS.records, JSON.stringify(items));
export const saveSources = (s: KeyValueStore, items: ResearchSource[]) => s.setItem(KEYS.sources, JSON.stringify(items));

const bundleSchema = z.object({
  version: z.literal(1),
  sources: z.array(researchSourceSchema),
  records: z.array(environmentalRecordSchema),
});

export function exportBundle(sources: ResearchSource[], records: EnvironmentalRecord[]): string {
  return JSON.stringify({ version: 1, sources, records }, null, 2);
}

export type ImportResult =
  | { ok: true; sources: ResearchSource[]; records: EnvironmentalRecord[] }
  | { ok: false; error: string };

/** Strict import: if anything fails validation, nothing is imported. */
export function importBundle(json: string): ImportResult {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { ok: false, error: 'File is not valid JSON.' };
  }
  const r = bundleSchema.safeParse(data);
  if (!r.success) {
    const first = r.error.issues[0];
    return { ok: false, error: `Invalid file: ${first.path.join('.')} ${first.message}` };
  }
  const sourceIds = new Set(r.data.sources.map((s) => s.id));
  const dangling = r.data.records.find((rec) => rec.sourceId && !sourceIds.has(rec.sourceId));
  if (dangling) return { ok: false, error: 'A record refers to a source that is not in the file.' };
  return { ok: true, sources: r.data.sources, records: r.data.records };
}
