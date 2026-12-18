import type { ReactElement } from 'react';
import { useMemo } from 'react';

export const MAX_NUMBERED_LINES = 5000;

export function countMarkdownLines(markdown: string): number {
  if (markdown.length === 0) return 0;
  let count = 1;
  for (let index = 0; index < markdown.length; index += 1) {
    if (markdown.charCodeAt(index) === 10) count += 1;
  }
  return count;
}

export function shouldNumberLines(markdown: string): boolean {
  return countMarkdownLines(markdown) <= MAX_NUMBERED_LINES;
}

interface RawMarkdownPaneProps {
  readonly markdown: string;
  readonly wrapLines: boolean;
}

export function RawMarkdownPane({ markdown, wrapLines }: RawMarkdownPaneProps): ReactElement {
  const numbered = shouldNumberLines(markdown);
  const lines = useMemo(
    () => (numbered ? markdown.split('\n') : []),
    [markdown, numbered],
  );
  const wrapClass = wrapLines ? 'whitespace-pre-wrap break-words' : 'whitespace-pre';

  return (
    <section
      aria-label="Código Markdown"
      data-wrap-lines={wrapLines ? 'true' : 'false'}
      data-line-numbers={numbered ? 'true' : 'false'}
      className="min-w-0 overflow-auto rounded-[2px] border border-rule bg-tray font-mono text-[13px] leading-[1.6] text-ink lg:h-[calc(100vh-11rem)]"
    >
      {markdown.length === 0 ? (
        <p className="px-5 py-6 font-sans text-sm text-ink-muted">
          Nenhum conteúdo textual foi extraído.
        </p>
      ) : numbered ? (
        <div className={wrapLines ? 'w-full' : 'w-max min-w-full'}>
          {lines.map((line, index) => (
            <div key={index} className={`flex min-h-[1.6em] ${wrapLines ? 'w-full' : 'w-max min-w-full'}`}>
              <span
                aria-hidden="true"
                className="w-11 shrink-0 select-none border-r border-rule px-2 text-right text-[11px] tabular-nums text-ink-muted"
              >
                {index + 1}
              </span>
              <span className={`min-w-0 flex-1 px-3 ${wrapClass}`}>{line}</span>
            </div>
          ))}
        </div>
      ) : (
        <>
          <p className="border-b border-rule px-4 py-2 font-sans text-[11px] text-ink-muted">
            numeração omitida em documento longo
          </p>
          <pre className={`m-0 p-4 ${wrapClass}`}>
            <code>{markdown}</code>
          </pre>
        </>
      )}
    </section>
  );
}
