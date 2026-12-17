import { AlertTriangle, XCircle } from 'lucide-react';
import type { ReactElement } from 'react';

interface StatusAlertProps {
  readonly variant: 'error' | 'warning';
  readonly message: string;
}

export function StatusAlert({ variant, message }: StatusAlertProps): ReactElement {
  const isError = variant === 'error';
  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={
        isError
          ? 'flex items-start gap-3 rounded-xl border border-red-500/40 bg-red-950/50 px-4 py-3 text-sm text-red-100'
          : 'flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-950/40 px-4 py-3 text-sm text-amber-100'
      }
    >
      {isError ? (
        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
      ) : (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
      )}
      <span>{message}</span>
    </div>
  );
}
