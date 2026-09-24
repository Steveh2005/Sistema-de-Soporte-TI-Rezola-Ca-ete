import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApplication } from '../src/bootstrap';
import { ScryptPasswordHasher } from '../src/modules/seguridad/infrastructure/scrypt-password-hasher';

const integration =
  process.env.INVENTORY_ASSIGNMENT_MOVEMENT_COMBINED_HTTP_INTEGRATION === 'true'
    ? describe
    : describe.skip;
type Login = { agent: TestAgent; csrf: string };
type Fixture = {
  unidadAId: number;
  unidadBId: number;
  ubicacionAId: number;
  ubicacionBId: number;
  personaId: number;
};

integration('Inventario comandos combinados HTTP', () => {
  const tag = `inv_c2_http_${randomBytes(5).toString('hex')}`;
  const password = randomBytes(24).toString('base64url');
  let app: INestApplication;
  let pool: sql.ConnectionPool;
  let admin: Login;
  let onlyCreate: Login;
  let onlyMovement: Login;
  let onlyUpdate: Login;
  let fixture: Fixture;
  const past = (seconds: number) =>
    new Date(Math.floor((Date.now() - seconds * 1000) / 1000) * 1000).toISOString();

  async function login(username: string): Promise<Login> {
    const agent = request.agent(app.getHttpServer());
    let csrf = await agent.get('/api/v1/auth/csrf').expect(200);
    await agent
      .post('/api/v1/auth/login')
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .send({ nombreUsuario: username, password })
      .expect(200);
    csrf = await agent.get('/api/v1/auth/csrf').expect(200);
    return { agent, csrf: csrf.body.csrfToken };
  }

  async function crearBien(suffix: string) {
    const result = await pool
      .request()
      .input('tag', sql.VarChar(100), tag)
      .input('descripcion', sql.NVarChar(500), `${tag} ${suffix}`).query(`
        INSERT inv.bien_tecnologico
          (tipo_elemento_tecnologico_id,descripcion_institucional,condicion,estado_tecnico,estado_patrimonial)
        SELECT tipo_elemento_tecnologico_id,@descripcion,'OPERATIVO','BUENO','ACTIVO'
        FROM inv.tipo_elemento_tecnologico WHERE codigo=@tag;
        SELECT SCOPE_IDENTITY() AS bienId;
      `);
    return Number((result.recordset[0] as { bienId: number }).bienId);
  }

  async function regularizar(bienId: number, fecha = past(600)) {
    return admin.agent
      .post(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/regularizar`)
      .set('X-CSRF-Token', admin.csrf)
      .send({
        unidadDestinoId: fixture.unidadAId,
        ubicacionDestinoId: fixture.ubicacionAId,
        fechaEfectiva: fecha,
      })
      .expect(201);
  }

  async function abrir(bienId: number, fecha = past(500)) {
    return admin.agent
      .post(`/api/v1/bienes-tecnologicos/${bienId}/asignaciones`)
      .set('X-CSRF-Token', admin.csrf)
      .send({
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadAId,
        vigenteDesde: fecha,
      })
      .expect(201);
  }

  const payload = (fechaEfectiva = past(300)) => ({
    modalidad: 'UNIDAD_ORGANIZACIONAL',
    unidadOrganizacionalId: fixture.unidadBId,
    ubicacionDestinoId: fixture.ubicacionBId,
    fechaEfectiva,
  });

  beforeAll(async () => {
    pool = await new sql.ConnectionPool({
      server: process.env.MIGRATION_SQL_SERVER!,
      port: Number(process.env.MIGRATION_SQL_PORT ?? '1433'),
      database: process.env.MIGRATION_SQL_DATABASE!,
      user: process.env.MIGRATION_SQL_USER!,
      password: process.env.MIGRATION_SQL_PASSWORD!,
      options: { encrypt: true, trustServerCertificate: true, useUTC: true },
    }).connect();
    const hash = await new ScryptPasswordHasher().hash(password);
    const created = await pool
      .request()
      .input('tag', sql.VarChar(100), tag)
      .input('hash', sql.VarChar(255), hash).query(`
        DECLARE @now DATETIME2(0)=SYSUTCDATETIME();
        INSERT inv.tipo_elemento_tecnologico(codigo,nombre,estado) VALUES(@tag,@tag,'ACTIVO');
        INSERT org.unidad_organizacional(unidad_padre_id,nombre_oficial,tipo_unidad,criticidad_configurada,estado,observaciones)
          VALUES(NULL,@tag+N' U1',NULL,NULL,'ACTIVA',NULL),(NULL,@tag+N' U2',NULL,NULL,'ACTIVA',NULL);
        DECLARE @u1 INT=(SELECT unidad_organizacional_id FROM org.unidad_organizacional WHERE nombre_oficial=@tag+N' U1');
        DECLARE @u2 INT=(SELECT unidad_organizacional_id FROM org.unidad_organizacional WHERE nombre_oficial=@tag+N' U2');
        INSERT org.ubicacion_fisica(ubicacion_padre_id,nombre,tipo_ubicacion,estado,observaciones)
          VALUES(NULL,@tag+N' L1','AMBIENTE','ACTIVA',NULL),(NULL,@tag+N' L2','AMBIENTE','ACTIVA',NULL);
        DECLARE @l1 INT=(SELECT ubicacion_fisica_id FROM org.ubicacion_fisica WHERE nombre=@tag+N' L1');
        DECLARE @l2 INT=(SELECT ubicacion_fisica_id FROM org.ubicacion_fisica WHERE nombre=@tag+N' L2');
        INSERT org.persona(nombres,apellidos,estado) VALUES(@tag,N'PERSONA','ACTIVO'); DECLARE @persona INT=SCOPE_IDENTITY();
        INSERT org.asignacion_organizacional_persona(persona_id,unidad_organizacional_id,cargo_referencia,vigente_desde,vigente_hasta,observaciones)
          VALUES(@persona,@u1,NULL,DATEADD(HOUR,-1,@now),NULL,NULL);
        DECLARE @roles TABLE(codigo VARCHAR(100), permiso VARCHAR(100));
        INSERT @roles VALUES('c2_create','inventario.asignaciones.crear'),('c2_move','inventario.movimientos.registrar'),('c2_update','inventario.asignaciones.actualizar');
        INSERT seg.rol_sistema(codigo,nombre,estado) SELECT @tag+'_'+codigo,@tag+' '+codigo,'ACTIVO' FROM @roles;
        INSERT seg.rol_permiso(rol_sistema_id,permiso_id)
          SELECT r.rol_sistema_id,p.permiso_id FROM seg.rol_sistema r JOIN @roles x ON r.codigo=@tag+'_'+x.codigo JOIN seg.permiso p ON p.codigo=x.permiso;
        DECLARE @accounts TABLE(usuario VARCHAR(150), rol VARCHAR(100));
        INSERT @accounts VALUES(@tag+'_admin','administrador'),(@tag+'_create',@tag+'_c2_create'),(@tag+'_move',@tag+'_c2_move'),(@tag+'_update',@tag+'_c2_update');
        DECLARE @usuario VARCHAR(150),@rol VARCHAR(100),@p INT,@c INT;
        DECLARE cursor_accounts CURSOR LOCAL FAST_FORWARD FOR SELECT usuario,rol FROM @accounts;
        OPEN cursor_accounts; FETCH NEXT FROM cursor_accounts INTO @usuario,@rol;
        WHILE @@FETCH_STATUS=0 BEGIN
          INSERT org.persona(nombres,apellidos,estado) VALUES(@tag,@usuario,'ACTIVO'); SET @p=SCOPE_IDENTITY();
          INSERT seg.cuenta_usuario(persona_id,nombre_usuario,estado,estado_desde,fecha_creacion) VALUES(@p,@usuario,'ACTIVA',@now,@now); SET @c=SCOPE_IDENTITY();
          INSERT seg.credencial_local(cuenta_usuario_id,hash_scrypt,debe_cambiar_password,fecha_cambio,fallos_consecutivos) VALUES(@c,@hash,0,@now,0);
          INSERT seg.asignacion_rol_cuenta(cuenta_usuario_id,rol_sistema_id,vigente_desde) SELECT @c,rol_sistema_id,@now FROM seg.rol_sistema WHERE codigo=@rol;
          FETCH NEXT FROM cursor_accounts INTO @usuario,@rol;
        END; CLOSE cursor_accounts; DEALLOCATE cursor_accounts;
        SELECT @u1 unidadAId,@u2 unidadBId,@l1 ubicacionAId,@l2 ubicacionBId,@persona personaId;
      `);
    fixture = created.recordset[0] as Fixture;
    app = await createApplication();
    await app.init();
    admin = await login(`${tag}_admin`);
    onlyCreate = await login(`${tag}_create`);
    onlyMovement = await login(`${tag}_move`);
    onlyUpdate = await login(`${tag}_update`);
  }, 60_000);

  afterAll(async () => {
    if (app) await app.close();
    if (!pool) return;
    await pool.request().input('tag', sql.VarChar(100), tag).query(`
      DELETE m FROM inv.movimiento_bien m JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id=m.bien_tecnologico_id WHERE b.descripcion_institucional LIKE @tag+N'%';
      DELETE a FROM inv.asignacion_bien a JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id=a.bien_tecnologico_id WHERE b.descripcion_institucional LIKE @tag+N'%';
      DELETE FROM inv.bien_tecnologico WHERE descripcion_institucional LIKE @tag+N'%';
      DELETE FROM org.asignacion_organizacional_persona WHERE persona_id IN (SELECT persona_id FROM org.persona WHERE nombres=@tag);
      DELETE FROM org.ubicacion_fisica WHERE nombre LIKE @tag+N'%'; DELETE FROM org.unidad_organizacional WHERE nombre_oficial LIKE @tag+N'%';
      DELETE au FROM aud.registro_auditoria au JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=au.cuenta_usuario_id JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag;
      DELETE s FROM seg.sesion_usuario s JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=s.cuenta_usuario_id JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag;
      DELETE ar FROM seg.asignacion_rol_cuenta ar JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=ar.cuenta_usuario_id JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag;
      DELETE cl FROM seg.credencial_local cl JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=cl.cuenta_usuario_id JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag;
      DELETE c FROM seg.cuenta_usuario c JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag; DELETE FROM org.persona WHERE nombres=@tag; DELETE FROM inv.tipo_elemento_tecnologico WHERE codigo=@tag;
      DELETE rp FROM seg.rol_permiso rp JOIN seg.rol_sistema r ON r.rol_sistema_id=rp.rol_sistema_id WHERE r.codigo LIKE @tag+'_c2_%'; DELETE FROM seg.rol_sistema WHERE codigo LIKE @tag+'_c2_%';
    `);
    await pool.close();
  }, 60_000);

  it('ENTREGA crea ambas historias y conserva el instante UTC', async () => {
    const bienId = await crearBien('ENTREGA');
    await regularizar(bienId, '2026-09-22T10:15:30-05:00');
    const response = await admin.agent
      .post(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/entregar`)
      .set('X-CSRF-Token', admin.csrf)
      .send(payload('2026-09-22T10:16:30-05:00'))
      .expect(201);
    expect(response.body).toMatchObject({ fechaEfectiva: '2026-09-22T15:16:30.000Z' });
    const rows = await pool.request().input('bien', sql.Int, bienId).query(`
      SELECT modalidad,unidad_organizacional_id AS unidadId,persona_id AS personaId,vigente_desde AS fecha FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien;
      SELECT secuencia,tipo_movimiento AS tipo,unidad_origen_id AS unidadOrigen,ubicacion_origen_id AS ubicacionOrigen,unidad_destino_id AS unidadDestino,ubicacion_destino_id AS ubicacionDestino,fecha_efectiva AS fecha FROM inv.movimiento_bien WHERE bien_tecnologico_id=@bien ORDER BY secuencia;
    `);
    const sets = rows.recordsets as unknown as Array<Array<Record<string, unknown>>>;
    expect(sets[0]![0]).toMatchObject({
      modalidad: 'UNIDAD_ORGANIZACIONAL',
      unidadId: fixture.unidadBId,
      personaId: null,
    });
    expect(sets[1]![1]).toMatchObject({
      secuencia: 2,
      tipo: 'ENTREGA',
      unidadOrigen: fixture.unidadAId,
      ubicacionOrigen: fixture.ubicacionAId,
      unidadDestino: fixture.unidadBId,
      ubicacionDestino: fixture.ubicacionBId,
    });
    expect(new Date(sets[0]![0]!.fecha as Date).getTime()).toBe(
      new Date('2026-09-22T15:16:30Z').getTime(),
    );
  });

  it('REASIGNACION cierra, abre y mueve atómicamente; stale hace rollback', async () => {
    const bienId = await crearBien('REASIGNAR');
    await regularizar(bienId);
    const opened = await abrir(bienId);
    const response = await admin.agent
      .post(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/reasignar`)
      .set('X-CSRF-Token', admin.csrf)
      .send({ ...payload(past(300)), version: opened.body.version })
      .expect(201);
    const stale = await admin.agent
      .post(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/reasignar`)
      .set('X-CSRF-Token', admin.csrf)
      .send({ ...payload(past(240)), version: opened.body.version })
      .expect(409);
    expect(stale.body).toMatchObject({ error: { code: 'INVENTARIO_VERSION_CONFLICTO' } });
    const rows = await pool
      .request()
      .input('bien', sql.Int, bienId)
      .query(
        `SELECT vigente_desde AS desde,vigente_hasta AS hasta FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien ORDER BY asignacion_bien_id; SELECT secuencia,tipo_movimiento AS tipo FROM inv.movimiento_bien WHERE bien_tecnologico_id=@bien ORDER BY secuencia;`,
      );
    const sets = rows.recordsets as unknown as Array<Array<Record<string, unknown>>>;
    expect(new Date(sets[0]![0]!.hasta as Date).getTime()).toBe(
      new Date(sets[0]![1]!.desde as Date).getTime(),
    );
    expect(sets[1]).toHaveLength(2);
    expect(sets[1]![1]).toMatchObject({ secuencia: 2, tipo: 'REASIGNACION' });
    expect(response.body.movimientoId).toBeTypeOf('number');
  });

  it('protege sesión, CSRF, AND y ValidationPipe sin efectos SQL', async () => {
    const bienId = await crearBien('SEGURIDAD');
    await regularizar(bienId);
    await request(app.getHttpServer())
      .post(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/entregar`)
      .send(payload())
      .expect(401);
    await admin.agent
      .post(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/entregar`)
      .send(payload())
      .expect(401);
    for (const login of [onlyCreate, onlyMovement])
      await login.agent
        .post(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/entregar`)
        .set('X-CSRF-Token', login.csrf)
        .send(payload())
        .expect(403);
    const assignment = await abrir(bienId);
    for (const login of [onlyUpdate, onlyMovement])
      await login.agent
        .post(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/reasignar`)
        .set('X-CSRF-Token', login.csrf)
        .send({ ...payload(past(240)), version: assignment.body.version })
        .expect(403);
    const invalid = await admin.agent
      .post(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/entregar`)
      .set('X-CSRF-Token', admin.csrf)
      .send({
        ...payload(),
        modalidad: 'INVALIDA',
        secuencia: 2,
        unidadOrigenId: fixture.unidadAId,
      })
      .expect(400);
    expect(invalid.body).toMatchObject({ error: { code: 'SOLICITUD_INVALIDA' } });
    const count = await pool
      .request()
      .input('bien', sql.Int, bienId)
      .query(
        'SELECT COUNT(*) AS cantidad FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien;',
      );
    expect((count.recordset[0] as { cantidad: number }).cantidad).toBe(1);
  });

  it('propaga errores C2 representativos y no persiste comandos rechazados', async () => {
    const empty = await crearBien('ERRORES');
    await admin.agent
      .post('/api/v1/bienes-tecnologicos/2147483000/movimientos/entregar')
      .set('X-CSRF-Token', admin.csrf)
      .send(payload())
      .expect(404);
    const history = await admin.agent
      .post(`/api/v1/bienes-tecnologicos/${empty}/movimientos/entregar`)
      .set('X-CSRF-Token', admin.csrf)
      .send(payload())
      .expect(422);
    expect(history.body).toMatchObject({
      error: { code: 'INVENTARIO_HISTORIA_FISICA_NO_INICIALIZADA' },
    });
    await regularizar(empty);
    const delivered = await admin.agent
      .post(`/api/v1/bienes-tecnologicos/${empty}/movimientos/entregar`)
      .set('X-CSRF-Token', admin.csrf)
      .send(payload())
      .expect(201);
    const open = await admin.agent
      .post(`/api/v1/bienes-tecnologicos/${empty}/movimientos/entregar`)
      .set('X-CSRF-Token', admin.csrf)
      .send(payload(past(240)))
      .expect(409);
    expect(open.body).toMatchObject({ error: { code: 'INVENTARIO_ASIGNACION_ABIERTA' } });
    const missing = await admin.agent
      .post(`/api/v1/bienes-tecnologicos/${empty}/movimientos/reasignar`)
      .set('X-CSRF-Token', admin.csrf)
      .send(payload())
      .expect(400);
    expect(missing.body).toMatchObject({ error: { code: 'SOLICITUD_INVALIDA' } });
    const noFormal = await admin.agent
      .post(`/api/v1/bienes-tecnologicos/${empty}/movimientos/reasignar`)
      .set('X-CSRF-Token', admin.csrf)
      .send({ ...payload(past(240)), version: delivered.body.asignacionVersion })
      .expect(422);
    expect(noFormal.body).toMatchObject({
      error: { code: 'INVENTARIO_RESPONSABILIDAD_SIN_CAMBIO' },
    });
  });

  it('rechaza ENTREGA INDIVIDUAL cuando la Persona no pertenece a la Unidad y revierte', async () => {
    const bienId = await crearBien('PERSONA');
    await regularizar(bienId);
    const response = await admin.agent
      .post(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/entregar`)
      .set('X-CSRF-Token', admin.csrf)
      .send({
        ...payload(),
        modalidad: 'INDIVIDUAL',
        personaId: fixture.personaId,
      })
      .expect(422);
    expect(response.body).toMatchObject({ error: { code: 'INVENTARIO_PERSONA_FUERA_UNIDAD' } });
    const rows = await pool.request().input('bien', sql.Int, bienId).query(`
      SELECT COUNT(*) AS asignaciones FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien;
      SELECT COUNT(*) AS movimientos FROM inv.movimiento_bien WHERE bien_tecnologico_id=@bien;
    `);
    const sets = rows.recordsets as unknown as Array<
      Array<{ asignaciones?: number; movimientos?: number }>
    >;
    expect(sets[0]![0]!.asignaciones).toBe(0);
    expect(sets[1]![0]!.movimientos).toBe(1);
  });

  it('rechaza REASIGNACION sin asignación vigente sin insertar estado parcial', async () => {
    const bienId = await crearBien('SIN_ASIGNACION');
    await regularizar(bienId);
    const response = await admin.agent
      .post(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/reasignar`)
      .set('X-CSRF-Token', admin.csrf)
      .send({ ...payload(), version: 'AAAAAA' })
      .expect(409);
    expect(response.body).toMatchObject({
      error: { code: 'INVENTARIO_ASIGNACION_ACTUAL_REQUERIDA' },
    });
    const rows = await pool.request().input('bien', sql.Int, bienId).query(`
      SELECT COUNT(*) AS asignaciones FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien;
      SELECT COUNT(*) AS movimientos FROM inv.movimiento_bien WHERE bien_tecnologico_id=@bien;
    `);
    const sets = rows.recordsets as unknown as Array<
      Array<{ asignaciones?: number; movimientos?: number }>
    >;
    expect(sets[0]![0]!.asignaciones).toBe(0);
    expect(sets[1]![0]!.movimientos).toBe(1);
  });

  it('rechaza REASIGNACION sin cambio formal y conserva la asignación abierta', async () => {
    const bienId = await crearBien('MISMA_FORMAL');
    await regularizar(bienId);
    const opened = await abrir(bienId);
    const response = await admin.agent
      .post(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/reasignar`)
      .set('X-CSRF-Token', admin.csrf)
      .send({
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadAId,
        ubicacionDestinoId: fixture.ubicacionBId,
        fechaEfectiva: past(300),
        version: opened.body.version,
      })
      .expect(422);
    expect(response.body).toMatchObject({
      error: { code: 'INVENTARIO_RESPONSABILIDAD_SIN_CAMBIO' },
    });
    const rows = await pool.request().input('bien', sql.Int, bienId).query(`
      SELECT COUNT(*) AS abiertas FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien AND vigente_hasta IS NULL;
      SELECT COUNT(*) AS movimientos FROM inv.movimiento_bien WHERE bien_tecnologico_id=@bien;
    `);
    const sets = rows.recordsets as unknown as Array<
      Array<{ abiertas?: number; movimientos?: number }>
    >;
    expect(sets[0]![0]!.abiertas).toBe(1);
    expect(sets[1]![0]!.movimientos).toBe(1);
  });

  it('rechaza REASIGNACION sin cambio físico sin degradarla a reasignación formal C1', async () => {
    const bienId = await crearBien('MISMO_FISICO');
    await regularizar(bienId);
    const opened = await abrir(bienId);
    const response = await admin.agent
      .post(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/reasignar`)
      .set('X-CSRF-Token', admin.csrf)
      .send({
        modalidad: 'INDIVIDUAL',
        unidadOrganizacionalId: fixture.unidadAId,
        personaId: fixture.personaId,
        ubicacionDestinoId: fixture.ubicacionAId,
        fechaEfectiva: past(300),
        version: opened.body.version,
      })
      .expect(422);
    expect(response.body).toMatchObject({ error: { code: 'INVENTARIO_UBICACION_SIN_CAMBIO' } });
    const rows = await pool.request().input('bien', sql.Int, bienId).query(`
      SELECT COUNT(*) AS abiertas FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien AND vigente_hasta IS NULL;
      SELECT COUNT(*) AS asignaciones FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien;
      SELECT COUNT(*) AS movimientos FROM inv.movimiento_bien WHERE bien_tecnologico_id=@bien;
    `);
    const sets = rows.recordsets as unknown as Array<
      Array<{ abiertas?: number; asignaciones?: number; movimientos?: number }>
    >;
    expect(sets[0]![0]!.abiertas).toBe(1);
    expect(sets[1]![0]!.asignaciones).toBe(1);
    expect(sets[2]![0]!.movimientos).toBe(1);
  });

  it('rechaza IDs, fecha y versión inválidos antes de llegar al negocio', async () => {
    const bienId = await crearBien('DTO');
    await regularizar(bienId);
    await admin.agent
      .post('/api/v1/bienes-tecnologicos/no-numerico/movimientos/entregar')
      .set('X-CSRF-Token', admin.csrf)
      .send(payload())
      .expect(400);
    for (const body of [
      { ...payload(), unidadOrganizacionalId: 0 },
      { ...payload(), ubicacionDestinoId: -1 },
      { ...payload(), fechaEfectiva: 'no-es-iso' },
    ])
      await admin.agent
        .post(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/entregar`)
        .set('X-CSRF-Token', admin.csrf)
        .send(body)
        .expect(400);
    await admin.agent
      .post(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/reasignar`)
      .set('X-CSRF-Token', admin.csrf)
      .send(payload())
      .expect(400);
    const count = await pool
      .request()
      .input('bien', sql.Int, bienId)
      .query(
        'SELECT COUNT(*) AS cantidad FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien;',
      );
    expect((count.recordset[0] as { cantidad: number }).cantidad).toBe(0);
  });
});
