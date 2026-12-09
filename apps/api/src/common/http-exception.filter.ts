import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

type ValidationDetail = { field: string; message: string };
type ErrorDetails = ValidationDetail[] | Record<string, unknown> | null;

/** Un identifiant de corrélation fourni par le client n'est accepté que s'il est inoffensif. */
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;

/** Chaque statut HTTP exposé par l'API a un code métier stable et un message en français. */
const STATUS_CODES: Partial<Record<number, { code: string; message: string }>> = {
  [HttpStatus.BAD_REQUEST]: { code: 'VALIDATION_ERROR', message: 'La requête est invalide.' },
  [HttpStatus.NOT_FOUND]: { code: 'NOT_FOUND', message: 'Ressource introuvable.' },
  [HttpStatus.METHOD_NOT_ALLOWED]: { code: 'METHOD_NOT_ALLOWED', message: 'Méthode non autorisée sur cette ressource.' },
  [HttpStatus.CONFLICT]: { code: 'CONFLICT', message: 'La ressource est dans un état incompatible.' },
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Le type de contenu envoyé n’est pas supporté.' },
  [HttpStatus.PAYLOAD_TOO_LARGE]: { code: 'PAYLOAD_TOO_LARGE', message: 'Le corps de la requête dépasse la taille autorisée.' },
  [HttpStatus.UNPROCESSABLE_ENTITY]: { code: 'UNPROCESSABLE_ENTITY', message: 'La requête ne peut pas être traitée.' },
  [HttpStatus.TOO_MANY_REQUESTS]: { code: 'RATE_LIMITED', message: 'Trop de requêtes, réessayez dans un instant.' },
  [HttpStatus.SERVICE_UNAVAILABLE]: { code: 'SERVICE_UNAVAILABLE', message: 'Service temporairement indisponible.' },
};

const INTERNAL = { code: 'INTERNAL_ERROR', message: 'Une erreur inattendue est survenue.' };

function resolveNativeStatus(exception: unknown): number {
  if (typeof exception !== 'object' || exception === null) return HttpStatus.INTERNAL_SERVER_ERROR;
  const candidate = (exception as { status?: unknown; statusCode?: unknown });
  const status = typeof candidate.status === 'number' ? candidate.status : candidate.statusCode;
  return typeof status === 'number' && status >= 400 && status < 500
    ? status
    : HttpStatus.INTERNAL_SERVER_ERROR;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const requestId = this.resolveRequestId(request);

    const status = exception instanceof HttpException
      ? exception.getStatus()
      // body-parser lève une erreur nue porteuse d’un statut (413, ou 400 sur JSON malformé).
      : resolveNativeStatus(exception);
    const payload = exception instanceof HttpException ? exception.getResponse() : undefined;

    let { code, message } = status >= HttpStatus.INTERNAL_SERVER_ERROR
      ? INTERNAL
      : STATUS_CODES[status] ?? { code: 'REQUEST_FAILED', message: 'La requête a échoué.' };
    let details: ErrorDetails = null;

    if (status < HttpStatus.INTERNAL_SERVER_ERROR && typeof payload === 'object' && payload !== null) {
      const body = payload as Record<string, unknown>;
      // Les exceptions levées par le service portent leur propre code métier et leurs détails.
      if (typeof body.code === 'string') code = body.code;
      if (typeof body.message === 'string') message = body.message;
      if (Array.isArray(body.details) || (typeof body.details === 'object' && body.details !== null)) {
        details = body.details as ErrorDetails;
      }
    }

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      // Le détail interne reste dans les journaux, jamais dans la réponse.
      this.logger.error(
        `${request.method} ${request.originalUrl} → ${status} [requestId=${requestId}]`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    response.setHeader('x-request-id', requestId);
    response.status(status).json({ error: { code, message, details, requestId } });
  }

  private resolveRequestId(request: Request): string {
    const incoming = request.header('x-request-id');
    return incoming && REQUEST_ID_PATTERN.test(incoming) ? incoming : randomUUID();
  }
}
