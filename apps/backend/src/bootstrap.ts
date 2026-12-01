import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import type { Environment } from './config/environment';
import { configureOpenApi } from './openapi/openapi';

export async function createApplication(): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService<Environment, true>);

  // Las fotos enviadas a la lectura asistida viajan como data URL. El límite
  // predeterminado de Express (100 KB) bloqueaba incluso imágenes pequeñas.
  // Se mantiene un límite acotado, compatible con el máximo de 10 MB del módulo.
  app.useBodyParser('json', { limit: '14mb' });

  app.setGlobalPrefix('api/v1', {
    exclude: ['health/live', 'health/ready', 'api/docs', 'api/openapi.json'],
  });
  app.useGlobalPipes(
    new ValidationPipe({ forbidNonWhitelisted: true, transform: true, whitelist: true }),
  );
  configureOpenApi(app, config.get('NODE_ENV', { infer: true }));

  return app;
}
