import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, ReactElement } from 'react';
import { useEffect, useRef } from 'react';

interface PrivacyDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

export function PrivacyDialog({ open, onClose }: PrivacyDialogProps): ReactElement {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (!dialog.open) {
        try {
          if (typeof dialog.showModal === 'function') {
            dialog.showModal();
          } else {
            dialog.setAttribute('open', '');
          }
        } catch {
          dialog.setAttribute('open', '');
        }
      }
      closeButtonRef.current?.focus();
    } else {
      if (dialog.open) {
        try {
          if (typeof dialog.close === 'function') {
            dialog.close();
          } else {
            dialog.removeAttribute('open');
          }
        } catch {
          dialog.removeAttribute('open');
        }
      }
      previousFocusRef.current?.focus();
      previousFocusRef.current = null;
    }
  }, [open]);

  function handleBackdropClick(event: ReactMouseEvent<HTMLDialogElement>): void {
    if (event.target === event.currentTarget) {
      onClose();
    }
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDialogElement>): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="privacy-dialog-title"
      className="m-auto max-h-[85vh] w-[min(92vw,44rem)] overflow-y-auto rounded-[2px] border border-rule-strong bg-sheet p-0 text-ink shadow-none"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={handleBackdropClick}
      onKeyDown={handleKeyDown}
    >
      <div className="flex items-start justify-between gap-4 border-b border-rule bg-tray px-5 py-4 sm:px-6">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink-muted">
            Garantias do documento
          </p>
          <h2
            id="privacy-dialog-title"
            className="mt-1 font-display text-2xl font-medium leading-tight tracking-[-0.02em] text-ink"
          >
            Privacidade &amp; Segurança
          </h2>
        </div>
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          className="rounded-[2px] border border-rule-strong bg-sheet px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink"
        >
          Fechar
        </button>
      </div>

      <div className="grid gap-6 px-5 py-6 sm:grid-cols-2 sm:px-6">
        <section aria-labelledby="privacy-section-title">
          <h3
            id="privacy-section-title"
            className="font-display text-xl font-medium tracking-[-0.01em] text-ink"
          >
            Privacidade
          </h3>
          <ul className="mt-3 space-y-2.5 font-sans text-sm leading-relaxed text-ink-muted">
            <li className="border-l-2 border-rule pl-3">
              Processamento em memória: PDFs e resultados não são salvos em disco ou banco.
            </li>
            <li className="border-l-2 border-rule pl-3">
              Sem cookies, analytics, armazenamento local ou rastreadores.
            </li>
            <li className="border-l-2 border-rule pl-3">
              Download do arquivo .md gerado localmente no seu navegador.
            </li>
            <li className="border-l-2 border-rule pl-3">
              Logs da API registram apenas métricas numéricas, sem nome ou texto do PDF.
            </li>
          </ul>
        </section>

        <section aria-labelledby="security-section-title">
          <h3
            id="security-section-title"
            className="font-display text-xl font-medium tracking-[-0.01em] text-ink"
          >
            Segurança
          </h3>
          <ul className="mt-3 space-y-2.5 font-sans text-sm leading-relaxed text-ink-muted">
            <li className="border-l-2 border-rule pl-3">
              Validação real do PDF (%PDF-), limite de 10 MiB / 100 páginas e bloqueio de arquivos com
              senha.
            </li>
            <li className="border-l-2 border-rule pl-3">
              Preview protegido contra XSS: sem HTML bruto, imagens externas não carregadas e links
              restritos a http, https e mailto.
            </li>
            <li className="border-l-2 border-rule pl-3">
              Cabeçalhos restritivos (CSP e no-referrer) e nome de download sanitizado.
            </li>
          </ul>
        </section>
      </div>

      <div className="border-t border-rule px-5 py-3 font-mono text-[11px] text-ink-muted sm:px-6">
        Subprocesso isolado em memória · sem HTML bruto · sem rastreamento externo.
      </div>
    </dialog>
  );
}
