import type { ReactElement } from 'react';

interface ColophonFooterProps {
  readonly onOpenPrivacy: () => void;
}

export function ColophonFooter({ onOpenPrivacy }: ColophonFooterProps): ReactElement {
  return (
    <footer className="mt-auto border-t border-rule bg-paper">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-4 font-mono text-[11px] leading-relaxed text-ink-muted sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
        <p className="lg:whitespace-nowrap">
          pdf2md v0.2.0 · processamento 100% em memória · sem cookies ou armazenamento local · Licença MIT
        </p>
        <button
          type="button"
          onClick={onOpenPrivacy}
          className="w-fit font-mono text-[11px] text-ink underline decoration-rule-strong underline-offset-[3px] transition-colors hover:text-accent hover:decoration-accent"
        >
          Privacidade &amp; Segurança
        </button>
      </div>
    </footer>
  );
}
