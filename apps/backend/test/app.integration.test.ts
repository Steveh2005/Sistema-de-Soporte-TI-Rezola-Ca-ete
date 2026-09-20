import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { createApplication } from '../src/bootstrap';

describe('health', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    app = await createApplication();
    await app.init();
  });

  afterAll(async () => app.close());

  it('expone liveness fuera de /api/v1', async () => {
    await request(app.getHttpServer()).get('/health/live').expect(200, { status: 'ok' });
    await request(app.getHttpServer()).get('/api/v1/health/live').expect(404);
  });

  it('expone readiness fuera de /api/v1', async () => {
    await request(app.getHttpServer()).get('/health/ready').expect(200, { status: 'ready' });
  });
});
