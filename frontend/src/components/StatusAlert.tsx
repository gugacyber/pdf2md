import type { ReactElement } from 'react';

interface StatusAlertProps {
  readonly variant: 'error' | 'warning';
  readonly message: string;
}

export function StatusAlert({ variant, message }: StatusAlertProps): ReactElement {
  const isError = variant === 'error';
  const tone = isError
    ? 'border-error bg-error-bg text-error'
    : 'border-warning bg-warning-bg text-warning';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={`border-l-2 px-4 py-2.5 text-sm leading-relaxed ${tone}`}
    >
      {message}
    </div>
  );
}
