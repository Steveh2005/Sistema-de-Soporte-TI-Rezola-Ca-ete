import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApplication } from '../src/bootstrap';
import { SolicitudService } from '../src/modules/soporte/application/solicitud.service';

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
  let unidadId: number;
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
      VALUES(NULL,@tag,N'TIPO','ALTA','ACTIVA',NULL);
      DECLARE @unidad INT=SCOPE_IDENTITY();
      INSERT sop.clasificacion_incidencia(codigo,nombre,estado)
      VALUES(@tag+'A',@tag+N' activa','ACTIVO'),(@tag+'I',@tag+N' inactiva','INACTIVO');
      SELECT @unidad AS unidadId,
        (SELECT clasificacion_incidencia_id FROM sop.clasificacion_incidencia WHERE codigo=@tag+'A') AS activaId,
        (SELECT clasificacion_incidencia_id FROM sop.clasificacion_incidencia WHERE codigo=@tag+'I') AS inactivaId;
    `);
    const row = fixture.recordset[0] as { unidadId: number; activaId: number; inactivaId: number };
    ({ unidadId, activaId: clasificacionActivaId, inactivaId: clasificacionInactivaId } = row);
    app = await createApplication();
    await app.init();
    solicitudes = app.get(SolicitudService);
  }, 60_000);

  afterAll(async () => {
    if (app) await app.close();
    if (pool) {
      await limpiarTrabajo();
      await pool.request().input('tag', sql.VarChar(100), tag).query(`
        DELETE FROM sop.clasificacion_incidencia WHERE codigo IN (@tag+'A',@tag+'I');
        DELETE FROM org.unidad_organizacional WHERE nombre_oficial=@tag;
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
