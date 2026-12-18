import { FileCode2, Loader2, ShieldCheck } from 'lucide-react';
import type { FormEvent, ReactElement } from 'react';
import { useState } from 'react';
import { DropZone } from './components/DropZone';
import { MarkdownPreview } from './components/MarkdownPreview';
import { PrivacySecurityFooter } from './components/PrivacySecurityFooter';
import { StatusAlert } from './components/StatusAlert';
import { ApiError, convertPdf } from './services/api';
import type { ConversionResponse } from './types/api';
import { validatePdfFile } from './utils/validation';

export function App(): ReactElement {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isConverting, setIsConverting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<ConversionResponse | null>(null);

  function handleFileSelect(file: File): void {
    setErrorMessage(null);
    setResult(null);

    const validationError = validatePdfFile(file);
    if (validationError) {
      setSelectedFile(null);
      setErrorMessage(validationError);
      return;
    }
    setSelectedFile(file);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!selectedFile || isConverting) return;

    setIsConverting(true);
    setErrorMessage(null);
    setResult(null);

    try {
      const converted = await convertPdf(selectedFile);
      setResult(converted);
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Ocorreu um erro inesperado durante a conversão.');
      }
    } finally {
      setIsConverting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
        <header className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Processamento em memória • sem HTML bruto
            </div>
            <h1 className="flex items-center gap-2.5 text-3xl font-bold tracking-tight text-slate-50">
              <FileCode2 className="h-7 w-7 text-emerald-400" aria-hidden="true" />
              pdf2md
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Converta documentos PDF em Markdown limpo, preservando títulos, listas e ênfase.
            </p>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4">
          <DropZone
            selectedFile={selectedFile}
            disabled={isConverting}
            onFileSelect={handleFileSelect}
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!selectedFile || isConverting}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-emerald-400"
            >
              {isConverting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Convertendo...
                </>
              ) : (
                'Converter para Markdown'
              )}
            </button>
          </div>
        </form>

        <div className="mt-6 space-y-4">
          {errorMessage && <StatusAlert variant="error" message={errorMessage} />}
          {result?.warnings.map((warning, index) => (
            <StatusAlert key={`${index}-${warning}`} variant="warning" message={warning} />
          ))}
          {result && <MarkdownPreview result={result} />}
        </div>
      </main>

      <PrivacySecurityFooter />
    </div>
  );
}
