import type { ReactElement } from 'react';
import { useEffect, useState } from 'react';
import { formatDecimalSeconds } from '../utils/format';

interface ElapsedTimerProps {
  readonly startedAt: number;
}

export function ElapsedTimer({ startedAt }: ElapsedTimerProps): ReactElement {
  const [elapsedMs, setElapsedMs] = useState(() => Math.max(0, performance.now() - startedAt));

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setElapsedMs(Math.max(0, performance.now() - startedAt));
    }, 100);
    return () => window.clearInterval(intervalId);
  }, [startedAt]);

  return <span className="font-mono text-xs tabular-nums text-ink-muted">{formatDecimalSeconds(elapsedMs)}s</span>;
}
