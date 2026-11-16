import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApplication } from '../src/bootstrap';
import { AsignacionMovimientoService } from '../src/modules/inventario/application/asignacion-movimiento.service';
import { AsignacionMovimientoRepository } from '../src/modules/inventario/infrastructure/persistence/asignacion-movimiento.repository';
import { DatabaseService } from '../src/infrastructure/database/database.service';

const integration =
  process.env.INVENTORY_ASSIGNMENT_MOVEMENT_INTEGRATION === 'true' ? describe : describe.skip;

interface Fixture {
  bienAsignacionId: number;
  bienConcurrenteId: number;
  bienMovimientoId: number;
  bienRegularizacionConcurrenteId: number;
  unidadId: number;
  unidadBId: number;
  ubicacionAId: number;
  ubicacionBId: number;
  ubicacionCId: number;
  personaId: number;
}

integration('Inventario Asignaciones y Movimientos simples con SQL Server', () => {
  const tag = `inv_c1_${randomBytes(6).toString('hex')}`;
  let application: INestApplication;
  let pool: sql.ConnectionPool;
  let service: AsignacionMovimientoService;
  let repository: AsignacionMovimientoRepository;
  let database: DatabaseService;
  let fixture: Fixture;
  const past = (seconds: number) =>
    new Date(Math.floor((Date.now() - seconds * 1000) / 1000) * 1000).toISOString();

  async function crearBien(sufijo: string) {
    const result = await pool
      .request()
      .input('descripcion', sql.NVarChar(500), `${tag} ${sufijo}`)
      .input('tipo', sql.VarChar(100), tag).query(`
        INSERT inv.bien_tecnologico
          (tipo_elemento_tecnologico_id, descripcion_institucional, condicion, estado_tecnico, estado_patrimonial)
        SELECT tipo_elemento_tecnologico_id, @descripcion, 'OPERATIVO', 'BUENO', 'ACTIVO'
        FROM inv.tipo_elemento_tecnologico WHERE codigo=@tipo;
        SELECT SCOPE_IDENTITY() AS bienId;
      `);
    return Number((result.recordset[0] as { bienId: number }).bienId);
  }

  beforeAll(async () => {
    expect(['REZOLA_SOPORTE_TI_M03_TEST', 'REZOLA_SOPORTE_TI_INTEGRATION_TEST']).toContain(
      process.env.SQL_DATABASE,
    );
    expect(process.env.M03_SQL_ISOLATION_APPROVED).toBe('true');
    pool = await new sql.ConnectionPool({
      server: process.env.MIGRATION_SQL_SERVER!,
      port: Number(process.env.MIGRATION_SQL_PORT ?? '1433'),
      database: process.env.MIGRATION_SQL_DATABASE!,
      user: process.env.MIGRATION_SQL_USER!,
      password: process.env.MIGRATION_SQL_PASSWORD!,
      options: { encrypt: true, trustServerCertificate: true, useUTC: true },
    }).connect();
    const setup = await pool.request().input('tag', sql.VarChar(100), tag).query(`
      DECLARE @now DATETIME2(0) = SYSUTCDATETIME();
      INSERT inv.tipo_elemento_tecnologico(codigo,nombre,estado) VALUES(@tag,@tag+N' tipo','ACTIVO'); DECLARE @tipo INT=SCOPE_IDENTITY();
      INSERT inv.bien_tecnologico(tipo_elemento_tecnologico_id,descripcion_institucional,condicion,estado_tecnico,estado_patrimonial)
        VALUES(@tipo,@tag+N' asignación','OPERATIVO','BUENO','ACTIVO'),(@tipo,@tag+N' concurrencia','OPERATIVO','BUENO','ACTIVO'),(@tipo,@tag+N' movimiento','OPERATIVO','BUENO','ACTIVO'),(@tipo,@tag+N' regularización','OPERATIVO','BUENO','ACTIVO');
      DECLARE @a INT=(SELECT MIN(bien_tecnologico_id) FROM inv.bien_tecnologico WHERE descripcion_institucional=@tag+N' asignación');
      DECLARE @c INT=(SELECT MIN(bien_tecnologico_id) FROM inv.bien_tecnologico WHERE descripcion_institucional=@tag+N' concurrencia');
      DECLARE @m INT=(SELECT MIN(bien_tecnologico_id) FROM inv.bien_tecnologico WHERE descripcion_institucional=@tag+N' movimiento');
      DECLARE @r INT=(SELECT MIN(bien_tecnologico_id) FROM inv.bien_tecnologico WHERE descripcion_institucional=@tag+N' regularización');
      INSERT org.unidad_organizacional(unidad_padre_id,nombre_oficial,tipo_unidad,criticidad_configurada,estado,observaciones) VALUES(NULL,@tag+N' unidad',NULL,NULL,'ACTIVA',NULL),(NULL,@tag+N' unidad B',NULL,NULL,'ACTIVA',NULL); DECLARE @u INT=(SELECT MIN(unidad_organizacional_id) FROM org.unidad_organizacional WHERE nombre_oficial=@tag+N' unidad'); DECLARE @ub INT=(SELECT MIN(unidad_organizacional_id) FROM org.unidad_organizacional WHERE nombre_oficial=@tag+N' unidad B');
      INSERT org.ubicacion_fisica(ubicacion_padre_id,nombre,tipo_ubicacion,estado,observaciones) VALUES(NULL,@tag+N' A','AMBIENTE','ACTIVA',NULL),(NULL,@tag+N' B','AMBIENTE','ACTIVA',NULL),(NULL,@tag+N' C','AMBIENTE','ACTIVA',NULL);
      DECLARE @la INT=(SELECT MIN(ubicacion_fisica_id) FROM org.ubicacion_fisica WHERE nombre=@tag+N' A');
      DECLARE @lb INT=(SELECT MIN(ubicacion_fisica_id) FROM org.ubicacion_fisica WHERE nombre=@tag+N' B');
      DECLARE @lc INT=(SELECT MIN(ubicacion_fisica_id) FROM org.ubicacion_fisica WHERE nombre=@tag+N' C');
      INSERT org.persona(nombres,apellidos,estado) VALUES(@tag,N' persona','ACTIVO'); DECLARE @p INT=SCOPE_IDENTITY();
      INSERT org.asignacion_organizacional_persona(persona_id,unidad_organizacional_id,cargo_referencia,vigente_desde,vigente_hasta,observaciones) VALUES(@p,@u,NULL,DATEADD(HOUR,-2,@now),NULL,NULL);
      SELECT @a bienAsignacionId,@c bienConcurrenteId,@m bienMovimientoId,@r bienRegularizacionConcurrenteId,@u unidadId,@ub unidadBId,@la ubicacionAId,@lb ubicacionBId,@lc ubicacionCId,@p personaId;
    `);
    fixture = setup.recordset[0] as Fixture;
    application = await createApplication();
    await application.init();
    service = application.get(AsignacionMovimientoService);
    repository = application.get(AsignacionMovimientoRepository);
    database = application.get(DatabaseService);
  }, 60_000);

  afterAll(async () => {
    if (application) await application.close();
    if (pool) {
      await pool.request().input('tag', sql.NVarChar(500), `${tag}%`).query(`
        DELETE m FROM inv.movimiento_bien m INNER JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id=m.bien_tecnologico_id WHERE b.descripcion_institucional LIKE @tag;
        DELETE a FROM inv.asignacion_bien a INNER JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id=a.bien_tecnologico_id WHERE b.descripcion_institucional LIKE @tag;
        DELETE FROM inv.bien_tecnologico WHERE descripcion_institucional LIKE @tag;
        DELETE FROM org.asignacion_organizacional_persona WHERE unidad_organizacional_id IN (SELECT unidad_organizacional_id FROM org.unidad_organizacional WHERE nombre_oficial LIKE @tag);
        DELETE FROM org.persona WHERE nombres LIKE @tag;
        DELETE FROM org.ubicacion_fisica WHERE nombre LIKE @tag;
        DELETE FROM org.unidad_organizacional WHERE nombre_oficial LIKE @tag;
        DELETE FROM inv.tipo_elemento_tecnologico WHERE codigo=@tag;
      `);
      await pool.close();
    }
  }, 60_000);

  it('mantiene responsabilidad temporal, ROWVERSION y pertenencia Persona-Unidad', async () => {
    const effective = past(300);
    const membership = await pool
      .request()
      .input('persona', sql.Int, fixture.personaId)
      .input('unidad', sql.Int, fixture.unidadId)
      .input('fecha', sql.DateTime2, new Date(effective))
      .query(
        `SELECT 1 AS existe FROM org.asignacion_organizacional_persona
         WHERE persona_id=@persona AND unidad_organizacional_id=@unidad
           AND vigente_desde<=@fecha AND (vigente_hasta IS NULL OR @fecha<vigente_hasta);`,
      );
    expect(membership.recordset).toHaveLength(1);
    const runtime = await new sql.ConnectionPool({
      server: process.env.SQL_SERVER!,
      port: Number(process.env.SQL_PORT ?? '1433'),
      database: process.env.SQL_DATABASE!,
      user: process.env.SQL_USER!,
      password: process.env.SQL_PASSWORD!,
      options: {
        encrypt: process.env.SQL_ENCRYPT !== 'false',
        trustServerCertificate: process.env.SQL_TRUST_SERVER_CERTIFICATE === 'true',
        useUTC: true,
      },
    }).connect();
    try {
      const runtimeMembership = await runtime
        .request()
        .input('persona', sql.Int, fixture.personaId)
        .input('unidad', sql.Int, fixture.unidadId)
        .input('fecha', sql.DateTime2, new Date(effective))
        .query(
          `SELECT 1 AS existe FROM org.asignacion_organizacional_persona
           WHERE persona_id=@persona AND unidad_organizacional_id=@unidad
             AND vigente_desde<=@fecha AND (vigente_hasta IS NULL OR @fecha<vigente_hasta);`,
        );
      expect(runtimeMembership.recordset).toHaveLength(1);
    } finally {
      await runtime.close();
    }
    const repositoryMembership = await database.transaction((runner) =>
      repository.pertenecePersonaUnidad(
        runner,
        fixture.personaId,
        fixture.unidadId,
        new Date(effective),
      ),
    );
    const observed = await database.transaction(
      (runner) =>
        runner.query('SELECT @0 AS personaId, @1 AS unidadId, @2 AS instante;', [
          fixture.personaId,
          fixture.unidadId,
          new Date(effective),
        ]) as Promise<Array<{ personaId: number; unidadId: number; instante: Date }>>,
    );
    expect(observed[0]).toMatchObject({
      personaId: fixture.personaId,
      unidadId: fixture.unidadId,
    });
    expect(new Date(observed[0]!.instante).toISOString()).toBe(effective);
    expect(repositoryMembership).toHaveLength(1);
    const opened = await service.abrir(fixture.bienAsignacionId, {
      modalidad: 'INDIVIDUAL',
      unidadOrganizacionalId: fixture.unidadId,
      personaId: fixture.personaId,
      fecha: effective,
    });
    expect(opened.version).toMatch(/^[A-Za-z0-9_-]{11}$/);
    await expect(
      service.abrir(fixture.bienAsignacionId, {
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadId,
        fecha: past(200),
      }),
    ).rejects.toMatchObject({ code: 'INVENTARIO_ASIGNACION_ABIERTA' });
    const closed = await service.cerrar(fixture.bienAsignacionId, opened.asignacionId, {
      version: opened.version,
      fechaCierre: past(180),
    });
    await service.abrir(fixture.bienAsignacionId, {
      modalidad: 'UNIDAD_ORGANIZACIONAL',
      unidadOrganizacionalId: fixture.unidadId,
      fecha: closed.vigenteHasta!,
    });
    const history = await service.asignaciones(fixture.bienAsignacionId);
    expect(history.historial).toHaveLength(2);
    expect(history.actual).toMatchObject({ modalidad: 'UNIDAD_ORGANIZACIONAL', personaId: null });
  });

  it('evalúa la pertenencia Persona-Unidad con intervalo [desde, hasta)', async () => {
    const boundaryTag = `${tag}_boundary`;
    const fixtureBoundary = await pool.request().input('tag', sql.VarChar(120), boundaryTag).query(`
      DECLARE @desde DATETIME2(0) = DATEADD(HOUR, -4, SYSUTCDATETIME());
      DECLARE @hasta DATETIME2(0) = DATEADD(HOUR, -2, SYSUTCDATETIME());
      INSERT org.persona(nombres, apellidos, estado) VALUES(@tag, N'cerrada', 'ACTIVO');
      DECLARE @cerrada INT = SCOPE_IDENTITY();
      INSERT org.persona(nombres, apellidos, estado) VALUES(@tag + '_abierta', N'abierta', 'ACTIVO');
      DECLARE @abierta INT = SCOPE_IDENTITY();
      INSERT org.asignacion_organizacional_persona
        (persona_id, unidad_organizacional_id, cargo_referencia, vigente_desde, vigente_hasta, observaciones)
      VALUES(@cerrada, ${fixture.unidadId}, NULL, @desde, @hasta, NULL),
            (@abierta, ${fixture.unidadId}, NULL, @desde, NULL, NULL);
      SELECT @cerrada AS personaCerradaId, @abierta AS personaAbiertaId, @desde AS desde, @hasta AS hasta;
    `);
    const boundary = fixtureBoundary.recordset[0] as {
      personaCerradaId: number;
      personaAbiertaId: number;
      desde: Date;
      hasta: Date;
    };
    const at = (date: Date) =>
      database.transaction((runner) =>
        repository.pertenecePersonaUnidad(
          runner,
          boundary.personaCerradaId,
          fixture.unidadId,
          date,
        ),
      );

    await expect(at(new Date(boundary.desde))).resolves.toHaveLength(1);
    await expect(at(new Date(boundary.desde.getTime() + 60_000))).resolves.toHaveLength(1);
    await expect(at(new Date(boundary.hasta))).resolves.toHaveLength(0);
    await expect(
      database.transaction((runner) =>
        repository.pertenecePersonaUnidad(
          runner,
          boundary.personaAbiertaId,
          fixture.unidadId,
          new Date(boundary.desde),
        ),
      ),
    ).resolves.toHaveLength(1);
  });

  it('serializa aperturas simultáneas: solo queda una fila abierta', async () => {
    const results = await Promise.allSettled([
      service.abrir(fixture.bienConcurrenteId, {
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadId,
        fecha: past(120),
      }),
      service.abrir(fixture.bienConcurrenteId, {
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadId,
        fecha: past(120),
      }),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    const rows = await pool
      .request()
      .input('bien', sql.Int, fixture.bienConcurrenteId)
      .query(
        'SELECT COUNT(*) AS total FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien AND vigente_hasta IS NULL;',
      );
    expect(rows.recordset[0].total).toBe(1);
    const current = (await service.asignaciones(fixture.bienConcurrenteId)).actual;
    expect(current).not.toBeNull();
    const reassigned = await Promise.allSettled([
      service.reasignar(fixture.bienConcurrenteId, current!.asignacionId, {
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadBId,
        fecha: past(90),
        version: current!.version,
      }),
      service.reasignar(fixture.bienConcurrenteId, current!.asignacionId, {
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadBId,
        fecha: past(90),
        version: current!.version,
      }),
    ]);
    expect(reassigned.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(reassigned.filter((result) => result.status === 'rejected')).toHaveLength(1);
    const after = await service.asignaciones(fixture.bienConcurrenteId);
    expect(after.historial).toHaveLength(2);
    expect(after.actual).toMatchObject({ unidadOrganizacionalId: fixture.unidadBId });
  });

  it('deriva secuencia y origen de MovimientoBien, preservando UTC', async () => {
    await service.regularizar(fixture.bienMovimientoId, {
      unidadDestinoId: fixture.unidadId,
      ubicacionDestinoId: fixture.ubicacionAId,
      fechaEfectiva: '2026-09-22T10:15:30-05:00',
    });
    await service.cambiarAmbiente(fixture.bienMovimientoId, {
      ubicacionDestinoId: fixture.ubicacionBId,
      fechaEfectiva: '2026-09-22T15:15:30Z',
    });
    const history = await service.movimientos(fixture.bienMovimientoId);
    expect(history.historial).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          secuencia: 2,
          tipoMovimiento: 'CAMBIO_AMBIENTE',
          unidadOrigenId: fixture.unidadId,
          unidadDestinoId: fixture.unidadId,
          ubicacionOrigenId: fixture.ubicacionAId,
          ubicacionDestinoId: fixture.ubicacionBId,
        }),
      ]),
    );
    expect(history.situacionActual).toMatchObject({
      secuencia: 2,
      ubicacionDestinoId: fixture.ubicacionBId,
    });
  });

  it('serializa la primera regularización y movimientos posteriores sin huecos', async () => {
    const first = await Promise.allSettled([
      service.regularizar(fixture.bienRegularizacionConcurrenteId, {
        unidadDestinoId: fixture.unidadId,
        ubicacionDestinoId: fixture.ubicacionAId,
        fechaEfectiva: past(120),
      }),
      service.regularizar(fixture.bienRegularizacionConcurrenteId, {
        unidadDestinoId: fixture.unidadId,
        ubicacionDestinoId: fixture.ubicacionAId,
        fechaEfectiva: past(120),
      }),
    ]);
    expect(first.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const next = await Promise.allSettled([
      service.cambiarAmbiente(fixture.bienRegularizacionConcurrenteId, {
        ubicacionDestinoId: fixture.ubicacionBId,
        fechaEfectiva: past(60),
      }),
      service.cambiarAmbiente(fixture.bienRegularizacionConcurrenteId, {
        ubicacionDestinoId: fixture.ubicacionCId,
        fechaEfectiva: past(60),
      }),
    ]);
    expect(next.filter((result) => result.status === 'fulfilled')).toHaveLength(2);
    const rows = await pool
      .request()
      .input('bien', sql.Int, fixture.bienRegularizacionConcurrenteId)
      .query(
        'SELECT secuencia,unidad_origen_id AS unidadOrigenId,unidad_destino_id AS unidadDestinoId,ubicacion_origen_id AS ubicacionOrigenId,ubicacion_destino_id AS ubicacionDestinoId FROM inv.movimiento_bien WHERE bien_tecnologico_id=@bien ORDER BY secuencia;',
      );
    expect(rows.recordset.map((row) => row.secuencia)).toEqual(
      rows.recordset.map((_, index) => index + 1),
    );
    for (let index = 1; index < rows.recordset.length; index += 1) {
      expect(rows.recordset[index].unidadOrigenId).toBe(rows.recordset[index - 1].unidadDestinoId);
      expect(rows.recordset[index].ubicacionOrigenId).toBe(
        rows.recordset[index - 1].ubicacionDestinoId,
      );
    }
  }, 30_000);

  it('ENTREGA crea responsabilidad y movimiento encadenados con el mismo instante', async () => {
    const bienId = await crearBien('entrega combinada');
    const inicio = past(600);
    const entrega = past(480);
    await service.regularizar(bienId, {
      unidadDestinoId: fixture.unidadId,
      ubicacionDestinoId: fixture.ubicacionAId,
      fechaEfectiva: inicio,
    });
    const result = await service.entregar(bienId, {
      modalidad: 'UNIDAD_ORGANIZACIONAL',
      unidadOrganizacionalId: fixture.unidadBId,
      ubicacionDestinoId: fixture.ubicacionBId,
      fechaEfectiva: entrega,
    });
    expect(result).toMatchObject({
      asignacionId: expect.any(Number),
      movimientoId: expect.any(Number),
    });
    expect(result.fechaEfectiva).toBe(new Date(entrega).toISOString());
    const persisted = await pool.request().input('bien', sql.Int, bienId).query(`
      SELECT asignacion_bien_id AS asignacionId, unidad_organizacional_id AS unidadId,
             persona_id AS personaId, vigente_desde AS vigenteDesde, vigente_hasta AS vigenteHasta
      FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien;
      SELECT secuencia, tipo_movimiento AS tipoMovimiento, unidad_origen_id AS unidadOrigenId,
             ubicacion_origen_id AS ubicacionOrigenId, unidad_destino_id AS unidadDestinoId,
             ubicacion_destino_id AS ubicacionDestinoId, fecha_efectiva AS fechaEfectiva
      FROM inv.movimiento_bien WHERE bien_tecnologico_id=@bien ORDER BY secuencia;
    `);
    const sets = persisted.recordsets as unknown as Array<Array<Record<string, unknown>>>;
    const asignacion = sets[0]![0] as {
      unidadId: number;
      personaId: number | null;
      vigenteDesde: Date;
      vigenteHasta: Date | null;
    };
    const movimientos = sets[1] as Array<{
      secuencia: number;
      tipoMovimiento: string;
      unidadOrigenId: number | null;
      ubicacionOrigenId: number | null;
      unidadDestinoId: number;
      ubicacionDestinoId: number;
      fechaEfectiva: Date;
    }>;
    expect(asignacion).toMatchObject({
      unidadId: fixture.unidadBId,
      personaId: null,
      vigenteHasta: null,
    });
    expect(new Date(asignacion.vigenteDesde).getTime()).toBe(new Date(entrega).getTime());
    expect(movimientos).toHaveLength(2);
    expect(movimientos[1]).toMatchObject({
      secuencia: 2,
      tipoMovimiento: 'ENTREGA',
      unidadOrigenId: fixture.unidadId,
      ubicacionOrigenId: fixture.ubicacionAId,
      unidadDestinoId: fixture.unidadBId,
      ubicacionDestinoId: fixture.ubicacionBId,
    });
    expect(new Date(movimientos[1]!.fechaEfectiva).getTime()).toBe(new Date(entrega).getTime());
  });

  it('REASIGNACION combinada cierra, abre y mueve de forma atómica', async () => {
    const bienId = await crearBien('reasignacion combinada');
    const inicio = past(600);
    const apertura = past(540);
    const efectiva = past(480);
    await service.regularizar(bienId, {
      unidadDestinoId: fixture.unidadId,
      ubicacionDestinoId: fixture.ubicacionAId,
      fechaEfectiva: inicio,
    });
    const abierta = await service.abrir(bienId, {
      modalidad: 'UNIDAD_ORGANIZACIONAL',
      unidadOrganizacionalId: fixture.unidadId,
      fecha: apertura,
    });
    const result = await service.reasignarConMovimiento(bienId, {
      version: abierta.version,
      modalidad: 'UNIDAD_ORGANIZACIONAL',
      unidadOrganizacionalId: fixture.unidadBId,
      ubicacionDestinoId: fixture.ubicacionBId,
      fechaEfectiva: efectiva,
    });
    const persisted = await pool.request().input('bien', sql.Int, bienId).query(`
      SELECT modalidad, unidad_organizacional_id AS unidadId, persona_id AS personaId,
             vigente_desde AS vigenteDesde, vigente_hasta AS vigenteHasta
      FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien ORDER BY vigente_desde;
      SELECT secuencia, tipo_movimiento AS tipoMovimiento, unidad_origen_id AS unidadOrigenId,
             ubicacion_origen_id AS ubicacionOrigenId, unidad_destino_id AS unidadDestinoId,
             ubicacion_destino_id AS ubicacionDestinoId, fecha_efectiva AS fechaEfectiva
      FROM inv.movimiento_bien WHERE bien_tecnologico_id=@bien ORDER BY secuencia;
    `);
    const sets = persisted.recordsets as unknown as Array<Array<Record<string, unknown>>>;
    const asignaciones = sets[0] as Array<{
      modalidad: string;
      unidadId: number;
      personaId: number | null;
      vigenteDesde: Date;
      vigenteHasta: Date | null;
    }>;
    const movimientos = sets[1] as Array<{
      secuencia: number;
      tipoMovimiento: string;
      unidadOrigenId: number | null;
      ubicacionOrigenId: number | null;
      unidadDestinoId: number;
      ubicacionDestinoId: number;
      fechaEfectiva: Date;
    }>;
    expect(result.fechaEfectiva).toBe(new Date(efectiva).toISOString());
    expect(asignaciones).toHaveLength(2);
    expect(new Date(asignaciones[0]!.vigenteHasta!).getTime()).toBe(new Date(efectiva).getTime());
    expect(asignaciones[1]).toMatchObject({
      modalidad: 'UNIDAD_ORGANIZACIONAL',
      unidadId: fixture.unidadBId,
      personaId: null,
      vigenteHasta: null,
    });
    expect(new Date(asignaciones[1]!.vigenteDesde).getTime()).toBe(new Date(efectiva).getTime());
    expect(movimientos[1]).toMatchObject({
      secuencia: 2,
      tipoMovimiento: 'REASIGNACION',
      unidadOrigenId: fixture.unidadId,
      ubicacionOrigenId: fixture.ubicacionAId,
      unidadDestinoId: fixture.unidadBId,
      ubicacionDestinoId: fixture.ubicacionBId,
    });
    expect(new Date(movimientos[1]!.fechaEfectiva).getTime()).toBe(new Date(efectiva).getTime());
  });

  it('revierte REASIGNACION combinada con ROWVERSION obsoleta sin efectos parciales', async () => {
    const bienId = await crearBien('reasignacion rollback');
    await service.regularizar(bienId, {
      unidadDestinoId: fixture.unidadId,
      ubicacionDestinoId: fixture.ubicacionAId,
      fechaEfectiva: past(600),
    });
    const abierta = await service.abrir(bienId, {
      modalidad: 'UNIDAD_ORGANIZACIONAL',
      unidadOrganizacionalId: fixture.unidadId,
      fecha: past(540),
    });
    await pool
      .request()
      .input('id', sql.Int, abierta.asignacionId)
      .query(
        "UPDATE inv.asignacion_bien SET observaciones=N'concurrencia C2' WHERE asignacion_bien_id=@id;",
      );
    await expect(
      service.reasignarConMovimiento(bienId, {
        version: abierta.version,
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadBId,
        ubicacionDestinoId: fixture.ubicacionBId,
        fechaEfectiva: past(480),
      }),
    ).rejects.toMatchObject({ code: 'INVENTARIO_VERSION_CONFLICTO' });
    const rows = await pool.request().input('bien', sql.Int, bienId).query(`
      SELECT COUNT(*) AS abiertas FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien AND vigente_hasta IS NULL;
      SELECT COUNT(*) AS total FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien;
      SELECT COUNT(*) AS movimientos FROM inv.movimiento_bien WHERE bien_tecnologico_id=@bien;
    `);
    const rowSets = rows.recordsets as unknown as Array<
      Array<{ abiertas?: number; total?: number; movimientos?: number }>
    >;
    expect(rowSets[0]![0]!.abiertas).toBe(1);
    expect(rowSets[1]![0]!.total).toBe(1);
    expect(rowSets[2]![0]!.movimientos).toBe(1);
  });

  it('serializa operaciones C2 y C1 sin deadlock ni historia inconsistente', async () => {
    const entregaBienId = await crearBien('entrega concurrente');
    await service.regularizar(entregaBienId, {
      unidadDestinoId: fixture.unidadId,
      ubicacionDestinoId: fixture.ubicacionAId,
      fechaEfectiva: past(720),
    });
    const deliveries = await Promise.allSettled([
      service.entregar(entregaBienId, {
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadBId,
        ubicacionDestinoId: fixture.ubicacionBId,
        fechaEfectiva: past(600),
      }),
      service.entregar(entregaBienId, {
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadBId,
        ubicacionDestinoId: fixture.ubicacionBId,
        fechaEfectiva: past(600),
      }),
    ]);
    expect(deliveries.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const deliveryRows = await pool
      .request()
      .input('bien', sql.Int, entregaBienId)
      .query(
        'SELECT COUNT(*) AS abiertas FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien AND vigente_hasta IS NULL; SELECT COUNT(*) AS movimientos FROM inv.movimiento_bien WHERE bien_tecnologico_id=@bien;',
      );
    const deliverySets = deliveryRows.recordsets as unknown as Array<
      Array<{ abiertas?: number; movimientos?: number }>
    >;
    expect(deliverySets[0]![0]!.abiertas).toBe(1);
    expect(deliverySets[1]![0]!.movimientos).toBe(2);

    const movimientoBienId = await crearBien('entrega cambio ambiente');
    await service.regularizar(movimientoBienId, {
      unidadDestinoId: fixture.unidadId,
      ubicacionDestinoId: fixture.ubicacionAId,
      fechaEfectiva: past(720),
    });
    const mixed = await Promise.allSettled([
      service.entregar(movimientoBienId, {
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadBId,
        ubicacionDestinoId: fixture.ubicacionBId,
        fechaEfectiva: past(600),
      }),
      service.cambiarAmbiente(movimientoBienId, {
        ubicacionDestinoId: fixture.ubicacionCId,
        fechaEfectiva: past(600),
      }),
    ]);
    expect(mixed.filter((result) => result.status === 'fulfilled')).toHaveLength(2);
    const movementRows = await pool
      .request()
      .input('bien', sql.Int, movimientoBienId)
      .query(
        'SELECT secuencia,unidad_origen_id AS unidadOrigenId,unidad_destino_id AS unidadDestinoId,ubicacion_origen_id AS ubicacionOrigenId,ubicacion_destino_id AS ubicacionDestinoId FROM inv.movimiento_bien WHERE bien_tecnologico_id=@bien ORDER BY secuencia;',
      );
    for (let index = 1; index < movementRows.recordset.length; index += 1) {
      expect(movementRows.recordset[index].unidadOrigenId).toBe(
        movementRows.recordset[index - 1].unidadDestinoId,
      );
      expect(movementRows.recordset[index].ubicacionOrigenId).toBe(
        movementRows.recordset[index - 1].ubicacionDestinoId,
      );
    }

    const reasignacionBienId = await crearBien('reasignacion concurrente');
    await service.regularizar(reasignacionBienId, {
      unidadDestinoId: fixture.unidadId,
      ubicacionDestinoId: fixture.ubicacionAId,
      fechaEfectiva: past(720),
    });
    const abierta = await service.abrir(reasignacionBienId, {
      modalidad: 'UNIDAD_ORGANIZACIONAL',
      unidadOrganizacionalId: fixture.unidadId,
      fecha: past(660),
    });
    const reassignmentInput = {
      version: abierta.version,
      modalidad: 'UNIDAD_ORGANIZACIONAL',
      unidadOrganizacionalId: fixture.unidadBId,
      ubicacionDestinoId: fixture.ubicacionBId,
      fechaEfectiva: past(600),
    };
    const combined = await Promise.allSettled([
      service.reasignarConMovimiento(reasignacionBienId, reassignmentInput),
      service.reasignarConMovimiento(reasignacionBienId, reassignmentInput),
    ]);
    expect(combined.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const combinedFailure = combined.find((result) => result.status === 'rejected');
    expect(combinedFailure).toMatchObject({ reason: { code: 'INVENTARIO_VERSION_CONFLICTO' } });

    const formalBienId = await crearBien('formal concurrente');
    await service.regularizar(formalBienId, {
      unidadDestinoId: fixture.unidadId,
      ubicacionDestinoId: fixture.ubicacionAId,
      fechaEfectiva: past(720),
    });
    const formalAbierta = await service.abrir(formalBienId, {
      modalidad: 'UNIDAD_ORGANIZACIONAL',
      unidadOrganizacionalId: fixture.unidadId,
      fecha: past(660),
    });
    const formalRace = await Promise.allSettled([
      service.reasignarConMovimiento(formalBienId, {
        version: formalAbierta.version,
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadBId,
        ubicacionDestinoId: fixture.ubicacionBId,
        fechaEfectiva: past(600),
      }),
      service.reasignar(formalBienId, formalAbierta.asignacionId, {
        version: formalAbierta.version,
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: fixture.unidadBId,
        fecha: past(600),
      }),
    ]);
    expect(formalRace.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(formalRace.filter((result) => result.status === 'rejected')).toHaveLength(1);
    const formalRows = await pool
      .request()
      .input('bien', sql.Int, formalBienId)
      .query(
        'SELECT COUNT(*) AS abiertas FROM inv.asignacion_bien WHERE bien_tecnologico_id=@bien AND vigente_hasta IS NULL;',
      );
    expect(formalRows.recordset[0]!.abiertas).toBe(1);
  }, 30_000);
});
