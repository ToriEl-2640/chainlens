import { useEffect, useState } from 'react';
import { z } from 'zod';

const statusSchema = z.object({
  configured: z.boolean(),
  mode: z.enum(['keyless', 'demo', 'pro']),
  reachable: z.boolean().nullable(),
});
export type ApiStatus = z.infer<typeof statusSchema>;

export type StatusState =
  | { state: 'loading' }
  | { state: 'error' }
  | { state: 'ready'; status: ApiStatus; retrievedAt: string };

export function useStatus(): StatusState {
  const [value, setValue] = useState<StatusState>({ state: 'loading' });
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/status', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('status'))))
      .then((json) => {
        const parsed = statusSchema.parse(json);
        setValue({ state: 'ready', status: parsed, retrievedAt: new Date().toISOString() });
      })
      .catch((e) => {
        if (!controller.signal.aborted) setValue({ state: 'error' });
        void e;
      });
    return () => controller.abort();
  }, []);
  return value;
}
