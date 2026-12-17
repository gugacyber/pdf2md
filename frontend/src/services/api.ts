import type { ApiErrorPayload, ConversionResponse } from '../types/api';

const REQUEST_TIMEOUT_MS = 30_000;

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function extractErrorMessage(response: Response): Promise<string> {
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      const payload = (await response.json()) as ApiErrorPayload;
      if (typeof payload.detail === 'string' && payload.detail.trim().length > 0) {
        return payload.detail;
      }
    } catch {
      return `Falha ao converter o arquivo (HTTP ${response.status}).`;
    }
  }
  return `Falha ao converter o arquivo (HTTP ${response.status}).`;
}

function isConversionResponse(value: unknown): value is ConversionResponse {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.markdown === 'string' &&
    typeof candidate.filename === 'string' &&
    typeof candidate.page_count === 'number' &&
    typeof candidate.char_count === 'number' &&
    Array.isArray(candidate.warnings) &&
    candidate.warnings.every((item) => typeof item === 'string')
  );
}

export async function convertPdf(file: File): Promise<ConversionResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch('/api/convert', {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ApiError(await extractErrorMessage(response), response.status);
    }

    const data: unknown = await response.json();
    if (!isConversionResponse(data)) {
      throw new ApiError('Resposta inesperada da API.', response.status);
    }
    return data;
  } catch (error: unknown) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('Tempo limite excedido ao aguardar a conversão.', 504);
    }
    throw new ApiError('Não foi possível conectar à API local. Verifique se o backend está ativo.', 0);
  } finally {
    window.clearTimeout(timeoutId);
  }
}
