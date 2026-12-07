import { z } from 'zod';
import { toApiError } from './api-error';

const envSchema = z.object({
  VITE_API_URL: z.string().default('/api/v1').refine((value) => {
    if (value.startsWith('/') && !value.startsWith('//')) return true;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' || url.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'VITE_API_URL doit être un chemin relatif ou une URL HTTP(S) valide.'),
});
const { VITE_API_URL } = envSchema.parse(import.meta.env);
const API_BASE_URL = VITE_API_URL.replace(/\/$/, '');

type RequestOptions = Omit<RequestInit, 'body' | 'credentials'> & { body?: unknown };

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, headers, signal, ...rest } = options;
  const requestController = new AbortController();
  const timeout = setTimeout(() => requestController.abort(new DOMException('Request timed out', 'TimeoutError')), 15_000);
  const cancelFromCaller = () => requestController.abort(signal?.reason);
  signal?.addEventListener('abort', cancelFromCaller, { once: true });
  const requestHeaders = new Headers(headers);
  if (body !== undefined && !requestHeaders.has('Content-Type')) requestHeaders.set('Content-Type', 'application/json');

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'omit',
      cache: 'no-store',
      signal: requestController.signal,
    });
    if (!response.ok) throw await toApiError(response);
    return response.json() as Promise<T>;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancelFromCaller);
  }
}
