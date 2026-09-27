import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApplication } from '../src/bootstrap';
import { SolicitudService } from '../src/modules/soporte/application/solicitud.service';
import { IncidenciaService } from '../src/modules/soporte/application/incidencia.service';
import { PoliticaPrioridadService } from '../src/modules/prioridad/application/politica-prioridad.service';

const integration =
  process.env.SUPPORT_PRIORITY_INCIDENCE_INTEGRATION === 'true' ? describe : describe.skip;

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

integration('Registro atomico de Solicitud con primera Incidencia', () => {
  const tag = `P4E_${randomBytes(6).toString('hex').toUpperCase()}`;
  let app: INestApplication;
  let pool: sql.ConnectionPool;
  let solicitudes: SolicitudService;
  let incidencias: IncidenciaService;
  let politicas: PoliticaPrioridadService;
  let unidadId: number;
  let unidadDestinoId: number;
  let unidadAlternaId: number;
  let clasificacionActivaId: number;
  let clasificacionInactivaId: number;

  async function limpiarTrabajo() {
    await pool.request().input('tag', sql.VarChar(100), `${tag}%`).query(`
      DELETE d FROM sop.determinacion_prioridad_incidencia d INNER JOIN sop.incidencia i ON i.incidencia_id=d.incidencia_id WHERE i.codigo LIKE @tag;
      DELETE e FROM sop.cambio_estado_incidencia e INNER JOIN sop.incidencia i ON i.incidencia_id=e.incidencia_id WHERE i.codigo LIKE @tag;
      DELETE FROM sop.incidencia WHERE codigo LIKE @tag;
      DELETE r FROM cfg.regla_politica_prioridad r INNER JOIN cfg.politica_prioridad_incidencia p ON p.politica_prioridad_incidencia_id=r.politica_prioridad_incidencia_id WHERE p.codigo_version LIKE @tag;
      DELETE FROM cfg.politica_prioridad_incidencia WHERE codigo_version LIKE @tag;
      DELETE FROM sop.solicitud_soporte WHERE asunto LIKE @tag;
    `);
  }

  async function prepararPolitica(suffix: string) {
    await pool.request().input('codigo', sql.VarChar(50), `${tag}_${suffix}`).query(`
      DECLARE @desde DATETIME2(0)=DATEADD(SECOND,-10,CONVERT(DATETIME2(0),SYSUTCDATETIME()));
      INSERT cfg.politica_prioridad_incidencia(codigo_version,nombre,estado,vigente_desde,vigente_hasta)
      VALUES(@codigo,N'Politica de prueba','ACTIVA',@desde,NULL);
      DECLARE @politica INT=SCOPE_IDENTITY();
      INSERT cfg.regla_politica_prioridad(politica_prioridad_incidencia_id,criticidad,impacto,severidad,prioridad_resultante)
      SELECT @politica,c.criticidad,i.impacto,s.severidad,
        CASE WHEN c.criticidad='ALTA' AND i.impacto='MEDIO' AND s.severidad='ALTA' THEN 'CRITICA' ELSE 'BAJA' END
      FROM (VALUES ('NORMAL'),('ALTA'),('CRITICA')) c(criticidad)
      CROSS JOIN (VALUES ('BAJO'),('MEDIO'),('ALTO')) i(impacto)
      CROSS JOIN (VALUES ('BAJA'),('MEDIA'),('ALTA')) s(severidad);
    `);
  }

  async function prepararPoliticaBorrador(suffix: string) {
    const rows = await pool.request().input('codigo', sql.VarChar(50), `${tag}_${suffix}`).query(`
      INSERT cfg.politica_prioridad_incidencia(codigo_version,nombre,estado,vigente_desde,vigente_hasta)
      OUTPUT inserted.politica_prioridad_incidencia_id AS politicaId,inserted.row_version AS rowVersion
      VALUES(@codigo,N'Politica borrador de prueba','BORRADOR',NULL,NULL);
    `);
    const politica = rows.recordset[0] as { politicaId: number; rowVersion: Buffer };
    await pool.request().input('politica', sql.Int, politica.politicaId).query(`
      INSERT cfg.regla_politica_prioridad(politica_prioridad_incidencia_id,criticidad,impacto,severidad,prioridad_resultante)
      SELECT @politica,c.criticidad,i.impacto,s.severidad,'MEDIA'
      FROM (VALUES ('NORMAL'),('ALTA'),('CRITICA')) c(criticidad)
      CROSS JOIN (VALUES ('BAJO'),('MEDIO'),('ALTO')) i(impacto)
      CROSS JOIN (VALUES ('BAJA'),('MEDIA'),('ALTA')) s(severidad);
    `);
    return politica;
  }

  function input(
    suffix: string,
    clasificacionIncidenciaId = clasificacionActivaId,
    codigo?: string,
  ) {
    return {
      referenciasExternas: `Mesa ${suffix}`,
      asunto: `${tag}_${suffix}`,
      descripcion: 'Solicitud de prueba',
      unidadSolicitanteId: unidadId,
      remitenteSnapshot: 'Remitente de prueba',
      primeraIncidencia: {
        codigoAsignado: codigo ?? `${tag}_INC_${suffix}`,
        clasificacionIncidenciaId,
        problema: 'Equipo sin servicio',
        impacto: 'MEDIO' as const,
        severidad: 'ALTA' as const,
      },
    };
  }

  beforeAll(async () => {
    pool = await new sql.ConnectionPool(config()).connect();
    const fixture = await pool.request().input('tag', sql.NVarChar(200), tag).query(`
      INSERT org.unidad_organizacional(unidad_padre_id,nombre_oficial,tipo_unidad,criticidad_configurada,estado,observaciones)
      VALUES(NULL,@tag+N'_ORIGEN',N'TIPO','ALTA','ACTIVA',NULL),
            (NULL,@tag+N'_DESTINO',N'TIPO','CRITICA','ACTIVA',NULL),
            (NULL,@tag+N'_ALTERNA',N'TIPO','NORMAL','ACTIVA',NULL);
      DECLARE @unidad INT=(SELECT unidad_organizacional_id FROM org.unidad_organizacional WHERE nombre_oficial=@tag+N'_ORIGEN');
      DECLARE @unidadDestino INT=(SELECT unidad_organizacional_id FROM org.unidad_organizacional WHERE nombre_oficial=@tag+N'_DESTINO');
      DECLARE @unidadAlterna INT=(SELECT unidad_organizacional_id FROM org.unidad_organizacional WHERE nombre_oficial=@tag+N'_ALTERNA');
      INSERT sop.clasificacion_incidencia(codigo,nombre,estado)
      VALUES(@tag+'A',@tag+N' activa','ACTIVO'),(@tag+'I',@tag+N' inactiva','INACTIVO');
      SELECT @unidad AS unidadId,@unidadDestino AS unidadDestinoId,@unidadAlterna AS unidadAlternaId,
        (SELECT clasificacion_incidencia_id FROM sop.clasificacion_incidencia WHERE codigo=@tag+'A') AS activaId,
        (SELECT clasificacion_incidencia_id FROM sop.clasificacion_incidencia WHERE codigo=@tag+'I') AS inactivaId;
    `);
    const row = fixture.recordset[0] as {
      unidadId: number;
      unidadDestinoId: number;
      unidadAlternaId: number;
      activaId: number;
      inactivaId: number;
    };
    ({
      unidadId,
      unidadDestinoId,
      unidadAlternaId,
      activaId: clasificacionActivaId,
      inactivaId: clasificacionInactivaId,
    } = row);
    app = await createApplication();
    await app.init();
    solicitudes = app.get(SolicitudService);
    incidencias = app.get(IncidenciaService);
    politicas = app.get(PoliticaPrioridadService);
  }, 60_000);

  afterAll(async () => {
    if (app) await app.close();
    if (pool) {
      await limpiarTrabajo();
      await pool.request().input('tag', sql.VarChar(100), tag).query(`
        DELETE FROM sop.clasificacion_incidencia WHERE codigo IN (@tag+'A',@tag+'I');
        DELETE FROM org.unidad_organizacional WHERE nombre_oficial IN (@tag+N'_ORIGEN',@tag+N'_DESTINO',@tag+N'_ALTERNA');
      `);
      await pool.close();
    }
  }, 60_000);

  it('confirma Solicitud, primera Incidencia, REGISTRADA y CALCULADA atomicas', async () => {
    await limpiarTrabajo();
    await prepararPolitica('OK');
    const created = await solicitudes.registrarSolicitud(input('OK'));
    const rows = await pool
      .request()
      .input('solicitud', sql.Int, created.solicitudId)
      .input('incidencia', sql.Int, created.incidenciaId).query(`
        SELECT COUNT(*) AS solicitudes FROM sop.solicitud_soporte WHERE solicitud_soporte_id=@solicitud;
        SELECT solicitud_soporte_id AS solicitudId FROM sop.incidencia WHERE incidencia_id=@incidencia;
        SELECT secuencia,estado_anterior AS anterior,estado_nuevo AS nuevo FROM sop.cambio_estado_incidencia WHERE incidencia_id=@incidencia;
        SELECT secuencia,tipo,criticidad_snapshot AS criticidad,impacto_snapshot AS impacto,severidad_snapshot AS severidad,prioridad_snapshot AS prioridad FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@incidencia;
      `);
    const sets = rows.recordsets as unknown as Array<Array<Record<string, unknown>>>;
    expect(sets[0]![0]!.solicitudes).toBe(1);
    expect(sets[1]).toEqual([{ solicitudId: created.solicitudId }]);
    expect(sets[2]).toEqual([{ secuencia: 1, anterior: null, nuevo: 'REGISTRADA' }]);
    expect(sets[3]).toEqual([
      {
        secuencia: 1,
        tipo: 'CALCULADA',
        criticidad: 'ALTA',
        impacto: 'MEDIO',
        severidad: 'ALTA',
        prioridad: 'CRITICA',
      },
    ]);
  }, 60_000);

  it('revierte Solicitud completa cuando la Clasificacion esta INACTIVA', async () => {
    await limpiarTrabajo();
    const request = input('INACTIVA', clasificacionInactivaId);
    await expect(solicitudes.registrarSolicitud(request)).rejects.toMatchObject({
      code: 'SOPORTE_CLASIFICACION_INACTIVA',
    });
    await expectRowsVacias(request.asunto, request.primeraIncidencia.codigoAsignado);
  }, 60_000);

  it('revierte Solicitud completa cuando no existe Politica ACTIVA', async () => {
    await limpiarTrabajo();
    const request = input('SIN_POLITICA');
    await expect(solicitudes.registrarSolicitud(request)).rejects.toMatchObject({
      code: 'PRIORIDAD_POLITICA_ACTIVA_REQUERIDA',
    });
    await expectRowsVacias(request.asunto, request.primeraIncidencia.codigoAsignado);
  }, 60_000);

  it('revierte la segunda Solicitud cuando el codigo de Incidencia esta duplicado', async () => {
    await limpiarTrabajo();
    await prepararPolitica('DUPLICADO');
    const codigo = `${tag}_INC_DUPLICADO`;
    const first = input('DUPLICADO_A', clasificacionActivaId, codigo);
    const second = input('DUPLICADO_B', clasificacionActivaId, codigo);
    await expect(solicitudes.registrarSolicitud(first)).resolves.toBeDefined();
    await expect(solicitudes.registrarSolicitud(second)).rejects.toMatchObject({
      code: 'SOPORTE_INCIDENCIA_CODIGO_DUPLICADO',
    });
    const rows = await pool
      .request()
      .input('first', sql.NVarChar(300), first.asunto)
      .input('second', sql.NVarChar(300), second.asunto)
      .input('code', sql.VarChar(100), codigo).query(`
        SELECT COUNT(*) AS primera FROM sop.solicitud_soporte WHERE asunto=@first;
        SELECT COUNT(*) AS segunda FROM sop.solicitud_soporte WHERE asunto=@second;
        SELECT COUNT(*) AS incidencias FROM sop.incidencia WHERE codigo=@code;
        SELECT COUNT(*) AS estados FROM sop.cambio_estado_incidencia e INNER JOIN sop.incidencia i ON i.incidencia_id=e.incidencia_id WHERE i.codigo=@code;
        SELECT COUNT(*) AS prioridades FROM sop.determinacion_prioridad_incidencia d INNER JOIN sop.incidencia i ON i.incidencia_id=d.incidencia_id WHERE i.codigo=@code;
      `);
    const sets = rows.recordsets as unknown as Array<Array<Record<string, number>>>;
    expect(sets[0]![0]!.primera).toBe(1);
    expect(sets[1]![0]!.segunda).toBe(0);
    expect(sets[2]![0]!.incidencias).toBe(1);
    expect(sets[3]![0]!.estados).toBe(1);
    expect(sets[4]![0]!.prioridades).toBe(1);
  }, 60_000);

  it('recalcula todas las Incidencias no terminales con la nueva Unidad y conserva las terminales', async () => {
    await limpiarTrabajo();
    await prepararPolitica('UNIDAD');
    const created = await solicitudes.registrarSolicitud(input('UNIDAD'));
    const abierta = await incidencias.crearIncidenciaConCodigoAsignado({
      solicitudSoporteId: created.solicitudId,
      codigoAsignado: `${tag}_INC_UNIDAD_ABIERTA`,
      clasificacionIncidenciaId: clasificacionActivaId,
      problema: 'Segunda incidencia',
      impacto: 'BAJO',
      severidad: 'BAJA',
    });
    const terminal = await incidencias.crearIncidenciaConCodigoAsignado({
      solicitudSoporteId: created.solicitudId,
      codigoAsignado: `${tag}_INC_UNIDAD_CERRADA`,
      clasificacionIncidenciaId: clasificacionActivaId,
      problema: 'Incidencia terminal',
      impacto: 'ALTO',
      severidad: 'ALTA',
    });
    await incidencias.cambiarEstado(terminal.incidenciaId, 'EN_ATENCION', null, null, 1);
    await incidencias.cambiarEstado(terminal.incidenciaId, 'RESUELTA', null, null, 2);
    await incidencias.cambiarEstado(terminal.incidenciaId, 'CERRADA', null, null, 3);
    const anulada = await incidencias.crearIncidenciaConCodigoAsignado({
      solicitudSoporteId: created.solicitudId,
      codigoAsignado: `${tag}_INC_UNIDAD_ANULADA`,
      clasificacionIncidenciaId: clasificacionActivaId,
      problema: 'Incidencia anulada',
      impacto: 'BAJO',
      severidad: 'MEDIA',
    });
    await incidencias.cambiarEstado(anulada.incidenciaId, 'EN_ATENCION', null, null, 1);
    await incidencias.cambiarEstado(anulada.incidenciaId, 'ANULADA', 'Prueba de terminal', null, 2);
    const before = await solicitudVersion(created.solicitudId);

    const changed = await solicitudes.actualizarUnidad(created.solicitudId, {
      unidadSolicitanteId: unidadDestinoId,
      version: before.toString('base64url'),
    });
    expect(changed.version).not.toBe(before.toString('base64url'));

    const rows = await pool.request().input('solicitud', sql.Int, created.solicitudId).query(`
      SELECT unidad_solicitante_id AS unidadId,row_version AS rowVersion FROM sop.solicitud_soporte WHERE solicitud_soporte_id=@solicitud;
      SELECT i.incidencia_id AS incidenciaId,COUNT(d.determinacion_prioridad_incidencia_id) AS determinaciones,MAX(d.criticidad_snapshot) AS criticidad
      FROM sop.incidencia i LEFT JOIN sop.determinacion_prioridad_incidencia d ON d.incidencia_id=i.incidencia_id
      WHERE i.solicitud_soporte_id=@solicitud GROUP BY i.incidencia_id ORDER BY i.incidencia_id;
    `);
    const sets = rows.recordsets as unknown as Array<
      Array<Record<string, number | string | Buffer>>
    >;
    expect(sets[0]![0]!.unidadId).toBe(unidadDestinoId);
    expect(Buffer.from(sets[0]![0]!.rowVersion as Buffer).equals(before)).toBe(false);
    expect(sets[1]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          incidenciaId: created.incidenciaId,
          determinaciones: 2,
          criticidad: 'CRITICA',
        }),
        expect.objectContaining({
          incidenciaId: abierta.incidenciaId,
          determinaciones: 2,
          criticidad: 'CRITICA',
        }),
        expect.objectContaining({
          incidenciaId: terminal.incidenciaId,
          determinaciones: 1,
          criticidad: 'ALTA',
        }),
        expect.objectContaining({
          incidenciaId: anulada.incidenciaId,
          determinaciones: 1,
          criticidad: 'ALTA',
        }),
      ]),
    );
  }, 60_000);

  it('acepta misma Unidad como no-op, pero rechaza la misma Unidad con ROWVERSION obsoleto', async () => {
    await limpiarTrabajo();
    await prepararPolitica('NOOP');
    const created = await solicitudes.registrarSolicitud(input('NOOP'));
    const before = await solicitudVersion(created.solicitudId);
    const noOp = await solicitudes.actualizarUnidad(created.solicitudId, {
      unidadSolicitanteId: unidadId,
      version: before.toString('base64url'),
    });
    expect(noOp.version).toBe(before.toString('base64url'));
    expect(await solicitudVersion(created.solicitudId)).toEqual(before);
    expect(await determinaciones(created.incidenciaId)).toBe(1);
    await expect(
      solicitudes.actualizarUnidad(created.solicitudId, {
        unidadSolicitanteId: unidadId,
        version: Buffer.alloc(8, 9).toString('base64url'),
      }),
    ).rejects.toMatchObject({ code: 'SOPORTE_SOLICITUD_VERSION_CONFLICTO', status: 409 });
  }, 60_000);

  it('rechaza ROWVERSION obsoleto antes de cambiar Unidad o recalcular', async () => {
    await limpiarTrabajo();
    await prepararPolitica('STALE');
    const created = await solicitudes.registrarSolicitud(input('STALE'));
    const before = await solicitudVersion(created.solicitudId);
    await expect(
      solicitudes.actualizarUnidad(created.solicitudId, {
        unidadSolicitanteId: unidadDestinoId,
        version: Buffer.alloc(8, 9).toString('base64url'),
      }),
    ).rejects.toMatchObject({ code: 'SOPORTE_SOLICITUD_VERSION_CONFLICTO', status: 409 });
    expect((await solicitudUnidad(created.solicitudId)).unidadId).toBe(unidadId);
    expect(await solicitudVersion(created.solicitudId)).toEqual(before);
    expect(await determinaciones(created.incidenciaId)).toBe(1);
  }, 60_000);

  it('serializa dos cambios concurrentes de Unidad con el mismo ROWVERSION', async () => {
    await limpiarTrabajo();
    await prepararPolitica('CONCURRENCIA');
    const created = await solicitudes.registrarSolicitud(input('CONCURRENCIA'));
    const versionInicial = await solicitudVersion(created.solicitudId);
    const resultados = await Promise.allSettled([
      solicitudes.actualizarUnidad(created.solicitudId, {
        unidadSolicitanteId: unidadDestinoId,
        version: versionInicial.toString('base64url'),
      }),
      solicitudes.actualizarUnidad(created.solicitudId, {
        unidadSolicitanteId: unidadAlternaId,
        version: versionInicial.toString('base64url'),
      }),
    ]);
    expect(resultados.filter((resultado) => resultado.status === 'fulfilled')).toHaveLength(1);
    expect(resultados.filter((resultado) => resultado.status === 'rejected')).toHaveLength(1);
    const rejected = resultados.find(
      (resultado): resultado is PromiseRejectedResult => resultado.status === 'rejected',
    );
    expect(rejected?.reason).toMatchObject({ code: 'SOPORTE_SOLICITUD_VERSION_CONFLICTO' });
    expect([unidadDestinoId, unidadAlternaId]).toContain(
      (await solicitudUnidad(created.solicitudId)).unidadId,
    );
    expect(await determinaciones(created.incidenciaId)).toBe(2);
  }, 60_000);

  it('usa una sola Politica coherente si el recálculo concurre con una activacion', async () => {
    await limpiarTrabajo();
    await prepararPolitica('POLITICA_A');
    const politicaB = await prepararPoliticaBorrador('POLITICA_B');
    const created = await solicitudes.registrarSolicitud(input('POLITICA'));
    const second = await incidencias.crearIncidenciaConCodigoAsignado({
      solicitudSoporteId: created.solicitudId,
      codigoAsignado: `${tag}_INC_POLITICA_SEGUNDA`,
      clasificacionIncidenciaId: clasificacionActivaId,
      problema: 'Segunda incidencia de politica',
      impacto: 'ALTO',
      severidad: 'ALTA',
    });
    const version = await solicitudVersion(created.solicitudId);
    const resultados = await Promise.allSettled([
      solicitudes.actualizarUnidad(created.solicitudId, {
        unidadSolicitanteId: unidadDestinoId,
        version: version.toString('base64url'),
      }),
      politicas.activar(
        politicaB.politicaId,
        Buffer.from(politicaB.rowVersion).toString('base64url'),
      ),
    ]);
    expect(resultados).toEqual([
      expect.objectContaining({ status: 'fulfilled' }),
      expect.objectContaining({ status: 'fulfilled' }),
    ]);
    const rows = await pool
      .request()
      .input('one', sql.Int, created.incidenciaId)
      .input('two', sql.Int, second.incidenciaId).query(`
        SELECT DISTINCT r.politica_prioridad_incidencia_id AS politicaId
        FROM sop.determinacion_prioridad_incidencia d
        INNER JOIN cfg.regla_politica_prioridad r ON r.regla_politica_prioridad_id=d.regla_politica_prioridad_id
        WHERE d.incidencia_id IN (@one,@two) AND d.secuencia=2;
      `);
    const politicasUsadas = rows.recordset.map((row) => (row as { politicaId: number }).politicaId);
    expect(politicasUsadas).toHaveLength(1);
  }, 60_000);

  it('rechaza Solicitud anomala sin Incidencias sin cambiar su Unidad', async () => {
    await limpiarTrabajo();
    const inserted = await pool
      .request()
      .input('asunto', sql.NVarChar(300), `${tag}_SIN_INCIDENCIAS`)
      .input('unidad', sql.Int, unidadId).query(`
        INSERT sop.solicitud_soporte(asunto,descripcion,unidad_solicitante_id)
        OUTPUT inserted.solicitud_soporte_id AS solicitudId,inserted.row_version AS rowVersion
        VALUES(@asunto,N'Solicitud anomala de prueba',@unidad);
      `);
    const row = inserted.recordset[0] as { solicitudId: number; rowVersion: Buffer };
    await expect(
      solicitudes.actualizarUnidad(row.solicitudId, {
        unidadSolicitanteId: unidadDestinoId,
        version: Buffer.from(row.rowVersion).toString('base64url'),
      }),
    ).rejects.toMatchObject({ code: 'SOPORTE_SOLICITUD_SIN_INCIDENCIAS', status: 409 });
    expect((await solicitudUnidad(row.solicitudId)).unidadId).toBe(unidadId);
    expect(await solicitudVersion(row.solicitudId)).toEqual(Buffer.from(row.rowVersion));
  }, 60_000);

  it('revierte la Unidad cuando no existe Politica ACTIVA', async () => {
    await limpiarTrabajo();
    await prepararPolitica('SIN_POLITICA_UNIDAD');
    const created = await solicitudes.registrarSolicitud(input('SIN_POLITICA_UNIDAD'));
    await pool.request().input('codigo', sql.VarChar(50), `${tag}_SIN_POLITICA_UNIDAD`).query(`
      UPDATE cfg.politica_prioridad_incidencia
      SET estado='INACTIVA',vigente_hasta=CONVERT(DATETIME2(0),SYSUTCDATETIME())
      WHERE codigo_version=@codigo;
    `);
    const before = await solicitudVersion(created.solicitudId);
    await expect(
      solicitudes.actualizarUnidad(created.solicitudId, {
        unidadSolicitanteId: unidadDestinoId,
        version: before.toString('base64url'),
      }),
    ).rejects.toMatchObject({ code: 'PRIORIDAD_POLITICA_ACTIVA_REQUERIDA', status: 422 });
    expect((await solicitudUnidad(created.solicitudId)).unidadId).toBe(unidadId);
    expect(await solicitudVersion(created.solicitudId)).toEqual(before);
    expect(await determinaciones(created.incidenciaId)).toBe(1);
  }, 60_000);

  it('permite cambiar Unidad si todas las Incidencias estan terminales sin crear CALCULADA', async () => {
    await limpiarTrabajo();
    await prepararPolitica('TERMINAL');
    const created = await solicitudes.registrarSolicitud(input('TERMINAL'));
    await incidencias.cambiarEstado(created.incidenciaId, 'EN_ATENCION', null, null, 1);
    await incidencias.cambiarEstado(created.incidenciaId, 'RESUELTA', null, null, 2);
    await incidencias.cambiarEstado(created.incidenciaId, 'CERRADA', null, null, 3);
    const before = await solicitudVersion(created.solicitudId);
    await solicitudes.actualizarUnidad(created.solicitudId, {
      unidadSolicitanteId: unidadDestinoId,
      version: before.toString('base64url'),
    });
    expect(await determinaciones(created.incidenciaId)).toBe(1);
    expect((await solicitudUnidad(created.solicitudId)).unidadId).toBe(unidadDestinoId);
    expect(
      Buffer.from((await solicitudUnidad(created.solicitudId)).rowVersion).equals(before),
    ).toBe(false);
  }, 60_000);

  it('revierte el cambio de Unidad y todas las CALCULADAS si falta una Regla', async () => {
    await limpiarTrabajo();
    await prepararPolitica('ROLLBACK');
    const created = await solicitudes.registrarSolicitud(input('ROLLBACK'));
    const second = await incidencias.crearIncidenciaConCodigoAsignado({
      solicitudSoporteId: created.solicitudId,
      codigoAsignado: `${tag}_INC_ROLLBACK_SEGUNDA`,
      clasificacionIncidenciaId: clasificacionActivaId,
      problema: 'Sin regla destino',
      impacto: 'ALTO',
      severidad: 'ALTA',
    });
    await pool.request().input('tag', sql.VarChar(100), `${tag}_ROLLBACK`).query(`
      DELETE r FROM cfg.regla_politica_prioridad r
      INNER JOIN cfg.politica_prioridad_incidencia p ON p.politica_prioridad_incidencia_id=r.politica_prioridad_incidencia_id
      WHERE p.codigo_version=@tag AND r.criticidad='CRITICA' AND r.impacto='ALTO' AND r.severidad='ALTA';
    `);
    const before = await solicitudVersion(created.solicitudId);
    await expect(
      solicitudes.actualizarUnidad(created.solicitudId, {
        unidadSolicitanteId: unidadDestinoId,
        version: before.toString('base64url'),
      }),
    ).rejects.toMatchObject({ code: 'PRIORIDAD_REGLA_ACTIVA_REQUERIDA', status: 422 });
    expect((await solicitudUnidad(created.solicitudId)).unidadId).toBe(unidadId);
    expect(await solicitudVersion(created.solicitudId)).toEqual(before);
    expect(await determinaciones(created.incidenciaId)).toBe(1);
    expect(await determinaciones(second.incidenciaId)).toBe(1);
  }, 60_000);

  async function solicitudVersion(solicitudId: number) {
    const rows = await pool
      .request()
      .input('solicitud', sql.Int, solicitudId)
      .query(
        `SELECT row_version AS rowVersion FROM sop.solicitud_soporte WHERE solicitud_soporte_id=@solicitud;`,
      );
    return Buffer.from((rows.recordset[0] as { rowVersion: Buffer }).rowVersion);
  }

  async function solicitudUnidad(solicitudId: number) {
    const rows = await pool
      .request()
      .input('solicitud', sql.Int, solicitudId)
      .query(
        `SELECT unidad_solicitante_id AS unidadId,row_version AS rowVersion FROM sop.solicitud_soporte WHERE solicitud_soporte_id=@solicitud;`,
      );
    return rows.recordset[0] as { unidadId: number; rowVersion: Buffer };
  }

  async function determinaciones(incidenciaId: number) {
    const rows = await pool
      .request()
      .input('incidencia', sql.Int, incidenciaId)
      .query(
        `SELECT COUNT(*) AS total FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@incidencia;`,
      );
    return Number((rows.recordset[0] as { total: number }).total);
  }

  async function expectRowsVacias(asunto: string, codigo: string) {
    const rows = await pool
      .request()
      .input('asunto', sql.NVarChar(300), asunto)
      .input('code', sql.VarChar(100), codigo).query(`
        SELECT COUNT(*) AS solicitudes FROM sop.solicitud_soporte WHERE asunto=@asunto;
        SELECT COUNT(*) AS incidencias FROM sop.incidencia WHERE codigo=@code;
        SELECT COUNT(*) AS estados FROM sop.cambio_estado_incidencia e INNER JOIN sop.incidencia i ON i.incidencia_id=e.incidencia_id WHERE i.codigo=@code;
        SELECT COUNT(*) AS prioridades FROM sop.determinacion_prioridad_incidencia d INNER JOIN sop.incidencia i ON i.incidencia_id=d.incidencia_id WHERE i.codigo=@code;
      `);
    const sets = rows.recordsets as unknown as Array<Array<Record<string, number>>>;
    expect(sets[0]![0]!.solicitudes).toBe(0);
    expect(sets[1]![0]!.incidencias).toBe(0);
    expect(sets[2]![0]!.estados).toBe(0);
    expect(sets[3]![0]!.prioridades).toBe(0);
  }
});
