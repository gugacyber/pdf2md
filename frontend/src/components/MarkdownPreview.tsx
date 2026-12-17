import { Check, Copy, Download } from 'lucide-react';
import type { ReactElement } from 'react';
import { useState } from 'react';
import Markdown, { defaultUrlTransform } from 'react-markdown';
import type { Components, UrlTransform } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { ConversionResponse } from '../types/api';
import { downloadMarkdownFile } from '../utils/download';

type ViewMode = 'preview' | 'raw';

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

export const safeUrlTransform: UrlTransform = (url) => {
  const normalized = defaultUrlTransform(url).trim();
  if (!normalized) return '';
  if (normalized.startsWith('#')) return normalized;
  try {
    const parsed = new URL(normalized);
    return ALLOWED_PROTOCOLS.has(parsed.protocol) ? parsed.toString() : '';
  } catch {
    return '';
  }
};

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1 className="mb-4 mt-2 border-b border-slate-800 pb-2 text-2xl font-bold text-slate-50">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-3 mt-6 text-xl font-semibold text-slate-100">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-2 mt-4 text-lg font-semibold text-slate-200">{children}</h3>
  ),
  p: ({ children }) => <p className="mb-3 leading-relaxed text-slate-300">{children}</p>,
  ul: ({ children }) => <ul className="mb-3 list-disc space-y-1 pl-6 text-slate-300">{children}</ul>,
  ol: ({ children }) => (
    <ol className="mb-3 list-decimal space-y-1 pl-6 text-slate-300">{children}</ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="my-4 border-l-4 border-emerald-500/60 pl-4 italic text-slate-300">
      {children}
    </blockquote>
  ),
  code: ({ children }) => (
    <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-sm text-emerald-300">
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre className="mb-4 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm">
      {children}
    </pre>
  ),
  hr: () => <hr className="my-6 border-slate-800" />,
  a: ({ href, children }) =>
    href ? (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-emerald-400 underline underline-offset-2 hover:text-emerald-300"
      >
        {children}
      </a>
    ) : (
      <span className="text-slate-300">{children}</span>
    ),
};

interface MarkdownPreviewProps {
  readonly result: ConversionResponse;
}

export function MarkdownPreview({ result }: MarkdownPreviewProps): ReactElement {
  const [viewMode, setViewMode] = useState<ViewMode>('preview');
  const [copied, setCopied] = useState(false);

  async function handleCopy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(result.markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      aria-label="Resultado da conversão"
      className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
        <div role="tablist" aria-label="Modo de visualização" className="flex gap-1 rounded-lg bg-slate-950 p-1">
          <button
            type="button"
            role="tab"
            id="tab-preview"
            aria-selected={viewMode === 'preview'}
            aria-controls="panel-output"
            onClick={() => setViewMode('preview')}
            className={[
              'rounded-md px-3 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-emerald-400',
              viewMode === 'preview'
                ? 'bg-slate-800 text-slate-50'
                : 'text-slate-400 hover:text-slate-200',
            ].join(' ')}
          >
            Pré-visualização
          </button>
          <button
            type="button"
            role="tab"
            id="tab-raw"
            aria-selected={viewMode === 'raw'}
            aria-controls="panel-output"
            onClick={() => setViewMode('raw')}
            className={[
              'rounded-md px-3 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-emerald-400',
              viewMode === 'raw'
                ? 'bg-slate-800 text-slate-50'
                : 'text-slate-400 hover:text-slate-200',
            ].join(' ')}
          >
            Código .md
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span>
            {result.page_count} {result.page_count === 1 ? 'página' : 'páginas'} •{' '}
            {result.char_count} caracteres
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-400"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                Copiado
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copiar
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => downloadMarkdownFile(result.markdown, result.filename)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-emerald-400"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Baixar {result.filename}
          </button>
        </div>
      </div>

      <div
        id="panel-output"
        role="tabpanel"
        aria-labelledby={viewMode === 'preview' ? 'tab-preview' : 'tab-raw'}
        className="max-h-[36rem] overflow-y-auto p-6"
      >
        {result.markdown.length === 0 ? (
          <p className="text-sm text-slate-400">Nenhum conteúdo textual foi extraído.</p>
        ) : viewMode === 'preview' ? (
          <Markdown
            remarkPlugins={[remarkGfm]}
            urlTransform={safeUrlTransform}
            components={markdownComponents}
          >
            {result.markdown}
          </Markdown>
        ) : (
          <pre className="whitespace-pre-wrap break-words font-mono text-sm leading-relaxed text-slate-200">
            <code>{result.markdown}</code>
          </pre>
        )}
      </div>
    </section>
  );
}
