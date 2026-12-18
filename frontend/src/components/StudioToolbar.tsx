import type { KeyboardEvent as ReactKeyboardEvent, ReactElement, RefObject } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { ConversionResponse } from '../types/api';
import { downloadMarkdownFile } from '../utils/download';
import { formatDuration } from '../utils/format';
import { useIsDesktop } from '../utils/responsive';

export type ViewMode = 'preview' | 'raw' | 'split';

interface StudioToolbarProps {
  readonly result: ConversionResponse;
  readonly durationMs: number;
  readonly viewMode: ViewMode;
  readonly onViewModeChange: (mode: ViewMode) => void;
  readonly wrapLines: boolean;
  readonly onWrapLinesChange: (checked: boolean) => void;
  readonly onNewPdf: () => void;
}

const DESKTOP_TAB_ORDER: readonly ViewMode[] = ['preview', 'raw', 'split'];
const COMPACT_TAB_ORDER: readonly ViewMode[] = ['preview', 'raw'];

type CopyState = 'idle' | 'copied' | 'error';

export function StudioToolbar({
  result,
  durationMs,
  viewMode,
  onViewModeChange,
  wrapLines,
  onWrapLinesChange,
  onNewPdf,
}: StudioToolbarProps): ReactElement {
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const copyTimerRef = useRef<number | null>(null);
  const previewTabRef = useRef<HTMLButtonElement>(null);
  const rawTabRef = useRef<HTMLButtonElement>(null);
  const splitTabRef = useRef<HTMLButtonElement>(null);
  const isDesktop = useIsDesktop();
  const tabOrder = isDesktop ? DESKTOP_TAB_ORDER : COMPACT_TAB_ORDER;

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    },
    [],
  );

  function focusTab(mode: ViewMode): void {
    const refs: Record<ViewMode, RefObject<HTMLButtonElement | null>> = {
      preview: previewTabRef,
      raw: rawTabRef,
      split: splitTabRef,
    };
    refs[mode].current?.focus();
  }

  function selectMode(mode: ViewMode, moveFocus = false): void {
    onViewModeChange(mode);
    if (moveFocus) {
      focusTab(mode);
    }
  }

  function handleTabKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>): void {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();

    const currentIndex = Math.max(0, tabOrder.indexOf(viewMode));
    let nextIndex: number;
    if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = tabOrder.length - 1;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + tabOrder.length) % tabOrder.length;
    } else {
      nextIndex = (currentIndex + 1) % tabOrder.length;
    }

    const nextMode = tabOrder[nextIndex];
    if (nextMode) {
      selectMode(nextMode, true);
    }
  }

  async function handleCopy(): Promise<void> {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    try {
      await navigator.clipboard.writeText(result.markdown);
      setCopyState('copied');
    } catch {
      setCopyState('error');
    }
    copyTimerRef.current = window.setTimeout(() => setCopyState('idle'), 2000);
  }

  const tabBase =
    'rounded-[2px] px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2';
  const activeTab = 'bg-ink text-sheet';
  const inactiveTab = 'text-ink-muted hover:text-ink';

  return (
    <div className="sticky top-14 z-20 border-b border-rule bg-paper">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 sm:px-6">
        <div className="min-w-0 flex-1 basis-[15rem]">
          <p className="break-all font-mono text-xs font-medium leading-snug text-ink">
            {result.filename}
          </p>
          <p className="mt-1 font-mono text-[11px] tabular-nums text-ink-muted">
            {result.page_count} {result.page_count === 1 ? 'página' : 'páginas'} ·{' '}
            {result.char_count.toLocaleString('pt-BR')} caracteres · {formatDuration(durationMs)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Modo de visualização"
            className="inline-flex rounded-[2px] border border-rule bg-sheet p-0.5"
          >
            <button
              ref={previewTabRef}
              type="button"
              role="tab"
              id="tab-preview"
              aria-selected={viewMode === 'preview'}
              aria-controls="panel-preview"
              tabIndex={viewMode === 'preview' ? 0 : -1}
              onClick={() => selectMode('preview')}
              onKeyDown={handleTabKeyDown}
              className={`${tabBase} ${viewMode === 'preview' ? activeTab : inactiveTab}`}
            >
              Pré-visualização
            </button>
            <button
              ref={rawTabRef}
              type="button"
              role="tab"
              id="tab-raw"
              aria-selected={viewMode === 'raw'}
              aria-controls="panel-raw"
              tabIndex={viewMode === 'raw' ? 0 : -1}
              onClick={() => selectMode('raw')}
              onKeyDown={handleTabKeyDown}
              className={`${tabBase} ${viewMode === 'raw' ? activeTab : inactiveTab}`}
            >
              Código .md
            </button>
            {isDesktop && (
              <button
                ref={splitTabRef}
                type="button"
                role="tab"
                id="tab-split"
                aria-selected={viewMode === 'split'}
                aria-controls="panel-split"
                tabIndex={viewMode === 'split' ? 0 : -1}
                onClick={() => selectMode('split')}
                onKeyDown={handleTabKeyDown}
                className={`${tabBase} ${viewMode === 'split' ? activeTab : inactiveTab}`}
              >
                Lado a lado
              </button>
            )}
          </div>

          {(viewMode === 'raw' || viewMode === 'split') && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-muted">
              <input
                type="checkbox"
                checked={wrapLines}
                onChange={(event) => onWrapLinesChange(event.target.checked)}
                className="h-3.5 w-3.5 accent-accent"
              />
              Quebrar linha
            </label>
          )}

          <span aria-hidden="true" className="hidden h-5 w-px bg-rule-strong sm:block" />

          <button
            type="button"
            onClick={onNewPdf}
            className="rounded-[2px] border border-rule-strong bg-sheet px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink"
          >
            Novo PDF
          </button>

          <button
            type="button"
            onClick={handleCopy}
            aria-live="polite"
            className="rounded-[2px] border border-rule-strong bg-sheet px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink"
          >
            {copyState === 'copied' ? 'Copiado' : copyState === 'error' ? 'Falha ao copiar' : 'Copiar'}
          </button>

          <button
            type="button"
            onClick={() => downloadMarkdownFile(result.markdown, result.filename)}
            className="rounded-[2px] bg-accent px-3 py-1.5 text-xs font-medium text-sheet transition-colors hover:bg-accent-hover"
          >
            Baixar {result.filename}
          </button>
        </div>
      </div>
    </div>
  );
}
