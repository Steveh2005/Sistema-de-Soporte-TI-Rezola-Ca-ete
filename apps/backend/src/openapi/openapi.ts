import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function configureOpenApi(app: INestApplication, environment: string): void {
  const config = new DocumentBuilder()
    .setTitle('Sistema Web de Gestión de Soporte e Inventario Tecnológico')
    .setDescription('Contrato técnico REST del Hospital Regional de Cañete – Rezola')
    .setVersion('1.0')
    .build();
  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('api/docs', app, document, {
    jsonDocumentUrl: '/api/openapi.json',
    ui: environment === 'development' || environment === 'staging',
    raw: true,
  });
}
