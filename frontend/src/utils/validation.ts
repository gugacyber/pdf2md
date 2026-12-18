export const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  '',
  'application/pdf',
  'application/x-pdf',
  'application/octet-stream',
]);

export function validatePdfFile(file: File): string | null {
  if (!file.name.toLowerCase().endsWith('.pdf')) {
    return 'Selecione apenas arquivos com extensão .pdf.';
  }
  if (file.size === 0) {
    return 'O arquivo selecionado está vazio.';
  }
  if (file.size > MAX_FILE_BYTES) {
    return 'O arquivo ultrapassa o limite máximo de 10 MiB.';
  }
  if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    return 'Tipo de arquivo inválido. Envie um documento PDF.';
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}
