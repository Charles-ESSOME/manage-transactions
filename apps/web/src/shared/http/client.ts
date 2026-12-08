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
  }, 'VITE_API_URL doit être un chemin relatif ou une URL HTTP(S) valide.'),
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
        ? 'La requête a dépassé le délai autorisé. Réessayez.'
        : 'Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.';
      throw new ApiError(0, 'NETWORK_ERROR', message, null);
    }

    if (!response.ok) throw await toApiError(response);
    try {
      return await response.json() as T;
    } catch {
      throw new ApiError(response.status, 'INVALID_RESPONSE', 'La réponse du serveur est invalide.', null);
    }
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancelFromCaller);
  }
}

export function parseApiPayload<T>(schema: z.ZodType<T>, payload: unknown): T {
  const result = schema.safeParse(payload);
  if (!result.success) {
    throw new ApiError(200, 'INVALID_RESPONSE', 'La réponse du serveur ne correspond pas au contrat attendu.', result.error.issues);
  }
  return result.data;
}
