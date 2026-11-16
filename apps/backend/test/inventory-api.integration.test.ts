import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApplication } from '../src/bootstrap';
import { ScryptPasswordHasher } from '../src/modules/seguridad/infrastructure/scrypt-password-hasher';

const integration = process.env.INVENTORY_API_INTEGRATION === 'true' ? describe : describe.skip;

interface Identity {
  cuentaId: number;
  username: string;
  password: string;
}

interface Fixture {
  tipoId: number;
  otroTipoId: number;
  marcaId: number;
  otraMarcaId: number;
  modeloId: number;
  textoId: number;
  enteroId: number;
  decimalId: number;
  booleanoId: number;
  fechaId: number;
  opcionId: number;
  opcionValidaId: number;
  opcionAjenaId: number;
  noAplicableId: number;
}

integration('Inventario Bienes API end-to-end', () => {
  const tag = `inv_api_${randomBytes(5).toString('hex')}`;
  let app: INestApplication;
  let pool: sql.ConnectionPool;
  let admin: Identity;
  let restricted: Identity;
  let agent: TestAgent;
  let csrf: string;
  let fixture: Fixture;

  beforeAll(async () => {
    expect(['REZOLA_SOPORTE_TI_M03_TEST', 'REZOLA_SOPORTE_TI_INTEGRATION_TEST']).toContain(
      process.env.SQL_DATABASE,
    );
    expect(process.env.M03_SQL_ISOLATION_APPROVED).toBe('true');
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
    const result = await pool
      .request()
      .input('tag', sql.VarChar(100), tag)
      .input('adminHash', sql.VarChar(255), await hasher.hash(adminPassword))
      .input('restrictedHash', sql.VarChar(255), await hasher.hash(restrictedPassword)).query(`
        DECLARE @ahora DATETIME2(0) = SYSUTCDATETIME();
        INSERT INTO org.persona(nombres, apellidos, observaciones, estado)
        VALUES (@tag, N'ADMIN', N'Fixture API Inventario', 'ACTIVO');
        DECLARE @admin_persona INT = SCOPE_IDENTITY();
        INSERT INTO seg.cuenta_usuario(persona_id, nombre_usuario, estado, estado_desde, motivo_estado, fecha_creacion)
        VALUES (@admin_persona, @tag + '_admin', 'ACTIVA', @ahora, NULL, @ahora);
        DECLARE @admin_cuenta INT = SCOPE_IDENTITY();
        INSERT INTO seg.credencial_local(cuenta_usuario_id, hash_scrypt, debe_cambiar_password, fecha_cambio, fallos_consecutivos, ultimo_fallo, bloqueado_hasta)
        VALUES (@admin_cuenta, @adminHash, 0, @ahora, 0, NULL, NULL);
        INSERT INTO seg.asignacion_rol_cuenta(cuenta_usuario_id, rol_sistema_id, vigente_desde, vigente_hasta, motivo)
        SELECT @admin_cuenta, rol_sistema_id, @ahora, NULL, N'Fixture API Inventario'
        FROM seg.rol_sistema WHERE codigo = 'administrador';

        INSERT INTO org.persona(nombres, apellidos, observaciones, estado)
        VALUES (@tag, N'RESTRICTED', N'Fixture API Inventario', 'ACTIVO');
        DECLARE @restricted_persona INT = SCOPE_IDENTITY();
        INSERT INTO seg.cuenta_usuario(persona_id, nombre_usuario, estado, estado_desde, motivo_estado, fecha_creacion)
        VALUES (@restricted_persona, @tag + '_restricted', 'ACTIVA', @ahora, NULL, @ahora);
        DECLARE @restricted_cuenta INT = SCOPE_IDENTITY();
        INSERT INTO seg.credencial_local(cuenta_usuario_id, hash_scrypt, debe_cambiar_password, fecha_cambio, fallos_consecutivos, ultimo_fallo, bloqueado_hasta)
        VALUES (@restricted_cuenta, @restrictedHash, 0, @ahora, 0, NULL, NULL);

        INSERT INTO inv.tipo_elemento_tecnologico(codigo, nombre, estado) VALUES (@tag + '_T1', @tag + N' Tipo 1', 'ACTIVO');
        DECLARE @tipo INT = SCOPE_IDENTITY();
        INSERT INTO inv.tipo_elemento_tecnologico(codigo, nombre, estado) VALUES (@tag + '_T2', @tag + N' Tipo 2', 'ACTIVO');
        DECLARE @otro_tipo INT = SCOPE_IDENTITY();
        INSERT INTO inv.marca(nombre, estado) VALUES (@tag + N' Marca 1', 'ACTIVO');
        DECLARE @marca INT = SCOPE_IDENTITY();
        INSERT INTO inv.marca(nombre, estado) VALUES (@tag + N' Marca 2', 'ACTIVO');
        DECLARE @otra_marca INT = SCOPE_IDENTITY();
        INSERT INTO inv.modelo_tecnologico(tipo_elemento_tecnologico_id, marca_id, denominacion, estado)
        VALUES (@tipo, @marca, @tag + N' Modelo', 'ACTIVO');
        DECLARE @modelo INT = SCOPE_IDENTITY();

        INSERT INTO inv.caracteristica_tecnica(codigo, nombre, tipo_valor, unidad_medida_id, estado) VALUES (@tag + '_TXT', @tag + N' Texto', 'TEXTO', NULL, 'ACTIVO');
        DECLARE @texto INT = SCOPE_IDENTITY();
        INSERT INTO inv.caracteristica_tecnica(codigo, nombre, tipo_valor, unidad_medida_id, estado) VALUES (@tag + '_INT', @tag + N' Entero', 'ENTERO', NULL, 'ACTIVO');
        DECLARE @entero INT = SCOPE_IDENTITY();
        INSERT INTO inv.caracteristica_tecnica(codigo, nombre, tipo_valor, unidad_medida_id, estado) VALUES (@tag + '_DEC', @tag + N' Decimal', 'DECIMAL', NULL, 'ACTIVO');
        DECLARE @decimal INT = SCOPE_IDENTITY();
        INSERT INTO inv.caracteristica_tecnica(codigo, nombre, tipo_valor, unidad_medida_id, estado) VALUES (@tag + '_BOOL', @tag + N' Booleano', 'BOOLEANO', NULL, 'ACTIVO');
        DECLARE @booleano INT = SCOPE_IDENTITY();
        INSERT INTO inv.caracteristica_tecnica(codigo, nombre, tipo_valor, unidad_medida_id, estado) VALUES (@tag + '_DATE', @tag + N' Fecha', 'FECHA', NULL, 'ACTIVO');
        DECLARE @fecha INT = SCOPE_IDENTITY();
        INSERT INTO inv.caracteristica_tecnica(codigo, nombre, tipo_valor, unidad_medida_id, estado) VALUES (@tag + '_OPT', @tag + N' OpciÃ³n', 'OPCION', NULL, 'ACTIVO');
        DECLARE @opcion INT = SCOPE_IDENTITY();
        INSERT INTO inv.caracteristica_tecnica(codigo, nombre, tipo_valor, unidad_medida_id, estado) VALUES (@tag + '_OTHER', @tag + N' No aplicable', 'TEXTO', NULL, 'ACTIVO');
        DECLARE @no_aplicable INT = SCOPE_IDENTITY();

        INSERT INTO inv.tipo_elemento_caracteristica(tipo_elemento_tecnologico_id, caracteristica_tecnica_id, es_obligatoria, participa_diferenciacion_componente, orden, estado)
        VALUES (@tipo, @texto, 1, 0, 1, 'ACTIVO'), (@tipo, @entero, 0, 0, 2, 'ACTIVO'), (@tipo, @decimal, 0, 0, 3, 'ACTIVO'), (@tipo, @booleano, 0, 0, 4, 'ACTIVO'), (@tipo, @fecha, 0, 0, 5, 'ACTIVO'), (@tipo, @opcion, 0, 0, 6, 'ACTIVO');
        INSERT INTO inv.opcion_caracteristica(caracteristica_tecnica_id, codigo, nombre, estado) VALUES (@opcion, @tag + '_A', N'Opcion vÃ¡lida', 'ACTIVO');
        DECLARE @opcion_valida INT = SCOPE_IDENTITY();
        INSERT INTO inv.opcion_caracteristica(caracteristica_tecnica_id, codigo, nombre, estado) VALUES (@no_aplicable, @tag + '_B', N'Opcion ajena', 'ACTIVO');
        DECLARE @opcion_ajena INT = SCOPE_IDENTITY();
        SELECT @tipo AS tipoId, @otro_tipo AS otroTipoId, @marca AS marcaId, @otra_marca AS otraMarcaId, @modelo AS modeloId,
          @texto AS textoId, @entero AS enteroId, @decimal AS decimalId, @booleano AS booleanoId, @fecha AS fechaId,
          @opcion AS opcionId, @opcion_valida AS opcionValidaId, @opcion_ajena AS opcionAjenaId, @no_aplicable AS noAplicableId;
      `);
    fixture = result.recordset[0] as Fixture;
    admin = { cuentaId: 0, username: `${tag}_admin`, password: adminPassword };
    restricted = { cuentaId: 0, username: `${tag}_restricted`, password: restrictedPassword };
    app = await createApplication();
    await app.init();
    ({ agent, csrf } = await login(admin));
  }, 60_000);

  afterAll(async () => {
    if (app) await app.close();
    if (!pool) return;
    await pool.request().input('tag', sql.VarChar(100), tag).query(`
      DELETE v FROM inv.valor_caracteristica_bien v INNER JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id=v.bien_tecnologico_id WHERE b.descripcion_institucional LIKE @tag + N'%';
      DELETE FROM inv.bien_tecnologico WHERE descripcion_institucional LIKE @tag + N'%';
      DELETE oc FROM inv.opcion_caracteristica oc INNER JOIN inv.caracteristica_tecnica c ON c.caracteristica_tecnica_id=oc.caracteristica_tecnica_id WHERE c.codigo LIKE @tag + '%';
      DELETE tc FROM inv.tipo_elemento_caracteristica tc INNER JOIN inv.caracteristica_tecnica c ON c.caracteristica_tecnica_id=tc.caracteristica_tecnica_id WHERE c.codigo LIKE @tag + '%';
      DELETE FROM inv.caracteristica_tecnica WHERE codigo LIKE @tag + '%';
      DELETE FROM inv.modelo_tecnologico WHERE denominacion LIKE @tag + N'%';
      DELETE FROM inv.marca WHERE nombre LIKE @tag + N'%';
      DELETE FROM inv.tipo_elemento_tecnologico WHERE codigo LIKE @tag + '%';
      DELETE a FROM aud.registro_auditoria a INNER JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=a.cuenta_usuario_id INNER JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag;
      DELETE s FROM seg.sesion_usuario s INNER JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=s.cuenta_usuario_id INNER JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag;
      DELETE r FROM seg.asignacion_rol_cuenta r INNER JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=r.cuenta_usuario_id INNER JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag;
      DELETE cr FROM seg.credencial_local cr INNER JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=cr.cuenta_usuario_id INNER JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag;
      DELETE c FROM seg.cuenta_usuario c INNER JOIN org.persona p ON p.persona_id=c.persona_id WHERE p.nombres=@tag;
      DELETE FROM org.persona WHERE nombres=@tag;
    `);
    await pool.close();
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

  const base = () => ({
    tipoId: fixture.tipoId,
    marcaId: fixture.marcaId,
    modeloId: fixture.modeloId,
    descripcionInstitucional: `${tag} Bien`,
    condicion: 'OPERATIVO',
    estadoTecnico: 'BUENO',
    estadoPatrimonial: 'ACTIVO',
    estadoValidacion: 'PENDIENTE_VALIDACION',
  });

  it('protege lecturas y mutaciones con sesiÃ³n, permisos y CSRF', async () => {
    await request(app.getHttpServer()).get('/api/v1/bienes-tecnologicos').expect(401);
    const denied = await login(restricted);
    await denied.agent.get('/api/v1/bienes-tecnologicos').expect(403);
    await denied.agent
      .post('/api/v1/bienes-tecnologicos')
      .set('X-CSRF-Token', denied.csrf)
      .send(base())
      .expect(403);
    await agent.post('/api/v1/bienes-tecnologicos').send(base()).expect(401);
    await agent.get('/api/v1/bienes-tecnologicos/2147483647').expect(404);
    await agent
      .post('/api/v1/bienes-tecnologicos')
      .set('X-CSRF-Token', csrf)
      .send({ ...base(), condicion: 'NO_VALIDO' })
      .expect(400);
  });

  it('valida Tipo, Marca y Modelo antes de la FK compuesta y hace rollback completo', async () => {
    await agent
      .post('/api/v1/bienes-tecnologicos')
      .set('X-CSRF-Token', csrf)
      .send({ ...base(), modeloId: fixture.modeloId, marcaId: fixture.otraMarcaId })
      .expect(422);
    await agent
      .post('/api/v1/bienes-tecnologicos')
      .set('X-CSRF-Token', csrf)
      .send({ ...base(), tipoId: fixture.otroTipoId })
      .expect(422);
    await agent
      .post('/api/v1/bienes-tecnologicos')
      .set('X-CSRF-Token', csrf)
      .send({
        ...base(),
        descripcionInstitucional: `${tag} Rollback`,
        caracteristicas: [
          { caracteristicaId: fixture.textoId, valor: 'vÃ¡lido' },
          { caracteristicaId: fixture.noAplicableId, valor: 'invalida' },
        ],
      })
      .expect(422);
    const remaining = await pool
      .request()
      .input('descripcion', sql.NVarChar(500), `${tag} Rollback`)
      .query(
        'SELECT COUNT(*) AS total FROM inv.bien_tecnologico WHERE descripcion_institucional=@descripcion;',
      );
    expect(remaining.recordset[0].total).toBe(0);

    await pool
      .request()
      .input('tipo', sql.Int, fixture.tipoId)
      .query(
        `UPDATE inv.tipo_elemento_tecnologico SET estado = 'INACTIVO' WHERE tipo_elemento_tecnologico_id = @tipo;`,
      );
    try {
      await agent
        .post('/api/v1/bienes-tecnologicos')
        .set('X-CSRF-Token', csrf)
        .send({ ...base(), descripcionInstitucional: `${tag} Tipo inactivo` })
        .expect(422);
    } finally {
      await pool
        .request()
        .input('tipo', sql.Int, fixture.tipoId)
        .query(
          `UPDATE inv.tipo_elemento_tecnologico SET estado = 'ACTIVO' WHERE tipo_elemento_tecnologico_id = @tipo;`,
        );
    }
  });

  it('crea Bienes con y sin Modelo y mapea los seis tipos lÃ³gicos de caracterÃ­stica', async () => {
    const pending = await agent
      .post('/api/v1/bienes-tecnologicos')
      .set('X-CSRF-Token', csrf)
      .send({
        ...base(),
        descripcionInstitucional: `${tag} Sin Modelo`,
        marcaId: null,
        modeloId: null,
      })
      .expect(201);
    expect(pending.body.modeloId).toBeNull();
    await agent
      .post('/api/v1/bienes-tecnologicos')
      .set('X-CSRF-Token', csrf)
      .send({
        ...base(),
        descripcionInstitucional: `${tag} Incompleto`,
        estadoValidacion: 'VALIDADO',
      })
      .expect(422);
    const created = await agent
      .post('/api/v1/bienes-tecnologicos')
      .set('X-CSRF-Token', csrf)
      .send({
        ...base(),
        descripcionInstitucional: `${tag} Completo`,
        estadoValidacion: 'VALIDADO',
        caracteristicas: [
          { caracteristicaId: fixture.textoId, valor: 'texto' },
          { caracteristicaId: fixture.enteroId, valor: 8 },
          { caracteristicaId: fixture.decimalId, valor: '4.1250' },
          { caracteristicaId: fixture.booleanoId, valor: false },
          { caracteristicaId: fixture.fechaId, valor: '2026-09-22' },
          { caracteristicaId: fixture.opcionId, valor: fixture.opcionValidaId },
        ],
      })
      .expect(201);
    expect(created.body.version).toMatch(/^[A-Za-z0-9_-]{11}$/);
    expect(created.body.caracteristicas).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ caracteristicaId: fixture.booleanoId, valor: false }),
      ]),
    );
    await agent
      .post('/api/v1/bienes-tecnologicos')
      .set('X-CSRF-Token', csrf)
      .send({
        ...base(),
        descripcionInstitucional: `${tag} OpciÃ³n ajena`,
        caracteristicas: [{ caracteristicaId: fixture.opcionId, valor: fixture.opcionAjenaId }],
      })
      .expect(422);
  });

  it('preserva valores omitidos, agrega valores nuevos y protege concurrencia', async () => {
    const created = await agent
      .post('/api/v1/bienes-tecnologicos')
      .set('X-CSRF-Token', csrf)
      .send({
        ...base(),
        descripcionInstitucional: `${tag} Actualizable`,
        caracteristicas: [{ caracteristicaId: fixture.textoId, valor: 'original' }],
      })
      .expect(201);
    const list = await agent
      .get(`/api/v1/bienes-tecnologicos?page=1&pageSize=25&search=${tag}`)
      .expect(200);
    expect(list.body.pagination).toMatchObject({ page: 1, pageSize: 25 });
    const value = created.body.caracteristicas.find(
      (item: { caracteristicaId: number }) => item.caracteristicaId === fixture.textoId,
    );
    const updated = await agent
      .patch(`/api/v1/bienes-tecnologicos/${created.body.bienId}`)
      .set('X-CSRF-Token', csrf)
      .send({
        version: created.body.version,
        color: 'gris',
        caracteristicas: [
          { caracteristicaId: fixture.textoId, valor: 'nuevo', version: value.version },
        ],
      })
      .expect(200);
    expect(updated.body.caracteristicas).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ caracteristicaId: fixture.textoId, valor: 'nuevo' }),
      ]),
    );
    const omittedValues = await agent
      .patch(`/api/v1/bienes-tecnologicos/${created.body.bienId}`)
      .set('X-CSRF-Token', csrf)
      .send({ version: updated.body.version, color: 'negro' })
      .expect(200);
    expect(omittedValues.body.caracteristicas).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ caracteristicaId: fixture.textoId, valor: 'nuevo' }),
      ]),
    );
    const emptyValues = await agent
      .patch(`/api/v1/bienes-tecnologicos/${created.body.bienId}`)
      .set('X-CSRF-Token', csrf)
      .send({ version: omittedValues.body.version, caracteristicas: [] })
      .expect(200);
    expect(emptyValues.body.caracteristicas).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ caracteristicaId: fixture.textoId, valor: 'nuevo' }),
      ]),
    );
    const withNewValue = await agent
      .patch(`/api/v1/bienes-tecnologicos/${created.body.bienId}`)
      .set('X-CSRF-Token', csrf)
      .send({
        version: emptyValues.body.version,
        caracteristicas: [{ caracteristicaId: fixture.enteroId, valor: 9 }],
      })
      .expect(200);
    expect(withNewValue.body.caracteristicas).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ caracteristicaId: fixture.textoId, valor: 'nuevo' }),
        expect.objectContaining({ caracteristicaId: fixture.enteroId, valor: '9' }),
      ]),
    );
    await agent
      .patch(`/api/v1/bienes-tecnologicos/${created.body.bienId}`)
      .set('X-CSRF-Token', csrf)
      .send({ version: created.body.version, color: 'rojo' })
      .expect(409);
    await agent
      .patch(`/api/v1/bienes-tecnologicos/${created.body.bienId}`)
      .set('X-CSRF-Token', csrf)
      .send({
        version: withNewValue.body.version,
        caracteristicas: [
          { caracteristicaId: fixture.textoId, valor: 'conflicto', version: value.version },
        ],
      })
      .expect(409);
    await agent
      .patch(`/api/v1/bienes-tecnologicos/${created.body.bienId}`)
      .set('X-CSRF-Token', csrf)
      .send({
        version: withNewValue.body.version,
        tipoId: fixture.otroTipoId,
      })
      .expect(422);
    await agent
      .patch(`/api/v1/bienes-tecnologicos/${created.body.bienId}`)
      .set('X-CSRF-Token', csrf)
      .send({
        version: withNewValue.body.version,
        caracteristicas: [{ caracteristicaId: fixture.textoId, valor: 'sin-version' }],
      })
      .expect(400);
  });

  it('valida el estado final y revierte una actualización parcial cuando falla un Valor', async () => {
    const withRequired = await agent
      .post('/api/v1/bienes-tecnologicos')
      .set('X-CSRF-Token', csrf)
      .send({
        ...base(),
        descripcionInstitucional: `${tag} Validable`,
        caracteristicas: [{ caracteristicaId: fixture.textoId, valor: 'persistido' }],
      })
      .expect(201);
    await agent
      .patch(`/api/v1/bienes-tecnologicos/${withRequired.body.bienId}`)
      .set('X-CSRF-Token', csrf)
      .send({ version: withRequired.body.version, estadoValidacion: 'VALIDADO' })
      .expect(200);

    const incomplete = await agent
      .post('/api/v1/bienes-tecnologicos')
      .set('X-CSRF-Token', csrf)
      .send({ ...base(), descripcionInstitucional: `${tag} No validable` })
      .expect(201);
    await agent
      .patch(`/api/v1/bienes-tecnologicos/${incomplete.body.bienId}`)
      .set('X-CSRF-Token', csrf)
      .send({ version: incomplete.body.version, estadoValidacion: 'VALIDADO' })
      .expect(422);

    const before = await agent
      .get(`/api/v1/bienes-tecnologicos/${withRequired.body.bienId}`)
      .expect(200);
    const text = before.body.caracteristicas.find(
      (item: { caracteristicaId: number }) => item.caracteristicaId === fixture.textoId,
    );
    const firstChange = await agent
      .patch(`/api/v1/bienes-tecnologicos/${withRequired.body.bienId}`)
      .set('X-CSRF-Token', csrf)
      .send({
        version: before.body.version,
        color: 'persistido',
        caracteristicas: [
          { caracteristicaId: fixture.textoId, valor: 'nuevo', version: text.version },
        ],
      })
      .expect(200);
    await agent
      .patch(`/api/v1/bienes-tecnologicos/${withRequired.body.bienId}`)
      .set('X-CSRF-Token', csrf)
      .send({
        version: firstChange.body.version,
        color: 'rollback',
        caracteristicas: [
          { caracteristicaId: fixture.textoId, valor: 'fallo', version: text.version },
        ],
      })
      .expect(409);
    const afterConflict = await agent
      .get(`/api/v1/bienes-tecnologicos/${withRequired.body.bienId}`)
      .expect(200);
    expect(afterConflict.body.color).toBe('persistido');
    expect(afterConflict.body.caracteristicas).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ caracteristicaId: fixture.textoId, valor: 'nuevo' }),
      ]),
    );
  });

  it('publica catÃ¡logos, configuraciÃ³n y contrato en OpenAPI', async () => {
    await agent.get('/api/v1/tipos-elementos-tecnologicos').expect(200);
    await agent
      .get(`/api/v1/modelos-tecnologicos?tipoId=${fixture.tipoId}&marcaId=${fixture.marcaId}`)
      .expect(200);
    const configuration = await agent
      .get(`/api/v1/tipos-elementos-tecnologicos/${fixture.tipoId}/caracteristicas`)
      .expect(200);
    expect(configuration.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          caracteristicaId: fixture.opcionId,
          opciones: expect.any(Array),
        }),
      ]),
    );
    const openapi = await request(app.getHttpServer()).get('/api/openapi.json').expect(200);
    expect(openapi.body.paths).toHaveProperty('/api/v1/bienes-tecnologicos');
    expect(openapi.body.components.schemas.CrearBienDto.properties.estadoValidacion.enum).toEqual(
      expect.arrayContaining(['VALIDADO']),
    );
  });
});
