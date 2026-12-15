import type { ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import type { ApiState } from '../services/api';
import { Attribution, type AttributionSource } from './Attribution';
import { StateBoundary } from './StateBoundary';

interface Props<T> {
  title: string;
  state: ApiState<T> & { reload: () => void };
  children: (data: T) => ReactNode;
  emptyWhen?: (data: T) => boolean;
  emptyTitle?: string;
  source?: AttributionSource;
}

/** Wraps a CoinGecko-backed view with loading, error, empty, stale and attribution handling. */
export function ApiPanel<T>({ title, state, children, emptyWhen, emptyTitle, source = 'market' }: Props<T>) {
  const ready = state.status === 'ready';
  const isEmpty = ready && emptyWhen?.(state.data);
  const forbidden = state.status === 'error' && state.error.code === 'forbidden';
  return (
    <section className="rounded-lg border border-line bg-surface p-4" aria-label={title}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        {state.status === 'error' ? (
          <button className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-sm hover:bg-surface2" onClick={state.reload}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Retry
          </button>
        ) : null}
      </div>
      <StateBoundary
        status={state.status === 'ready' ? (isEmpty ? 'empty' : 'ready') : state.status}
        errorMessage={
          state.status === 'error'
            ? forbidden
              ? 'Not available with the current CoinGecko access level.'
              : state.error.retryAfterSec
                ? `${state.error.message} (retry in about ${state.error.retryAfterSec}s)`
                : state.error.message
            : undefined
        }
        emptyTitle={emptyTitle ?? 'No data returned'}
      >
        {ready ? (
          <>
            {state.meta.stale ? (
              <p role="status" className="mb-3 rounded-md bg-warnbg p-2 text-sm text-warnink">
                Showing the last saved copy because CoinGecko could not be reached ({state.meta.staleReason}). It may be out of date.
              </p>
            ) : null}
            {children(state.data)}
            <div className="mt-3">
              <Attribution retrievedAt={state.meta.retrievedAt} source={source} />
            </div>
          </>
        ) : null}
      </StateBoundary>
    </section>
  );
}
