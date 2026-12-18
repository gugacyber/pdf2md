import type { ReactElement } from 'react';

interface MastheadProps {
  readonly onOpenPrivacy: () => void;
}

export function Masthead({ onOpenPrivacy }: MastheadProps): ReactElement {
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-rule bg-paper">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex items-center gap-2 text-ink">
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <path d="M4.5 3.5h7.8l3.2 3.2v13.8h-11V3.5Z" />
              <path d="M12.3 3.5v3.2h3.2" />
              <path d="M8.2 12.1 6.5 14l1.7 1.9M11 12.1l1.7 1.9-1.7 1.9" />
            </svg>
            <span className="font-mono text-sm font-medium tracking-[-0.02em]">pdf2md</span>
          </span>
          <span className="font-mono text-[11px] text-ink-muted">v0.2.0</span>
        </div>

        <div className="flex min-w-0 items-center gap-4">
          <p className="hidden font-mono text-[11px] tabular-nums text-ink-muted lg:block">
            10 MiB · 100 págs · sem HTML
          </p>
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="whitespace-nowrap font-sans text-xs font-medium text-ink underline decoration-rule-strong underline-offset-[3px] transition-colors hover:text-accent hover:decoration-accent"
          >
            Privacidade &amp; Segurança
          </button>
        </div>
      </div>
    </header>
  );
}
