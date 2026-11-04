/** Transport cancellation is not an analytics request failure, including across realms. */
export const isAnalyticsAbortError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError';
