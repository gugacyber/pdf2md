export interface ConversionResponse {
  readonly markdown: string;
  readonly filename: string;
  readonly page_count: number;
  readonly char_count: number;
  readonly warnings: readonly string[];
}

export interface ApiErrorPayload {
  readonly detail?: unknown;
}
