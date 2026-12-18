const SAFE_DOWNLOAD_NAME_RE = /[^A-Za-z0-9._-]+/g;

export function sanitizeDownloadFilename(filename: string): string {
  const baseName = filename.replace(/\\/g, '/').split('/').pop() ?? 'documento.md';
  const withoutExt = baseName.replace(/\.md$/i, '');
  const sanitized = withoutExt.replace(SAFE_DOWNLOAD_NAME_RE, '-').replace(/^[._-]+|[._-]+$/g, '');
  return `${(sanitized || 'documento').slice(0, 80)}.md`;
}

export function downloadMarkdownFile(markdown: string, filename: string): void {
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = sanitizeDownloadFilename(filename);
  anchor.rel = 'noopener noreferrer';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  // Adia a revogação para não cancelar downloads iniciados de forma assíncrona.
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}
