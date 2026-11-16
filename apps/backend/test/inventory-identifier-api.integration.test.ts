import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApplication } from '../src/bootstrap';
import { IdentificadorBienService } from '../src/modules/inventario/application/identificador-bien.service';
import { ScryptPasswordHasher } from '../src/modules/seguridad/infrastructure/scrypt-password-hasher';

const integration =
  process.env.INVENTORY_IDENTIFIER_API_INTEGRATION === 'true' ? describe : describe.skip;
interface Identity {
  username: string;
  password: string;
}
interface Fixture {
  bienA: number;
  bienB: number;
  globalId: number;
  noneId: number;
  inactiveId: number;
  chainId: number;
  crossId: number;
}

integration('Inventario Identificadores API end-to-end', () => {
  const tag = `inv_id_${randomBytes(5).toString('hex')}`;
  let app: INestApplication;
  let pool: sql.ConnectionPool;
  let agent: TestAgent;
  let csrf: string;
  let restricted: Identity;
  let fixture: Fixture;

  beforeAll(async () => {
    expect(['REZOLA_SOPORTE_TI_M03_TEST', 'REZOLA_SOPORTE_TI_INTEGRATION_TEST']).toContain(
      process.env.SQL_DATABASE,
    );
    const hasher = new ScryptPasswordHasher();
    const adminPassword = randomBytes(24).toString('base64url');
    const restrictedPassword = randomBytes(24).toString('base64url');
    pool = await new sql.ConnectionPool({
      server: process.env.MIGRATION_SQL_SERVER!,
      port: Number(process.env.MIGRATION_SQL_PORT ?? '1433'),
      database: process.env.MIGRATION_SQL_DATABASE!,
      user: process.env.MIGRATION_SQL_USER!,
      password: process.env.MIGRATION_SQL_PASSWORD!,
      options: { encrypt: true, trustServerCertificate: true, useUTC: true },
    }).connect();
    const result = await pool
      .request()
      .input('tag', sql.VarChar(100), tag)
      .input('ah', sql.VarChar(255), await hasher.hash(adminPassword))
      .input('rh', sql.VarChar(255), await hasher.hash(restrictedPassword)).query(`
      DECLARE @now DATETIME2(0)=SYSUTCDATETIME();
      INSERT org.persona(nombres,apellidos,estado) VALUES(@tag,N'ADMIN','ACTIVO'); DECLARE @p1 INT=SCOPE_IDENTITY();
      INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,fecha_creacion) VALUES(@p1,@tag+'_admin','ACTIVA',@now,@now); DECLARE @c1 INT=SCOPE_IDENTITY();
      INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fallos_consecutivos) VALUES(@c1,@ah,0,@now,0);
      INSERT seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde) SELECT @c1,rol_sistema_id,@now FROM seg.rol_sistema WHERE codigo='administrador';
      INSERT org.persona(nombres,apellidos,estado) VALUES(@tag,N'RESTRICTED','ACTIVO'); DECLARE @p2 INT=SCOPE_IDENTITY();
      INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,fecha_creacion) VALUES(@p2,@tag+'_restricted','ACTIVA',@now,@now); DECLARE @c2 INT=SCOPE_IDENTITY();
      INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fallos_consecutivos) VALUES(@c2,@rh,0,@now,0);
      INSERT inv.tipo_elemento_tecnologico(codigo,nombre,estado) VALUES(@tag,N'Tipo','ACTIVO'); DECLARE @te INT=SCOPE_IDENTITY();
      INSERT inv.bien_tecnologico(tipo_elemento_tecnologico_id,descripcion_institucional,condicion,estado_tecnico,estado_patrimonial) VALUES(@te,@tag+N' A','OPERATIVO','BUENO','ACTIVO'); DECLARE @a INT=SCOPE_IDENTITY();
      INSERT inv.bien_tecnologico(tipo_elemento_tecnologico_id,descripcion_institucional,condicion,estado_tecnico,estado_patrimonial) VALUES(@te,@tag+N' B','OPERATIVO','BUENO','ACTIVO'); DECLARE @b INT=SCOPE_IDENTITY();
      INSERT inv.tipo_identificador_bien(codigo,nombre,alcance_unicidad,estado) VALUES(@tag+'_G',@tag+N' Global','GLOBAL','ACTIVO'); DECLARE @g INT=SCOPE_IDENTITY();
      INSERT inv.tipo_identificador_bien(codigo,nombre,alcance_unicidad,estado) VALUES(@tag+'_N',@tag+N' Ninguna','NINGUNA','ACTIVO'); DECLARE @n INT=SCOPE_IDENTITY();
      INSERT inv.tipo_identificador_bien(codigo,nombre,alcance_unicidad,estado) VALUES(@tag+'_I',@tag+N' Inactiva','NINGUNA','INACTIVO'); DECLARE @i INT=SCOPE_IDENTITY();
      INSERT inv.tipo_identificador_bien(codigo,nombre,alcance_unicidad,estado) VALUES(@tag+'_C',@tag+N' Cadena','NINGUNA','ACTIVO'); DECLARE @chain INT=SCOPE_IDENTITY();
      INSERT inv.tipo_identificador_bien(codigo,nombre,alcance_unicidad,estado) VALUES(@tag+'_X',@tag+N' Cruce','GLOBAL','ACTIVO'); DECLARE @cross INT=SCOPE_IDENTITY();
      SELECT @a bienA,@b bienB,@g globalId,@n noneId,@i inactiveId,@chain chainId,@cross crossId;`);
    fixture = result.recordset[0] as Fixture;
    app = await createApplication();
    await app.init();
    ({ agent, csrf } = await login({ username: `${tag}_admin`, password: adminPassword }));
    restricted = { username: `${tag}_restricted`, password: restrictedPassword };
  }, 60_000);
  afterAll(async () => {
    if (app) await app.close();
    if (!pool) return;
    await pool.request().input('tag', sql.VarChar(100), tag).query(`
    DELETE i FROM inv.identificador_bien i JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id=i.bien_tecnologico_id WHERE b.descripcion_institucional LIKE @tag+N'%';
    DELETE FROM inv.bien_tecnologico WHERE descripcion_institucional LIKE @tag+N'%'; DELETE FROM inv.tipo_identificador_bien WHERE codigo LIKE @tag+'%'; DELETE FROM inv.tipo_elemento_tecnologico WHERE codigo=@tag;
    DELETE a FROM aud.registro_auditoria a JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=a.cuenta_usuario_id JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag;
    DELETE s FROM seg.sesion_usuario s JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=s.cuenta_usuario_id JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag;
    DELETE r FROM seg.asignacion_rol_cuenta r JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=r.cuenta_usuario_id JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag;
    DELETE cr FROM seg.credencial_local cr JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=cr.cuenta_usuario_id JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag;
    DELETE c FROM seg.cuenta_usuario c JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag; DELETE FROM org.persona WHERE nombres=@tag;`);
    await pool.close();
  }, 60_000);
  async function login(identity: Identity) {
    const a = request.agent(app.getHttpServer());
    let r = await a.get('/api/v1/auth/csrf').expect(200);
    await a
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', r.body.csrfToken)
      .send({ nombreUsuario: identity.username, password: identity.password })
      .expect(200);
    r = await a.get('/api/v1/auth/csrf').expect(200);
    return { agent: a, csrf: r.body.csrfToken };
  }
  const past = (seconds = 120) =>
    new Date(Math.floor((Date.now() - seconds * 1000) / 1000) * 1000).toISOString();
  it('protege las cinco rutas por sesión, permiso y CSRF', async () => {
    const denied = await login(restricted);
    await request(app.getHttpServer()).get('/api/v1/tipos-identificador-bien').expect(401);
    await denied.agent.get('/api/v1/tipos-identificador-bien').expect(403);
    await denied.agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienA}/identificadores`)
      .set('X-CSRF-Token', denied.csrf)
      .send({ tipoIdentificadorBienId: fixture.noneId, valor: 'x', vigenteDesde: past() })
      .expect(403);
    await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienA}/identificadores`)
      .send({ tipoIdentificadorBienId: fixture.noneId, valor: 'x', vigenteDesde: past() })
      .expect(401);
  });
  it('preserva el instante UTC de una apertura con offset explícito', async () => {
    const opened = await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienB}/identificadores`)
      .set('X-CSRF-Token', csrf)
      .send({
        tipoIdentificadorBienId: fixture.noneId,
        valor: 'offset-utc',
        vigenteDesde: '2026-09-22T10:15:30-05:00',
      })
      .expect(201);
    const history = await agent
      .get(`/api/v1/bienes-tecnologicos/${fixture.bienB}/identificadores`)
      .expect(200);
    expect(history.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          identificadorId: opened.body.identificadorId,
          vigenteDesde: '2026-09-22T15:15:30.000Z',
        }),
      ]),
    );
  });
  it('abre, cierra y reemplaza preservando la historia y ROWVERSION opaca', async () => {
    const desde = past(300);
    const open = await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienA}/identificadores`)
      .set('X-CSRF-Token', csrf)
      .send({
        tipoIdentificadorBienId: fixture.noneId,
        valor: '  Serie  ÁB  01  ',
        vigenteDesde: desde,
      })
      .expect(201);
    expect(open.body.version).toMatch(/^[A-Za-z0-9_-]{11}$/);
    await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienA}/identificadores`)
      .set('X-CSRF-Token', csrf)
      .send({ tipoIdentificadorBienId: fixture.noneId, valor: 'otro', vigenteDesde: past() })
      .expect(409);
    const beforeClose = await agent
      .get(`/api/v1/bienes-tecnologicos/${fixture.bienA}/identificadores`)
      .expect(200);
    const closeAt = new Date(Date.parse(beforeClose.body[0].vigenteDesde) + 60_000).toISOString();
    const closed = await agent
      .post(
        `/api/v1/bienes-tecnologicos/${fixture.bienA}/identificadores/${open.body.identificadorId}/cerrar`,
      )
      .set('X-CSRF-Token', csrf)
      .send({ version: open.body.version, fechaCierre: closeAt })
      .expect(200);
    expect(closed.body.version).toMatch(/^[A-Za-z0-9_-]{11}$/);
    await agent
      .post(
        `/api/v1/bienes-tecnologicos/${fixture.bienA}/identificadores/${open.body.identificadorId}/cerrar`,
      )
      .set('X-CSRF-Token', csrf)
      .send({ version: closed.body.version, fechaCierre: past() })
      .expect(409);
    const reopened = await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienA}/identificadores`)
      .set('X-CSRF-Token', csrf)
      .send({
        tipoIdentificadorBienId: fixture.noneId,
        valor: 'Nuevo  valor',
        vigenteDesde: closeAt,
      })
      .expect(201);
    const effective = past(60);
    const replacement = await agent
      .post(
        `/api/v1/bienes-tecnologicos/${fixture.bienA}/identificadores/${reopened.body.identificadorId}/reemplazar`,
      )
      .set('X-CSRF-Token', csrf)
      .send({ version: reopened.body.version, valor: 'Reemplazo', fechaEfectiva: effective })
      .expect(201);
    const history = await agent
      .get(`/api/v1/bienes-tecnologicos/${fixture.bienA}/identificadores`)
      .expect(200);
    expect(history.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          identificadorId: open.body.identificadorId,
          valor: 'Serie  ÁB  01',
          vigenteHasta: closeAt,
        }),
        expect.objectContaining({
          identificadorId: reopened.body.identificadorId,
          valor: 'Nuevo  valor',
          vigenteHasta: effective,
        }),
        expect.objectContaining({
          identificadorId: replacement.body.identificadorId,
          valor: 'Reemplazo',
          vigenteHasta: null,
        }),
      ]),
    );
  });
  it('valida DTO, bien, tipo inactivo, GLOBAL e historial de tipo inactivo', async () => {
    await agent
      .post('/api/v1/bienes-tecnologicos/2147483647/identificadores')
      .set('X-CSRF-Token', csrf)
      .send({ tipoIdentificadorBienId: fixture.noneId, valor: 'x', vigenteDesde: past() })
      .expect(404);
    await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienB}/identificadores`)
      .set('X-CSRF-Token', csrf)
      .send({ tipoIdentificadorBienId: fixture.noneId, valor: ' ', vigenteDesde: 'not-date' })
      .expect(400);
    await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienB}/identificadores`)
      .set('X-CSRF-Token', csrf)
      .send({ tipoIdentificadorBienId: fixture.inactiveId, valor: 'x', vigenteDesde: past() })
      .expect(422);
    const global = await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienB}/identificadores`)
      .set('X-CSRF-Token', csrf)
      .send({
        tipoIdentificadorBienId: fixture.globalId,
        valor: 'global-value',
        vigenteDesde: past(200),
      })
      .expect(201);
    await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienA}/identificadores`)
      .set('X-CSRF-Token', csrf)
      .send({
        tipoIdentificadorBienId: fixture.globalId,
        valor: 'global-value',
        vigenteDesde: past(),
      })
      .expect(409);
    const globalHistory = await agent
      .get(`/api/v1/bienes-tecnologicos/${fixture.bienB}/identificadores`)
      .expect(200);
    const globalCloseAt = new Date(
      Date.parse(globalHistory.body[0].vigenteDesde) + 60_000,
    ).toISOString();
    await pool
      .request()
      .input('id', sql.Int, fixture.globalId)
      .query(
        "UPDATE inv.tipo_identificador_bien SET estado='INACTIVO' WHERE tipo_identificador_bien_id=@id",
      );
    await agent
      .post(
        `/api/v1/bienes-tecnologicos/${fixture.bienB}/identificadores/${global.body.identificadorId}/cerrar`,
      )
      .set('X-CSRF-Token', csrf)
      .send({ version: global.body.version, fechaCierre: globalCloseAt })
      .expect(200);
    await agent
      .get(`/api/v1/bienes-tecnologicos/${fixture.bienB}/identificadores`)
      .expect(200)
      .expect((r) =>
        expect(
          (r.body as Array<{ tipoEstado: string }>).some((x) => x.tipoEstado === 'INACTIVO'),
        ).toBe(true),
      );
    await pool
      .request()
      .input('id', sql.Int, fixture.globalId)
      .query(
        "UPDATE inv.tipo_identificador_bien SET estado='ACTIVO' WHERE tipo_identificador_bien_id=@id",
      );
  });
  it('serializa GLOBAL y la cadena Bien+Tipo con SQL Server real', async () => {
    const service = app.get(IdentificadorBienService);
    const time = past(40);
    const [g1, g2] = await Promise.allSettled([
      service.abrir(fixture.bienA, {
        tipoIdentificadorBienId: fixture.globalId,
        valor: 'concurrent-global',
        vigenteDesde: time,
      }),
      service.abrir(fixture.bienB, {
        tipoIdentificadorBienId: fixture.globalId,
        valor: 'concurrent-global',
        vigenteDesde: time,
      }),
    ]);
    expect([g1, g2].filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect([g1, g2].filter((r) => r.status === 'rejected')).toHaveLength(1);
    const rows = await pool
      .request()
      .input('t', sql.Int, fixture.globalId)
      .input('v', sql.VarChar(200), 'concurrent-global')
      .query(
        'SELECT bien_tecnologico_id FROM inv.identificador_bien WHERE tipo_identificador_bien_id=@t AND valor=@v',
      );
    expect(rows.recordset).toHaveLength(1);
    const [a, b] = await Promise.allSettled([
      service.abrir(fixture.bienA, {
        tipoIdentificadorBienId: fixture.chainId,
        valor: 'a',
        vigenteDesde: time,
      }),
      service.abrir(fixture.bienA, {
        tipoIdentificadorBienId: fixture.chainId,
        valor: 'b',
        vigenteDesde: time,
      }),
    ]);
    expect([a, b].filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect([a, b].filter((r) => r.status === 'rejected')).toHaveLength(1);
  });
  it('rechaza reemplazos GLOBAL cruzados sin cierre parcial', async () => {
    const service = app.get(IdentificadorBienService);
    const start = past(180);
    const x = await service.abrir(fixture.bienA, {
      tipoIdentificadorBienId: fixture.crossId,
      valor: 'cross-x',
      vigenteDesde: start,
    });
    const y = await service.abrir(fixture.bienB, {
      tipoIdentificadorBienId: fixture.crossId,
      valor: 'cross-y',
      vigenteDesde: start,
    });
    const effective = past(60);
    const results = await Promise.race([
      Promise.allSettled([
        service.reemplazar(fixture.bienA, x.identificadorId, {
          version: x.version,
          valor: 'cross-y',
          fechaEfectiva: effective,
        }),
        service.reemplazar(fixture.bienB, y.identificadorId, {
          version: y.version,
          valor: 'cross-x',
          fechaEfectiva: effective,
        }),
      ]),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('timeout cruzado')), 15_000),
      ),
    ]);
    expect(results).toHaveLength(2);
    for (const result of results) {
      expect(result.status).toBe('rejected');
      if (result.status === 'rejected') {
        expect(result.reason).toMatchObject({
          code: 'INVENTARIO_IDENTIFICADOR_GLOBAL_CONFLICTO',
        });
      }
    }
    const current = await pool
      .request()
      .input('typeId', sql.Int, fixture.crossId)
      .query(
        `SELECT bien_tecnologico_id AS bienId,valor,vigente_hasta AS vigenteHasta FROM inv.identificador_bien WHERE tipo_identificador_bien_id=@typeId ORDER BY bien_tecnologico_id,identificador_bien_id;`,
      );
    expect(current.recordset).toEqual([
      expect.objectContaining({ bienId: fixture.bienA, valor: 'cross-x', vigenteHasta: null }),
      expect.objectContaining({ bienId: fixture.bienB, valor: 'cross-y', vigenteHasta: null }),
    ]);
  }, 20_000);
});
