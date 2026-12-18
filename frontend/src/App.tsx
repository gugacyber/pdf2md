import type { FormEvent, ReactElement } from 'react';
import { useEffect, useRef, useState } from 'react';
import { ColophonFooter } from './components/ColophonFooter';
import { ConvertingSheet } from './components/ConvertingSheet';
import { DropZone } from './components/DropZone';
import { MarkdownPreview } from './components/MarkdownPreview';
import { Masthead } from './components/Masthead';
import { PrivacyDialog } from './components/PrivacyDialog';
import { RawMarkdownPane } from './components/RawMarkdownPane';
import { SpecLedger } from './components/SpecLedger';
import { StatusAlert } from './components/StatusAlert';
import { StudioToolbar } from './components/StudioToolbar';
import type { ViewMode } from './components/StudioToolbar';
import { ApiError, convertPdf } from './services/api';
import type { ConversionResponse } from './types/api';
import { useIsDesktop } from './utils/responsive';
import { validatePdfFile } from './utils/validation';

export function App(): ReactElement {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isConverting, setIsConverting] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<ConversionResponse | null>(null);
  const [durationMs, setDurationMs] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>('preview');
  const [wrapLines, setWrapLines] = useState(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const intakeHeadingRef = useRef<HTMLHeadingElement>(null);
  const shouldFocusIntakeRef = useRef(false);
  const isDesktop = useIsDesktop();
  const activeViewMode: ViewMode = viewMode === 'split' && !isDesktop ? 'preview' : viewMode;

  useEffect(() => {
    if (result === null && shouldFocusIntakeRef.current) {
      shouldFocusIntakeRef.current = false;
      intakeHeadingRef.current?.focus();
    }
  }, [result]);

  function handleFileSelect(file: File): void {
    setErrorMessage(null);
    setResult(null);
    setDurationMs(0);
    setStartedAt(null);
    setViewMode('preview');
    setWrapLines(false);

    const validationError = validatePdfFile(file);
    if (validationError) {
      setSelectedFile(null);
      setErrorMessage(validationError);
      return;
    }
    setSelectedFile(file);
  }

  function handleRemove(): void {
    setSelectedFile(null);
    setErrorMessage(null);
    setResult(null);
    setDurationMs(0);
    setStartedAt(null);
    setViewMode('preview');
    setWrapLines(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!selectedFile || isConverting) return;

    const start = performance.now();
    setStartedAt(start);
    setIsConverting(true);
    setErrorMessage(null);
    setResult(null);

    try {
      const converted = await convertPdf(selectedFile);
      const elapsed = performance.now() - start;
      setResult(converted);
      setDurationMs(elapsed);
      setViewMode('preview');
      setWrapLines(false);
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Ocorreu um erro inesperado durante a conversão.');
      }
    } finally {
      setIsConverting(false);
      setStartedAt(null);
    }
  }

  function handleNewPdf(): void {
    shouldFocusIntakeRef.current = true;
    setResult(null);
    setSelectedFile(null);
    setErrorMessage(null);
    setDurationMs(0);
    setStartedAt(null);
    setViewMode('preview');
    setWrapLines(false);
  }

  function openPrivacy(): void {
    setIsPrivacyOpen(true);
  }

  function closePrivacy(): void {
    setIsPrivacyOpen(false);
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <Masthead onOpenPrivacy={openPrivacy} />

      {result ? (
        <>
          <StudioToolbar
            result={result}
            durationMs={durationMs}
            viewMode={activeViewMode}
            onViewModeChange={setViewMode}
            wrapLines={wrapLines}
            onWrapLinesChange={setWrapLines}
            onNewPdf={handleNewPdf}
          />

          <main className="flex-1 pb-10">
            {result.warnings.length > 0 && (
              <div className="mx-auto max-w-[1440px] space-y-2 px-4 pt-4 sm:px-6">
                {result.warnings.map((warning, index) => (
                  <StatusAlert key={`${index}-${warning}`} variant="warning" message={warning} />
                ))}
              </div>
            )}

            <div className="mx-auto w-full max-w-[1440px] px-4 pt-4 sm:px-6">
              {activeViewMode === 'preview' && (
                <div
                  id="panel-preview"
                  role="tabpanel"
                  aria-labelledby="tab-preview"
                  tabIndex={0}
                  className="focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <MarkdownPreview markdown={result.markdown} layout="solo" />
                </div>
              )}
              {activeViewMode === 'raw' && (
                <div
                  id="panel-raw"
                  role="tabpanel"
                  aria-labelledby="tab-raw"
                  tabIndex={0}
                  className="focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <RawMarkdownPane markdown={result.markdown} wrapLines={wrapLines} />
                </div>
              )}
              {activeViewMode === 'split' && (
                <div
                  id="panel-split"
                  role="tabpanel"
                  aria-labelledby="tab-split"
                  tabIndex={0}
                  className="grid grid-cols-1 gap-4 focus-visible:outline-2 focus-visible:outline-accent lg:grid-cols-2"
                >
                  <MarkdownPreview markdown={result.markdown} layout="split" />
                  <RawMarkdownPane markdown={result.markdown} wrapLines={wrapLines} />
                </div>
              )}
            </div>
          </main>
        </>
      ) : (
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-12 pt-10 sm:px-6 sm:pt-14 lg:pt-20">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-16">
            <div className="lg:col-span-5">
              <h1
                ref={intakeHeadingRef}
                tabIndex={-1}
                className="font-display text-[clamp(2.25rem,4vw,3.25rem)] font-medium leading-[1.06] tracking-[-0.025em] text-ink outline-none"
              >
                PDF para Markdown, <span className="whitespace-nowrap">sem rastros.</span>
              </h1>
              <p className="mt-5 max-w-md font-sans text-[15px] leading-relaxed text-ink-muted">
                A estrutura do documento — títulos, listas, ênfase e tabelas GFM — é extraída em
                memória e limpa contra HTML e scripts.
              </p>
              <SpecLedger />
            </div>

            <form onSubmit={handleSubmit} className="min-w-0 lg:col-span-7">
              {isConverting && startedAt !== null ? (
                <ConvertingSheet startedAt={startedAt} />
              ) : (
                <DropZone
                  selectedFile={selectedFile}
                  disabled={isConverting}
                  onFileSelect={handleFileSelect}
                  onRemove={handleRemove}
                />
              )}
              {errorMessage && (
                <div className="mt-4">
                  <StatusAlert variant="error" message={errorMessage} />
                </div>
              )}
            </form>
          </div>
        </main>
      )}

      <ColophonFooter onOpenPrivacy={openPrivacy} />
      <PrivacyDialog open={isPrivacyOpen} onClose={closePrivacy} />
    </div>
  );
}
