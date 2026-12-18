import type { ReactElement } from 'react';
import { ElapsedTimer } from './ElapsedTimer';

interface ConvertingSheetProps {
  readonly startedAt: number;
}

export function ConvertingSheet({ startedAt }: ConvertingSheetProps): ReactElement {
  return (
    <div
      role="status"
      aria-live="polite"
      className="relative overflow-hidden rounded-[2px] border border-rule bg-sheet p-8 sm:p-10"
    >
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-rule">
        <div className="scan-line h-full w-1/3 bg-accent" />
      </div>
      <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink-muted">
        Conversão em andamento
      </p>
      <p className="mt-3 font-display text-2xl font-medium leading-tight tracking-[-0.02em] text-ink sm:text-[1.75rem]">
        Convertendo em subprocesso isolado…
      </p>
      <p className="mt-3 flex items-center gap-2 font-sans text-sm text-ink-muted">
        Extração em memória, aguarde o resultado.
        <ElapsedTimer startedAt={startedAt} />
      </p>
    </div>
  );
}
