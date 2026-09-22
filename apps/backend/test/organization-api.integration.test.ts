import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApplication } from '../src/bootstrap';
import { ScryptPasswordHasher } from '../src/modules/seguridad/infrastructure/scrypt-password-hasher';

const integration = process.env.ORGANIZATION_API_INTEGRATION === 'true' ? describe : describe.skip;

interface Identity {
  cuentaId: number;
  personaId: number;
  username: string;
  password: string;
}

integration('Organización SQL/API end-to-end', () => {
  const tag = `org_api_${randomBytes(5).toString('hex')}`;
  let app: INestApplication;
  let pool: sql.ConnectionPool;
  let admin: Identity;
  let restricted: Identity;
  let personaUnoId: number;
  let personaDosId: number;
  let agent: TestAgent;
  let csrf: string;
  let rootUnit: { unidadId: number; version: string };
  let secondUnit: { unidadId: number; version: string };

  beforeAll(async () => {
    expect(process.env.SQL_DATABASE).toBe('REZOLA_SOPORTE_TI_DEV');
    const hasher = new ScryptPasswordHasher();
    const adminPassword = randomBytes(32).toString('base64url');
    const restrictedPassword = randomBytes(32).toString('base64url');
    pool = await new sql.ConnectionPool({
      server: process.env.MIGRATION_SQL_SERVER!,
      port: Number(process.env.MIGRATION_SQL_PORT ?? '1433'),
      database: process.env.MIGRATION_SQL_DATABASE!,
      user: process.env.MIGRATION_SQL_USER!,
      password: process.env.MIGRATION_SQL_PASSWORD!,
      options: { encrypt: true, trustServerCertificate: true, useUTC: true },
    }).connect();
    const fixture = await pool
      .request()
      .input('tag', sql.VarChar(100), tag)
      .input('adminHash', sql.VarChar(255), await hasher.hash(adminPassword))
      .input('restrictedHash', sql.VarChar(255), await hasher.hash(restrictedPassword)).query(`
        DECLARE @ahora DATETIME2(0) = SYSUTCDATETIME();

        INSERT INTO org.persona(nombres, apellidos, observaciones, estado)
        VALUES (@tag, N'ADMIN', N'Fixture API Organización', 'ACTIVO');
        DECLARE @admin_persona INT = SCOPE_IDENTITY();
        INSERT INTO seg.cuenta_usuario
          (persona_id, nombre_usuario, estado, estado_desde, motivo_estado, fecha_creacion)
        VALUES (@admin_persona, @tag + '_admin', 'ACTIVA', @ahora, NULL, @ahora);
        DECLARE @admin_cuenta INT = SCOPE_IDENTITY();
        INSERT INTO seg.credencial_local
          (cuenta_usuario_id, hash_scrypt, debe_cambiar_password, fecha_cambio,
           fallos_consecutivos, ultimo_fallo, bloqueado_hasta)
        VALUES (@admin_cuenta, @adminHash, 0, @ahora, 0, NULL, NULL);
        INSERT INTO seg.asignacion_rol_cuenta
          (cuenta_usuario_id, rol_sistema_id, vigente_desde, vigente_hasta, motivo)
        SELECT @admin_cuenta, rol_sistema_id, @ahora, NULL, N'Fixture API'
        FROM seg.rol_sistema WHERE codigo = 'administrador';

        INSERT INTO org.persona(nombres, apellidos, observaciones, estado)
        VALUES (@tag, N'RESTRICTED', N'Fixture API Organización', 'ACTIVO');
        DECLARE @restricted_persona INT = SCOPE_IDENTITY();
        INSERT INTO seg.cuenta_usuario
          (persona_id, nombre_usuario, estado, estado_desde, motivo_estado, fecha_creacion)
        VALUES (@restricted_persona, @tag + '_restricted', 'ACTIVA', @ahora, NULL, @ahora);
        DECLARE @restricted_cuenta INT = SCOPE_IDENTITY();
        INSERT INTO seg.credencial_local
          (cuenta_usuario_id, hash_scrypt, debe_cambiar_password, fecha_cambio,
           fallos_consecutivos, ultimo_fallo, bloqueado_hasta)
        VALUES (@restricted_cuenta, @restrictedHash, 0, @ahora, 0, NULL, NULL);

        INSERT INTO org.persona(nombres, apellidos, observaciones, estado)
        VALUES (@tag, N'PERSONA_1', N'Fixture API Organización', 'ACTIVO');
        DECLARE @persona_uno INT = SCOPE_IDENTITY();
        INSERT INTO org.persona(nombres, apellidos, observaciones, estado)
        VALUES (@tag, N'PERSONA_2', N'Fixture API Organización', 'ACTIVO');
        DECLARE @persona_dos INT = SCOPE_IDENTITY();

        SELECT @admin_persona AS adminPersonaId, @admin_cuenta AS adminCuentaId,
               @restricted_persona AS restrictedPersonaId,
               @restricted_cuenta AS restrictedCuentaId,
               @persona_uno AS personaUnoId, @persona_dos AS personaDosId;
      `);
    const ids = fixture.recordset[0];
    admin = {
      cuentaId: ids.adminCuentaId,
      personaId: ids.adminPersonaId,
      username: `${tag}_admin`,
      password: adminPassword,
    };
    restricted = {
      cuentaId: ids.restrictedCuentaId,
      personaId: ids.restrictedPersonaId,
      username: `${tag}_restricted`,
      password: restrictedPassword,
    };
    personaUnoId = ids.personaUnoId;
    personaDosId = ids.personaDosId;

    app = await createApplication();
    await app.init();
    ({ agent, csrf } = await login(admin));
  }, 60_000);

  afterAll(async () => {
    if (app) await app.close();
    if (pool) {
      await pool.request().input('tag', sql.VarChar(100), tag).query(`
        DELETE af FROM org.asignacion_funcion_institucional af
        INNER JOIN org.persona p ON p.persona_id = af.persona_id WHERE p.nombres = @tag;
        DELETE ao FROM org.asignacion_organizacional_persona ao
        INNER JOIN org.persona p ON p.persona_id = ao.persona_id WHERE p.nombres = @tag;
        DELETE a FROM org.alias_unidad_organizacional a
        INNER JOIN org.unidad_organizacional u
          ON u.unidad_organizacional_id = a.unidad_organizacional_id
        WHERE u.nombre_oficial LIKE @tag + N'%';
        DELETE FROM org.funcion_institucional WHERE codigo LIKE UPPER(@tag) + '%';
        DELETE FROM org.ubicacion_fisica
        WHERE nombre LIKE @tag + N'%' AND ubicacion_padre_id IS NOT NULL;
        DELETE FROM org.ubicacion_fisica WHERE nombre LIKE @tag + N'%';
        DELETE FROM org.unidad_organizacional
        WHERE nombre_oficial LIKE @tag + N'%' AND unidad_padre_id IS NOT NULL;
        DELETE FROM org.unidad_organizacional WHERE nombre_oficial LIKE @tag + N'%';

        DELETE FROM aud.registro_auditoria
        WHERE cuenta_usuario_id IN
          (SELECT cuenta_usuario_id FROM seg.cuenta_usuario c
           INNER JOIN org.persona p ON p.persona_id = c.persona_id WHERE p.nombres = @tag);
        DELETE FROM seg.sesion_usuario WHERE cuenta_usuario_id IN
          (SELECT cuenta_usuario_id FROM seg.cuenta_usuario c
           INNER JOIN org.persona p ON p.persona_id = c.persona_id WHERE p.nombres = @tag);
        DELETE FROM seg.asignacion_rol_cuenta WHERE cuenta_usuario_id IN
          (SELECT cuenta_usuario_id FROM seg.cuenta_usuario c
           INNER JOIN org.persona p ON p.persona_id = c.persona_id WHERE p.nombres = @tag);
        DELETE FROM seg.credencial_local WHERE cuenta_usuario_id IN
          (SELECT cuenta_usuario_id FROM seg.cuenta_usuario c
           INNER JOIN org.persona p ON p.persona_id = c.persona_id WHERE p.nombres = @tag);
        DELETE FROM seg.cuenta_usuario WHERE persona_id IN
          (SELECT persona_id FROM org.persona WHERE nombres = @tag);
        DELETE FROM org.persona WHERE nombres = @tag;
      `);
      await pool.close();
    }
  }, 60_000);

  async function login(identity: Identity): Promise<{ agent: TestAgent; csrf: string }> {
    const sessionAgent = request.agent(app.getHttpServer());
    let response = await sessionAgent.get('/api/v1/auth/csrf').expect(200);
    await sessionAgent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', response.body.csrfToken)
      .send({ nombreUsuario: identity.username, password: identity.password })
      .expect(200);
    response = await sessionAgent.get('/api/v1/auth/csrf').expect(200);
    return { agent: sessionAgent, csrf: response.body.csrfToken };
  }

  it('aplica 401 sin sesión y 403 sin permiso usando el envelope estable', async () => {
    const unauthorized = await request(app.getHttpServer())
      .get('/api/v1/unidades-organizacionales')
      .expect(401);
    expect(unauthorized.body.error.code).toBe('AUTENTICACION_REQUERIDA');

    const restrictedSession = await login(restricted);
    const forbidden = await restrictedSession.agent
      .get('/api/v1/unidades-organizacionales')
      .expect(403);
    expect(forbidden.body.error.code).toBe('PERMISO_DENEGADO');
  });

  it('pagina Unidades con y sin un criterio de busqueda', async () => {
    const withoutSearch = await agent
      .get('/api/v1/unidades-organizacionales?page=1&pageSize=25')
      .expect(200);
    expect(withoutSearch.body.pagination).toMatchObject({ page: 1, pageSize: 25 });

    const withSearch = await agent
      .get('/api/v1/unidades-organizacionales?page=1&pageSize=25&search=a')
      .expect(200);
    expect(withSearch.body).toMatchObject({
      items: expect.any(Array),
      pagination: {
        page: 1,
        pageSize: 25,
        totalItems: expect.any(Number),
        totalPages: expect.any(Number),
      },
    });
  });

  it('crea, actualiza y protege ROWVERSION y jerarquía de Unidades', async () => {
    const root = await agent
      .post('/api/v1/unidades-organizacionales')
      .set('X-CSRF-Token', csrf)
      .send({
        nombreOficial: `${tag}_UNIDAD_RAIZ`,
        tipoUnidad: ' servicio ',
        criticidadConfigurada: 'ALTA',
      })
      .expect(201);
    rootUnit = root.body;
    expect(root.body.tipoUnidad).toBe('SERVICIO');
    expect(root.body.version).toMatch(/^[A-Za-z0-9_-]{11}$/);

    const updated = await agent
      .patch(`/api/v1/unidades-organizacionales/${root.body.unidadId}`)
      .set('X-CSRF-Token', csrf)
      .send({ nombreOficial: `${tag}_UNIDAD_RAIZ_ACTUALIZADA`, version: root.body.version })
      .expect(200);
    expect(updated.body.version).not.toBe(root.body.version);
    rootUnit = updated.body;

    const stale = await agent
      .patch(`/api/v1/unidades-organizacionales/${root.body.unidadId}`)
      .set('X-CSRF-Token', csrf)
      .send({ nombreOficial: `${tag}_STALE`, version: root.body.version })
      .expect(409);
    expect(stale.body.error.code).toBe('ORGANIZACION_VERSION_CONFLICTO');

    const second = await agent
      .post('/api/v1/unidades-organizacionales')
      .set('X-CSRF-Token', csrf)
      .send({ nombreOficial: `${tag}_UNIDAD_SEGUNDA` })
      .expect(201);
    secondUnit = second.body;
    const child = await agent
      .post('/api/v1/unidades-organizacionales')
      .set('X-CSRF-Token', csrf)
      .send({ nombreOficial: `${tag}_UNIDAD_HIJA`, unidadPadreId: rootUnit.unidadId })
      .expect(201);
    const cycle = await agent
      .post(`/api/v1/unidades-organizacionales/${rootUnit.unidadId}/cambio-padre`)
      .set('X-CSRF-Token', csrf)
      .send({ padreId: child.body.unidadId, version: rootUnit.version })
      .expect(409);
    expect(cycle.body.error.code).toBe('ORGANIZACION_JERARQUIA_CICLO');

    const concurrent = await Promise.all([
      agent
        .post(`/api/v1/unidades-organizacionales/${child.body.unidadId}/cambio-padre`)
        .set('X-CSRF-Token', csrf)
        .send({ padreId: secondUnit.unidadId, version: child.body.version }),
      agent
        .post(`/api/v1/unidades-organizacionales/${child.body.unidadId}/cambio-padre`)
        .set('X-CSRF-Token', csrf)
        .send({ padreId: null, version: child.body.version }),
    ]);
    expect(concurrent.map(({ status }) => status).sort()).toEqual([200, 409]);
  });

  it('registra alias, rechaza duplicado y no deja auditoría huérfana', async () => {
    await agent
      .post(`/api/v1/unidades-organizacionales/${rootUnit.unidadId}/aliases`)
      .set('X-CSRF-Token', csrf)
      .send({ alias: ' UEI API ' })
      .expect(201);
    const duplicate = await agent
      .post(`/api/v1/unidades-organizacionales/${rootUnit.unidadId}/aliases`)
      .set('X-CSRF-Token', csrf)
      .send({ alias: 'UEI API' })
      .expect(409);
    expect(duplicate.body.error.code).toBe('ORGANIZACION_ALIAS_DUPLICADO');
    const audits = await pool.request().input('account', sql.Int, admin.cuentaId).query(`
      SELECT COUNT(*) AS total FROM aud.registro_auditoria
      WHERE cuenta_usuario_id = @account AND accion = 'REGISTRAR_ALIAS_UNIDAD';
    `);
    expect(audits.recordset[0].total).toBe(1);
  });

  it('opera Ubicaciones con versionado y comandos de estado', async () => {
    const root = await agent
      .post('/api/v1/ubicaciones-fisicas')
      .set('X-CSRF-Token', csrf)
      .send({ nombre: `${tag}_UBICACION`, tipoUbicacion: 'SEDE' })
      .expect(201);
    const updated = await agent
      .patch(`/api/v1/ubicaciones-fisicas/${root.body.ubicacionId}`)
      .set('X-CSRF-Token', csrf)
      .send({ observaciones: 'Actualizada', version: root.body.version })
      .expect(200);
    const inactive = await agent
      .post(`/api/v1/ubicaciones-fisicas/${root.body.ubicacionId}/inactivacion`)
      .set('X-CSRF-Token', csrf)
      .send({ version: updated.body.version })
      .expect(200);
    expect(inactive.body.estado).toBe('INACTIVA');
    const active = await agent
      .post(`/api/v1/ubicaciones-fisicas/${root.body.ubicacionId}/activacion`)
      .set('X-CSRF-Token', csrf)
      .send({ version: inactive.body.version })
      .expect(200);
    expect(active.body.estado).toBe('ACTIVA');
  });

  it('serializa asignaciones y reasignaciones organizacionales concurrentes', async () => {
    const concurrent = await Promise.all([
      agent.post('/api/v1/asignaciones-organizacionales').set('X-CSRF-Token', csrf).send({
        personaId: personaDosId,
        unidadId: rootUnit.unidadId,
        vigenteDesde: '2027-01-01T00:00:00Z',
      }),
      agent.post('/api/v1/asignaciones-organizacionales').set('X-CSRF-Token', csrf).send({
        personaId: personaDosId,
        unidadId: secondUnit.unidadId,
        vigenteDesde: '2027-01-01T00:00:00Z',
      }),
    ]);
    expect(concurrent.map(({ status }) => status).sort()).toEqual([201, 409]);
    const createdAssignment = concurrent.find(({ status }) => status === 201)!;
    const assignedUnit = await agent
      .get(`/api/v1/unidades-organizacionales/${createdAssignment.body.unidadId}`)
      .expect(200);
    const blockedUnit = await agent
      .post(`/api/v1/unidades-organizacionales/${createdAssignment.body.unidadId}/inactivacion`)
      .set('X-CSRF-Token', csrf)
      .send({ version: assignedUnit.body.version })
      .expect(409);
    expect(blockedUnit.body.error.code).toBe('ORGANIZACION_INACTIVACION_BLOQUEADA');

    await agent
      .post('/api/v1/asignaciones-organizacionales')
      .set('X-CSRF-Token', csrf)
      .send({
        personaId: personaUnoId,
        unidadId: rootUnit.unidadId,
        vigenteDesde: '2026-01-01T00:00:00Z',
      })
      .expect(201);
    const reassignments = await Promise.all([
      agent
        .post(`/api/v1/personas/${personaUnoId}/reasignacion-organizacional`)
        .set('X-CSRF-Token', csrf)
        .send({ unidadId: secondUnit.unidadId, instante: '2026-06-01T00:00:00Z' }),
      agent
        .post(`/api/v1/personas/${personaUnoId}/reasignacion-organizacional`)
        .set('X-CSRF-Token', csrf)
        .send({ unidadId: rootUnit.unidadId, instante: '2026-06-01T00:00:00Z' }),
    ]);
    expect(reassignments.map(({ status }) => status).sort()).toEqual([200, 409]);

    const history = await agent
      .get(`/api/v1/personas/${personaUnoId}/asignaciones-organizacionales`)
      .expect(200);
    expect(history.body).toHaveLength(2);
    const openAssignment = history.body.find(
      ({ vigenteHasta }: { vigenteHasta: string | null }) => vigenteHasta === null,
    );
    await agent
      .post(`/api/v1/asignaciones-organizacionales/${openAssignment.asignacionId}/finalizacion`)
      .set('X-CSRF-Token', csrf)
      .send({ vigenteHasta: '2026-07-01T00:00:00Z' })
      .expect(200);
    const repeated = await agent
      .post(`/api/v1/asignaciones-organizacionales/${openAssignment.asignacionId}/finalizacion`)
      .set('X-CSRF-Token', csrf)
      .send({ vigenteHasta: '2026-08-01T00:00:00Z' })
      .expect(409);
    expect(repeated.body.error.code).toBe('ORGANIZACION_ASIGNACION_NO_ABIERTA');
  });

  it('crea Funciones, permite distintas simultáneas y rechaza solapamiento de la misma', async () => {
    const first = await agent
      .post('/api/v1/funciones-institucionales')
      .set('X-CSRF-Token', csrf)
      .send({ codigo: `${tag}_FUNCION_1`, nombre: 'Función uno' })
      .expect(201);
    const second = await agent
      .post('/api/v1/funciones-institucionales')
      .set('X-CSRF-Token', csrf)
      .send({ codigo: `${tag}_FUNCION_2`, nombre: 'Función dos' })
      .expect(201);
    expect(first.body.codigo).toBe(`${tag}_FUNCION_1`.toUpperCase());
    const updatedFunction = await agent
      .patch(`/api/v1/funciones-institucionales/${first.body.funcionId}`)
      .set('X-CSRF-Token', csrf)
      .send({ nombre: 'Función uno actualizada', version: first.body.version })
      .expect(200);

    const assignment = await agent
      .post('/api/v1/asignaciones-funciones-institucionales')
      .set('X-CSRF-Token', csrf)
      .send({
        personaId: personaUnoId,
        funcionId: first.body.funcionId,
        modalidad: 'TITULAR',
        vigenteDesde: '2026-01-01T00:00:00Z',
      })
      .expect(201);
    await agent
      .post('/api/v1/asignaciones-funciones-institucionales')
      .set('X-CSRF-Token', csrf)
      .send({
        personaId: personaUnoId,
        funcionId: second.body.funcionId,
        modalidad: 'ENCARGADO',
        vigenteDesde: '2026-01-01T00:00:00Z',
      })
      .expect(201);
    const overlap = await agent
      .post('/api/v1/asignaciones-funciones-institucionales')
      .set('X-CSRF-Token', csrf)
      .send({
        personaId: personaUnoId,
        funcionId: first.body.funcionId,
        modalidad: 'SUPLENTE',
        vigenteDesde: '2026-02-01T00:00:00Z',
      })
      .expect(409);
    expect(overlap.body.error.code).toBe('ORGANIZACION_ASIGNACION_SOLAPADA');

    const blockedFunction = await agent
      .post(`/api/v1/funciones-institucionales/${first.body.funcionId}/inactivacion`)
      .set('X-CSRF-Token', csrf)
      .send({ version: updatedFunction.body.version })
      .expect(409);
    expect(blockedFunction.body.error.code).toBe('ORGANIZACION_INACTIVACION_BLOQUEADA');

    await agent
      .post(
        `/api/v1/asignaciones-funciones-institucionales/${assignment.body.asignacionId}/finalizacion`,
      )
      .set('X-CSRF-Token', csrf)
      .send({ vigenteHasta: '2026-03-01T00:00:00Z' })
      .expect(200);
    const repeated = await agent
      .post(
        `/api/v1/asignaciones-funciones-institucionales/${assignment.body.asignacionId}/finalizacion`,
      )
      .set('X-CSRF-Token', csrf)
      .send({ vigenteHasta: '2026-04-01T00:00:00Z' })
      .expect(409);
    expect(repeated.body.error.code).toBe('ORGANIZACION_ASIGNACION_NO_ABIERTA');
  });

  it('responde 404 estable y publica todos los endpoints en OpenAPI sin Buffer', async () => {
    const missing = await agent.get('/api/v1/unidades-organizacionales/2147483647').expect(404);
    expect(missing.body.error.code).toBe('ORGANIZACION_UNIDAD_NO_ENCONTRADA');

    const openapi = await request(app.getHttpServer()).get('/api/openapi.json').expect(200);
    expect(openapi.body.paths).toHaveProperty('/api/v1/unidades-organizacionales');
    expect(openapi.body.paths).toHaveProperty('/api/v1/ubicaciones-fisicas');
    expect(openapi.body.paths).toHaveProperty('/api/v1/asignaciones-organizacionales');
    expect(openapi.body.paths).toHaveProperty('/api/v1/funciones-institucionales');
    expect(JSON.stringify(openapi.body.components.schemas)).not.toContain('Buffer');
    expect(openapi.body.components.schemas.UnidadResponseDto.properties.version.type).toBe(
      'string',
    );
  });
});
