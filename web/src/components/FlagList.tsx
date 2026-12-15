import { AlertTriangle, Info, XCircle } from 'lucide-react';
import type { DataQualityFlag } from '../domain/flags';

const STYLE = {
  info: { cls: 'bg-infobg text-infoink', Icon: Info, label: 'Info' },
  warning: { cls: 'bg-warnbg text-warnink', Icon: AlertTriangle, label: 'Warning' },
  error: { cls: 'bg-errbg text-errink', Icon: XCircle, label: 'Error' },
} as const;

export function FlagList({ flags }: { flags: DataQualityFlag[] }) {
  if (flags.length === 0) return <p className="text-sm text-muted">No data-quality flags.</p>;
  return (
    <ul className="space-y-2">
      {flags.map((f) => {
        const { cls, Icon, label } = STYLE[f.severity];
        return (
          <li key={`${f.code}-${f.subject}`} className={`flex items-start gap-2 rounded-lg p-3 text-sm ${cls}`}>
            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>
              <strong>{label}: {f.subject}.</strong> {f.message}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
