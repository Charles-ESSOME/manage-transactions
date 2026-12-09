import { z } from 'zod';
import { ApiError, toApiError } from './api-error';

const envSchema = z.object({
  VITE_API_URL: z.string().default('/api/v1').refine((value) => {
    if (value.startsWith('/') && !value.startsWith('//')) return true;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' || url.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'VITE_API_URL must be a relative path or a valid HTTP(S) URL.'),
});
const { VITE_API_URL } = envSchema.parse(import.meta.env);
const API_BASE_URL = VITE_API_URL.replace(/\/$/, '');

type RequestOptions = Omit<RequestInit, 'body' | 'credentials'> & { body?: unknown };

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, headers, signal, ...rest } = options;
  const requestController = new AbortController();
  const cancelFromCaller = () => requestController.abort(signal?.reason);
  const requestHeaders = new Headers(headers);
  if (body !== undefined && !requestHeaders.has('Content-Type')) requestHeaders.set('Content-Type', 'application/json');

  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    requestController.abort(new DOMException('Request timed out', 'TimeoutError'));
  }, 15_000);
  signal?.addEventListener('abort', cancelFromCaller, { once: true });

  try {
    let response: Response;
    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        ...rest,
        headers: requestHeaders,
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: 'omit',
        cache: 'no-store',
        signal: requestController.signal,
      });
    } catch (error: unknown) {
      if (signal?.aborted) throw error;
      const message = timedOut
        ? 'The request timed out. Please try again.'
        : 'Unable to reach the server. Check your connection and try again.';
      throw new ApiError(0, 'NETWORK_ERROR', message, null);
    }

    if (!response.ok) throw await toApiError(response);
    try {
      return await response.json() as T;
    } catch {
      throw new ApiError(response.status, 'INVALID_RESPONSE', 'The server returned an invalid response.', null);
    }
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancelFromCaller);
  }
}

export function parseApiPayload<T>(schema: z.ZodType<T>, payload: unknown): T {
  const result = schema.safeParse(payload);
  if (!result.success) {
    throw new ApiError(200, 'INVALID_RESPONSE', 'The server response does not match the expected contract.', result.error.issues);
  }
  return result.data;
}
