import { BadRequestException, createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

export const MAX_IDEMPOTENCY_KEY_LENGTH = 128;

/**
 * Extrait et valide l'en-tête optionnel `Idempotency-Key` au bord HTTP, comme n'importe quel
 * autre paramètre d'entrée — le contrôleur n'a pas à le vérifier lui-même.
 */
export const IdempotencyKey = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string | undefined => {
    const raw = context.switchToHttp().getRequest<Request>().header('idempotency-key');
    if (raw === undefined) return undefined;

    const key = raw.trim();
    if (key.length < 1 || key.length > MAX_IDEMPOTENCY_KEY_LENGTH) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'La requête est invalide.',
        details: [{
          field: 'Idempotency-Key',
          message: `L'en-tête Idempotency-Key doit contenir entre 1 et ${MAX_IDEMPOTENCY_KEY_LENGTH} caractères.`,
        }],
      });
    }
    return key;
  },
);
