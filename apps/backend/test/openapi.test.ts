import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApplication } from '../src/bootstrap';

describe('OpenAPI', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    app = await createApplication();
    await app.init();
  });

  afterAll(async () => app.close());

  it('publica el documento en la ruta aprobada', async () => {
    const response = await request(app.getHttpServer()).get('/api/openapi.json').expect(200);
    expect(response.body.openapi).toMatch(/^3\./);
    expect(response.body.paths).toHaveProperty('/health/live');
    expect(response.body.paths).toHaveProperty('/health/ready');
    expect(response.body.paths).toHaveProperty('/api/v1/auth/csrf');
    expect(response.body.paths).toHaveProperty('/api/v1/auth/login');
    expect(response.body.paths).toHaveProperty('/api/v1/auth/logout');
    expect(response.body.paths).toHaveProperty('/api/v1/auth/me');
    expect(response.body.components.schemas.LiveResponseDto.properties.status).toBeDefined();
  });

  it('no publica Swagger UI en test', async () => {
    await request(app.getHttpServer()).get('/api/docs').expect(404);
  });
});
