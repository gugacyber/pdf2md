import { Lock, ShieldCheck } from 'lucide-react';
import type { ReactElement } from 'react';

export function PrivacySecurityFooter(): ReactElement {
  return (
    <footer
      aria-label="Privacidade e Segurança"
      className="mt-16 border-t border-slate-800/80 bg-slate-950/80"
    >
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Lock className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              Privacidade
            </h2>
            <ul className="space-y-1.5 text-xs leading-relaxed text-slate-400">
              <li>Processamento em memória: PDFs e resultados não são salvos em disco ou banco.</li>
              <li>Sem cookies, analytics, armazenamento local ou rastreadores.</li>
              <li>Download do arquivo .md gerado localmente no seu navegador.</li>
              <li>Logs da API registram apenas métricas numéricas, sem nome ou texto do PDF.</li>
            </ul>
          </section>

          <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-100">
              <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              Segurança
            </h2>
            <ul className="space-y-1.5 text-xs leading-relaxed text-slate-400">
              <li>Validação real do PDF (%PDF-), limite de 10 MiB / 100 páginas e bloqueio de arquivos com senha.</li>
              <li>Preview protegido contra XSS: sem HTML bruto, imagens externas não carregadas e links restritos a http, https e mailto.</li>
              <li>Cabeçalhos restritivos (CSP e no-referrer) e nome de download sanitizado.</li>
            </ul>
          </section>
        </div>

        <p className="mt-4 text-center text-[11px] text-slate-500">
          pdf2md • Código aberto sob licença MIT
        </p>
      </div>
    </footer>
  );
}
