import { BadRequestException, INestApplication, ValidationPipe } from '@nestjs/common';
import type { ValidationError } from '@nestjs/common';
import helmet from 'helmet';
import { json, urlencoded } from 'express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { HttpExceptionFilter } from './common/http-exception.filter';

/** Une transaction tient en quelques centaines d'octets : 64 ko est déjà très large. */
const BODY_LIMIT = '64kb';

/**
 * Aplatit l'arbre de `class-validator` en une liste `{ field, message }` exploitable
 * telle quelle par le formulaire React, au lieu de deviner le champ en découpant le message.
 */
function flattenValidationErrors(errors: ValidationError[], parent = ''): Array<{ field: string; message: string }> {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const own = Object.entries(error.constraints ?? {}).map(([rule, message]) => ({
      field,
      // Seul message produit par le pipe lui-même, et le seul resté en anglais.
      message: rule === 'whitelistValidation' ? `Le champ ${field} n’est pas autorisé.` : message,
    }));
    const children = error.children?.length ? flattenValidationErrors(error.children, field) : [];
    return [...own, ...children];
  });
}

export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api/v1');
  app.use(helmet());
  app.use(json({ limit: BODY_LIMIT }));
  app.use(urlencoded({ limit: BODY_LIMIT, extended: true }));

  const corsOrigins = (process.env.CORS_ORIGIN ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  // L'API est sans session ni cookie : le client appelle en `credentials: 'omit'`.
  app.enableCors({ origin: corsOrigins, credentials: false });

  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors: ValidationError[]) => new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'La requête est invalide.',
      details: flattenValidationErrors(errors),
    }),
  }));
  app.useGlobalFilters(new HttpExceptionFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Transactions API')
    .setDescription('Création, consultation et décision des transactions. Toutes les routes sont préfixées par /api/v1.')
    .setVersion('1.0')
    .addTag('transactions')
    .addTag('beneficiaries')
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, swaggerConfig));
}
