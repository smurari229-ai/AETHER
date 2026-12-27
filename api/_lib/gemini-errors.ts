export type GeminiFailure = { status: number; message: string; code: string };

export function normalizeGeminiError(error: unknown): GeminiFailure {
  const value = error as { status?: unknown; code?: unknown; message?: unknown };
  const rawStatus = Number(value?.status ?? value?.code);
  const message = typeof value?.message === 'string' ? value.message.toLowerCase() : '';
  const providerCode = typeof value?.code === 'string' ? value.code.toLowerCase() : '';
  const details = message + ' ' + providerCode;
  const quota = rawStatus === 429 || /quota|rate.?limit|resource_exhausted/.test(details);
  const auth = rawStatus === 401 || rawStatus === 403 || /api key|unauthorized|permission denied/.test(details);
  const timeout = rawStatus === 408 || rawStatus === 504 || /timeout|timed out|deadline/.test(details);
  if (quota) return { status: 429, code: 'GEMINI_RATE_LIMITED', message: 'Gemini quota or rate limit reached. Please wait and try again.' };
  if (auth) return { status: 502, code: 'GEMINI_AUTH_FAILED', message: 'Gemini authentication or permission failed. Check the server-side API configuration.' };
  if (timeout) return { status: 504, code: 'GEMINI_TIMEOUT', message: 'Gemini took too long to respond. Please retry.' };
  return { status: 502, code: 'GEMINI_REQUEST_FAILED', message: 'Gemini request failed. Please retry later.' };
}
