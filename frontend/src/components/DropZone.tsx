import { FileText, Upload } from 'lucide-react';
import type { ChangeEvent, DragEvent, ReactElement } from 'react';
import { useId, useState } from 'react';
import { formatBytes } from '../utils/validation';

interface DropZoneProps {
  readonly selectedFile: File | null;
  readonly disabled: boolean;
  readonly onFileSelect: (file: File) => void;
}

export function DropZone({
  selectedFile,
  disabled,
  onFileSelect,
}: DropZoneProps): ReactElement {
  const inputId = useId();
  const [isDragging, setIsDragging] = useState(false);

  function handleChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    if (file) {
      onFileSelect(file);
    }
    event.target.value = '';
  }

  function handleDragOver(event: DragEvent<HTMLLabelElement>): void {
    event.preventDefault();
    if (!disabled) setIsDragging(true);
  }

  function handleDragLeave(): void {
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>): void {
    event.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const file = event.dataTransfer.files[0];
    if (file) {
      onFileSelect(file);
    }
  }

  return (
    <div>
      <label
        htmlFor={inputId}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={[
          'flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition focus-within:ring-2 focus-within:ring-emerald-400 focus-within:ring-offset-2 focus-within:ring-offset-slate-950',
          isDragging
            ? 'border-emerald-400 bg-emerald-500/10'
            : 'border-slate-700 bg-slate-900/60 hover:border-slate-500 hover:bg-slate-900',
          disabled ? 'pointer-events-none opacity-60' : '',
        ].join(' ')}
      >
        <input
          id={inputId}
          type="file"
          accept=".pdf,application/pdf"
          disabled={disabled}
          onChange={handleChange}
          className="sr-only"
          aria-describedby={`${inputId}-hint`}
        />
        <div className="mb-3 rounded-xl bg-slate-800 p-3 text-emerald-400">
          {selectedFile ? (
            <FileText className="h-6 w-6" aria-hidden="true" />
          ) : (
            <Upload className="h-6 w-6" aria-hidden="true" />
          )}
        </div>
        {selectedFile ? (
          <>
            <p className="font-medium text-slate-100">{selectedFile.name}</p>
            <p id={`${inputId}-hint`} className="mt-1 text-xs text-slate-400">
              {formatBytes(selectedFile.size)} — clique ou arraste outro PDF para substituir
            </p>
          </>
        ) : (
          <>
            <p className="font-medium text-slate-100">
              Clique para selecionar ou arraste seu PDF aqui
            </p>
            <p id={`${inputId}-hint`} className="mt-1 text-xs text-slate-400">
              Somente .pdf • máximo 10 MiB • até 100 páginas • processado em memória
            </p>
          </>
        )}
      </label>
    </div>
  );
}
