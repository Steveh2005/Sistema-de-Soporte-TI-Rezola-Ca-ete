import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApplication } from '../src/bootstrap';
import { ScryptPasswordHasher } from '../src/modules/seguridad/infrastructure/scrypt-password-hasher';

const integration =
  process.env.SUPPORT_PRIORITY_POLICY_INTEGRATION === 'true' ? describe : describe.skip;
const criticalities = ['NORMAL', 'ALTA', 'CRITICA'] as const;
const impacts = ['BAJO', 'MEDIO', 'ALTO'] as const;
const severities = ['BAJA', 'MEDIA', 'ALTA'] as const;

type Identity = { username: string; password: string };

function config(): sql.config {
  return {
    server: process.env.MIGRATION_SQL_SERVER!,
    port: Number(process.env.MIGRATION_SQL_PORT ?? '1433'),
    database: process.env.MIGRATION_SQL_DATABASE!,
    user: process.env.MIGRATION_SQL_USER!,
    password: process.env.MIGRATION_SQL_PASSWORD!,
    options: {
      encrypt: process.env.MIGRATION_SQL_ENCRYPT !== 'false',
      trustServerCertificate: process.env.MIGRATION_SQL_TRUST_SERVER_CERTIFICATE === 'true',
      useUTC: true,
    },
  };
}

