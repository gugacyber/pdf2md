import type { ReactElement } from 'react';

const SPEC_ROWS: readonly (readonly [string, string])[] = [
  ['Processamento', '100% em RAM'],
  ['Isolamento', 'Subprocesso (CPU/RAM)'],
  ['Limites', '10 MiB · 100 páginas'],
  ['Saída', 'GFM · sem HTML / <img>'],
];

export function SpecLedger(): ReactElement {
  return (
    <dl className="mt-8 border-t border-rule">
      {SPEC_ROWS.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 border-b border-rule py-3">
          <dt className="font-sans text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
            {label}
          </dt>
          <dd className="text-right font-mono text-xs tabular-nums text-ink sm:text-[13px]">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
