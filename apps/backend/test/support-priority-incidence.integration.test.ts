import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApplication } from '../src/bootstrap';
import { DatabaseService } from '../src/infrastructure/database/database.service';
import { PoliticaPrioridadService } from '../src/modules/prioridad/application/politica-prioridad.service';
import { ClasificacionIncidenciaService } from '../src/modules/soporte/application/clasificacion-incidencia.service';
import { IncidenciaService } from '../src/modules/soporte/application/incidencia.service';

const integration =
  process.env.SUPPORT_PRIORITY_INCIDENCE_INTEGRATION === 'true' ? describe : describe.skip;
const criticidades = ['NORMAL', 'ALTA', 'CRITICA'] as const;
const impactos = ['BAJO', 'MEDIO', 'ALTO'] as const;
const severidades = ['BAJA', 'MEDIA', 'ALTA'] as const;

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

integration('Incidencia, Estado y Prioridad calculada con SQL Server', () => {
  const tag = `P4D_${randomBytes(6).toString('hex').toUpperCase()}`;
  let app: INestApplication;
  let pool: sql.ConnectionPool;
  let incidencias: IncidenciaService;
  let clasificaciones: ClasificacionIncidenciaService;
  let politicas: PoliticaPrioridadService;
  let database: DatabaseService;
  let solicitudId: number;
  let clasificacionActivaId: number;
  let clasificacionInactivaId: number;
  let bienAId: number;
  let bienBId: number;

  async function completeAndActivate(suffix: string, priority = 'CRITICA') {
    const policy = await politicas.crear({
      codigoVersion: `${tag}_${suffix}`,
      nombre: `Politica ${suffix}`,
    });
    for (const criticidad of criticidades)
      for (const impacto of impactos)
        for (const severidad of severidades)
          await politicas.crearRegla(policy.politicaId, {
            criticidad,
            impacto,
            severidad,
            prioridadResultante:
              criticidad === 'ALTA' && impacto === 'MEDIO' && severidad === 'ALTA'
                ? (priority as 'CRITICA')
                : 'BAJA',
          });
    return politicas.activar(policy.politicaId, policy.version);
  }
  async function completeDraft(suffix: string, prioridadNormalBajaBaja: 'BAJA' | 'CRITICA') {
    const policy = await politicas.crear({
      codigoVersion: `${tag}_${suffix}`,
      nombre: `Politica ${suffix}`,
    });
    for (const criticidad of criticidades)
      for (const impacto of impactos)
        for (const severidad of severidades)
          await politicas.crearRegla(policy.politicaId, {
            criticidad,
            impacto,
            severidad,
            prioridadResultante:
              criticidad === 'NORMAL' && impacto === 'BAJO' && severidad === 'BAJA'
                ? prioridadNormalBajaBaja
                : 'BAJA',
          });
    return policy;
  }
  async function limpiarTrabajo() {
    await pool
      .request()
      .input('solicitud', sql.Int, solicitudId)
      .input('tag', sql.VarChar(100), `${tag}%`).query(`
      DELETE d FROM sop.determinacion_prioridad_incidencia d INNER JOIN sop.incidencia i ON i.incidencia_id=d.incidencia_id WHERE i.solicitud_soporte_id=@solicitud;
      DELETE e FROM sop.cambio_estado_incidencia e INNER JOIN sop.incidencia i ON i.incidencia_id=e.incidencia_id WHERE i.solicitud_soporte_id=@solicitud;
      DELETE FROM sop.incidencia WHERE solicitud_soporte_id=@solicitud;
      DELETE r FROM cfg.regla_politica_prioridad r INNER JOIN cfg.politica_prioridad_incidencia p ON p.politica_prioridad_incidencia_id=r.politica_prioridad_incidencia_id WHERE p.codigo_version LIKE @tag;
      DELETE FROM cfg.politica_prioridad_incidencia WHERE codigo_version LIKE @tag;
    `);
  }
  async function cleanup() {
    await limpiarTrabajo();
    await pool.request().input('tag', sql.VarChar(100), `${tag}%`).query(`
      DELETE FROM sop.solicitud_soporte WHERE asunto LIKE @tag;
      DELETE FROM sop.clasificacion_incidencia WHERE codigo LIKE @tag;
      DELETE FROM inv.bien_tecnologico WHERE descripcion_institucional LIKE @tag;
      DELETE FROM inv.tipo_elemento_tecnologico WHERE codigo=@tag;
      DELETE FROM org.unidad_organizacional WHERE nombre_oficial LIKE @tag;
    `);
  }
  beforeAll(async () => {
    pool = await new sql.ConnectionPool(config()).connect();
    const fixture = await pool.request().input('tag', sql.NVarChar(200), tag).query(`
      INSERT org.unidad_organizacional(unidad_padre_id,nombre_oficial,tipo_unidad,criticidad_configurada,estado,observaciones) VALUES(NULL,@tag+N' raiz',NULL,'CRITICA','ACTIVA',NULL); DECLARE @r INT=SCOPE_IDENTITY();
      INSERT org.unidad_organizacional(unidad_padre_id,nombre_oficial,tipo_unidad,criticidad_configurada,estado,observaciones) VALUES(@r,@tag+N' padre',NULL,'ALTA','ACTIVA',NULL); DECLARE @p INT=SCOPE_IDENTITY();
      INSERT org.unidad_organizacional(unidad_padre_id,nombre_oficial,tipo_unidad,criticidad_configurada,estado,observaciones) VALUES(@p,@tag+N' hijo',NULL,NULL,'ACTIVA',NULL); DECLARE @h INT=SCOPE_IDENTITY();
      INSERT sop.solicitud_soporte(asunto,descripcion,unidad_solicitante_id) VALUES(@tag,N'descripcion',@h); DECLARE @s INT=SCOPE_IDENTITY();
      INSERT sop.clasificacion_incidencia(codigo,nombre,estado) VALUES(@tag+'A',@tag+N' activa','ACTIVO'),(@tag+'I',@tag+N' inactiva','INACTIVO');
      INSERT inv.tipo_elemento_tecnologico(codigo,nombre,descripcion,estado) VALUES(@tag,@tag+N' tipo',NULL,'ACTIVO'); DECLARE @t INT=SCOPE_IDENTITY();
      INSERT inv.bien_tecnologico(tipo_elemento_tecnologico_id,descripcion_institucional,condicion,estado_tecnico,estado_patrimonial)
      VALUES(@t,@tag+N' bien A','OPERATIVO','BUENO','ACTIVO'),(@t,@tag+N' bien B','INOPERATIVO','MALO_PARA_BAJA','BAJA_RECOMENDADA');
      SELECT @s AS solicitudId,@h AS unidadHijaId,
        (SELECT clasificacion_incidencia_id FROM sop.clasificacion_incidencia WHERE codigo=@tag+'A') AS activaId,
        (SELECT clasificacion_incidencia_id FROM sop.clasificacion_incidencia WHERE codigo=@tag+'I') AS inactivaId,
        (SELECT bien_tecnologico_id FROM inv.bien_tecnologico WHERE descripcion_institucional=@tag+N' bien A') AS bienAId,
        (SELECT bien_tecnologico_id FROM inv.bien_tecnologico WHERE descripcion_institucional=@tag+N' bien B') AS bienBId;
    `);
    ({
      solicitudId,
      activaId: clasificacionActivaId,
      inactivaId: clasificacionInactivaId,
      bienAId,
      bienBId,
    } = fixture.recordset[0] as {
      solicitudId: number;
      unidadHijaId: number;
      activaId: number;
      inactivaId: number;
      bienAId: number;
      bienBId: number;
    });
    app = await createApplication();
    await app.init();
    incidencias = app.get(IncidenciaService);
    clasificaciones = app.get(ClasificacionIncidenciaService);
    politicas = app.get(PoliticaPrioridadService);
    database = app.get(DatabaseService);
  }, 60_000);
  afterAll(async () => {
    if (app) await app.close();
    if (pool) {
      await cleanup();
      await pool.close();
    }
  }, 60_000);

  it('persiste alta completa con snapshot exacto y lecturas derivadas', async () => {
    await completeAndActivate('A');
    const created = await incidencias.crearIncidencia({
      solicitudSoporteId: solicitudId,
      clasificacionIncidenciaId: clasificacionActivaId,
      problema: 'Problema',
      impacto: 'MEDIO',
      severidad: 'ALTA',
    });
    const rows = await pool.request().input('id', sql.Int, created.incidenciaId).query(`
      SELECT codigo FROM sop.incidencia WHERE incidencia_id=@id;
      SELECT secuencia,estado_anterior AS anterior,estado_nuevo AS nuevo FROM sop.cambio_estado_incidencia WHERE incidencia_id=@id;
      SELECT secuencia,tipo,criticidad_snapshot AS criticidad,impacto_snapshot AS impacto,severidad_snapshot AS severidad,prioridad_snapshot AS prioridad,regla_politica_prioridad_id AS reglaId,motivo_ajuste AS motivo FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id;
    `);
    const sets = rows.recordsets as Array<Array<Record<string, unknown>>>;
    expect(sets[0]).toEqual([{ codigo: created.codigo }]);
    expect(created.codigo).toMatch(/^INC-\d{10,}$/);
    expect(sets[1]).toEqual([
      expect.objectContaining({ secuencia: 1, anterior: null, nuevo: 'REGISTRADA' }),
    ]);
    expect(sets[2]).toEqual([
      expect.objectContaining({
        secuencia: 1,
        tipo: 'CALCULADA',
        criticidad: 'ALTA',
        impacto: 'MEDIO',
        severidad: 'ALTA',
        prioridad: 'CRITICA',
        motivo: null,
        reglaId: expect.any(Number),
      }),
    ]);
    const read = await incidencias.obtenerPorId(created.incidenciaId);
    expect(read).toMatchObject({ estadoActual: 'REGISTRADA', prioridadActual: 'CRITICA' });
  }, 60_000);

  it('revierte alta sin Politica y rechaza Clasificacion INACTIVA', async () => {
    await pool
      .request()
      .input('solicitud', sql.Int, solicitudId)
      .input('policy', sql.VarChar(100), `${tag}%`).query(`
      DELETE d FROM sop.determinacion_prioridad_incidencia d INNER JOIN sop.incidencia i ON i.incidencia_id=d.incidencia_id WHERE i.solicitud_soporte_id=@solicitud;
      DELETE e FROM sop.cambio_estado_incidencia e INNER JOIN sop.incidencia i ON i.incidencia_id=e.incidencia_id WHERE i.solicitud_soporte_id=@solicitud;
      DELETE FROM sop.incidencia WHERE solicitud_soporte_id=@solicitud;
      DELETE r FROM cfg.regla_politica_prioridad r INNER JOIN cfg.politica_prioridad_incidencia p ON p.politica_prioridad_incidencia_id=r.politica_prioridad_incidencia_id WHERE p.codigo_version LIKE @policy;
      DELETE FROM cfg.politica_prioridad_incidencia WHERE codigo_version LIKE @policy;
    `);
    await expect(
      incidencias.crearIncidencia({
        solicitudSoporteId: solicitudId,
        clasificacionIncidenciaId: clasificacionActivaId,
        problema: 'Problema',
        impacto: 'BAJO',
        severidad: 'BAJA',
      }),
    ).rejects.toMatchObject({ code: 'PRIORIDAD_POLITICA_ACTIVA_REQUERIDA' });
    const count = await pool
      .request()
      .input('solicitud', sql.Int, solicitudId)
      .query('SELECT COUNT(*) AS total FROM sop.incidencia WHERE solicitud_soporte_id=@solicitud;');
    expect(Number(count.recordset[0]!.total)).toBe(0);
    await expect(
      incidencias.crearIncidencia({
        solicitudSoporteId: solicitudId,
        clasificacionIncidenciaId: clasificacionInactivaId,
        problema: 'Problema',
        impacto: 'BAJO',
        severidad: 'BAJA',
      }),
    ).rejects.toMatchObject({ code: 'SOPORTE_CLASIFICACION_INACTIVA' });
  });

  it('serializa estados y asigna codigos unicos sin hijos parciales', async () => {
    await completeAndActivate('RACE');
    const base = {
      solicitudSoporteId: solicitudId,
      clasificacionIncidenciaId: clasificacionActivaId,
      problema: 'Problema',
      impacto: 'BAJO' as const,
      severidad: 'BAJA' as const,
    };
    const created = await incidencias.crearIncidencia({
      ...base,
    });
    const states = await Promise.allSettled([
      incidencias.cambiarEstado(created.incidenciaId, 'EN_ATENCION', null, null, 1),
      incidencias.cambiarEstado(created.incidenciaId, 'EN_ATENCION', null, null, 1),
    ]);
    expect(states.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(states.find((result) => result.status === 'rejected')).toMatchObject({
      reason: { code: 'SOPORTE_ESTADO_CONFLICTO' },
    });
    const duplicates = await Promise.allSettled(
      Array.from({ length: 5 }, () => incidencias.crearIncidencia({ ...base })),
    );
    const createdDuplicates = duplicates.filter(
      (
        result,
      ): result is PromiseFulfilledResult<{
        incidenciaId: number;
        codigo: string;
        version: string;
      }> => result.status === 'fulfilled',
    );
    expect(createdDuplicates).toHaveLength(5);
    expect(new Set(createdDuplicates.map((result) => result.value.codigo)).size).toBe(5);
    for (const duplicate of createdDuplicates)
      expect(duplicate.value.codigo).toMatch(/^INC-\d{10,}$/);
    const rows = await pool
      .request()
      .input('stateId', sql.Int, created.incidenciaId)
      .input('firstId', sql.Int, createdDuplicates[0]!.value.incidenciaId)
      .input('secondId', sql.Int, createdDuplicates[1]!.value.incidenciaId)
      .input('thirdId', sql.Int, createdDuplicates[2]!.value.incidenciaId)
      .input('fourthId', sql.Int, createdDuplicates[3]!.value.incidenciaId)
      .input('fifthId', sql.Int, createdDuplicates[4]!.value.incidenciaId).query(`
      SELECT secuencia,estado_nuevo AS estado FROM sop.cambio_estado_incidencia WHERE incidencia_id=@stateId ORDER BY secuencia;
      SELECT COUNT(*) AS incidencias FROM sop.incidencia WHERE incidencia_id IN (@firstId,@secondId,@thirdId,@fourthId,@fifthId);
      SELECT COUNT(*) AS estados FROM sop.cambio_estado_incidencia WHERE incidencia_id IN (@firstId,@secondId,@thirdId,@fourthId,@fifthId);
      SELECT COUNT(*) AS prioridades FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id IN (@firstId,@secondId,@thirdId,@fourthId,@fifthId);
    `);
    const sets = rows.recordsets as Array<
      Array<{
        secuencia?: number;
        estado?: string;
        incidencias?: number;
        estados?: number;
        prioridades?: number;
      }>
    >;
    expect(sets[0]).toEqual([
      { secuencia: 1, estado: 'REGISTRADA' },
      { secuencia: 2, estado: 'EN_ATENCION' },
    ]);
    expect(sets[1]![0]!.incidencias).toBe(5);
    expect(sets[2]![0]!.estados).toBe(5);
    expect(sets[3]![0]!.prioridades).toBe(5);
  }, 60_000);

  it('deriva criticidad propia, heredada, de ancestro y NORMAL en SQL', async () => {
    const hierarchy = await pool.request().input('tag', sql.NVarChar(200), tag).query(`
      SELECT unidad_organizacional_id AS hijoId FROM org.unidad_organizacional WHERE nombre_oficial=@tag+N' hijo';
      SELECT unidad_organizacional_id AS padreId FROM org.unidad_organizacional WHERE nombre_oficial=@tag+N' padre';
      SELECT unidad_organizacional_id AS raizId FROM org.unidad_organizacional WHERE nombre_oficial=@tag+N' raiz';
    `);
    const sets = hierarchy.recordsets as Array<Array<Record<string, number>>>;
    const hijo = sets[0]![0]!.hijoId!;
    const padre = sets[1]![0]!.padreId!;
    const raiz = sets[2]![0]!.raizId!;
    const cases = [
      ['ALTA', 'CRITICA', 'CRITICA', 'ALTA'],
      [null, 'ALTA', 'CRITICA', 'ALTA'],
      [null, null, 'CRITICA', 'CRITICA'],
      [null, null, null, 'NORMAL'],
    ] as const;
    for (let index = 0; index < cases.length; index += 1) {
      const [child, parent, root, expected] = cases[index]!;
      await pool
        .request()
        .input('hijo', sql.Int, hijo)
        .input('padre', sql.Int, padre)
        .input('raiz', sql.Int, raiz)
        .input('child', sql.VarChar(10), child)
        .input('parent', sql.VarChar(10), parent)
        .input('root', sql.VarChar(10), root).query(`
        UPDATE org.unidad_organizacional SET criticidad_configurada=@child WHERE unidad_organizacional_id=@hijo;
        UPDATE org.unidad_organizacional SET criticidad_configurada=@parent WHERE unidad_organizacional_id=@padre;
        UPDATE org.unidad_organizacional SET criticidad_configurada=@root WHERE unidad_organizacional_id=@raiz;
      `);
      const created = await incidencias.crearIncidencia({
        solicitudSoporteId: solicitudId,
        clasificacionIncidenciaId: clasificacionActivaId,
        problema: 'Problema',
        impacto: 'BAJO',
        severidad: 'BAJA',
      });
      const snapshot = await pool
        .request()
        .input('id', sql.Int, created.incidenciaId)
        .query(
          'SELECT criticidad_snapshot AS criticidad FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id;',
        );
      expect(snapshot.recordset[0]!.criticidad).toBe(expected);
    }
  }, 60_000);

  it('persiste terminalidad, motivo de ANULADA y no recalcula prioridad por Estado', async () => {
    const base = {
      solicitudSoporteId: solicitudId,
      clasificacionIncidenciaId: clasificacionActivaId,
      problema: 'Problema',
      impacto: 'BAJO' as const,
      severidad: 'BAJA' as const,
    };
    const closed = await incidencias.crearIncidencia({
      ...base,
    });
    const before = await pool
      .request()
      .input('id', sql.Int, closed.incidenciaId)
      .query(
        'SELECT COUNT(*) AS total,MAX(secuencia) AS secuencia,MAX(prioridad_snapshot) AS prioridad,MAX(regla_politica_prioridad_id) AS reglaId FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id;',
      );
    await incidencias.cambiarEstado(closed.incidenciaId, 'EN_ATENCION', null, null, 1);
    await incidencias.cambiarEstado(closed.incidenciaId, 'EN_ESPERA', null, null, 2);
    await expect(
      incidencias.cambiarEstado(closed.incidenciaId, 'RESUELTA', null, null, 3),
    ).rejects.toMatchObject({ code: 'SOPORTE_TRANSICION_ESTADO_INVALIDA' });
    await incidencias.cambiarEstado(closed.incidenciaId, 'EN_ATENCION', null, null, 3);
    await incidencias.cambiarEstado(closed.incidenciaId, 'RESUELTA', null, null, 4);
    await incidencias.cambiarEstado(closed.incidenciaId, 'CERRADA', null, null, 5);
    await expect(
      incidencias.cambiarEstado(closed.incidenciaId, 'EN_ATENCION', null, null, 6),
    ).rejects.toMatchObject({ code: 'SOPORTE_TRANSICION_ESTADO_INVALIDA' });
    const after = await pool
      .request()
      .input('id', sql.Int, closed.incidenciaId)
      .query(
        `SELECT secuencia,estado_anterior AS anterior,estado_nuevo AS nuevo FROM sop.cambio_estado_incidencia WHERE incidencia_id=@id ORDER BY secuencia; SELECT COUNT(*) AS total,MAX(secuencia) AS secuencia,MAX(prioridad_snapshot) AS prioridad,MAX(regla_politica_prioridad_id) AS reglaId FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id;`,
      );
    const stateSets = after.recordsets as unknown as Array<Array<{ nuevo: string }>>;
    const prioritySets = after.recordsets as unknown as Array<Array<Record<string, unknown>>>;
    expect(stateSets[0]!.map((row) => row.nuevo)).toEqual([
      'REGISTRADA',
      'EN_ATENCION',
      'EN_ESPERA',
      'EN_ATENCION',
      'RESUELTA',
      'CERRADA',
    ]);
    expect(prioritySets[1]![0]).toEqual(before.recordset[0]);
    const annulled = await incidencias.crearIncidencia({
      ...base,
    });
    for (const motivo of [null, '', '   '])
      await expect(
        incidencias.cambiarEstado(annulled.incidenciaId, 'ANULADA', motivo, null, 1),
      ).rejects.toMatchObject({ code: 'SOPORTE_MOTIVO_ANULACION_REQUERIDO' });
    await incidencias.cambiarEstado(annulled.incidenciaId, 'ANULADA', ' motivo valido ', null, 1);
    await expect(
      incidencias.cambiarEstado(annulled.incidenciaId, 'EN_ATENCION', null, null, 2),
    ).rejects.toMatchObject({ code: 'SOPORTE_TRANSICION_ESTADO_INVALIDA' });
    const ann = await pool
      .request()
      .input('id', sql.Int, annulled.incidenciaId)
      .query(
        'SELECT secuencia,estado_nuevo AS estado,motivo FROM sop.cambio_estado_incidencia WHERE incidencia_id=@id ORDER BY secuencia;',
      );
    expect(ann.recordset).toEqual([
      { secuencia: 1, estado: 'REGISTRADA', motivo: null },
      { secuencia: 2, estado: 'ANULADA', motivo: 'motivo valido' },
    ]);
  }, 60_000);

  it('actualiza impacto y severidad con CALCULADA, preserva no-op y rechaza terminales', async () => {
    await limpiarTrabajo();
    await completeAndActivate('F1');
    const create = async () =>
      incidencias.crearIncidencia({
        solicitudSoporteId: solicitudId,
        clasificacionIncidenciaId: clasificacionActivaId,
        problema: 'Problema',
        impacto: 'BAJO',
        severidad: 'BAJA',
      });
    const actualizada = await create();
    const versionInicial = actualizada.version;
    const impactoCambiado = await incidencias.actualizarImpactoSeveridad(actualizada.incidenciaId, {
      impacto: 'MEDIO',
      severidad: 'BAJA',
      version: versionInicial,
    });
    const severidadCambiada = await incidencias.actualizarImpactoSeveridad(
      actualizada.incidenciaId,
      { impacto: 'MEDIO', severidad: 'ALTA', version: impactoCambiado.version },
    );
    const beforeNoOp = await pool.request().input('id', sql.Int, actualizada.incidenciaId).query(`
      SELECT impacto,severidad,row_version AS rowVersion FROM sop.incidencia WHERE incidencia_id=@id;
      SELECT COUNT(*) AS total FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id;
    `);
    const noOp = await incidencias.actualizarImpactoSeveridad(actualizada.incidenciaId, {
      impacto: 'MEDIO',
      severidad: 'ALTA',
      version: severidadCambiada.version,
    });
    const afterNoOp = await pool.request().input('id', sql.Int, actualizada.incidenciaId).query(`
      SELECT impacto,severidad,row_version AS rowVersion FROM sop.incidencia WHERE incidencia_id=@id;
      SELECT COUNT(*) AS total FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id;
      SELECT secuencia,impacto_snapshot AS impacto,severidad_snapshot AS severidad
      FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id ORDER BY secuencia;
    `);
    const beforeNoOpSets = beforeNoOp.recordsets as unknown as Array<
      Array<{ impacto?: string; severidad?: string; rowVersion?: Buffer; total?: number }>
    >;
    const afterNoOpSets = afterNoOp.recordsets as unknown as Array<
      Array<{
        impacto?: string;
        severidad?: string;
        rowVersion?: Buffer;
        total?: number;
        secuencia?: number;
      }>
    >;
    expect(noOp).toEqual({
      incidenciaId: actualizada.incidenciaId,
      version: severidadCambiada.version,
    });
    expect(afterNoOpSets[0]![0]).toMatchObject({ impacto: 'MEDIO', severidad: 'ALTA' });
    expect(Buffer.from(afterNoOpSets[0]![0]!.rowVersion!)).toEqual(
      Buffer.from(beforeNoOpSets[0]![0]!.rowVersion!),
    );
    expect(afterNoOpSets[1]![0]!.total).toBe(beforeNoOpSets[1]![0]!.total);
    expect(afterNoOpSets[2]).toEqual([
      expect.objectContaining({ secuencia: 1, impacto: 'BAJO', severidad: 'BAJA' }),
      expect.objectContaining({ secuencia: 2, impacto: 'MEDIO', severidad: 'BAJA' }),
      expect.objectContaining({ secuencia: 3, impacto: 'MEDIO', severidad: 'ALTA' }),
    ]);
    await expect(
      incidencias.actualizarImpactoSeveridad(actualizada.incidenciaId, {
        impacto: 'MEDIO',
        severidad: 'ALTA',
        version: versionInicial,
      }),
    ).rejects.toMatchObject({ code: 'SOPORTE_INCIDENCIA_VERSION_CONFLICTO', status: 409 });

    const cerrada = await create();
    await incidencias.cambiarEstado(cerrada.incidenciaId, 'EN_ATENCION', null, null, 1);
    await incidencias.cambiarEstado(cerrada.incidenciaId, 'RESUELTA', null, null, 2);
    await incidencias.cambiarEstado(cerrada.incidenciaId, 'CERRADA', null, null, 3);
    const anulada = await create();
    await incidencias.cambiarEstado(anulada.incidenciaId, 'ANULADA', 'motivo', null, 1);
    for (const terminal of [cerrada, anulada]) {
      const before = await pool.request().input('id', sql.Int, terminal.incidenciaId).query(`
        SELECT impacto,severidad,row_version AS rowVersion FROM sop.incidencia WHERE incidencia_id=@id;
        SELECT COUNT(*) AS total FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id;
      `);
      await expect(
        incidencias.actualizarImpactoSeveridad(terminal.incidenciaId, {
          impacto: 'ALTO',
          severidad: 'ALTA',
          version: terminal.version,
        }),
      ).rejects.toMatchObject({ code: 'SOPORTE_INCIDENCIA_TERMINAL_NO_EDITABLE', status: 409 });
      const after = await pool.request().input('id', sql.Int, terminal.incidenciaId).query(`
        SELECT impacto,severidad,row_version AS rowVersion FROM sop.incidencia WHERE incidencia_id=@id;
        SELECT COUNT(*) AS total FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id;
      `);
      const beforeSets = before.recordsets as unknown as Array<
        Array<{ impacto?: string; severidad?: string; rowVersion?: Buffer; total?: number }>
      >;
      const afterSets = after.recordsets as unknown as Array<
        Array<{ impacto?: string; severidad?: string; rowVersion?: Buffer; total?: number }>
      >;
      expect(afterSets[0]![0]).toMatchObject(beforeSets[0]![0]!);
      expect(Buffer.from(afterSets[0]![0]!.rowVersion!)).toEqual(
        Buffer.from(beforeSets[0]![0]!.rowVersion!),
      );
      expect(afterSets[1]![0]!.total).toBe(beforeSets[1]![0]!.total);
    }
    await expect(
      incidencias.actualizarImpactoSeveridad(cerrada.incidenciaId, {
        impacto: 'BAJO',
        severidad: 'BAJA',
        version: versionInicial,
      }),
    ).rejects.toMatchObject({ code: 'SOPORTE_INCIDENCIA_VERSION_CONFLICTO', status: 409 });
  }, 60_000);

  it('identifica, corrige y desasocia Bien sin alterar snapshots ni historiales', async () => {
    await limpiarTrabajo();
    await completeAndActivate('F3');
    const referencia = 'PC de Farmacia, junto a impresora';
    const creada = await incidencias.crearIncidencia({
      solicitudSoporteId: solicitudId,
      clasificacionIncidenciaId: clasificacionActivaId,
      referenciaOriginalBien: referencia,
      problema: 'Problema',
      impacto: 'BAJO',
      severidad: 'BAJA',
    });
    const snapshot = async (id: number) => {
      const rows = await pool.request().input('id', sql.Int, id).query(`
        SELECT bien_tecnologico_id AS bienId,referencia_original_bien AS referencia,row_version AS rowVersion FROM sop.incidencia WHERE incidencia_id=@id;
        SELECT COUNT(*) AS total FROM sop.cambio_estado_incidencia WHERE incidencia_id=@id;
        SELECT COUNT(*) AS total FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id;
      `);
      return rows.recordsets as unknown as Array<
        Array<{
          bienId?: number | null;
          referencia?: string | null;
          rowVersion?: Buffer;
          total?: number;
        }>
      >;
    };
    const identificada = await incidencias.identificarBien(creada.incidenciaId, {
      bienTecnologicoId: bienAId,
      version: creada.version,
    });
    const despuesA = await snapshot(creada.incidenciaId);
    expect(despuesA[0]![0]).toMatchObject({ bienId: bienAId, referencia });
    expect(despuesA[1]![0]!.total).toBe(1);
    expect(despuesA[2]![0]!.total).toBe(1);
    const noOp = await incidencias.identificarBien(creada.incidenciaId, {
      bienTecnologicoId: bienAId,
      version: identificada.version,
    });
    expect(noOp).toEqual(identificada);
    expect((await snapshot(creada.incidenciaId))[0]![0]!.rowVersion).toEqual(
      despuesA[0]![0]!.rowVersion,
    );
    await expect(
      incidencias.identificarBien(creada.incidenciaId, {
        bienTecnologicoId: bienAId,
        version: creada.version,
      }),
    ).rejects.toMatchObject({ code: 'SOPORTE_INCIDENCIA_VERSION_CONFLICTO', status: 409 });
    const corregida = await incidencias.identificarBien(creada.incidenciaId, {
      bienTecnologicoId: bienBId,
      version: identificada.version,
    });
    await expect(
      incidencias.identificarBien(creada.incidenciaId, {
        bienTecnologicoId: 999999999,
        version: corregida.version,
      }),
    ).rejects.toMatchObject({ code: 'SOPORTE_BIEN_NO_ENCONTRADO', status: 404 });
    await incidencias.identificarBien(creada.incidenciaId, {
      bienTecnologicoId: null,
      version: corregida.version,
    });
    const final = await snapshot(creada.incidenciaId);
    expect(final[0]![0]).toMatchObject({ bienId: null, referencia });
    expect(final[1]![0]!.total).toBe(1);
    expect(final[2]![0]!.total).toBe(1);

    const cerrada = await incidencias.crearIncidencia({
      solicitudSoporteId: solicitudId,
      clasificacionIncidenciaId: clasificacionActivaId,
      referenciaOriginalBien: referencia,
      problema: 'Problema',
      impacto: 'BAJO',
      severidad: 'BAJA',
    });
    await incidencias.cambiarEstado(cerrada.incidenciaId, 'EN_ATENCION', null, null, 1);
    await incidencias.cambiarEstado(cerrada.incidenciaId, 'RESUELTA', null, null, 2);
    await incidencias.cambiarEstado(cerrada.incidenciaId, 'CERRADA', null, null, 3);
    const antesCerrada = await snapshot(cerrada.incidenciaId);
    await expect(
      incidencias.identificarBien(cerrada.incidenciaId, {
        bienTecnologicoId: bienAId,
        version: cerrada.version,
      }),
    ).rejects.toMatchObject({
      code: 'SOPORTE_INCIDENCIA_TERMINAL_BIEN_NO_MODIFICABLE',
      status: 409,
    });
    await expect(
      incidencias.identificarBien(cerrada.incidenciaId, {
        bienTecnologicoId: bienBId,
        version: creada.version,
      }),
    ).rejects.toMatchObject({ code: 'SOPORTE_INCIDENCIA_VERSION_CONFLICTO', status: 409 });
    expect(await snapshot(cerrada.incidenciaId)).toEqual(antesCerrada);

    const anulada = await incidencias.crearIncidencia({
      solicitudSoporteId: solicitudId,
      clasificacionIncidenciaId: clasificacionActivaId,
      bienTecnologicoId: bienAId,
      referenciaOriginalBien: referencia,
      problema: 'Problema',
      impacto: 'BAJO',
      severidad: 'BAJA',
    });
    await incidencias.cambiarEstado(anulada.incidenciaId, 'ANULADA', 'motivo', null, 1);
    const antesTerminal = await snapshot(anulada.incidenciaId);
    await expect(
      incidencias.identificarBien(anulada.incidenciaId, {
        bienTecnologicoId: null,
        version: anulada.version,
      }),
    ).rejects.toMatchObject({
      code: 'SOPORTE_INCIDENCIA_TERMINAL_BIEN_NO_MODIFICABLE',
      status: 409,
    });
    await expect(
      incidencias.identificarBien(anulada.incidenciaId, {
        bienTecnologicoId: bienAId,
        version: anulada.version,
      }),
    ).rejects.toMatchObject({
      code: 'SOPORTE_INCIDENCIA_TERMINAL_BIEN_NO_MODIFICABLE',
      status: 409,
    });
    expect(await snapshot(anulada.incidenciaId)).toEqual(antesTerminal);
  }, 60_000);

  it('serializa la identificacion concurrente de Bien con el mismo ROWVERSION', async () => {
    await limpiarTrabajo();
    await completeAndActivate('F3_CONCURRENCIA');
    const referencia = 'Equipo pendiente de identificar';
    const creada = await incidencias.crearIncidencia({
      solicitudSoporteId: solicitudId,
      clasificacionIncidenciaId: clasificacionActivaId,
      referenciaOriginalBien: referencia,
      problema: 'Problema',
      impacto: 'BAJO',
      severidad: 'BAJA',
    });
    const resultados = await Promise.allSettled([
      incidencias.identificarBien(creada.incidenciaId, {
        bienTecnologicoId: bienAId,
        version: creada.version,
      }),
      incidencias.identificarBien(creada.incidenciaId, {
        bienTecnologicoId: bienBId,
        version: creada.version,
      }),
    ]);
    const ganador = resultados.findIndex((resultado) => resultado.status === 'fulfilled');
    expect(ganador).toBeGreaterThanOrEqual(0);
    expect(resultados.filter((resultado) => resultado.status === 'fulfilled')).toHaveLength(1);
    expect(resultados.filter((resultado) => resultado.status === 'rejected')).toHaveLength(1);
    expect(resultados.find((resultado) => resultado.status === 'rejected')).toMatchObject({
      reason: { code: 'SOPORTE_INCIDENCIA_VERSION_CONFLICTO', status: 409 },
    });
    const observada = await pool.request().input('id', sql.Int, creada.incidenciaId).query(`
      SELECT bien_tecnologico_id AS bienId,referencia_original_bien AS referencia,row_version AS rowVersion FROM sop.incidencia WHERE incidencia_id=@id;
      SELECT COUNT(*) AS total FROM sop.cambio_estado_incidencia WHERE incidencia_id=@id;
      SELECT COUNT(*) AS total FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id;
    `);
    const sets = observada.recordsets as unknown as Array<
      Array<{ bienId?: number; referencia?: string; rowVersion?: Buffer; total?: number }>
    >;
    expect(sets[0]![0]).toMatchObject({
      bienId: ganador === 0 ? bienAId : bienBId,
      referencia,
    });
    expect(Buffer.from(sets[0]![0]!.rowVersion!)).not.toEqual(
      Buffer.from(creada.version, 'base64url'),
    );
    expect(sets[1]![0]!.total).toBe(1);
    expect(sets[2]![0]!.total).toBe(1);
  }, 60_000);

  it('revierte el cambio de impacto y severidad si falta Politica o Regla activa', async () => {
    await limpiarTrabajo();
    const politica = await completeAndActivate('F1_ROLLBACK');
    const created = await incidencias.crearIncidencia({
      solicitudSoporteId: solicitudId,
      clasificacionIncidenciaId: clasificacionActivaId,
      problema: 'Problema',
      impacto: 'BAJO',
      severidad: 'BAJA',
    });
    const snapshot = async () => {
      const result = await pool.request().input('id', sql.Int, created.incidenciaId).query(`
        SELECT impacto,severidad,row_version AS rowVersion FROM sop.incidencia WHERE incidencia_id=@id;
        SELECT COUNT(*) AS total FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id;
      `);
      return result.recordsets as unknown as Array<
        Array<{ impacto?: string; severidad?: string; rowVersion?: Buffer; total?: number }>
      >;
    };
    const beforeNoPolicy = await snapshot();
    await pool.request().input('id', sql.Int, politica.politicaId).query(`
      UPDATE cfg.politica_prioridad_incidencia
      SET estado='INACTIVA',vigente_hasta=DATEADD(SECOND,1,vigente_desde)
      WHERE politica_prioridad_incidencia_id=@id;
    `);
    await expect(
      incidencias.actualizarImpactoSeveridad(created.incidenciaId, {
        impacto: 'MEDIO',
        severidad: 'BAJA',
        version: created.version,
      }),
    ).rejects.toMatchObject({ code: 'PRIORIDAD_POLITICA_ACTIVA_REQUERIDA', status: 422 });
    const afterNoPolicy = await snapshot();
    expect(afterNoPolicy[0]![0]).toMatchObject(beforeNoPolicy[0]![0]!);
    expect(Buffer.from(afterNoPolicy[0]![0]!.rowVersion!)).toEqual(
      Buffer.from(beforeNoPolicy[0]![0]!.rowVersion!),
    );
    expect(afterNoPolicy[1]![0]!.total).toBe(beforeNoPolicy[1]![0]!.total);

    const incompleta = await completeAndActivate('F1_MISSING_RULE');
    const reglaEliminada = await pool.request().input('politica', sql.Int, incompleta.politicaId)
      .query(`
        DELETE FROM cfg.regla_politica_prioridad
        WHERE politica_prioridad_incidencia_id=@politica
          AND impacto='ALTO' AND severidad='ALTA';
        SELECT COUNT(*) AS total FROM cfg.regla_politica_prioridad
        WHERE politica_prioridad_incidencia_id=@politica
          AND impacto='ALTO' AND severidad='ALTA';
      `);
    expect(Number(reglaEliminada.recordset[0]!.total)).toBe(0);
    await expect(
      incidencias.actualizarImpactoSeveridad(created.incidenciaId, {
        impacto: 'ALTO',
        severidad: 'ALTA',
        version: created.version,
      }),
    ).rejects.toMatchObject({ code: 'PRIORIDAD_REGLA_ACTIVA_REQUERIDA', status: 422 });
    const afterMissingRule = await snapshot();
    expect(afterMissingRule[0]![0]).toMatchObject(beforeNoPolicy[0]![0]!);
    expect(Buffer.from(afterMissingRule[0]![0]!.rowVersion!)).toEqual(
      Buffer.from(beforeNoPolicy[0]![0]!.rowVersion!),
    );
    expect(afterMissingRule[1]![0]!.total).toBe(beforeNoPolicy[1]![0]!.total);
  }, 60_000);

  it('serializa cambios concurrentes de impacto y severidad con el mismo ROWVERSION', async () => {
    await limpiarTrabajo();
    await completeAndActivate('F1_CONCURRENCIA');
    const created = await incidencias.crearIncidencia({
      solicitudSoporteId: solicitudId,
      clasificacionIncidenciaId: clasificacionActivaId,
      problema: 'Problema',
      impacto: 'BAJO',
      severidad: 'BAJA',
    });
    const results = await Promise.allSettled([
      incidencias.actualizarImpactoSeveridad(created.incidenciaId, {
        impacto: 'ALTO',
        severidad: 'BAJA',
        version: created.version,
      }),
      incidencias.actualizarImpactoSeveridad(created.incidenciaId, {
        impacto: 'BAJO',
        severidad: 'ALTA',
        version: created.version,
      }),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect(results.find((result) => result.status === 'rejected')).toMatchObject({
      reason: { code: 'SOPORTE_INCIDENCIA_VERSION_CONFLICTO', status: 409 },
    });
    const observed = await pool.request().input('id', sql.Int, created.incidenciaId).query(`
      SELECT impacto,severidad,row_version AS rowVersion FROM sop.incidencia WHERE incidencia_id=@id;
      SELECT secuencia,tipo,impacto_snapshot AS impacto,severidad_snapshot AS severidad
      FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id ORDER BY secuencia;
    `);
    const sets = observed.recordsets as unknown as Array<
      Array<{
        impacto?: string;
        severidad?: string;
        rowVersion?: Buffer;
        secuencia?: number;
        tipo?: string;
      }>
    >;
    expect(sets[0]![0]).not.toMatchObject({ impacto: 'BAJO', severidad: 'BAJA' });
    expect([
      { impacto: 'ALTO', severidad: 'BAJA' },
      { impacto: 'BAJO', severidad: 'ALTA' },
    ]).toContainEqual({
      impacto: sets[0]![0]!.impacto,
      severidad: sets[0]![0]!.severidad,
    });
    expect(Buffer.from(sets[0]![0]!.rowVersion!)).not.toEqual(
      Buffer.from(created.version, 'base64url'),
    );
    expect(sets[1]).toEqual([
      expect.objectContaining({
        secuencia: 1,
        tipo: 'CALCULADA',
        impacto: 'BAJO',
        severidad: 'BAJA',
      }),
      expect.objectContaining({ secuencia: 2, tipo: 'CALCULADA' }),
    ]);
    expect(sets[1]![1]).toMatchObject({
      impacto: sets[0]![0]!.impacto,
      severidad: sets[0]![0]!.severidad,
    });
  }, 60_000);

  it('registra AJUSTE_MANUAL con snapshots actuales, motivo normalizado e historial append-only', async () => {
    await limpiarTrabajo();
    await completeAndActivate('F4');
    const hierarchy = await pool.request().input('tag', sql.NVarChar(200), tag).query(`
      SELECT unidad_organizacional_id AS hijoId FROM org.unidad_organizacional WHERE nombre_oficial=@tag+N' hijo';
      SELECT unidad_organizacional_id AS padreId FROM org.unidad_organizacional WHERE nombre_oficial=@tag+N' padre';
      SELECT unidad_organizacional_id AS raizId FROM org.unidad_organizacional WHERE nombre_oficial=@tag+N' raiz';
    `);
    const hierarchySets = hierarchy.recordsets as Array<
      Array<{ hijoId?: number; padreId?: number; raizId?: number }>
    >;
    await pool
      .request()
      .input('hijo', sql.Int, hierarchySets[0]![0]!.hijoId)
      .input('padre', sql.Int, hierarchySets[1]![0]!.padreId)
      .input('raiz', sql.Int, hierarchySets[2]![0]!.raizId).query(`
        UPDATE org.unidad_organizacional SET criticidad_configurada='CRITICA' WHERE unidad_organizacional_id=@hijo;
        UPDATE org.unidad_organizacional SET criticidad_configurada='ALTA' WHERE unidad_organizacional_id=@padre;
        UPDATE org.unidad_organizacional SET criticidad_configurada='NORMAL' WHERE unidad_organizacional_id=@raiz;
      `);
    const created = await incidencias.crearIncidencia({
      solicitudSoporteId: solicitudId,
      clasificacionIncidenciaId: clasificacionActivaId,
      problema: 'Problema',
      impacto: 'MEDIO',
      severidad: 'ALTA',
    });
    const first = await incidencias.ajustarPrioridadManual(created.incidenciaId, {
      prioridad: 'ALTA',
      motivo: '  Impacto operativo excepcional.  ',
      secuenciaPrioridadEsperada: 1,
    });
    expect(first).toMatchObject({ secuencia: 2 });
    const samePriority = await incidencias.ajustarPrioridadManual(created.incidenciaId, {
      prioridad: 'ALTA',
      motivo: 'Mismo valor, nuevo hecho auditable',
      secuenciaPrioridadEsperada: 2,
    });
    expect(samePriority).toMatchObject({ secuencia: 3 });
    const beforeInvalid = await pool.request().input('id', sql.Int, created.incidenciaId).query(`
      SELECT COUNT(*) AS total FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id;
    `);
    for (const motivo of [null, '', '   '])
      expect(() =>
        incidencias.ajustarPrioridadManual(created.incidenciaId, {
          prioridad: 'CRITICA',
          motivo,
          secuenciaPrioridadEsperada: 3,
        }),
      ).toThrowError(
        expect.objectContaining({
          code: 'SOPORTE_MOTIVO_AJUSTE_PRIORIDAD_REQUERIDO',
          status: 422,
        }),
      );
    await expect(
      incidencias.ajustarPrioridadManual(created.incidenciaId, {
        prioridad: 'CRITICA',
        motivo: 'Conflicto',
        secuenciaPrioridadEsperada: 2,
      }),
    ).rejects.toMatchObject({ code: 'SOPORTE_PRIORIDAD_CONFLICTO', status: 409 });
    const observed = await pool.request().input('id', sql.Int, created.incidenciaId).query(`
      SELECT impacto,severidad,row_version AS rowVersion FROM sop.incidencia WHERE incidencia_id=@id;
      SELECT secuencia,tipo,criticidad_snapshot AS criticidad,impacto_snapshot AS impacto,severidad_snapshot AS severidad,
             prioridad_snapshot AS prioridad,regla_politica_prioridad_id AS reglaId,motivo_ajuste AS motivo
      FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id ORDER BY secuencia;
      SELECT COUNT(*) AS total FROM sop.cambio_estado_incidencia WHERE incidencia_id=@id;
    `);
    const sets = observed.recordsets as unknown as Array<
      Array<{
        impacto?: string;
        severidad?: string;
        rowVersion?: Buffer;
        secuencia?: number;
        tipo?: string;
        criticidad?: string;
        prioridad?: string;
        reglaId?: number | null;
        motivo?: string | null;
        total?: number;
      }>
    >;
    expect(Number(beforeInvalid.recordset[0]!.total)).toBe(3);
    expect(sets[0]![0]).toMatchObject({ impacto: 'MEDIO', severidad: 'ALTA' });
    expect(Buffer.from(sets[0]![0]!.rowVersion!)).toEqual(
      Buffer.from(created.version, 'base64url'),
    );
    expect(sets[1]).toEqual([
      expect.objectContaining({ secuencia: 1, tipo: 'CALCULADA' }),
      expect.objectContaining({
        secuencia: 2,
        tipo: 'AJUSTE_MANUAL',
        criticidad: 'CRITICA',
        impacto: 'MEDIO',
        severidad: 'ALTA',
        prioridad: 'ALTA',
        reglaId: null,
        motivo: 'Impacto operativo excepcional.',
      }),
      expect.objectContaining({
        secuencia: 3,
        tipo: 'AJUSTE_MANUAL',
        prioridad: 'ALTA',
        reglaId: null,
        motivo: 'Mismo valor, nuevo hecho auditable',
      }),
    ]);
    expect(sets[2]![0]!.total).toBe(1);

    const terminal = async (suffix: string, final: 'CERRADA' | 'ANULADA') => {
      const incident = await incidencias.crearIncidencia({
        solicitudSoporteId: solicitudId,
        clasificacionIncidenciaId: clasificacionActivaId,
        problema: 'Problema',
        impacto: 'BAJO',
        severidad: 'BAJA',
      });
      if (final === 'CERRADA') {
        await incidencias.cambiarEstado(incident.incidenciaId, 'EN_ATENCION', null, null, 1);
        await incidencias.cambiarEstado(incident.incidenciaId, 'RESUELTA', null, null, 2);
        await incidencias.cambiarEstado(incident.incidenciaId, 'CERRADA', null, null, 3);
      } else await incidencias.cambiarEstado(incident.incidenciaId, 'ANULADA', 'Motivo', null, 1);
      const before = await pool.request().input('id', sql.Int, incident.incidenciaId).query(`
        SELECT COUNT(*) AS total FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id;
      `);
      await expect(
        incidencias.ajustarPrioridadManual(incident.incidenciaId, {
          prioridad: 'CRITICA',
          motivo: 'No permitido',
          secuenciaPrioridadEsperada: 1,
        }),
      ).rejects.toMatchObject({
        code: 'SOPORTE_INCIDENCIA_TERMINAL_PRIORIDAD_NO_AJUSTABLE',
        status: 409,
      });
      const after = await pool.request().input('id', sql.Int, incident.incidenciaId).query(`
        SELECT COUNT(*) AS total FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id;
      `);
      expect(after.recordset[0]!.total).toBe(before.recordset[0]!.total);
    };
    await terminal('CERRADA', 'CERRADA');
    await terminal('ANULADA', 'ANULADA');
    await pool
      .request()
      .input('hijo', sql.Int, hierarchySets[0]![0]!.hijoId)
      .input('padre', sql.Int, hierarchySets[1]![0]!.padreId)
      .input('raiz', sql.Int, hierarchySets[2]![0]!.raizId).query(`
        UPDATE org.unidad_organizacional SET criticidad_configurada=NULL WHERE unidad_organizacional_id IN (@hijo,@padre,@raiz);
      `);
  }, 60_000);

  it('serializa ajustes manuales concurrentes por secuencia de prioridad', async () => {
    await limpiarTrabajo();
    await completeAndActivate('F4_CONCURRENCIA');
    const created = await incidencias.crearIncidencia({
      solicitudSoporteId: solicitudId,
      clasificacionIncidenciaId: clasificacionActivaId,
      problema: 'Problema',
      impacto: 'BAJO',
      severidad: 'BAJA',
    });
    const results = await Promise.allSettled([
      incidencias.ajustarPrioridadManual(created.incidenciaId, {
        prioridad: 'ALTA',
        motivo: 'A',
        secuenciaPrioridadEsperada: 1,
      }),
      incidencias.ajustarPrioridadManual(created.incidenciaId, {
        prioridad: 'CRITICA',
        motivo: 'B',
        secuenciaPrioridadEsperada: 1,
      }),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect(results.find((result) => result.status === 'rejected')).toMatchObject({
      reason: { code: 'SOPORTE_PRIORIDAD_CONFLICTO', status: 409 },
    });
    const observed = await pool.request().input('id', sql.Int, created.incidenciaId).query(`
      SELECT secuencia,tipo,prioridad_snapshot AS prioridad,motivo_ajuste AS motivo
      FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id ORDER BY secuencia;
    `);
    expect(observed.recordset).toEqual([
      expect.objectContaining({ secuencia: 1, tipo: 'CALCULADA' }),
      expect.objectContaining({ secuencia: 2, tipo: 'AJUSTE_MANUAL' }),
    ]);
    expect([
      { prioridad: 'ALTA', motivo: 'A' },
      { prioridad: 'CRITICA', motivo: 'B' },
    ]).toContainEqual({
      prioridad: observed.recordset[1]!.prioridad,
      motivo: observed.recordset[1]!.motivo,
    });
  }, 60_000);

  it('permite AJUSTE_MANUAL sin Politica ACTIVA ni Regla activa', async () => {
    await limpiarTrabajo();
    const politica = await completeAndActivate('F4_SIN_POLITICA');
    const created = await incidencias.crearIncidencia({
      solicitudSoporteId: solicitudId,
      clasificacionIncidenciaId: clasificacionActivaId,
      problema: 'Problema',
      impacto: 'BAJO',
      severidad: 'BAJA',
    });
    await pool.request().input('politica', sql.Int, politica.politicaId).query(`
      UPDATE cfg.politica_prioridad_incidencia
      SET estado='INACTIVA',vigente_hasta=DATEADD(SECOND,1,vigente_desde)
      WHERE politica_prioridad_incidencia_id=@politica;
    `);
    await expect(
      incidencias.ajustarPrioridadManual(created.incidenciaId, {
        prioridad: 'CRITICA',
        motivo: 'Ajuste sin politica activa',
        secuenciaPrioridadEsperada: 1,
      }),
    ).resolves.toMatchObject({ secuencia: 2 });
    const rows = await pool.request().input('id', sql.Int, created.incidenciaId).query(`
      SELECT secuencia,tipo,regla_politica_prioridad_id AS reglaId,motivo_ajuste AS motivo
      FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id ORDER BY secuencia;
      SELECT COUNT(*) AS activas FROM cfg.politica_prioridad_incidencia WHERE estado='ACTIVA' AND vigente_hasta IS NULL;
    `);
    const sets = rows.recordsets as unknown as Array<
      Array<{
        secuencia?: number;
        tipo?: string;
        reglaId?: number | null;
        motivo?: string | null;
        activas?: number;
      }>
    >;
    expect(sets[0]).toEqual([
      expect.objectContaining({ secuencia: 1, tipo: 'CALCULADA' }),
      expect.objectContaining({
        secuencia: 2,
        tipo: 'AJUSTE_MANUAL',
        reglaId: null,
        motivo: 'Ajuste sin politica activa',
      }),
    ]);
    expect(sets[1]![0]!.activas).toBe(0);
  }, 60_000);

  it('serializa alta de Incidencia contra inactivacion de Clasificacion', async () => {
    await pool
      .request()
      .input('tag', sql.VarChar(100), `${tag}%`)
      .input('solicitud', sql.Int, solicitudId).query(`
      DELETE d FROM sop.determinacion_prioridad_incidencia d INNER JOIN sop.incidencia i ON i.incidencia_id=d.incidencia_id WHERE i.solicitud_soporte_id=@solicitud;
      DELETE e FROM sop.cambio_estado_incidencia e INNER JOIN sop.incidencia i ON i.incidencia_id=e.incidencia_id WHERE i.solicitud_soporte_id=@solicitud;
      DELETE FROM sop.incidencia WHERE solicitud_soporte_id=@solicitud;
      DELETE r FROM cfg.regla_politica_prioridad r INNER JOIN cfg.politica_prioridad_incidencia p ON p.politica_prioridad_incidencia_id=r.politica_prioridad_incidencia_id WHERE p.codigo_version LIKE @tag;
      DELETE FROM cfg.politica_prioridad_incidencia WHERE codigo_version LIKE @tag;
    `);
    const politica = await completeAndActivate('CLASS_RACE');
    const precondicion = await pool.request().input('politica', sql.Int, politica.politicaId)
      .query(`
      SELECT politica_prioridad_incidencia_id AS politicaId,estado,vigente_desde AS vigenteDesde,vigente_hasta AS vigenteHasta
      FROM cfg.politica_prioridad_incidencia
      WHERE estado='ACTIVA' AND vigente_hasta IS NULL;
      SELECT COUNT(*) AS reglas
      FROM cfg.regla_politica_prioridad
      WHERE politica_prioridad_incidencia_id=@politica;
    `);
    const precondicionSets = precondicion.recordsets as unknown as Array<
      Array<{
        politicaId?: number;
        estado?: string;
        vigenteDesde?: Date | null;
        vigenteHasta?: Date | null;
        reglas?: number;
      }>
    >;
    expect(precondicionSets[0]).toEqual([
      expect.objectContaining({
        politicaId: politica.politicaId,
        estado: 'ACTIVA',
        vigenteDesde: expect.any(Date),
        vigenteHasta: null,
      }),
    ]);
    expect(precondicionSets[1]![0]!.reglas).toBe(27);
    const clase = await clasificaciones.crear({ codigo: `${tag}_RACE`, nombre: 'Carrera' });
    const results = await Promise.allSettled([
      incidencias.crearIncidencia({
        solicitudSoporteId: solicitudId,
        clasificacionIncidenciaId: clase.clasificacionIncidenciaId,
        problema: 'Problema',
        impacto: 'BAJO',
        severidad: 'BAJA',
      }),
      clasificaciones.actualizar(clase.clasificacionIncidenciaId, {
        codigo: `${tag}_RACE`,
        nombre: 'Carrera',
        estado: 'INACTIVO',
        version: clase.version,
      }),
    ]);
    expect(results[1]).toMatchObject({ status: 'fulfilled' });
    const observed = await pool
      .request()
      .input('class', sql.Int, clase.clasificacionIncidenciaId)
      .input('solicitud', sql.Int, solicitudId)
      .query(
        `SELECT estado FROM sop.clasificacion_incidencia WHERE clasificacion_incidencia_id=@class; SELECT COUNT(*) AS incidencias FROM sop.incidencia WHERE solicitud_soporte_id=@solicitud AND clasificacion_incidencia_id=@class; SELECT COUNT(*) AS estados FROM sop.cambio_estado_incidencia e JOIN sop.incidencia i ON i.incidencia_id=e.incidencia_id WHERE i.solicitud_soporte_id=@solicitud AND i.clasificacion_incidencia_id=@class; SELECT COUNT(*) AS prioridades FROM sop.determinacion_prioridad_incidencia d JOIN sop.incidencia i ON i.incidencia_id=d.incidencia_id WHERE i.solicitud_soporte_id=@solicitud AND i.clasificacion_incidencia_id=@class;`,
      );
    const sets = observed.recordsets as unknown as Array<
      Array<{ estado?: string; incidencias?: number; estados?: number; prioridades?: number }>
    >;
    expect(sets[0]![0]!.estado).toBe('INACTIVO');
    if (results[0]!.status === 'fulfilled') {
      expect(sets[1]![0]!.incidencias).toBe(1);
      expect(sets[2]![0]!.estados).toBe(1);
      expect(sets[3]![0]!.prioridades).toBe(1);
    } else {
      expect(results[0]).toMatchObject({ reason: { code: 'SOPORTE_CLASIFICACION_INACTIVA' } });
      expect(sets[1]![0]!.incidencias).toBe(0);
    }
  }, 60_000);

  it('serializa CALCULADA contra activacion de Politica sin snapshots cruzados', async () => {
    await pool
      .request()
      .input('tag', sql.VarChar(100), `${tag}%`)
      .input('solicitud', sql.Int, solicitudId).query(`
      DELETE d FROM sop.determinacion_prioridad_incidencia d INNER JOIN sop.incidencia i ON i.incidencia_id=d.incidencia_id WHERE i.solicitud_soporte_id=@solicitud;
      DELETE e FROM sop.cambio_estado_incidencia e INNER JOIN sop.incidencia i ON i.incidencia_id=e.incidencia_id WHERE i.solicitud_soporte_id=@solicitud;
      DELETE FROM sop.incidencia WHERE solicitud_soporte_id=@solicitud;
      DELETE r FROM cfg.regla_politica_prioridad r INNER JOIN cfg.politica_prioridad_incidencia p ON p.politica_prioridad_incidencia_id=r.politica_prioridad_incidencia_id WHERE p.codigo_version LIKE @tag;
      DELETE FROM cfg.politica_prioridad_incidencia WHERE codigo_version LIKE @tag;
    `);
    const codigoA = `${tag}_CALC_ACT_A`;
    const creadaA = await pool.request().input('codigo', sql.VarChar(50), codigoA).query(`
      DECLARE @desde DATETIME2(0)=DATEADD(SECOND,-10,CONVERT(DATETIME2(0),SYSUTCDATETIME()));
      INSERT cfg.politica_prioridad_incidencia(codigo_version,nombre,estado,vigente_desde,vigente_hasta)
      VALUES(@codigo,N'Politica CALC ACT A','ACTIVA',@desde,NULL);
      DECLARE @politica INT=SCOPE_IDENTITY();
      INSERT cfg.regla_politica_prioridad(politica_prioridad_incidencia_id,criticidad,impacto,severidad,prioridad_resultante)
      SELECT @politica,c.criticidad,i.impacto,s.severidad,
        CASE WHEN c.criticidad='NORMAL' AND i.impacto='BAJO' AND s.severidad='BAJA' THEN 'BAJA' ELSE 'BAJA' END
      FROM (VALUES ('NORMAL'),('ALTA'),('CRITICA')) c(criticidad)
      CROSS JOIN (VALUES ('BAJO'),('MEDIO'),('ALTO')) i(impacto)
      CROSS JOIN (VALUES ('BAJA'),('MEDIA'),('ALTA')) s(severidad);
      SELECT @politica AS politicaId,@desde AS vigenteDesde;
    `);
    const politicaA = creadaA.recordset[0] as { politicaId: number; vigenteDesde: Date };
    const politicaB = await completeDraft('CALC_ACT_B', 'CRITICA');
    const precondicion = await pool
      .request()
      .input('a', sql.Int, politicaA.politicaId)
      .input('b', sql.Int, politicaB.politicaId).query(`
        SELECT politica_prioridad_incidencia_id AS politicaId,estado,vigente_desde AS vigenteDesde,vigente_hasta AS vigenteHasta
        FROM cfg.politica_prioridad_incidencia
        WHERE estado='ACTIVA' AND vigente_hasta IS NULL;
        SELECT COUNT(*) AS reglas FROM cfg.regla_politica_prioridad WHERE politica_prioridad_incidencia_id=@a;
        SELECT politica_prioridad_incidencia_id AS politicaId,estado,vigente_desde AS vigenteDesde,vigente_hasta AS vigenteHasta
        FROM cfg.politica_prioridad_incidencia WHERE politica_prioridad_incidencia_id=@b;
        SELECT COUNT(*) AS reglas FROM cfg.regla_politica_prioridad WHERE politica_prioridad_incidencia_id=@b;
        SELECT CASE WHEN vigente_desde < CONVERT(DATETIME2(0),SYSUTCDATETIME()) THEN 1 ELSE 0 END AS enPasado
        FROM cfg.politica_prioridad_incidencia WHERE politica_prioridad_incidencia_id=@a;
      `);
    const precondicionSets = precondicion.recordsets as unknown as Array<
      Array<{
        politicaId?: number;
        estado?: string;
        vigenteDesde?: Date | null;
        vigenteHasta?: Date | null;
        reglas?: number;
        enPasado?: number;
      }>
    >;
    expect(precondicionSets[0]).toEqual([
      expect.objectContaining({
        politicaId: politicaA.politicaId,
        estado: 'ACTIVA',
        vigenteHasta: null,
      }),
    ]);
    expect(precondicionSets[1]![0]!.reglas).toBe(27);
    expect(precondicionSets[2]).toEqual([
      expect.objectContaining({
        politicaId: politicaB.politicaId,
        estado: 'BORRADOR',
        vigenteDesde: null,
        vigenteHasta: null,
      }),
    ]);
    expect(precondicionSets[3]![0]!.reglas).toBe(27);
    expect(precondicionSets[4]![0]!.enPasado).toBe(1);

    const results = await Promise.allSettled([
      incidencias.crearIncidencia({
        solicitudSoporteId: solicitudId,
        clasificacionIncidenciaId: clasificacionActivaId,
        problema: 'Problema',
        impacto: 'BAJO',
        severidad: 'BAJA',
      }),
      politicas.activar(politicaB.politicaId, politicaB.version),
    ]);
    expect(results[0]).toMatchObject({ status: 'fulfilled' });
    expect(results[1]).toMatchObject({ status: 'fulfilled' });
    const created = results[0] as PromiseFulfilledResult<{
      incidenciaId: number;
      codigo: string;
      version: string;
    }>;

    const observed = await pool
      .request()
      .input('a', sql.Int, politicaA.politicaId)
      .input('b', sql.Int, politicaB.politicaId)
      .input('incidencia', sql.Int, created.value.incidenciaId).query(`
        SELECT d.determinacion_prioridad_incidencia_id AS determinacionId,d.secuencia,d.tipo,
          d.criticidad_snapshot AS criticidadSnapshot,d.impacto_snapshot AS impactoSnapshot,d.severidad_snapshot AS severidadSnapshot,d.prioridad_snapshot AS prioridadSnapshot,
          r.regla_politica_prioridad_id AS reglaId,r.politica_prioridad_incidencia_id AS politicaId,
          r.criticidad AS criticidadRegla,r.impacto AS impactoRegla,r.severidad AS severidadRegla,r.prioridad_resultante AS prioridadRegla
        FROM sop.determinacion_prioridad_incidencia d
        INNER JOIN sop.incidencia i ON i.incidencia_id=d.incidencia_id
        INNER JOIN cfg.regla_politica_prioridad r ON r.regla_politica_prioridad_id=d.regla_politica_prioridad_id
        WHERE i.incidencia_id=@incidencia;
        SELECT politica_prioridad_incidencia_id AS politicaId,estado,vigente_desde AS vigenteDesde,vigente_hasta AS vigenteHasta
        FROM cfg.politica_prioridad_incidencia WHERE politica_prioridad_incidencia_id IN (@a,@b) ORDER BY politica_prioridad_incidencia_id;
        SELECT COUNT(*) AS activas FROM cfg.politica_prioridad_incidencia WHERE estado='ACTIVA' AND vigente_hasta IS NULL;
        SELECT COUNT(*) AS incidencias FROM sop.incidencia WHERE incidencia_id=@incidencia;
        SELECT COUNT(*) AS estados FROM sop.cambio_estado_incidencia WHERE incidencia_id=@incidencia AND secuencia=1 AND estado_nuevo='REGISTRADA';
        SELECT COUNT(*) AS determinaciones FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@incidencia AND secuencia=1 AND tipo='CALCULADA';
      `);
    const sets = observed.recordsets as unknown as Array<Array<Record<string, unknown>>>;
    const determinacion = sets[0]![0]! as {
      secuencia: number;
      tipo: string;
      politicaId: number;
      criticidadSnapshot: string;
      impactoSnapshot: string;
      severidadSnapshot: string;
      prioridadSnapshot: string;
      criticidadRegla: string;
      impactoRegla: string;
      severidadRegla: string;
      prioridadRegla: string;
    };
    expect(sets[0]).toHaveLength(1);
    expect(determinacion).toMatchObject({ secuencia: 1, tipo: 'CALCULADA' });
    expect(determinacion.criticidadRegla).toBe(determinacion.criticidadSnapshot);
    expect(determinacion.impactoRegla).toBe(determinacion.impactoSnapshot);
    expect(determinacion.severidadRegla).toBe(determinacion.severidadSnapshot);
    expect(determinacion.prioridadRegla).toBe(determinacion.prioridadSnapshot);
    expect([
      { politicaId: politicaA.politicaId, prioridad: 'BAJA' },
      { politicaId: politicaB.politicaId, prioridad: 'CRITICA' },
    ]).toContainEqual({
      politicaId: determinacion.politicaId,
      prioridad: determinacion.prioridadSnapshot,
    });
    const politicasFinales = sets[1] as Array<{
      politicaId: number;
      estado: string;
      vigenteDesde: Date | null;
      vigenteHasta: Date | null;
    }>;
    const a = politicasFinales.find((row) => row.politicaId === politicaA.politicaId)!;
    const b = politicasFinales.find((row) => row.politicaId === politicaB.politicaId)!;
    expect(a).toMatchObject({ estado: 'INACTIVA' });
    expect(b).toMatchObject({ estado: 'ACTIVA', vigenteHasta: null });
    expect(a.vigenteHasta).not.toBeNull();
    expect(b.vigenteDesde).not.toBeNull();
    expect(new Date(a.vigenteHasta!).getTime()).toBe(new Date(b.vigenteDesde!).getTime());
    expect(sets[2]![0]!.activas).toBe(1);
    expect(sets[3]![0]!.incidencias).toBe(1);
    expect(sets[4]![0]!.estados).toBe(1);
    expect(sets[5]![0]!.determinaciones).toBe(1);
  }, 60_000);

  it('permite que el caller confirme la creacion completa en su propia transaccion', async () => {
    await limpiarTrabajo();
    await completeAndActivate('CALLER_COMMIT');
    const created = await database.transaction((runner) =>
      incidencias.crearIncidenciaEnTransaccion(runner, {
        solicitudSoporteId: solicitudId,
        clasificacionIncidenciaId: clasificacionActivaId,
        problema: 'Problema',
        impacto: 'BAJO',
        severidad: 'BAJA',
      }),
    );
    const rows = await pool.request().input('id', sql.Int, created.incidenciaId).query(`
      SELECT COUNT(*) AS incidencias FROM sop.incidencia WHERE incidencia_id=@id;
      SELECT COUNT(*) AS estados FROM sop.cambio_estado_incidencia WHERE incidencia_id=@id AND secuencia=1 AND estado_nuevo='REGISTRADA';
      SELECT COUNT(*) AS prioridades FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@id AND secuencia=1 AND tipo='CALCULADA';
    `);
    const sets = rows.recordsets as unknown as Array<
      Array<{ incidencias?: number; estados?: number; prioridades?: number }>
    >;
    expect(sets[0]![0]!.incidencias).toBe(1);
    expect(sets[1]![0]!.estados).toBe(1);
    expect(sets[2]![0]!.prioridades).toBe(1);
  }, 60_000);

  it('revierte completamente la primitive cuando el caller aborta su transaccion', async () => {
    await limpiarTrabajo();
    await completeAndActivate('CALLER_ROLLBACK');
    let codigoConsumido: string | undefined;
    await expect(
      database.transaction(async (runner) => {
        const created = await incidencias.crearIncidenciaEnTransaccion(runner, {
          solicitudSoporteId: solicitudId,
          clasificacionIncidenciaId: clasificacionActivaId,
          problema: 'Problema',
          impacto: 'BAJO',
          severidad: 'BAJA',
        });
        codigoConsumido = created.codigo;
        throw new Error('rollback externo de prueba');
      }),
    ).rejects.toThrow('rollback externo de prueba');
    const rows = await pool.request().input('solicitud', sql.Int, solicitudId).query(`
      SELECT COUNT(*) AS solicitudes FROM sop.solicitud_soporte WHERE solicitud_soporte_id=@solicitud;
      SELECT COUNT(*) AS incidencias FROM sop.incidencia WHERE solicitud_soporte_id=@solicitud;
      SELECT COUNT(*) AS estados FROM sop.cambio_estado_incidencia e INNER JOIN sop.incidencia i ON i.incidencia_id=e.incidencia_id WHERE i.solicitud_soporte_id=@solicitud;
      SELECT COUNT(*) AS prioridades FROM sop.determinacion_prioridad_incidencia d INNER JOIN sop.incidencia i ON i.incidencia_id=d.incidencia_id WHERE i.solicitud_soporte_id=@solicitud;
    `);
    const sets = rows.recordsets as unknown as Array<
      Array<{ solicitudes?: number; incidencias?: number; estados?: number; prioridades?: number }>
    >;
    expect(sets[0]![0]!.solicitudes).toBe(1);
    expect(sets[1]![0]!.incidencias).toBe(0);
    expect(sets[2]![0]!.estados).toBe(0);
    expect(sets[3]![0]!.prioridades).toBe(0);
    expect(codigoConsumido).toMatch(/^INC-\d{10,}$/);
    const posterior = await incidencias.crearIncidencia({
      solicitudSoporteId: solicitudId,
      clasificacionIncidenciaId: clasificacionActivaId,
      problema: 'Alta posterior al rollback',
      impacto: 'BAJO',
      severidad: 'BAJA',
    });
    expect(posterior.codigo).toMatch(/^INC-\d{10,}$/);
    expect(Number(posterior.codigo.slice(4))).toBeGreaterThan(Number(codigoConsumido!.slice(4)));
    const rollback = await pool
      .request()
      .input('consumido', sql.VarChar(50), codigoConsumido)
      .input('posterior', sql.Int, posterior.incidenciaId).query(`
        SELECT COUNT(*) AS consumidoPersistido FROM sop.incidencia WHERE codigo=@consumido;
        SELECT COUNT(*) AS posteriorCompleta FROM sop.incidencia WHERE incidencia_id=@posterior;
        SELECT COUNT(*) AS estadosPosteriores FROM sop.cambio_estado_incidencia WHERE incidencia_id=@posterior;
        SELECT COUNT(*) AS prioridadesPosteriores FROM sop.determinacion_prioridad_incidencia WHERE incidencia_id=@posterior;
      `);
    const rollbackSets = rollback.recordsets as Array<
      Array<{
        consumidoPersistido?: number;
        posteriorCompleta?: number;
        estadosPosteriores?: number;
        prioridadesPosteriores?: number;
      }>
    >;
    expect(rollbackSets[0]![0]!.consumidoPersistido).toBe(0);
    expect(rollbackSets[1]![0]!.posteriorCompleta).toBe(1);
    expect(rollbackSets[2]![0]!.estadosPosteriores).toBe(1);
    expect(rollbackSets[3]![0]!.prioridadesPosteriores).toBe(1);
  }, 60_000);

  it('propaga el error funcional de Clasificacion inactiva dentro de la transaccion caller-owned', async () => {
    await limpiarTrabajo();
    await expect(
      database.transaction((runner) =>
        incidencias.crearIncidenciaEnTransaccion(runner, {
          solicitudSoporteId: solicitudId,
          clasificacionIncidenciaId: clasificacionInactivaId,
          problema: 'Problema',
          impacto: 'BAJO',
          severidad: 'BAJA',
        }),
      ),
    ).rejects.toMatchObject({ code: 'SOPORTE_CLASIFICACION_INACTIVA' });
    const rows = await pool.request().input('solicitud', sql.Int, solicitudId).query(`
      SELECT COUNT(*) AS incidencias FROM sop.incidencia WHERE solicitud_soporte_id=@solicitud;
      SELECT COUNT(*) AS estados FROM sop.cambio_estado_incidencia e INNER JOIN sop.incidencia i ON i.incidencia_id=e.incidencia_id WHERE i.solicitud_soporte_id=@solicitud;
      SELECT COUNT(*) AS prioridades FROM sop.determinacion_prioridad_incidencia d INNER JOIN sop.incidencia i ON i.incidencia_id=d.incidencia_id WHERE i.solicitud_soporte_id=@solicitud;
    `);
    const sets = rows.recordsets as unknown as Array<
      Array<{ incidencias?: number; estados?: number; prioridades?: number }>
    >;
    expect(sets[0]![0]!.incidencias).toBe(0);
    expect(sets[1]![0]!.estados).toBe(0);
    expect(sets[2]![0]!.prioridades).toBe(0);
  }, 60_000);
});