integration('Prioridad HTTP: Politicas y Reglas', () => {
  const tag = `p4g4${randomBytes(5).toString('hex')}`;
  let app: INestApplication;
  let pool: sql.ConnectionPool;
  let admin: TestAgent;
  let csrf: string;
  let reader: Identity;
  let policyId: number;

  async function login(identity: Identity) {
    const agent = request.agent(app.getHttpServer());
    let token = await agent.get('/api/v1/auth/csrf').expect(200);
    await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', token.body.csrfToken)
      .send({ nombreUsuario: identity.username, password: identity.password })
      .expect(200);
    token = await agent.get('/api/v1/auth/csrf').expect(200);
    return { agent, csrf: token.body.csrfToken };
  }

  async function addCompleteRules(id: number, skipExisting = false) {
    for (const criticidad of criticalities)
      for (const impacto of impacts)
        for (const severidad of severities)
          if (skipExisting && criticidad === 'NORMAL' && impacto === 'BAJO' && severidad === 'BAJA')
            continue;
          else
            await admin
              .post(`/api/v1/politicas-prioridad/${id}/reglas`)
              .set('X-CSRF-Token', csrf)
              .send({ criticidad, impacto, severidad, prioridadResultante: 'MEDIA' })
              .expect(201);
  }

  beforeAll(async () => {
    const [adminPassword, readerPassword] = [
      randomBytes(18).toString('base64url'),
      randomBytes(18).toString('base64url'),
    ];
    const [adminHash, readerHash] = await Promise.all(
      [adminPassword, readerPassword].map((password) => new ScryptPasswordHasher().hash(password)),
    );
    pool = await new sql.ConnectionPool(config()).connect();
    await pool
      .request()
      .input('tag', sql.VarChar(100), tag)
      .input('adminHash', sql.VarChar(255), adminHash)
      .input('readerHash', sql.VarChar(255), readerHash).query(`
        DECLARE @now DATETIME2(0)=SYSUTCDATETIME();
        INSERT org.persona(nombres,apellidos,estado) VALUES(@tag,N'ADMIN','ACTIVO'); DECLARE @adminPersona INT=SCOPE_IDENTITY();
        INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,fecha_creacion) VALUES(@adminPersona,@tag+'_admin','ACTIVA',@now,@now); DECLARE @admin INT=SCOPE_IDENTITY();
        INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fallos_consecutivos) VALUES(@admin,@adminHash,0,@now,0);
        INSERT seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde) SELECT @admin,rol_sistema_id,@now FROM seg.rol_sistema WHERE codigo='administrador';
        INSERT seg.rol_sistema(codigo,nombre,descripcion,estado) VALUES(@tag+'.reader',@tag+N' reader',NULL,'ACTIVO'); DECLARE @readerRole INT=SCOPE_IDENTITY();
        INSERT seg.rol_permiso(rol_sistema_id,permiso_id) SELECT @readerRole,permiso_id FROM seg.permiso WHERE codigo='prioridad.politicas.consultar';
        INSERT org.persona(nombres,apellidos,estado) VALUES(@tag,N'READER','ACTIVO'); DECLARE @readerPersona INT=SCOPE_IDENTITY();
        INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,fecha_creacion) VALUES(@readerPersona,@tag+'_reader','ACTIVA',@now,@now); DECLARE @reader INT=SCOPE_IDENTITY();
        INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fallos_consecutivos) VALUES(@reader,@readerHash,0,@now,0);
        INSERT seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde) VALUES(@reader,@readerRole,@now);`);
    app = await createApplication();
    await app.init();
    ({ agent: admin, csrf } = await login({ username: `${tag}_admin`, password: adminPassword }));
    reader = { username: `${tag}_reader`, password: readerPassword };
  }, 60_000);

  afterAll(async () => {
    if (app) await app.close();
    if (!pool) return;
    await pool.request().input('tag', sql.VarChar(100), `${tag}%`).query(`
      DELETE FROM cfg.regla_politica_prioridad WHERE politica_prioridad_incidencia_id IN (SELECT politica_prioridad_incidencia_id FROM cfg.politica_prioridad_incidencia WHERE codigo_version LIKE @tag);
      DELETE FROM cfg.politica_prioridad_incidencia WHERE codigo_version LIKE @tag;
      DELETE FROM seg.sesion_usuario WHERE cuenta_usuario_id IN (SELECT c.cuenta_usuario_id FROM seg.cuenta_usuario c JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres LIKE @tag);
      DELETE FROM aud.registro_auditoria WHERE cuenta_usuario_id IN (SELECT c.cuenta_usuario_id FROM seg.cuenta_usuario c JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres LIKE @tag);
      DELETE FROM seg.asignacion_rol_cuenta WHERE cuenta_usuario_id IN (SELECT c.cuenta_usuario_id FROM seg.cuenta_usuario c JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres LIKE @tag);
      DELETE FROM seg.credencial_local WHERE cuenta_usuario_id IN (SELECT c.cuenta_usuario_id FROM seg.cuenta_usuario c JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres LIKE @tag);
      DELETE FROM seg.cuenta_usuario WHERE persona_id IN (SELECT persona_id FROM org.persona WHERE nombres LIKE @tag);
      DELETE rp FROM seg.rol_permiso rp JOIN seg.rol_sistema r ON r.rol_sistema_id=rp.rol_sistema_id WHERE r.codigo LIKE @tag+'.%';
      DELETE FROM seg.rol_sistema WHERE codigo LIKE @tag+'.%'; DELETE FROM org.persona WHERE nombres LIKE @tag;`);
    await pool.close();
  }, 60_000);

  it('protege read models y crea un BORRADOR sin aceptar estado ni vigencias', async () => {
    await request(app.getHttpServer()).get('/api/v1/politicas-prioridad').expect(401);
    const onlyReader = await login(reader);
    await onlyReader.agent.get('/api/v1/politicas-prioridad').expect(200);
    await onlyReader.agent
      .post('/api/v1/politicas-prioridad')
      .set('X-CSRF-Token', onlyReader.csrf)
      .send({ codigoVersion: `${tag}_DENIED`, nombre: 'Denied' })
      .expect(403);
    await admin
      .post('/api/v1/politicas-prioridad')
      .send({ codigoVersion: `${tag}_NO_CSRF`, nombre: 'No csrf' })
      .expect(401);
    await admin
      .post('/api/v1/politicas-prioridad')
      .set('X-CSRF-Token', csrf)
      .send({ codigoVersion: `${tag}_BAD`, nombre: 'Bad', estado: 'ACTIVA' })
      .expect(400);
    const created = await admin
      .post('/api/v1/politicas-prioridad')
      .set('X-CSRF-Token', csrf)
      .send({ codigoVersion: `${tag}_B`, nombre: 'Borrador' })
      .expect(201);
    policyId = created.body.politicaId;
    expect(created.body.version).toMatch(/^[A-Za-z0-9_-]{11}$/);
    const detail = await onlyReader.agent
      .get(`/api/v1/politicas-prioridad/${policyId}`)
      .expect(200);
    expect(detail.body).toMatchObject({ politicaId: policyId, estado: 'BORRADOR', reglas: [] });
    await onlyReader.agent.get(`/api/v1/politicas-prioridad/${policyId}/reglas`).expect(200);
  });

  it('edita BORRADOR, protege versiones y no activa una Politica incompleta', async () => {
    const detail = await admin.get(`/api/v1/politicas-prioridad/${policyId}`).expect(200);
    const updated = await admin
      .patch(`/api/v1/politicas-prioridad/${policyId}`)
      .set('X-CSRF-Token', csrf)
      .send({ codigoVersion: `${tag}_B`, nombre: 'Borrador editado', version: detail.body.version })
      .expect(200);
    await admin
      .patch(`/api/v1/politicas-prioridad/${policyId}`)
      .set('X-CSRF-Token', csrf)
      .send({ codigoVersion: `${tag}_B`, nombre: 'stale', version: detail.body.version })
      .expect(409);
    const rule = await admin
      .post(`/api/v1/politicas-prioridad/${policyId}/reglas`)
      .set('X-CSRF-Token', csrf)
      .send({
        criticidad: 'NORMAL',
        impacto: 'BAJO',
        severidad: 'BAJA',
        prioridadResultante: 'BAJA',
      })
      .expect(201);
    await admin
      .patch(`/api/v1/politicas-prioridad/${policyId}/reglas/${rule.body.reglaId}`)
      .set('X-CSRF-Token', csrf)
      .send({
        criticidad: 'NORMAL',
        impacto: 'BAJO',
        severidad: 'BAJA',
        prioridadResultante: 'MEDIA',
        version: rule.body.version,
      })
      .expect(200);
    await admin
      .post(`/api/v1/politicas-prioridad/${policyId}/activar`)
      .set('X-CSRF-Token', csrf)
      .send({ version: updated.body.version })
      .expect(422);
  });

  it('activa una Politica completa, cierra la anterior y vuelve inmutables Politica y Reglas', async () => {
    const active = await admin
      .post('/api/v1/politicas-prioridad')
      .set('X-CSRF-Token', csrf)
      .send({ codigoVersion: `${tag}_A`, nombre: 'Activa A' })
      .expect(201);
    await addCompleteRules(active.body.politicaId);
    const activeResult = await admin
      .post(`/api/v1/politicas-prioridad/${active.body.politicaId}/activar`)
      .set('X-CSRF-Token', csrf)
      .send({ version: active.body.version })
      .expect(200);
    expect(activeResult.body).toMatchObject({
      politicaId: active.body.politicaId,
      estado: 'ACTIVA',
    });
    await pool
      .request()
      .input('id', sql.Int, active.body.politicaId)
      .query(
        "UPDATE cfg.politica_prioridad_incidencia SET vigente_desde=DATEADD(DAY,-1,vigente_desde) WHERE politica_prioridad_incidencia_id=@id AND estado='ACTIVA';",
      );
    await addCompleteRules(policyId, true);
    const draft = await admin.get(`/api/v1/politicas-prioridad/${policyId}`).expect(200);
    const activated = await admin
      .post(`/api/v1/politicas-prioridad/${policyId}/activar`)
      .set('X-CSRF-Token', csrf)
      .send({ version: draft.body.version })
      .expect(200);
    const rows = await pool
      .request()
      .input('a', sql.Int, active.body.politicaId)
      .input('b', sql.Int, policyId)
      .query(
        `SELECT politica_prioridad_incidencia_id politicaId,estado,vigente_desde vigenteDesde,vigente_hasta vigenteHasta FROM cfg.politica_prioridad_incidencia WHERE politica_prioridad_incidencia_id IN (@a,@b); SELECT COUNT(*) total FROM cfg.politica_prioridad_incidencia WHERE estado='ACTIVA' AND vigente_hasta IS NULL;`,
      );
    const recordsets = rows.recordsets as unknown as Array<Array<Record<string, unknown>>>;
    const first = recordsets[0]!.find((row) => Number(row.politicaId) === active.body.politicaId)!;
    const second = recordsets[0]!.find((row) => Number(row.politicaId) === policyId)!;
    expect(first).toMatchObject({ estado: 'INACTIVA' });
    expect(second).toMatchObject({ estado: 'ACTIVA', vigenteHasta: null });
    expect(new Date(first.vigenteHasta as Date).getTime()).toBe(
      new Date(second.vigenteDesde as Date).getTime(),
    );
    expect(Number(recordsets[1]![0]!.total)).toBe(1);
    await admin
      .patch(`/api/v1/politicas-prioridad/${policyId}`)
      .set('X-CSRF-Token', csrf)
      .send({ codigoVersion: `${tag}_B`, nombre: 'No permitido', version: activated.body.version })
      .expect(422);
    const rule = (await admin.get(`/api/v1/politicas-prioridad/${policyId}/reglas`).expect(200))
      .body[0];
    await admin
      .patch(`/api/v1/politicas-prioridad/${policyId}/reglas/${rule.reglaId}`)
      .set('X-CSRF-Token', csrf)
      .send({
        criticidad: rule.criticidad,
        impacto: rule.impacto,
        severidad: rule.severidad,
        prioridadResultante: rule.prioridadResultante,
        version: rule.version,
      })
      .expect(422);

    const inactive = await admin
      .get(`/api/v1/politicas-prioridad/${active.body.politicaId}`)
      .expect(200);
    await admin
      .patch(`/api/v1/politicas-prioridad/${active.body.politicaId}`)
      .set('X-CSRF-Token', csrf)
      .send({
        codigoVersion: `${tag}_A`,
        nombre: 'No permitido inactiva',
        version: inactive.body.version,
      })
      .expect(422);
    const inactiveRule = (
      await admin.get(`/api/v1/politicas-prioridad/${active.body.politicaId}/reglas`).expect(200)
    ).body[0];
    await admin
      .patch(`/api/v1/politicas-prioridad/${active.body.politicaId}/reglas/${inactiveRule.reglaId}`)
      .set('X-CSRF-Token', csrf)
      .send({
        criticidad: inactiveRule.criticidad,
        impacto: inactiveRule.impacto,
        severidad: inactiveRule.severidad,
        prioridadResultante: inactiveRule.prioridadResultante,
        version: inactiveRule.version,
      })
      .expect(422);

    const openapi = (await request(app.getHttpServer()).get('/api/openapi.json').expect(200)).body;
    const expected = [
      ['/api/v1/politicas-prioridad', 'get'],
      ['/api/v1/politicas-prioridad', 'post'],
      ['/api/v1/politicas-prioridad/{politicaId}', 'get'],
      ['/api/v1/politicas-prioridad/{politicaId}', 'patch'],
      ['/api/v1/politicas-prioridad/{politicaId}/reglas', 'get'],
      ['/api/v1/politicas-prioridad/{politicaId}/reglas', 'post'],
      ['/api/v1/politicas-prioridad/{politicaId}/reglas/{reglaId}', 'patch'],
      ['/api/v1/politicas-prioridad/{politicaId}/activar', 'post'],
    ] as const;
    for (const [path, method] of expected) expect(openapi.paths[path]?.[method]).toBeDefined();
    expect(
      openapi.components.schemas.ActualizarPoliticaPrioridadDto.properties.version,
    ).toMatchObject({
      type: 'string',
    });
    expect(
      openapi.components.schemas.ActivarPoliticaPrioridadResponseDto.properties.vigenteDesde,
    ).toMatchObject({ type: 'string', format: 'date-time' });
  }, 60_000);
});
