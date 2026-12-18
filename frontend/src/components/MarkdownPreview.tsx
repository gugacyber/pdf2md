import type { ReactElement } from 'react';
import { useMemo } from 'react';
import Markdown, { defaultUrlTransform } from 'react-markdown';
import type { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

export function safeUrlTransform(url: string): string {
  const normalized = defaultUrlTransform(url).trim();
  if (!normalized) return '';
  if (normalized.startsWith('#')) return normalized;
  try {
    const parsed = new URL(normalized);
    return ALLOWED_PROTOCOLS.has(parsed.protocol) ? parsed.toString() : '';
  } catch {
    return '';
  }
}

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1 className="mb-5 mt-1 border-b border-rule pb-2 font-display text-[2rem] font-medium leading-tight tracking-[-0.02em] text-ink">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-3 mt-7 font-display text-[1.55rem] font-medium leading-tight tracking-[-0.015em] text-ink">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-2 mt-5 font-display text-[1.25rem] font-medium leading-snug text-ink">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="mb-2 mt-4 font-display text-[1.1rem] font-medium leading-snug text-ink">
      {children}
    </h4>
  ),
  p: ({ children }) => (
    <p className="mb-4 font-display text-[1.05rem] leading-[1.72] text-ink">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="mb-4 list-disc space-y-1 pl-6 font-display text-[1.05rem] leading-[1.7] text-ink marker:text-accent">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-4 list-decimal space-y-1 pl-6 font-display text-[1.05rem] leading-[1.7] text-ink marker:text-ink-muted">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="pl-1">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="my-5 border-l-2 border-accent pl-4 font-display italic text-ink-muted">
      {children}
    </blockquote>
  ),
  code: ({ children }) => (
    <code className="rounded-[2px] border border-rule bg-tray px-1.5 py-0.5 font-mono text-[0.82em] text-ink">
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre className="mb-5 overflow-x-auto rounded-[2px] border border-carbon-border bg-carbon p-4 font-mono text-[13px] leading-[1.6] text-carbon-text">
      {children}
    </pre>
  ),
  table: ({ children }) => (
    <div className="mb-5 overflow-x-auto border border-rule">
      <table className="w-full border-collapse text-left font-sans text-sm tabular-nums text-ink">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="border-b border-rule-strong bg-tray text-ink">{children}</thead>
  ),
  tbody: ({ children }) => <tbody className="divide-y divide-rule">{children}</tbody>,
  tr: ({ children }) => <tr className="align-top">{children}</tr>,
  th: ({ children }) => (
    <th scope="col" className="whitespace-nowrap px-3 py-2.5 font-medium text-ink">
      {children}
    </th>
  ),
  td: ({ children }) => <td className="px-3 py-2.5 leading-relaxed">{children}</td>,
  hr: () => <hr className="my-7 border-rule" />,
  a: ({ href, children }) =>
    href ? (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-accent underline decoration-1 underline-offset-[3px] hover:text-accent-hover"
      >
        {children}
      </a>
    ) : (
      <span className="text-ink-muted">{children}</span>
    ),
  // Nao carrega imagens externas no preview: evita requisicoes de rastreamento.
  img: ({ alt }) => (
    <span className="my-2 inline-block rounded-[2px] border border-dashed border-rule-strong bg-tray px-2 py-1 font-mono text-xs text-ink-muted">
      {alt ? `[imagem omitida por segurança: ${alt}]` : '[imagem omitida por segurança]'}
    </span>
  ),
};

interface MarkdownPreviewProps {
  readonly markdown: string;
  readonly layout: 'solo' | 'split';
}

export function MarkdownPreview({ markdown, layout }: MarkdownPreviewProps): ReactElement {
  const rendered = useMemo(
    () => (
      <Markdown
        remarkPlugins={[remarkGfm]}
        urlTransform={safeUrlTransform}
        components={markdownComponents}
      >
        {markdown}
      </Markdown>
    ),
    [markdown],
  );

  return (
    <section
      aria-label="Pré-visualização do Markdown"
      className="min-w-0 rounded-[2px] border border-rule bg-sheet lg:h-[calc(100vh-11rem)] lg:overflow-y-auto"
    >
      <div
        className={
          layout === 'solo'
            ? 'mx-auto max-w-[68ch] px-5 py-7 sm:px-8 sm:py-10'
            : 'px-5 py-6 sm:px-7 xl:px-8'
        }
      >
        {markdown.length === 0 ? (
          <p className="font-sans text-sm text-ink-muted">Nenhum conteúdo textual foi extraído.</p>
        ) : (
          <div className="markdown-body break-words">{rendered}</div>
        )}
      </div>
    </section>
  );
}
