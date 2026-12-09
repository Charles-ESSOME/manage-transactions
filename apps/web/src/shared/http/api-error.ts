import { z } from 'zod';

const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().nullable().optional(),
    requestId: z.string().nullable().optional(),
  }),
});

export type ValidationDetail = { field: string; message: string };

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: unknown,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  validationDetails(): ValidationDetail[] {
    if (!Array.isArray(this.details)) return [];
    return this.details.flatMap((item: unknown) => {
      if (typeof item !== 'object' || item === null || !('field' in item) || !('message' in item)) return [];
      const field = item.field;
      const message = item.message;
      return typeof field === 'string' && typeof message === 'string' ? [{ field, message }] : [];
    });
  }
}

export async function toApiError(response: Response): Promise<ApiError> {
  const payload: unknown = await response.json().catch(() => null);
  const parsed = apiErrorSchema.safeParse(payload);
  if (!parsed.success) {
    return new ApiError(response.status, 'INVALID_RESPONSE', 'The server returned an invalid response.', null);
  }
  const { code, message, details, requestId } = parsed.data.error;
  return new ApiError(response.status, code, message, details ?? null, requestId ?? undefined);
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return 'An unexpected error occurred. Please try again.';
}
