import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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

  it('emite CSRF y exige double-submit en login', async () => {
    const csrf = await request(app.getHttpServer()).get('/api/v1/auth/csrf').expect(200);
    expect(csrf.body.csrfToken).toBeTypeOf('string');
    expect(csrf.headers['set-cookie']?.[0]).toContain('rezola_csrf=');
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ nombreUsuario: 'usuario', password: 'password-de-prueba-seguro' })
      .expect(401);
  });

  it('permite logout idempotente con CSRF válido', async () => {
    const csrf = await request(app.getHttpServer()).get('/api/v1/auth/csrf').expect(200);
    const cookie = String(csrf.headers['set-cookie']?.[0]).split(';')[0];
    if (!cookie) throw new Error('No se recibió cookie CSRF.');
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .expect(204);
  });

  it('acepta una carga JSON compatible con una foto codificada', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/ruta-inexistente')
      .send({ imagenDataUrl: `data:image/jpeg;base64,${'A'.repeat(200_000)}` })
      .expect(404);
  });
});
