import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApplication } from '../src/bootstrap';
import { ScryptPasswordHasher } from '../src/modules/seguridad/infrastructure/scrypt-password-hasher';

const integration =
  process.env.INVENTORY_ASSIGNMENT_MOVEMENT_HTTP_INTEGRATION === 'true' ? describe : describe.skip;
type Identity = { username: string; password: string };
type Fixture = {
  bienId: number;
  bienStaleId: number;
  personaId: number;
  unidadAId: number;
  unidadBId: number;
  ubicacionAId: number;
  ubicacionBId: number;
};

integration('Inventario Asignaciones y Movimientos HTTP', () => {
  const tag = `inv_c1_http_${randomBytes(5).toString('hex')}`;
  let app: INestApplication;
  let pool: sql.ConnectionPool;
  let agent: TestAgent;
  let csrf: string;
  let fixture: Fixture;
  let restrictedIdentity: Identity;
  const past = (seconds: number) =>
    new Date(Math.floor((Date.now() - seconds * 1000) / 1000) * 1000).toISOString();

  async function login(identity: Identity): Promise<{ agent: TestAgent; csrf: string }> {
    const authenticatedAgent = request.agent(app.getHttpServer());
    let token = await authenticatedAgent.get('/api/v1/auth/csrf').expect(200);
    await authenticatedAgent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', token.body.csrfToken)
      .send({ nombreUsuario: identity.username, password: identity.password })
      .expect(200);
    token = await authenticatedAgent.get('/api/v1/auth/csrf').expect(200);
    return { agent: authenticatedAgent, csrf: token.body.csrfToken };
  }

  beforeAll(async () => {
    const password = randomBytes(24).toString('base64url');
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
      .input('hash', sql.VarChar(255), await new ScryptPasswordHasher().hash(password))
      .input(
        'restrictedHash',
        sql.VarChar(255),
        await new ScryptPasswordHasher().hash(restrictedPassword),
      ).query(`
      DECLARE @now DATETIME2(0)=SYSUTCDATETIME();
      INSERT org.persona(nombres,apellidos,estado) VALUES(@tag,N'ADMIN','ACTIVO'); DECLARE @p INT=SCOPE_IDENTITY();
      INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,fecha_creacion) VALUES(@p,@tag+'_admin','ACTIVA',@now,@now); DECLARE @c INT=SCOPE_IDENTITY();
      INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fallos_consecutivos) VALUES(@c,@hash,0,@now,0);
      INSERT seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde) SELECT @c,rol_sistema_id,@now FROM seg.rol_sistema WHERE codigo='administrador';
      INSERT org.persona(nombres,apellidos,estado) VALUES(@tag,N'RESTRICTED','ACTIVO'); DECLARE @rp INT=SCOPE_IDENTITY();
      INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,fecha_creacion) VALUES(@rp,@tag+'_restricted','ACTIVA',@now,@now); DECLARE @rc INT=SCOPE_IDENTITY();
      INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fallos_consecutivos) VALUES(@rc,@restrictedHash,0,@now,0);
      INSERT inv.tipo_elemento_tecnologico(codigo,nombre,estado) VALUES(@tag,@tag,N'ACTIVO'); DECLARE @t INT=SCOPE_IDENTITY();
      INSERT inv.bien_tecnologico(tipo_elemento_tecnologico_id,descripcion_institucional,condicion,estado_tecnico,estado_patrimonial) VALUES(@t,@tag,N'OPERATIVO',N'BUENO',N'ACTIVO'); DECLARE @b INT=SCOPE_IDENTITY();
      INSERT inv.bien_tecnologico(tipo_elemento_tecnologico_id,descripcion_institucional,condicion,estado_tecnico,estado_patrimonial) VALUES(@t,@tag+N' STALE',N'OPERATIVO',N'BUENO',N'ACTIVO'); DECLARE @bs INT=SCOPE_IDENTITY();
      INSERT org.unidad_organizacional(unidad_padre_id,nombre_oficial,tipo_unidad,criticidad_configurada,estado,observaciones) VALUES(NULL,@tag+N' U1',NULL,NULL,'ACTIVA',NULL),(NULL,@tag+N' U2',NULL,NULL,'ACTIVA',NULL);
      DECLARE @u1 INT=(SELECT MIN(unidad_organizacional_id) FROM org.unidad_organizacional WHERE nombre_oficial=@tag+N' U1'); DECLARE @u2 INT=(SELECT MIN(unidad_organizacional_id) FROM org.unidad_organizacional WHERE nombre_oficial=@tag+N' U2');
      INSERT org.persona(nombres,apellidos,estado) VALUES(@tag,N'PERSONA','ACTIVO'); DECLARE @persona INT=SCOPE_IDENTITY();
      INSERT org.asignacion_organizacional_persona(persona_id,unidad_organizacional_id,cargo_referencia,vigente_desde,vigente_hasta,observaciones) VALUES(@persona,@u1,NULL,DATEADD(HOUR,-1,@now),NULL,NULL);
      INSERT org.ubicacion_fisica(ubicacion_padre_id,nombre,tipo_ubicacion,estado,observaciones) VALUES(NULL,@tag+N' L1','AMBIENTE','ACTIVA',NULL),(NULL,@tag+N' L2','AMBIENTE','ACTIVA',NULL);
      DECLARE @l1 INT=(SELECT MIN(ubicacion_fisica_id) FROM org.ubicacion_fisica WHERE nombre=@tag+N' L1'); DECLARE @l2 INT=(SELECT MIN(ubicacion_fisica_id) FROM org.ubicacion_fisica WHERE nombre=@tag+N' L2'); SELECT @b bienId,@bs bienStaleId,@persona personaId,@u1 unidadAId,@u2 unidadBId,@l1 ubicacionAId,@l2 ubicacionBId;`);
    fixture = result.recordset[0] as Fixture;
    app = await createApplication();
    await app.init();
    const administrator = await login({ username: `${tag}_admin`, password });
    agent = administrator.agent;
    csrf = administrator.csrf;
    restrictedIdentity = { username: `${tag}_restricted`, password: restrictedPassword };
  }, 60_000);
  afterAll(async () => {
    if (app) await app.close();
    if (!pool) return;
    await pool
      .request()
      .input('tag', sql.VarChar(100), tag)
      .query(
        `DELETE m FROM inv.movimiento_bien m JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id=m.bien_tecnologico_id WHERE b.descripcion_institucional LIKE @tag+N'%'; DELETE a FROM inv.asignacion_bien a JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id=a.bien_tecnologico_id WHERE b.descripcion_institucional LIKE @tag+N'%'; DELETE FROM inv.bien_tecnologico WHERE descripcion_institucional LIKE @tag+N'%'; DELETE FROM org.asignacion_organizacional_persona WHERE persona_id IN (SELECT persona_id FROM org.persona WHERE nombres=@tag); DELETE FROM org.ubicacion_fisica WHERE nombre LIKE @tag+N'%'; DELETE FROM org.unidad_organizacional WHERE nombre_oficial LIKE @tag+N'%'; DELETE FROM inv.tipo_elemento_tecnologico WHERE codigo=@tag; DELETE au FROM aud.registro_auditoria au JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=au.cuenta_usuario_id JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag; DELETE s FROM seg.sesion_usuario s JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=s.cuenta_usuario_id JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag; DELETE r FROM seg.asignacion_rol_cuenta r JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=r.cuenta_usuario_id JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag; DELETE cr FROM seg.credencial_local cr JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=cr.cuenta_usuario_id JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag; DELETE c FROM seg.cuenta_usuario c JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag; DELETE FROM org.persona WHERE nombres=@tag;`,
      );
    await pool.close();
  }, 60_000);

  it('protege lectura sin sesión y las mutaciones con CSRF', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/bienes-tecnologicos/${fixture.bienId}/asignaciones`)
      .expect(401);
    await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienId}/asignaciones`)
      .send({
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadAId,
        vigenteDesde: past(300),
      })
      .expect(401);
  });
  it('rechaza una sesión válida sin permisos C1 sin persistir una asignación', async () => {
    const restricted = await login(restrictedIdentity);
    await restricted.agent
      .get(`/api/v1/bienes-tecnologicos/${fixture.bienId}/asignaciones`)
      .expect(403);
    await restricted.agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienId}/asignaciones`)
      .set('X-CSRF-Token', restricted.csrf)
      .send({
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadAId,
        vigenteDesde: past(300),
      })
      .expect(403);
    const persisted = await pool
      .request()
      .input('bien', sql.Int, fixture.bienId)
      .query(
        'SELECT COUNT(*) AS asignaciones FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien;',
      );
    expect((persisted.recordset[0] as { asignaciones: number }).asignaciones).toBe(0);
  });

  it('rechaza un bienId no numérico antes del caso de uso', async () => {
    const response = await agent
      .get('/api/v1/bienes-tecnologicos/no-numerico/asignaciones')
      .expect(400);
    expect(response.body).toMatchObject({
      error: { code: 'SOLICITUD_INVALIDA', details: { statusCode: 400 } },
    });
  });

  it('rechaza una fecha de asignación mal formada sin persistir efectos', async () => {
    const response = await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienId}/asignaciones`)
      .set('X-CSRF-Token', csrf)
      .send({
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadAId,
        vigenteDesde: 'fecha-invalida',
      })
      .expect(400);
    expect(response.body).toMatchObject({
      error: { code: 'SOLICITUD_INVALIDA', details: { statusCode: 400 } },
    });
    const persisted = await pool
      .request()
      .input('bien', sql.Int, fixture.bienId)
      .query(
        'SELECT COUNT(*) AS asignaciones FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien;',
      );
    expect((persisted.recordset[0] as { asignaciones: number }).asignaciones).toBe(0);
  });

  it('rechaza el cierre sin ROWVERSION antes del caso de uso', async () => {
    const response = await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienId}/asignaciones/1/cerrar`)
      .set('X-CSRF-Token', csrf)
      .send({ fechaCierre: past(300) })
      .expect(400);
    expect(response.body).toMatchObject({
      error: { code: 'SOLICITUD_INVALIDA', details: { statusCode: 400 } },
    });
  });

  it('rechaza una modalidad no permitida sin persistir efectos', async () => {
    const response = await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienId}/asignaciones`)
      .set('X-CSRF-Token', csrf)
      .send({
        modalidad: 'NO_EXISTE',
        unidadOrganizacionalId: fixture.unidadAId,
        vigenteDesde: past(300),
      })
      .expect(400);
    expect(response.body).toMatchObject({
      error: { code: 'SOLICITUD_INVALIDA', details: { statusCode: 400 } },
    });
    const persisted = await pool
      .request()
      .input('bien', sql.Int, fixture.bienId)
      .query(
        'SELECT COUNT(*) AS asignaciones FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien;',
      );
    expect((persisted.recordset[0] as { asignaciones: number }).asignaciones).toBe(0);
  });

  it('propaga el Bien inexistente como 404 funcional', async () => {
    const response = await agent
      .get('/api/v1/bienes-tecnologicos/2147483000/asignaciones')
      .expect(404);
    expect(response.body).toMatchObject({
      error: {
        code: 'INVENTARIO_BIEN_NO_ENCONTRADO',
        message: 'El Bien no existe.',
      },
    });
  });

  it('rechaza una responsabilidad INDIVIDUAL fuera de la Unidad efectiva', async () => {
    const response = await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienId}/asignaciones`)
      .set('X-CSRF-Token', csrf)
      .send({
        modalidad: 'INDIVIDUAL',
        unidadOrganizacionalId: fixture.unidadBId,
        personaId: fixture.personaId,
        vigenteDesde: past(300),
      })
      .expect(422);
    expect(response.body).toMatchObject({
      error: {
        code: 'INVENTARIO_PERSONA_FUERA_UNIDAD',
        message: 'La Persona no pertenece a la Unidad en la fecha efectiva.',
      },
    });
    const persisted = await pool
      .request()
      .input('bien', sql.Int, fixture.bienId)
      .query(
        'SELECT COUNT(*) AS asignaciones FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien;',
      );
    expect((persisted.recordset[0] as { asignaciones: number }).asignaciones).toBe(0);
  });

  it('propaga ROWVERSION obsoleta como 409 sin una segunda mutación', async () => {
    const opened = await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienStaleId}/asignaciones`)
      .set('X-CSRF-Token', csrf)
      .send({
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadAId,
        vigenteDesde: past(300),
      })
      .expect(201);
    await pool
      .request()
      .input('asignacion', sql.Int, opened.body.asignacionId)
      .query(
        "UPDATE inv.asignacion_bien SET observaciones=N'escritura concurrente de prueba' WHERE asignacion_bien_id=@asignacion;",
      );
    const response = await agent
      .post(
        `/api/v1/bienes-tecnologicos/${fixture.bienStaleId}/asignaciones/${opened.body.asignacionId}/cerrar`,
      )
      .set('X-CSRF-Token', csrf)
      .send({ version: opened.body.version, fechaCierre: past(240) })
      .expect(409);
    expect(response.body).toMatchObject({ error: { code: 'INVENTARIO_VERSION_CONFLICTO' } });
    const persisted = await pool
      .request()
      .input('bien', sql.Int, fixture.bienStaleId)
      .query(
        'SELECT COUNT(*) AS abiertas FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien AND vigente_hasta IS NULL;',
      );
    expect((persisted.recordset[0] as { abiertas: number }).abiertas).toBe(1);
  });

  it('propaga las reglas de historia física sin insertar movimientos inesperados', async () => {
    const withoutInitial = await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienStaleId}/movimientos/cambiar-ambiente`)
      .set('X-CSRF-Token', csrf)
      .send({ ubicacionDestinoId: fixture.ubicacionBId, fechaEfectiva: past(180) })
      .expect(422);
    expect(withoutInitial.body).toMatchObject({
      error: { code: 'INVENTARIO_HISTORIA_FISICA_NO_INICIALIZADA' },
    });

    await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienStaleId}/movimientos/regularizar`)
      .set('X-CSRF-Token', csrf)
      .send({
        unidadDestinoId: fixture.unidadAId,
        ubicacionDestinoId: fixture.ubicacionAId,
        fechaEfectiva: past(150),
      })
      .expect(201);

    const secondInitial = await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienStaleId}/movimientos/regularizar`)
      .set('X-CSRF-Token', csrf)
      .send({
        unidadDestinoId: fixture.unidadAId,
        ubicacionDestinoId: fixture.ubicacionAId,
        fechaEfectiva: past(120),
      })
      .expect(409);
    expect(secondInitial.body).toMatchObject({
      error: { code: 'INVENTARIO_HISTORIA_FISICA_INICIALIZADA' },
    });

    const unchangedLocation = await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienStaleId}/movimientos/cambiar-ambiente`)
      .set('X-CSRF-Token', csrf)
      .send({ ubicacionDestinoId: fixture.ubicacionAId, fechaEfectiva: past(120) })
      .expect(422);
    expect(unchangedLocation.body).toMatchObject({
      error: { code: 'INVENTARIO_UBICACION_SIN_CAMBIO' },
    });
    const persisted = await pool
      .request()
      .input('bien', sql.Int, fixture.bienStaleId)
      .query(
        'SELECT COUNT(*) AS movimientos FROM inv.movimiento_bien WHERE bien_tecnologico_id=@bien;',
      );
    expect((persisted.recordset[0] as { movimientos: number }).movimientos).toBe(1);
  });

  it('publica las siete rutas C1 con contratos OpenAPI tipados', async () => {
    const document = (await request(app.getHttpServer()).get('/api/openapi.json').expect(200))
      .body as {
      paths: Record<
        string,
        Record<string, { requestBody?: unknown; responses: Record<string, unknown> }>
      >;
      components: { schemas: Record<string, { properties?: Record<string, unknown> }> };
    };
    const routes = [
      ['/api/v1/bienes-tecnologicos/{bienId}/asignaciones', 'get', '200', false],
      ['/api/v1/bienes-tecnologicos/{bienId}/asignaciones', 'post', '201', true],
      [
        '/api/v1/bienes-tecnologicos/{bienId}/asignaciones/{asignacionId}/cerrar',
        'post',
        '200',
        true,
      ],
      [
        '/api/v1/bienes-tecnologicos/{bienId}/asignaciones/{asignacionId}/reasignar',
        'post',
        '201',
        true,
      ],
      ['/api/v1/bienes-tecnologicos/{bienId}/movimientos', 'get', '200', false],
      ['/api/v1/bienes-tecnologicos/{bienId}/movimientos/regularizar', 'post', '201', true],
      ['/api/v1/bienes-tecnologicos/{bienId}/movimientos/cambiar-ambiente', 'post', '201', true],
    ] as const;
    for (const [path, method, status, hasRequest] of routes) {
      const operation = document.paths[path]?.[method];
      expect(operation?.responses[status]).toBeDefined();
      expect(Boolean(operation?.requestBody)).toBe(hasRequest);
    }
    const schemas = document.components.schemas;
    expect(schemas.AsignacionBienDto?.properties).toMatchObject({
      modalidad: { enum: ['INDIVIDUAL', 'UNIDAD_ORGANIZACIONAL'] },
      unidadOrganizacionalId: { type: 'number' },
      vigenteDesde: { type: 'string', format: 'date-time' },
    });
    expect(schemas.MovimientoRegularizarDto?.properties).toMatchObject({
      unidadDestinoId: { type: 'number' },
      ubicacionDestinoId: { type: 'number' },
      fechaEfectiva: { type: 'string', format: 'date-time' },
    });
    expect(schemas.MovimientoCambiarAmbienteDto?.properties).not.toHaveProperty('secuencia');
    expect(schemas.MovimientoCambiarAmbienteDto?.properties).not.toHaveProperty('unidadOrigenId');
    expect(schemas.MovimientoCambiarAmbienteDto?.properties).not.toHaveProperty(
      'ubicacionOrigenId',
    );
    expect(schemas.AsignacionBienCommandResponseDto?.properties).toMatchObject({
      asignacionId: { type: 'number' },
      version: { type: 'string' },
    });
    expect(schemas.MovimientoBienResponseDto?.properties).toMatchObject({
      movimientoId: { type: 'number' },
      fechaEfectiva: { type: 'string', format: 'date-time' },
      fechaRegistro: { type: 'string', format: 'date-time' },
    });
  });

  it('recorre por HTTP las siete rutas C1 y persiste historias separadas', async () => {
    await agent
      .get(`/api/v1/bienes-tecnologicos/${fixture.bienId}/asignaciones`)
      .expect(200)
      .expect(({ body }) => expect(body).toMatchObject({ actual: null, historial: [] }));
    const opened = await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienId}/asignaciones`)
      .set('X-CSRF-Token', csrf)
      .send({
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadAId,
        vigenteDesde: past(300),
      })
      .expect(201);
    const closed = await agent
      .post(
        `/api/v1/bienes-tecnologicos/${fixture.bienId}/asignaciones/${opened.body.asignacionId}/cerrar`,
      )
      .set('X-CSRF-Token', csrf)
      .send({ version: opened.body.version, fechaCierre: past(240) })
      .expect(200);
    const reopened = await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienId}/asignaciones`)
      .set('X-CSRF-Token', csrf)
      .send({
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadAId,
        vigenteDesde: closed.body.vigenteHasta,
      })
      .expect(201);
    const reassignmentEffective = past(180);
    const reassigned = await agent
      .post(
        `/api/v1/bienes-tecnologicos/${fixture.bienId}/asignaciones/${reopened.body.asignacionId}/reasignar`,
      )
      .set('X-CSRF-Token', csrf)
      .send({
        version: reopened.body.version,
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadBId,
        fechaEfectiva: reassignmentEffective,
      })
      .expect(201);
    const reassignmentRows = await pool.request().input('bien', sql.Int, fixture.bienId).query(`
        SELECT asignacion_bien_id AS asignacionId, modalidad,
          unidad_organizacional_id AS unidadOrganizacionalId, persona_id AS personaId,
          vigente_desde AS vigenteDesde, vigente_hasta AS vigenteHasta
        FROM inv.asignacion_bien
        WHERE bien_tecnologico_id=@bien
        ORDER BY asignacion_bien_id;
        SELECT COUNT(*) AS abiertas
        FROM inv.asignacion_bien
        WHERE bien_tecnologico_id=@bien AND vigente_hasta IS NULL;
        SELECT COUNT(*) AS movimientos
        FROM inv.movimiento_bien WHERE bien_tecnologico_id=@bien;
      `);
    const reassignmentSets = reassignmentRows.recordsets as unknown as Array<
      Array<{
        asignacionId?: number;
        modalidad?: string;
        unidadOrganizacionalId?: number;
        personaId?: number | null;
        vigenteDesde?: Date;
        vigenteHasta?: Date | null;
        abiertas?: number;
        movimientos?: number;
      }>
    >;
    const formalPrevious = reassignmentSets[0]!.find(
      (row) => row.asignacionId === reopened.body.asignacionId,
    )!;
    const formalNew = reassignmentSets[0]!.find(
      (row) => row.asignacionId === reassigned.body.asignacionId,
    )!;
    expect(new Date(formalPrevious.vigenteHasta!).getTime()).toBe(
      new Date(reassignmentEffective).getTime(),
    );
    expect(new Date(formalNew.vigenteDesde!).getTime()).toBe(
      new Date(reassignmentEffective).getTime(),
    );
    expect(formalNew).toMatchObject({
      modalidad: 'UNIDAD_ORGANIZACIONAL',
      unidadOrganizacionalId: fixture.unidadBId,
      personaId: null,
      vigenteHasta: null,
    });
    expect(reassignmentSets[1]![0]!.abiertas).toBe(1);
    expect(reassignmentSets[2]![0]!.movimientos).toBe(0);
    const initial = await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienId}/movimientos/regularizar`)
      .set('X-CSRF-Token', csrf)
      .send({
        unidadDestinoId: fixture.unidadAId,
        ubicacionDestinoId: fixture.ubicacionAId,
        fechaEfectiva: '2026-09-22T10:15:30-05:00',
      })
      .expect(201);
    expect(initial.body.movimientoId).toBeTypeOf('number');
    const initialPersisted = await pool
      .request()
      .input('movimiento', sql.Int, initial.body.movimientoId)
      .input('bien', sql.Int, fixture.bienId).query(`
        SELECT secuencia, tipo_movimiento AS tipoMovimiento,
          unidad_origen_id AS unidadOrigenId, ubicacion_origen_id AS ubicacionOrigenId,
          unidad_destino_id AS unidadDestinoId, ubicacion_destino_id AS ubicacionDestinoId,
          fecha_efectiva AS fechaEfectiva
        FROM inv.movimiento_bien WHERE movimiento_bien_id=@movimiento;
        SELECT COUNT(*) AS asignaciones FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien;
      `);
    const initialSets = initialPersisted.recordsets as unknown as Array<
      Array<{
        secuencia?: number;
        tipoMovimiento?: string;
        unidadOrigenId?: number | null;
        ubicacionOrigenId?: number | null;
        unidadDestinoId?: number;
        ubicacionDestinoId?: number;
        fechaEfectiva?: Date;
        asignaciones?: number;
      }>
    >;
    expect(initialSets[0]![0]).toMatchObject({
      secuencia: 1,
      tipoMovimiento: 'REGULARIZACION_INICIAL',
      unidadOrigenId: null,
      ubicacionOrigenId: null,
      unidadDestinoId: fixture.unidadAId,
      ubicacionDestinoId: fixture.ubicacionAId,
    });
    expect(new Date(initialSets[0]![0]!.fechaEfectiva!).getTime()).toBe(
      new Date('2026-09-22T15:15:30Z').getTime(),
    );
    expect(initialSets[1]![0]!.asignaciones).toBe(3);
    const changed = await agent
      .post(`/api/v1/bienes-tecnologicos/${fixture.bienId}/movimientos/cambiar-ambiente`)
      .set('X-CSRF-Token', csrf)
      .send({ ubicacionDestinoId: fixture.ubicacionBId, fechaEfectiva: '2026-09-22T15:15:30Z' })
      .expect(201);
    const changedPersisted = await pool
      .request()
      .input('movimiento', sql.Int, changed.body.movimientoId).query(`
        SELECT secuencia, unidad_origen_id AS unidadOrigenId, ubicacion_origen_id AS ubicacionOrigenId,
          unidad_destino_id AS unidadDestinoId, ubicacion_destino_id AS ubicacionDestinoId
        FROM inv.movimiento_bien WHERE movimiento_bien_id=@movimiento;
      `);
    expect(changedPersisted.recordset[0]).toMatchObject({
      secuencia: 2,
      unidadOrigenId: fixture.unidadAId,
      ubicacionOrigenId: fixture.ubicacionAId,
      unidadDestinoId: fixture.unidadAId,
      ubicacionDestinoId: fixture.ubicacionBId,
    });
    const assignments = await agent
      .get(`/api/v1/bienes-tecnologicos/${fixture.bienId}/asignaciones`)
      .expect(200);
    expect(assignments.body.actual.unidadOrganizacionalId).toBe(fixture.unidadBId);
    const movements = await agent
      .get(`/api/v1/bienes-tecnologicos/${fixture.bienId}/movimientos`)
      .expect(200);
    expect(movements.body.situacionActual).toMatchObject({
      secuencia: 2,
      ubicacionDestinoId: fixture.ubicacionBId,
    });
    const persisted = await pool
      .request()
      .input('bien', sql.Int, fixture.bienId)
      .query(
        'SELECT COUNT(*) AS movimientos FROM inv.movimiento_bien WHERE bien_tecnologico_id=@bien; SELECT COUNT(*) AS asignaciones FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien;',
      );
    const recordsets = persisted.recordsets as unknown as Array<
      Array<{ movimientos?: number; asignaciones?: number }>
    >;
    expect(recordsets[0]![0]!.movimientos).toBe(2);
    expect(recordsets[1]![0]!.asignaciones).toBe(3);
  }, 60_000);
});
