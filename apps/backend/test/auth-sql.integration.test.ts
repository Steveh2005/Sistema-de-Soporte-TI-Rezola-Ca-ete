import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApplication } from '../src/bootstrap';
import { ScryptPasswordHasher } from '../src/modules/seguridad/infrastructure/scrypt-password-hasher';

const integration = process.env.AUTH_SQL_INTEGRATION === 'true' ? describe : describe.skip;

integration('autenticación SQL end-to-end', () => {
  let app: INestApplication;
  let pool: sql.ConnectionPool;
  let personaId: number;
  let cuentaId: number;
  const username = `integration_${randomBytes(6).toString('hex')}`;
  const password = randomBytes(32).toString('base64url');

  beforeAll(async () => {
    const hasher = new ScryptPasswordHasher();
    const hash = await hasher.hash(password);
    pool = await new sql.ConnectionPool({
      server: process.env.MIGRATION_SQL_SERVER!,
      port: Number(process.env.MIGRATION_SQL_PORT ?? '1433'),
      database: process.env.MIGRATION_SQL_DATABASE!,
      user: process.env.MIGRATION_SQL_USER!,
      password: process.env.MIGRATION_SQL_PASSWORD!,
      options: { encrypt: true, trustServerCertificate: true },
    }).connect();
    const fixture = await pool
      .request()
      .input('username', sql.VarChar(100), username)
      .input('hash', sql.VarChar(255), hash).query(`
        DECLARE @ahora DATETIME2(0) = SYSUTCDATETIME();
        INSERT INTO org.persona(nombres, apellidos, observaciones, estado)
        VALUES (N'Prueba', N'Integración', N'Fixture efímero', 'ACTIVO');
        DECLARE @persona_id INT = SCOPE_IDENTITY();
        INSERT INTO seg.cuenta_usuario
          (persona_id, nombre_usuario, estado, estado_desde, motivo_estado, fecha_creacion)
        VALUES (@persona_id, @username, 'ACTIVA', @ahora, NULL, @ahora);
        DECLARE @cuenta_id INT = SCOPE_IDENTITY();
        INSERT INTO seg.credencial_local
          (cuenta_usuario_id, hash_scrypt, debe_cambiar_password, fecha_cambio,
           fallos_consecutivos, ultimo_fallo, bloqueado_hasta)
        VALUES (@cuenta_id, @hash, 0, @ahora, 0, NULL, NULL);
        INSERT INTO seg.asignacion_rol_cuenta
          (cuenta_usuario_id, rol_sistema_id, vigente_desde, vigente_hasta, motivo)
        SELECT @cuenta_id, rol_sistema_id, @ahora, NULL, N'Fixture efímero'
        FROM seg.rol_sistema WHERE codigo = 'administrador';
        SELECT @persona_id AS personaId, @cuenta_id AS cuentaId;
      `);
    personaId = fixture.recordset[0].personaId;
    cuentaId = fixture.recordset[0].cuentaId;
    app = await createApplication();
    await app.init();
  }, 30_000);

  afterAll(async () => {
    if (pool) {
      await pool.request().input('cuenta', sql.Int, cuentaId).input('persona', sql.Int, personaId)
        .query(`
          DELETE FROM aud.registro_auditoria WHERE cuenta_usuario_id = @cuenta;
          DELETE FROM seg.sesion_usuario WHERE cuenta_usuario_id = @cuenta;
          DELETE FROM seg.asignacion_rol_cuenta WHERE cuenta_usuario_id = @cuenta;
          DELETE FROM seg.credencial_local WHERE cuenta_usuario_id = @cuenta;
          DELETE FROM seg.cuenta_usuario WHERE cuenta_usuario_id = @cuenta;
          DELETE FROM org.persona WHERE persona_id = @persona;
        `);
      await pool.close();
    }
    if (app) await app.close();
  });

  it('completa CSRF, rechazo genérico, login, me y logout', async () => {
    const agent = request.agent(app.getHttpServer());
    let csrf = await agent.get('/api/v1/auth/csrf').expect(200);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await agent
        .post('/api/v1/auth/login')
        .set('X-CSRF-Token', csrf.body.csrfToken)
        .send({ nombreUsuario: username, password: randomBytes(32).toString('base64url') })
        .expect(401)
        .expect(({ body }) => expect(body.message).toBe('Usuario o contraseña inválidos.'));
    }
    const lockout = await pool
      .request()
      .input('cuenta', sql.Int, cuentaId)
      .query(
        `SELECT fallos_consecutivos, bloqueado_hasta FROM seg.credencial_local WHERE cuenta_usuario_id = @cuenta;`,
      );
    expect(lockout.recordset[0].fallos_consecutivos).toBe(5);
    expect(new Date(lockout.recordset[0].bloqueado_hasta).getTime()).toBeGreaterThan(Date.now());
    await pool.request().input('cuenta', sql.Int, cuentaId).query(`
      UPDATE seg.credencial_local
      SET fallos_consecutivos = 0, ultimo_fallo = NULL, bloqueado_hasta = NULL
      WHERE cuenta_usuario_id = @cuenta;
    `);

    csrf = await agent.get('/api/v1/auth/csrf').expect(200);
    const login = await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .send({ nombreUsuario: ` ${username.toUpperCase()} `, password })
      .expect(200);
    const setCookie = String(login.headers['set-cookie']);
    expect(setCookie).toContain('rezola_session=');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    expect(login.body.permisos).toContain('seguridad.usuarios.administrar');

    const me = await agent.get('/api/v1/auth/me').expect(200);
    expect(me.body.cuentaId).toBe(cuentaId);
    expect(me.body.nombreUsuario).toBe(username);

    csrf = await agent.get('/api/v1/auth/csrf').expect(200);
    await agent.post('/api/v1/auth/logout').set('X-CSRF-Token', csrf.body.csrfToken).expect(204);
    await agent.get('/api/v1/auth/me').expect(401);

    const audit = await pool
      .request()
      .input('cuenta', sql.Int, cuentaId)
      .query(`SELECT accion FROM aud.registro_auditoria WHERE cuenta_usuario_id = @cuenta;`);
    expect(audit.recordset.map(({ accion }) => accion)).toEqual(
      expect.arrayContaining(['LOGIN_RECHAZADO', 'LOGIN_EXITOSO', 'LOGOUT']),
    );
  }, 30_000);

  it('resuelve permisos dinámicamente y logout revoca solo la sesión actual', async () => {
    const first = request.agent(app.getHttpServer());
    const second = request.agent(app.getHttpServer());
    const login = async (agent: ReturnType<typeof request.agent>) => {
      const csrf = await agent.get('/api/v1/auth/csrf').expect(200);
      await agent
        .post('/api/v1/auth/login')
        .set('X-CSRF-Token', 'incorrecto')
        .send({ nombreUsuario: username, password })
        .expect(401);
      await agent
        .post('/api/v1/auth/login')
        .set('X-CSRF-Token', csrf.body.csrfToken)
        .send({ nombreUsuario: username, password })
        .expect(200);
    };

    await login(first);
    await login(second);
    await pool.request().input('cuenta', sql.Int, cuentaId).query(`
      UPDATE seg.asignacion_rol_cuenta
      SET vigente_desde = '2020-01-01T00:00:00',
          vigente_hasta = '2020-01-02T00:00:00'
      WHERE cuenta_usuario_id = @cuenta AND vigente_hasta IS NULL;
    `);
    const withoutRole = await first.get('/api/v1/auth/me').expect(200);
    expect(withoutRole.body.permisos).toEqual([]);

    await pool.request().input('cuenta', sql.Int, cuentaId).query(`
      INSERT INTO seg.asignacion_rol_cuenta
        (cuenta_usuario_id, rol_sistema_id, vigente_desde, vigente_hasta, motivo)
      SELECT @cuenta, rol_sistema_id, '2020-01-03T00:00:00', NULL, N'Regresión permisos dinámicos'
      FROM seg.rol_sistema WHERE codigo = 'administrador';
    `);
    const restored = await second.get('/api/v1/auth/me').expect(200);
    expect(restored.body.permisos).toContain('seguridad.usuarios.administrar');

    const csrf = await first.get('/api/v1/auth/csrf').expect(200);
    await first.post('/api/v1/auth/logout').set('X-CSRF-Token', csrf.body.csrfToken).expect(204);
    await first.get('/api/v1/auth/me').expect(401);
    await second.get('/api/v1/auth/me').expect(200);
  }, 30_000);
});
