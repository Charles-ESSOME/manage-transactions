import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const requestId = request.header('x-request-id') ?? randomUUID();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'An unexpected error occurred';
    let details: Array<{ field: string; message: string }> | Record<string, unknown> | null = null;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const payload: unknown = exception.getResponse();
      if (status === HttpStatus.BAD_REQUEST) {
        code = 'VALIDATION_ERROR';
        message = 'Request validation failed';
        const rawMessages = typeof payload === 'object' && payload !== null && 'message' in payload
          ? (payload as { message: unknown }).message
          : undefined;
        if (Array.isArray(rawMessages)) {
          details = rawMessages.map((item: unknown) => {
            const text = String(item);
            const [field = 'request', ...parts] = text.split(' ');
            return { field, message: parts.join(' ') || text };
          });
        }
      } else if (status === HttpStatus.NOT_FOUND) {
        code = 'NOT_FOUND';
        message = 'Resource not found';
      } else if (status === HttpStatus.CONFLICT) {
        const objectPayload = typeof payload === 'object' && payload !== null
          ? payload as Record<string, unknown>
          : {};
        code = typeof objectPayload.code === 'string' ? objectPayload.code : 'CONFLICT';
        message = typeof objectPayload.message === 'string' ? objectPayload.message : 'Resource conflict';
        details = typeof objectPayload.details === 'object' && objectPayload.details !== null
          ? objectPayload.details as Record<string, unknown>
          : null;
      } else if (status === HttpStatus.UNPROCESSABLE_ENTITY) {
        const objectPayload = typeof payload === 'object' && payload !== null
          ? payload as Record<string, unknown>
          : {};
        code = typeof objectPayload.code === 'string' ? objectPayload.code : 'UNPROCESSABLE_ENTITY';
        message = typeof objectPayload.message === 'string' ? objectPayload.message : 'Request could not be processed';
        details = typeof objectPayload.details === 'object' && objectPayload.details !== null
          ? objectPayload.details as Record<string, unknown>
          : null;
      } else if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
        code = 'INTERNAL_ERROR';
        message = 'An unexpected error occurred';
        this.logger.error('Unhandled request error', exception.stack);
      } else {
        message = 'Request failed';
      }
    } else {
      this.logger.error('Unhandled request error', exception instanceof Error ? exception.stack : undefined);
    }

    response.status(status).json({ error: { code, message, details, requestId } });
  }
}
