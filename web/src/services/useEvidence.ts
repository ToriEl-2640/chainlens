import { useCallback, useState } from 'react';
import type { EnvironmentalRecord, ResearchSource } from '../domain/evidence';
import { loadRecords, loadSources, saveRecords, saveSources } from './storage';

export function useEvidence() {
  const [initial] = useState(() => ({ records: loadRecords(localStorage), sources: loadSources(localStorage) }));
  const [records, setRecords] = useState<EnvironmentalRecord[]>(initial.records.items);
  const [sources, setSources] = useState<ResearchSource[]>(initial.sources.items);
  const discarded = initial.records.discarded + initial.sources.discarded;

  const updateRecords = useCallback((next: EnvironmentalRecord[]) => {
    setRecords(next);
    saveRecords(localStorage, next);
  }, []);
  const updateSources = useCallback((next: ResearchSource[]) => {
    setSources(next);
    saveSources(localStorage, next);
  }, []);

  return { records, sources, discarded, updateRecords, updateSources };
}
