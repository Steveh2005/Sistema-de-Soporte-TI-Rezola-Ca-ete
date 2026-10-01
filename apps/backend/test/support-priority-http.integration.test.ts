import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApplication } from '../src/bootstrap';
import { ScryptPasswordHasher } from '../src/modules/seguridad/infrastructure/scrypt-password-hasher';

const integration =
  process.env.SUPPORT_PRIORITY_INCIDENCE_INTEGRATION === 'true' ? describe : describe.skip;
type Identity = { username: string; password: string };
type Fixture = { unidadAId: number; unidadBId: number; clasificacionId: number; bienId: number };

integration('Soporte HTTP: Solicitudes, Incidencias y Clasificaciones', () => {
  const tag = `p4g3${randomBytes(5).toString('hex')}`;
  let app: INestApplication;
  let pool: sql.ConnectionPool;
  let admin: TestAgent;
  let csrf: string;
  let fixture: Fixture;
  let soloSolicitud: Identity;
  let soloIncidencia: Identity;
  let sinPermisos: Identity;
  let solicitudId: number;
  let incidenciaId: number;

  const config = (): sql.config => ({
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
  });
  const body = () => ({
    asunto: `${tag} asunto`,
    descripcion: `${tag} descripcion`,
    unidadSolicitanteId: fixture.unidadAId,
    primeraIncidencia: {
      clasificacionIncidenciaId: fixture.clasificacionId,
      problema: `${tag} problema`,
      impacto: 'MEDIO',
      severidad: 'ALTA',
    },
  });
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

  beforeAll(async () => {
    const passwords = [
      randomBytes(18).toString('base64url'),
      randomBytes(18).toString('base64url'),
      randomBytes(18).toString('base64url'),
      randomBytes(18).toString('base64url'),
    ];
    const hashes = await Promise.all(
      passwords.map((password) => new ScryptPasswordHasher().hash(password)),
    );
    pool = await new sql.ConnectionPool(config()).connect();
    const result = await pool
      .request()
      .input('tag', sql.VarChar(100), tag)
      .input('adminHash', sql.VarChar(255), hashes[0]!)
      .input('solHash', sql.VarChar(255), hashes[1]!)
      .input('incHash', sql.VarChar(255), hashes[2]!)
      .input('noneHash', sql.VarChar(255), hashes[3]!).query(`
      DECLARE @now DATETIME2(0)=SYSUTCDATETIME();
      INSERT org.persona(nombres,apellidos,estado) VALUES(@tag,N'ADMIN','ACTIVO'); DECLARE @personaAdmin INT=SCOPE_IDENTITY();
      INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,fecha_creacion) VALUES(@personaAdmin,@tag+'_admin','ACTIVA',@now,@now); DECLARE @admin INT=SCOPE_IDENTITY();
      INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fallos_consecutivos) VALUES(@admin,@adminHash,0,@now,0);
      INSERT seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde) SELECT @admin,rol_sistema_id,@now FROM seg.rol_sistema WHERE codigo='administrador';
      INSERT seg.rol_sistema(codigo,nombre,descripcion,estado) VALUES(@tag+'.sol',@tag+N' sol',NULL,'ACTIVO'),(@tag+'.inc',@tag+N' inc',NULL,'ACTIVO');
      DECLARE @rolSol INT=(SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo=@tag+'.sol'); DECLARE @rolInc INT=(SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo=@tag+'.inc');
      INSERT seg.rol_permiso(rol_sistema_id,permiso_id) SELECT @rolSol,permiso_id FROM seg.permiso WHERE codigo='soporte.solicitudes.crear';
      INSERT seg.rol_permiso(rol_sistema_id,permiso_id) SELECT @rolInc,permiso_id FROM seg.permiso WHERE codigo='soporte.incidencias.crear';
      DECLARE @i INT=1; WHILE @i<=3 BEGIN
        INSERT org.persona(nombres,apellidos,estado) VALUES(@tag,N'USER'+CONVERT(NVARCHAR(2),@i),'ACTIVO'); DECLARE @p INT=SCOPE_IDENTITY();
        INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,fecha_creacion) VALUES(@p,@tag+'_u'+CONVERT(VARCHAR(2),@i),'ACTIVA',@now,@now); DECLARE @c INT=SCOPE_IDENTITY();
        INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fallos_consecutivos) VALUES(@c,CASE @i WHEN 1 THEN @solHash WHEN 2 THEN @incHash ELSE @noneHash END,0,@now,0);
        IF @i=1 INSERT seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde) VALUES(@c,@rolSol,@now);
        IF @i=2 INSERT seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde) VALUES(@c,@rolInc,@now);
        SET @i=@i+1;
      END;
      INSERT org.unidad_organizacional(unidad_padre_id,nombre_oficial,tipo_unidad,criticidad_configurada,estado,observaciones) VALUES(NULL,@tag+N' U1',NULL,NULL,'ACTIVA',NULL),(NULL,@tag+N' U2',NULL,NULL,'ACTIVA',NULL);
      DECLARE @u1 INT=(SELECT unidad_organizacional_id FROM org.unidad_organizacional WHERE nombre_oficial=@tag+N' U1'); DECLARE @u2 INT=(SELECT unidad_organizacional_id FROM org.unidad_organizacional WHERE nombre_oficial=@tag+N' U2');
      INSERT inv.tipo_elemento_tecnologico(codigo,nombre,estado) VALUES(@tag,@tag,N'ACTIVO'); DECLARE @tipo INT=SCOPE_IDENTITY();
      INSERT inv.bien_tecnologico(tipo_elemento_tecnologico_id,descripcion_institucional,condicion,estado_tecnico,estado_patrimonial) VALUES(@tipo,@tag,N'OPERATIVO',N'BUENO',N'ACTIVO'); DECLARE @bien INT=SCOPE_IDENTITY();
      INSERT sop.clasificacion_incidencia(codigo,nombre,descripcion,estado) VALUES(@tag,@tag+N' clase',NULL,'ACTIVO'); DECLARE @clase INT=SCOPE_IDENTITY();
      INSERT cfg.politica_prioridad_incidencia(codigo_version,nombre,estado,vigente_desde,vigente_hasta) VALUES(@tag,@tag+N' politica','ACTIVA',DATEADD(DAY,-1,@now),NULL); DECLARE @politica INT=SCOPE_IDENTITY();
      INSERT cfg.regla_politica_prioridad(politica_prioridad_incidencia_id,criticidad,impacto,severidad,prioridad_resultante)
      SELECT @politica,c.criticidad,i.impacto,s.severidad,'MEDIA'
      FROM (VALUES('NORMAL'),('ALTA'),('CRITICA')) c(criticidad)
      CROSS JOIN (VALUES('BAJO'),('MEDIO'),('ALTO')) i(impacto)
      CROSS JOIN (VALUES('BAJA'),('MEDIA'),('ALTA')) s(severidad);
      SELECT @u1 unidadAId,@u2 unidadBId,@bien bienId,@clase clasificacionId;`);
    fixture = result.recordset[0] as Fixture;
    app = await createApplication();
    await app.init();
    ({ agent: admin, csrf } = await login({ username: `${tag}_admin`, password: passwords[0]! }));
    soloSolicitud = { username: `${tag}_u1`, password: passwords[1]! };
    soloIncidencia = { username: `${tag}_u2`, password: passwords[2]! };
    sinPermisos = { username: `${tag}_u3`, password: passwords[3]! };
  }, 60_000);

  afterAll(async () => {
    if (app) await app.close();
    if (!pool) return;
    await pool.request().input('tag', sql.VarChar(100), tag).query(`
      DELETE d FROM sop.determinacion_prioridad_incidencia d JOIN sop.incidencia i ON i.incidencia_id=d.incidencia_id JOIN sop.solicitud_soporte s ON s.solicitud_soporte_id=i.solicitud_soporte_id WHERE s.asunto LIKE @tag+'%';
      DELETE e FROM sop.cambio_estado_incidencia e JOIN sop.incidencia i ON i.incidencia_id=e.incidencia_id JOIN sop.solicitud_soporte s ON s.solicitud_soporte_id=i.solicitud_soporte_id WHERE s.asunto LIKE @tag+'%';
      DELETE i FROM sop.incidencia i JOIN sop.solicitud_soporte s ON s.solicitud_soporte_id=i.solicitud_soporte_id WHERE s.asunto LIKE @tag+'%'; DELETE FROM sop.solicitud_soporte WHERE asunto LIKE @tag+'%';
      DELETE FROM sop.clasificacion_incidencia WHERE codigo LIKE @tag+'%'; DELETE FROM inv.bien_tecnologico WHERE descripcion_institucional=@tag; DELETE FROM inv.tipo_elemento_tecnologico WHERE codigo=@tag; DELETE FROM org.unidad_organizacional WHERE nombre_oficial LIKE @tag+N'%';
      DELETE FROM cfg.regla_politica_prioridad WHERE politica_prioridad_incidencia_id IN (SELECT politica_prioridad_incidencia_id FROM cfg.politica_prioridad_incidencia WHERE codigo_version=@tag); DELETE FROM cfg.politica_prioridad_incidencia WHERE codigo_version=@tag;
      DELETE FROM seg.sesion_usuario WHERE cuenta_usuario_id IN (SELECT c.cuenta_usuario_id FROM seg.cuenta_usuario c INNER JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag);
      DELETE FROM aud.registro_auditoria WHERE cuenta_usuario_id IN (SELECT c.cuenta_usuario_id FROM seg.cuenta_usuario c INNER JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag);
      DELETE FROM seg.asignacion_rol_cuenta WHERE cuenta_usuario_id IN (SELECT c.cuenta_usuario_id FROM seg.cuenta_usuario c INNER JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag);
      DELETE FROM seg.credencial_local WHERE cuenta_usuario_id IN (SELECT c.cuenta_usuario_id FROM seg.cuenta_usuario c INNER JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag);
      DELETE FROM seg.cuenta_usuario WHERE persona_id IN (SELECT persona_id FROM org.persona WHERE nombres=@tag);
      DELETE rp FROM seg.rol_permiso rp INNER JOIN seg.rol_sistema r ON r.rol_sistema_id=rp.rol_sistema_id WHERE r.codigo LIKE @tag+'.%'; DELETE FROM seg.rol_sistema WHERE codigo LIKE @tag+'.%'; DELETE FROM org.persona WHERE nombres=@tag;`);
    await pool.close();
  }, 60_000);

  it('exige sesiÃ³n, CSRF y ambos permisos para crear la Solicitud compuesta', async () => {
    await request(app.getHttpServer()).post('/api/v1/solicitudes-soporte').send(body()).expect(401);
    const onlySolicitud = await login(soloSolicitud);
    const onlyIncidencia = await login(soloIncidencia);
    const none = await login(sinPermisos);
    for (const user of [onlySolicitud, onlyIncidencia, none])
      await user.agent
        .post('/api/v1/solicitudes-soporte')
        .set('X-CSRF-Token', user.csrf)
        .send(body())
        .expect(403);
    await admin.post('/api/v1/solicitudes-soporte').send(body()).expect(401);
    await admin
      .post('/api/v1/solicitudes-soporte')
      .set('X-CSRF-Token', csrf)
      .send({ ...body(), unidadSolicitanteId: 'invalida' })
      .expect(400);
    const created = await admin
      .post('/api/v1/solicitudes-soporte')
      .set('X-CSRF-Token', csrf)
      .send(body())
      .expect(201);
    solicitudId = created.body.solicitudId;
    incidenciaId = created.body.incidenciaId;
    const persisted = await pool
      .request()
      .input('solicitud', sql.Int, solicitudId)
      .query(
        `SELECT i.codigo,e.secuencia estadoSecuencia,d.secuencia prioridadSecuencia FROM sop.incidencia i JOIN sop.cambio_estado_incidencia e ON e.incidencia_id=i.incidencia_id JOIN sop.determinacion_prioridad_incidencia d ON d.incidencia_id=i.incidencia_id WHERE i.solicitud_soporte_id=@solicitud;`,
      );
    expect(persisted.recordset[0]).toMatchObject({
      codigo: expect.stringMatching(/^INC-\d{10}$/),
      estadoSecuencia: 1,
      prioridadSecuencia: 1,
    });
  });

  it('publica los read models con auth, filtros y versiones opacas', async () => {
    await request(app.getHttpServer()).get('/api/v1/solicitudes-soporte').expect(401);
    const denied = await login(sinPermisos);
    await denied.agent.get('/api/v1/incidencias').expect(403);
    const solicitudes = await admin
      .get(
        `/api/v1/solicitudes-soporte?page=1&pageSize=25&unidadSolicitanteId=${fixture.unidadAId}`,
      )
      .expect(200);
    expect(solicitudes.body).toMatchObject({
      pagination: { page: 1, pageSize: 25 },
      items: [
        expect.objectContaining({
          solicitudId,
          version: expect.stringMatching(/^[A-Za-z0-9_-]{11}$/),
        }),
      ],
    });
    const detalleSolicitud = await admin
      .get(`/api/v1/solicitudes-soporte/${solicitudId}`)
      .expect(200);
    expect(detalleSolicitud.body.incidencias[0]).not.toHaveProperty('historialEstado');
    const incidencias = await admin
      .get(`/api/v1/incidencias?page=1&pageSize=25&q=${tag}`)
      .expect(200);
    expect(incidencias.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          incidenciaId,
          estadoActual: 'REGISTRADA',
          secuenciaEstadoActual: 1,
          prioridadActual: expect.any(String),
          version: expect.stringMatching(/^[A-Za-z0-9_-]{11}$/),
        }),
      ]),
    );
    await admin.get(`/api/v1/incidencias/${incidenciaId}`).expect(200);
    await admin.get('/api/v1/clasificaciones-incidencia').expect(200);
    await admin.get(`/api/v1/clasificaciones-incidencia/${fixture.clasificacionId}`).expect(200);
  });

  it('ejecuta mutaciones aprobadas y propaga concurrencia funcional', async () => {
    const before = await admin.get(`/api/v1/incidencias/${incidenciaId}`).expect(200);
    const impact = await admin
      .patch(`/api/v1/incidencias/${incidenciaId}/impacto-severidad`)
      .set('X-CSRF-Token', csrf)
      .send({ impacto: 'ALTO', severidad: 'ALTA', version: before.body.version })
      .expect(200);
    await admin
      .patch(`/api/v1/incidencias/${incidenciaId}/impacto-severidad`)
      .set('X-CSRF-Token', csrf)
      .send({ impacto: 'BAJO', severidad: 'BAJA', version: before.body.version })
      .expect(409);
    const asset = await admin
      .patch(`/api/v1/incidencias/${incidenciaId}/bien`)
      .set('X-CSRF-Token', csrf)
      .send({ bienTecnologicoId: fixture.bienId, version: impact.body.version })
      .expect(200);
    const state = await admin
      .post(`/api/v1/incidencias/${incidenciaId}/cambios-estado`)
      .set('X-CSRF-Token', csrf)
      .send({ nuevoEstado: 'EN_ATENCION', secuenciaEstadoEsperada: 1 })
      .expect(200);
    expect(state.body).toMatchObject({ secuencia: 2, estado: 'EN_ATENCION' });
    const detail = await admin.get(`/api/v1/incidencias/${incidenciaId}`).expect(200);
    const adjustment = await admin
      .post(`/api/v1/incidencias/${incidenciaId}/ajustes-prioridad`)
      .set('X-CSRF-Token', csrf)
      .send({
        prioridad: 'CRITICA',
        motivo: 'ajuste HTTP',
        secuenciaPrioridadEsperada: detail.body.secuenciaPrioridadActual,
      })
      .expect(200);
    expect(adjustment.body).toMatchObject({ tipo: 'AJUSTE_MANUAL', prioridad: 'CRITICA' });
    await admin
      .post(`/api/v1/solicitudes-soporte/${solicitudId}/incidencias`)
      .set('X-CSRF-Token', csrf)
      .send({
        clasificacionIncidenciaId: fixture.clasificacionId,
        problema: `${tag} adicional`,
        impacto: 'BAJO',
        severidad: 'BAJA',
      })
      .expect(201);
    const requestDetail = await admin.get(`/api/v1/solicitudes-soporte/${solicitudId}`).expect(200);
    await admin
      .patch(`/api/v1/solicitudes-soporte/${solicitudId}/unidad`)
      .set('X-CSRF-Token', csrf)
      .send({ unidadSolicitanteId: fixture.unidadBId, version: requestDetail.body.version })
      .expect(200);
    await admin
      .patch(`/api/v1/incidencias/${incidenciaId}/bien`)
      .set('X-CSRF-Token', csrf)
      .send({ bienTecnologicoId: null, version: asset.body.version })
      .expect(200);
  });

  it('crea y actualiza Clasificaciones, y publica las rutas en OpenAPI', async () => {
    const created = await admin
      .post('/api/v1/clasificaciones-incidencia')
      .set('X-CSRF-Token', csrf)
      .send({ codigo: `${tag}x`, nombre: `${tag} clase HTTP` })
      .expect(201);
    const updated = await admin
      .patch(`/api/v1/clasificaciones-incidencia/${created.body.clasificacionIncidenciaId}`)
      .set('X-CSRF-Token', csrf)
      .send({
        codigo: `${tag}x`,
        nombre: `${tag} clase HTTP`,
        descripcion: null,
        estado: 'INACTIVO',
        version: created.body.version,
      })
      .expect(200);
    expect(updated.body.version).toMatch(/^[A-Za-z0-9_-]{11}$/);
    const openapi = (await request(app.getHttpServer()).get('/api/openapi.json').expect(200)).body;
    const expected = [
      ['/api/v1/solicitudes-soporte', 'get'],
      ['/api/v1/solicitudes-soporte', 'post'],
      ['/api/v1/solicitudes-soporte/{solicitudId}', 'get'],
      ['/api/v1/solicitudes-soporte/{solicitudId}/unidad', 'patch'],
      ['/api/v1/solicitudes-soporte/{solicitudId}/incidencias', 'post'],
      ['/api/v1/incidencias', 'get'],
      ['/api/v1/incidencias/{incidenciaId}', 'get'],
      ['/api/v1/incidencias/{incidenciaId}/impacto-severidad', 'patch'],
      ['/api/v1/incidencias/{incidenciaId}/bien', 'patch'],
      ['/api/v1/incidencias/{incidenciaId}/cambios-estado', 'post'],
      ['/api/v1/incidencias/{incidenciaId}/ajustes-prioridad', 'post'],
      ['/api/v1/clasificaciones-incidencia', 'get'],
      ['/api/v1/clasificaciones-incidencia', 'post'],
      ['/api/v1/clasificaciones-incidencia/{clasificacionIncidenciaId}', 'get'],
      ['/api/v1/clasificaciones-incidencia/{clasificacionIncidenciaId}', 'patch'],
    ] as const;
    for (const [path, method] of expected) expect(openapi.paths[path]?.[method]).toBeDefined();
    expect(
      openapi.components.schemas.ActualizarUnidadSolicitudDto.properties.version,
    ).toMatchObject({
      type: 'string',
    });
    expect(openapi.components.schemas.CambioEstadoDto.properties.nuevoEstado.enum).toEqual([
      'REGISTRADA',
      'EN_ATENCION',
      'EN_ESPERA',
      'RESUELTA',
      'CERRADA',
      'ANULADA',
    ]);
    expect(
      openapi.components.schemas.SolicitudResumenResponseDto.properties.fechaRecepcion,
    ).toMatchObject({
      type: 'string',
      format: 'date-time',
    });
  });
});
