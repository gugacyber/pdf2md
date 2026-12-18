import type { ChangeEvent, DragEvent, ReactElement } from 'react';
import { useId, useState } from 'react';
import { formatBytes } from '../utils/validation';

interface DropZoneProps {
  readonly selectedFile: File | null;
  readonly disabled: boolean;
  readonly onFileSelect: (file: File) => void;
  readonly onRemove: () => void;
}

export function DropZone({
  selectedFile,
  disabled,
  onFileSelect,
  onRemove,
}: DropZoneProps): ReactElement {
  const inputId = useId();
  const hintId = `${inputId}-hint`;
  const [isDragging, setIsDragging] = useState(false);

  function handleChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    if (file) {
      onFileSelect(file);
    }
    event.target.value = '';
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    if (!disabled) setIsDragging(true);
  }

  function handleDragLeave(): void {
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const file = event.dataTransfer.files[0];
    if (file) {
      onFileSelect(file);
    }
  }

  const cornerTone = isDragging ? 'border-accent' : 'border-rule-strong';
  const sheetTone = isDragging
    ? 'border-dashed border-accent bg-accent-soft'
    : 'border-rule bg-sheet';

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={[
        'sheet-lift relative rounded-[2px] border p-6 transition-colors sm:p-8',
        sheetTone,
        disabled ? 'opacity-70' : '',
      ].join(' ')}
    >
      <span aria-hidden="true" className={`pointer-events-none absolute left-2 top-2 h-2 w-2 border-l border-t ${cornerTone}`} />
      <span aria-hidden="true" className={`pointer-events-none absolute right-2 top-2 h-2 w-2 border-r border-t ${cornerTone}`} />
      <span aria-hidden="true" className={`pointer-events-none absolute bottom-2 left-2 h-2 w-2 border-b border-l ${cornerTone}`} />
      <span aria-hidden="true" className={`pointer-events-none absolute bottom-2 right-2 h-2 w-2 border-b border-r ${cornerTone}`} />

      <input
        id={inputId}
        type="file"
        accept=".pdf,application/pdf"
        disabled={disabled}
        onChange={handleChange}
        className="sr-only"
        aria-describedby={selectedFile ? undefined : hintId}
      />

      {selectedFile ? (
        <div className="flex min-h-[14rem] flex-col justify-between gap-6">
          <div className="flex items-start justify-between gap-4">
            <span className="shrink-0 border border-ink px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-[0.12em] text-ink">
              PDF
            </span>
            <div className="min-w-0 text-right">
              <p className="break-all font-mono text-sm leading-snug text-ink">{selectedFile.name}</p>
              <p className="mt-1 font-mono text-xs tabular-nums text-ink-muted">
                {formatBytes(selectedFile.size)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t border-rule pt-4">
            <label
              htmlFor={inputId}
              className="cursor-pointer rounded-[2px] border border-rule-strong bg-sheet px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink"
            >
              Trocar arquivo
            </label>
            <button
              type="button"
              onClick={onRemove}
              disabled={disabled}
              className="rounded-[2px] px-2 py-1.5 text-xs font-medium text-ink-muted underline decoration-rule-strong underline-offset-[3px] transition-colors hover:text-accent hover:decoration-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              Remover
            </button>
          </div>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          className="flex min-h-[14rem] cursor-pointer flex-col items-center justify-center px-2 py-6 text-center"
        >
          <span className="font-display text-[1.65rem] font-medium leading-tight tracking-[-0.02em] text-ink">
            Clique para selecionar ou arraste seu PDF aqui
          </span>
          <span id={hintId} className="mt-3 font-mono text-[11px] leading-relaxed text-ink-muted sm:text-xs">
            Somente .pdf · máximo 10 MiB · até 100 páginas
          </span>
        </label>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
        <span className="font-mono text-[11px] text-ink-muted">
          {selectedFile ? 'Pronto para converter' : 'Aguardando arquivo'}
        </span>
        <button
          type="submit"
          disabled={!selectedFile || disabled}
          className="rounded-[2px] bg-accent px-4 py-2.5 text-sm font-medium text-sheet transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          Converter para Markdown
        </button>
      </div>
    </div>
  );
}
