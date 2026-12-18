import type { ApiErrorPayload, ConversionResponse } from '../types/api';

const REQUEST_TIMEOUT_MS = 30_000;

const STATUS_FALLBACK_MESSAGES: Record<number, string> = {
  400: 'O arquivo enviado não pôde ser processado.',
  413: 'O arquivo ultrapassa o limite de tamanho permitido.',
  415: 'Tipo de arquivo não suportado. Envie um PDF.',
  422: 'Não foi possível processar o PDF enviado.',
  429: 'Muitas requisições. Aguarde e tente novamente.',
  500: 'Erro interno ao processar o documento.',
  502: 'Serviço temporariamente indisponível.',
  503: 'Serviço temporariamente indisponível.',
  504: 'Tempo limite excedido ao processar o PDF.',
};

function fallbackErrorMessage(status: number): string {
  return STATUS_FALLBACK_MESSAGES[status] ?? `Falha ao converter o arquivo (HTTP ${status}).`;
}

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
      return fallbackErrorMessage(response.status);
    }
  }
  return fallbackErrorMessage(response.status);
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isConversionResponse(value: unknown): value is ConversionResponse {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.markdown === 'string' &&
    typeof candidate.filename === 'string' &&
    candidate.filename.trim().length > 0 &&
    isNonNegativeInteger(candidate.page_count) &&
    isNonNegativeInteger(candidate.char_count) &&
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

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw new ApiError('Resposta inesperada da API.', response.status);
    }
    if (!isConversionResponse(data)) {
      throw new ApiError('Resposta inesperada da API.', response.status);
    }
    return data;
  } catch (error: unknown) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError('Tempo limite excedido ao aguardar a conversão.', 504);
    }
    throw new ApiError('Não foi possível conectar à API local. Verifique se o backend está ativo.', 0);
  } finally {
    window.clearTimeout(timeoutId);
  }
}
