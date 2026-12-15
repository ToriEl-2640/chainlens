import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';

interface Props {
  status: 'loading' | 'error' | 'empty' | 'ready';
  errorMessage?: string;
  emptyTitle?: string;
  emptyHint?: string;
  children: ReactNode;
}

/** Consistent loading, empty and error states for every data view. */
export function StateBoundary({ status, errorMessage, emptyTitle, emptyHint, children }: Props) {
  if (status === 'loading') {
    return (
      <div role="status" className="flex items-center gap-2 rounded-lg border border-line bg-surface p-6 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading…
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div role="alert" className="flex items-start gap-2 rounded-lg bg-errbg p-4 text-errink">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <p>{errorMessage ?? 'Something went wrong. Please try again.'}</p>
      </div>
    );
  }
  if (status === 'empty') {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-dashed border-line bg-surface p-6 text-muted">
        <Inbox className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <div>
          <p className="font-medium text-ink">{emptyTitle ?? 'Nothing here yet'}</p>
          {emptyHint ? <p className="text-sm">{emptyHint}</p> : null}
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
