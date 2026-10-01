import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApplication } from '../src/bootstrap';
import { IncidenciaService } from '../src/modules/soporte/application/incidencia.service';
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

integration('Read models de Solicitud e Incidencia con SQL Server', () => {
  const tag = `P4G2_${randomBytes(6).toString('hex').toUpperCase()}`;
  let app: INestApplication;
  let pool: sql.ConnectionPool;
  let solicitudes: SolicitudService;
  let incidencias: IncidenciaService;
  let solicitudAId: number;
  let solicitudBId: number;
  let incidenciaAId: number;
  let incidenciaBId: number;
  let incidenciaCId: number;
  let unidadAId: number;
  let unidadBId: number;
  let clasificacionId: number;
  let bienId: number;

  beforeAll(async () => {
    pool = await new sql.ConnectionPool(config()).connect();
    const fixture = await pool.request().input('tag', sql.NVarChar(200), tag).query(`
      INSERT org.unidad_organizacional(unidad_padre_id,nombre_oficial,tipo_unidad,criticidad_configurada,estado,observaciones)
      VALUES(NULL,@tag+N' unidad A',NULL,NULL,'ACTIVA',NULL); DECLARE @unidadA INT=SCOPE_IDENTITY();
      INSERT org.unidad_organizacional(unidad_padre_id,nombre_oficial,tipo_unidad,criticidad_configurada,estado,observaciones)
      VALUES(NULL,@tag+N' unidad B',NULL,NULL,'ACTIVA',NULL); DECLARE @unidadB INT=SCOPE_IDENTITY();
      INSERT inv.tipo_elemento_tecnologico(codigo,nombre,descripcion,estado)
      VALUES(@tag,@tag+N' tipo',NULL,'ACTIVO'); DECLARE @tipo INT=SCOPE_IDENTITY();
      INSERT inv.bien_tecnologico(tipo_elemento_tecnologico_id,descripcion_institucional,condicion,estado_tecnico,estado_patrimonial)
      VALUES(@tipo,@tag+N' bien','OPERATIVO','BUENO','ACTIVO'); DECLARE @bien INT=SCOPE_IDENTITY();
      INSERT sop.clasificacion_incidencia(codigo,nombre,descripcion,estado)
      VALUES(@tag,@tag+N' clasificación',NULL,'ACTIVO'); DECLARE @clasificacion INT=SCOPE_IDENTITY();
      INSERT cfg.politica_prioridad_incidencia(codigo_version,nombre,estado,vigente_desde,vigente_hasta)
      VALUES(@tag,@tag+N' política','BORRADOR',NULL,NULL); DECLARE @politica INT=SCOPE_IDENTITY();
      INSERT cfg.regla_politica_prioridad(politica_prioridad_incidencia_id,criticidad,impacto,severidad,prioridad_resultante)
      VALUES(@politica,'NORMAL','MEDIO','ALTA','ALTA'); DECLARE @regla INT=SCOPE_IDENTITY();
      INSERT sop.solicitud_soporte(referencias_externas,fecha_recepcion,asunto,descripcion,unidad_solicitante_id,persona_solicitante_id,remitente_snapshot,observaciones)
      VALUES(N'EXT-A','2026-01-02T10:00:00',@tag+N' asunto A',@tag+N' descripcion A',@unidadA,NULL,N'Remitente A',N'Obs A'); DECLARE @solicitudA INT=SCOPE_IDENTITY();
      INSERT sop.solicitud_soporte(referencias_externas,fecha_recepcion,asunto,descripcion,unidad_solicitante_id,persona_solicitante_id,remitente_snapshot,observaciones)
      VALUES(N'EXT-B','2026-02-02T10:00:00',@tag+N' asunto B',@tag+N' descripcion B',@unidadB,NULL,N'Remitente B',N'Obs B'); DECLARE @solicitudB INT=SCOPE_IDENTITY();
      INSERT sop.incidencia(codigo,solicitud_soporte_id,clasificacion_incidencia_id,bien_tecnologico_id,referencia_original_bien,problema,impacto,severidad,observaciones)
      VALUES(@tag+'-A',@solicitudA,@clasificacion,@bien,N'referencia texto-ref',N'problema texto-ref','MEDIO','ALTA',N'obs A'); DECLARE @incidenciaA INT=SCOPE_IDENTITY();
      INSERT sop.incidencia(codigo,solicitud_soporte_id,clasificacion_incidencia_id,bien_tecnologico_id,referencia_original_bien,problema,impacto,severidad,observaciones)
      VALUES(@tag+'-B',@solicitudA,@clasificacion,NULL,N'referencia B',N'problema B','BAJO','BAJA',NULL); DECLARE @incidenciaB INT=SCOPE_IDENTITY();
      INSERT sop.incidencia(codigo,solicitud_soporte_id,clasificacion_incidencia_id,bien_tecnologico_id,referencia_original_bien,problema,impacto,severidad,observaciones)
      VALUES(@tag+'-C',@solicitudB,@clasificacion,NULL,NULL,N'problema C','ALTO','ALTA',NULL); DECLARE @incidenciaC INT=SCOPE_IDENTITY();
      INSERT sop.cambio_estado_incidencia(incidencia_id,secuencia,estado_anterior,estado_nuevo,motivo,observaciones)
      VALUES(@incidenciaA,1,NULL,'REGISTRADA',NULL,NULL),(@incidenciaA,2,'REGISTRADA','EN_ATENCION',NULL,N'atendiendo'),
        (@incidenciaB,1,NULL,'REGISTRADA',NULL,NULL),(@incidenciaC,1,NULL,'REGISTRADA',NULL,NULL),
        (@incidenciaC,2,'REGISTRADA','ANULADA',N'motivo',NULL);
      INSERT sop.determinacion_prioridad_incidencia(incidencia_id,secuencia,tipo,criticidad_snapshot,impacto_snapshot,severidad_snapshot,prioridad_snapshot,regla_politica_prioridad_id,motivo_ajuste)
      VALUES(@incidenciaA,1,'CALCULADA','NORMAL','MEDIO','ALTA','ALTA',@regla,NULL),
        (@incidenciaA,2,'AJUSTE_MANUAL','NORMAL','MEDIO','ALTA','CRITICA',NULL,N'prioridad excepcional'),
        (@incidenciaB,1,'CALCULADA','NORMAL','BAJO','BAJA','BAJA',@regla,NULL),
        (@incidenciaC,1,'CALCULADA','NORMAL','ALTO','ALTA','ALTA',@regla,NULL);
      SELECT @unidadA AS unidadAId,@unidadB AS unidadBId,@bien AS bienId,@clasificacion AS clasificacionId,
        @solicitudA AS solicitudAId,@solicitudB AS solicitudBId,@incidenciaA AS incidenciaAId,
        @incidenciaB AS incidenciaBId,@incidenciaC AS incidenciaCId;
    `);
    ({
      unidadAId,
      unidadBId,
      bienId,
      clasificacionId,
      solicitudAId,
      solicitudBId,
      incidenciaAId,
      incidenciaBId,
      incidenciaCId,
    } = fixture.recordset[0] as {
      unidadAId: number;
      unidadBId: number;
      bienId: number;
      clasificacionId: number;
      solicitudAId: number;
      solicitudBId: number;
      incidenciaAId: number;
      incidenciaBId: number;
      incidenciaCId: number;
    });
    app = await createApplication();
    await app.init();
    solicitudes = app.get(SolicitudService);
    incidencias = app.get(IncidenciaService);
  }, 60_000);

  afterAll(async () => {
    if (app) await app.close();
    if (pool) {
      await pool.request().input('tag', sql.NVarChar(200), `${tag}%`).query(`
        DELETE d FROM sop.determinacion_prioridad_incidencia d INNER JOIN sop.incidencia i ON i.incidencia_id=d.incidencia_id WHERE i.codigo LIKE @tag;
        DELETE e FROM sop.cambio_estado_incidencia e INNER JOIN sop.incidencia i ON i.incidencia_id=e.incidencia_id WHERE i.codigo LIKE @tag;
        DELETE FROM sop.incidencia WHERE codigo LIKE @tag;
        DELETE FROM sop.solicitud_soporte WHERE asunto LIKE @tag;
        DELETE FROM cfg.regla_politica_prioridad WHERE politica_prioridad_incidencia_id IN (SELECT politica_prioridad_incidencia_id FROM cfg.politica_prioridad_incidencia WHERE codigo_version=@tag);
        DELETE FROM cfg.politica_prioridad_incidencia WHERE codigo_version=@tag;
        DELETE FROM sop.clasificacion_incidencia WHERE codigo=@tag;
        DELETE FROM inv.bien_tecnologico WHERE descripcion_institucional LIKE @tag;
        DELETE FROM inv.tipo_elemento_tecnologico WHERE codigo=@tag;
        DELETE FROM org.unidad_organizacional WHERE nombre_oficial LIKE @tag;
      `);
      await pool.close();
    }
  }, 60_000);

  it('lista Solicitudes paginadas con Unidad, cantidad y orden determinista', async () => {
    const page = await solicitudes.listar({ page: 1, pageSize: 1 });
    expect(page.pagination).toEqual({ page: 1, pageSize: 1, totalItems: 2, totalPages: 2 });
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toMatchObject({
      solicitudId: solicitudBId,
      unidadSolicitante: { unidadId: unidadBId, nombre: `${tag} unidad B` },
      cantidadIncidencias: 1,
      version: expect.any(String),
    });
    const filtered = await solicitudes.listar({
      unidadSolicitanteId: unidadAId,
      fechaRecepcionDesde: new Date('2026-01-01T00:00:00Z'),
      fechaRecepcionHasta: new Date('2026-02-01T00:00:00Z'),
    });
    expect(filtered.pagination.totalItems).toBe(1);
    expect(filtered.items[0]).toMatchObject({ solicitudId: solicitudAId, cantidadIncidencias: 2 });
  });

  it('lista Incidencias con estado/prioridad actuales, filtros y búsqueda parametrizada', async () => {
    const page = await incidencias.listar({ page: 1, pageSize: 25, q: 'texto-ref' });
    expect(page.pagination).toEqual({ page: 1, pageSize: 25, totalItems: 1, totalPages: 1 });
    expect(page.items[0]).toMatchObject({
      incidenciaId: incidenciaAId,
      bienTecnologicoId: bienId,
      referenciaOriginalBien: 'referencia texto-ref',
      estadoActual: 'EN_ATENCION',
      secuenciaEstadoActual: 2,
      prioridadActual: 'CRITICA',
      secuenciaPrioridadActual: 2,
      tipoDeterminacionPrioridadActual: 'AJUSTE_MANUAL',
      clasificacion: { clasificacionIncidenciaId: clasificacionId, nombre: `${tag} clasificación` },
      unidadSolicitante: { unidadId: unidadAId, nombre: `${tag} unidad A` },
      version: expect.any(String),
    });
    const filtered = await incidencias.listar({
      solicitudId: solicitudAId,
      unidadSolicitanteId: unidadAId,
      clasificacionIncidenciaId: clasificacionId,
      estadoActual: 'EN_ATENCION',
      prioridadActual: 'CRITICA',
      bienTecnologicoId: bienId,
    });
    expect(filtered.items.map((item) => item.incidenciaId)).toEqual([incidenciaAId]);
  });

  it('devuelve detalle de Solicitud con resumenes de Incidencia sin historiales anidados', async () => {
    const detail = await solicitudes.obtenerDetalle(solicitudAId);
    expect(detail).toMatchObject({
      solicitudId: solicitudAId,
      unidadSolicitante: { unidadId: unidadAId, nombre: `${tag} unidad A` },
      cantidadIncidencias: 2,
    });
    expect(detail.incidencias.map((item) => item.incidenciaId)).toEqual([
      incidenciaBId,
      incidenciaAId,
    ]);
    expect(detail.incidencias[1]).toMatchObject({
      estadoActual: 'EN_ATENCION',
      secuenciaEstadoActual: 2,
      prioridadActual: 'CRITICA',
      secuenciaPrioridadActual: 2,
      tipoDeterminacionPrioridadActual: 'AJUSTE_MANUAL',
    });
    expect(detail.incidencias[0]).not.toHaveProperty('historialEstado');
  });

  it('devuelve detalle de Incidencia con historiales completos ordenados y snapshots distinguibles', async () => {
    const detail = await incidencias.obtenerPorId(incidenciaAId);
    expect(detail).toMatchObject({
      incidenciaId: incidenciaAId,
      referenciaOriginalBien: 'referencia texto-ref',
      estadoActual: 'EN_ATENCION',
      secuenciaEstadoActual: 2,
      prioridadActual: 'CRITICA',
      secuenciaPrioridadActual: 2,
      tipoDeterminacionPrioridadActual: 'AJUSTE_MANUAL',
      solicitud: {
        solicitudId: solicitudAId,
        unidadSolicitante: { unidadId: unidadAId, nombre: `${tag} unidad A` },
      },
    });
    expect(detail.historialEstado.map((item) => item.secuencia)).toEqual([1, 2]);
    expect(detail.historialPrioridad).toEqual([
      expect.objectContaining({
        secuencia: 1,
        tipo: 'CALCULADA',
        reglaPoliticaPrioridadId: expect.any(Number),
        motivoAjuste: null,
      }),
      expect.objectContaining({
        secuencia: 2,
        tipo: 'AJUSTE_MANUAL',
        reglaPoliticaPrioridadId: null,
        motivoAjuste: 'prioridad excepcional',
      }),
    ]);
    const terminal = await incidencias.obtenerPorId(incidenciaCId);
    expect(terminal).toMatchObject({ estadoActual: 'ANULADA', secuenciaEstadoActual: 2 });
  });
});
