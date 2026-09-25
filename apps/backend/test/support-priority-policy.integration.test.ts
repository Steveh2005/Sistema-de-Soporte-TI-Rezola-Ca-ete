import type { INestApplication } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createApplication } from '../src/bootstrap';
import { PoliticaPrioridadService } from '../src/modules/prioridad/application/politica-prioridad.service';
import { ClasificacionIncidenciaService } from '../src/modules/soporte/application/clasificacion-incidencia.service';

const integration =
  process.env.SUPPORT_PRIORITY_POLICY_INTEGRATION === 'true' ? describe : describe.skip;
const criticalities = ['NORMAL', 'ALTA', 'CRITICA'] as const;
const impacts = ['BAJO', 'MEDIO', 'ALTO'] as const;
const severities = ['BAJA', 'MEDIA', 'ALTA'] as const;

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

integration('Clasificaciones y Politicas de Prioridad con SQL Server', () => {
  const tag = `P4C_${randomBytes(6).toString('hex').toUpperCase()}`;
  let app: INestApplication;
  let pool: sql.ConnectionPool;
  let clasificaciones: ClasificacionIncidenciaService;
  let politicas: PoliticaPrioridadService;

  async function draft(suffix: string) {
    return politicas.crear({ codigoVersion: `${tag}_${suffix}`, nombre: `Politica ${suffix}` });
  }
  async function complete(policyId: number) {
    for (const criticidad of criticalities)
      for (const impacto of impacts)
        for (const severidad of severities)
          await politicas.crearRegla(policyId, {
            criticidad,
            impacto,
            severidad,
            prioridadResultante: criticidad === 'CRITICA' ? 'CRITICA' : 'MEDIA',
          });
  }
  async function limpiarPoliticas() {
    await pool.request().input('tag', sql.VarChar(100), `${tag}%`).query(`
      DELETE r FROM cfg.regla_politica_prioridad r INNER JOIN cfg.politica_prioridad_incidencia p ON p.politica_prioridad_incidencia_id=r.politica_prioridad_incidencia_id WHERE p.codigo_version LIKE @tag;
      DELETE FROM cfg.politica_prioridad_incidencia WHERE codigo_version LIKE @tag;`);
  }

  beforeAll(async () => {
    pool = await new sql.ConnectionPool(config()).connect();
    app = await createApplication();
    await app.init();
    clasificaciones = app.get(ClasificacionIncidenciaService);
    politicas = app.get(PoliticaPrioridadService);
  }, 60_000);
  afterEach(async () => limpiarPoliticas());
  afterAll(async () => {
    if (app) await app.close();
    if (pool) {
      await pool.request().input('tag', sql.VarChar(100), `${tag}%`).query(`
        DELETE r FROM cfg.regla_politica_prioridad r INNER JOIN cfg.politica_prioridad_incidencia p ON p.politica_prioridad_incidencia_id=r.politica_prioridad_incidencia_id WHERE p.codigo_version LIKE @tag;
        DELETE FROM cfg.politica_prioridad_incidencia WHERE codigo_version LIKE @tag;
        DELETE FROM sop.clasificacion_incidencia WHERE codigo LIKE @tag;`);
      await pool.close();
    }
  }, 60_000);

  it('persiste Clasificacion, ROWVERSION y reactivacion', async () => {
    const created = await clasificaciones.crear({ codigo: tag, nombre: 'Clasificacion' });
    const disabled = await clasificaciones.actualizar(created.clasificacionIncidenciaId, {
      codigo: tag,
      nombre: 'Clasificacion',
      estado: 'INACTIVO',
      version: created.version,
    });
    const active = await clasificaciones.actualizar(created.clasificacionIncidenciaId, {
      codigo: tag,
      nombre: 'Clasificacion',
      estado: 'ACTIVO',
      version: disabled.version,
    });
    await expect(
      clasificaciones.actualizar(created.clasificacionIncidenciaId, {
        codigo: tag,
        nombre: 'Clasificacion',
        estado: 'ACTIVO',
        version: disabled.version,
      }),
    ).rejects.toMatchObject({ code: 'SOPORTE_CLASIFICACION_VERSION_CONFLICTO' });
    expect(active.version).not.toBe(disabled.version);
  });

  it('activa una Politica completa, cierra la anterior e inmoviliza sus Reglas', async () => {
    const first = await draft('A');
    await complete(first.politicaId);
    const firstActive = await politicas.activar(first.politicaId, first.version);
    const second = await draft('B');
    await complete(second.politicaId);
    const secondAttempt = await Promise.allSettled([
      politicas.activar(second.politicaId, second.version),
    ]);
    const rows = await pool
      .request()
      .input('a', sql.Int, first.politicaId)
      .input('b', sql.Int, second.politicaId)
      .query(
        'SELECT politica_prioridad_incidencia_id AS politicaId,estado,vigente_desde AS vigenteDesde,vigente_hasta AS vigenteHasta FROM cfg.politica_prioridad_incidencia WHERE politica_prioridad_incidencia_id IN (@a,@b) ORDER BY politica_prioridad_incidencia_id;',
      );
    const firstRow = rows.recordset.find((row) => Number(row.politicaId) === first.politicaId)!;
    const secondRow = rows.recordset.find((row) => Number(row.politicaId) === second.politicaId)!;
    if (secondAttempt[0]!.status === 'fulfilled') {
      expect(firstRow.estado).toBe('INACTIVA');
      expect(secondRow.estado).toBe('ACTIVA');
      expect(new Date(firstRow.vigenteHasta).getTime()).toBe(
        new Date(secondRow.vigenteDesde).getTime(),
      );
    } else {
      expect(secondAttempt[0]!).toMatchObject({
        reason: { code: 'PRIORIDAD_POLITICA_ACTIVACION_INTERVALO_INVALIDO', status: 409 },
      });
      expect(firstRow.estado).toBe('ACTIVA');
      expect(secondRow.estado).toBe('BORRADOR');
    }
    expect(firstActive.politicaId).toBe(first.politicaId);
  }, 60_000);

  it('serializa activaciones concurrentes sin dos Politicas ACTIVA', async () => {
    const one = await draft('C');
    const two = await draft('D');
    await complete(one.politicaId);
    await complete(two.politicaId);
    const results = await Promise.allSettled([
      politicas.activar(one.politicaId, one.version),
      politicas.activar(two.politicaId, two.version),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    const active = await pool
      .request()
      .input('tag', sql.VarChar(100), `${tag}%`)
      .query(
        "SELECT COUNT(*) AS total FROM cfg.politica_prioridad_incidencia WHERE codigo_version LIKE @tag AND estado='ACTIVA' AND vigente_hasta IS NULL;",
      );
    expect(Number(active.recordset[0]!.total)).toBe(1);
  }, 60_000);

  it('serializa dos activaciones del mismo BORRADOR con una sola version efectiva', async () => {
    const target = await draft('MISMO');
    await complete(target.politicaId);
    const results = await Promise.allSettled([
      politicas.activar(target.politicaId, target.version),
      politicas.activar(target.politicaId, target.version),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((result) => result.status === 'rejected')).toMatchObject({
      reason: { code: 'PRIORIDAD_POLITICA_VERSION_CONFLICTO', status: 409 },
    });
    const state = await pool
      .request()
      .input('id', sql.Int, target.politicaId)
      .query(
        'SELECT estado,vigente_desde AS vigenteDesde,vigente_hasta AS vigenteHasta FROM cfg.politica_prioridad_incidencia WHERE politica_prioridad_incidencia_id=@id;',
      );
    expect(state.recordset[0]).toMatchObject({ estado: 'ACTIVA', vigenteHasta: null });
    expect(state.recordset[0]!.vigenteDesde).not.toBeNull();
  }, 60_000);

  it('serializa editar Regla contra activar sin modificar despues de ACTIVA', async () => {
    const target = await draft('REGLA');
    await complete(target.politicaId);
    const detail = await politicas.obtenerPorId(target.politicaId);
    const selected = detail.reglas[0]!;
    const results = await Promise.allSettled([
      politicas.actualizarRegla(target.politicaId, selected.reglaId, {
        criticidad: selected.criticidad,
        impacto: selected.impacto,
        severidad: selected.severidad,
        prioridadResultante: 'CRITICA',
        version: selected.version,
      }),
      politicas.activar(target.politicaId, detail.version),
    ]);
    const rows = await pool
      .request()
      .input('id', sql.Int, target.politicaId)
      .input('rule', sql.Int, selected.reglaId)
      .query(
        'SELECT estado FROM cfg.politica_prioridad_incidencia WHERE politica_prioridad_incidencia_id=@id; SELECT prioridad_resultante AS prioridad FROM cfg.regla_politica_prioridad WHERE regla_politica_prioridad_id=@rule; SELECT COUNT(*) AS total FROM cfg.regla_politica_prioridad WHERE politica_prioridad_incidencia_id=@id;',
      );
    const recordsets = rows.recordsets as unknown as Array<Array<Record<string, unknown>>>;
    expect(Number(recordsets[2]![0]!.total)).toBe(27);
    const state = recordsets[0]![0] as { estado: string };
    if (state.estado === 'ACTIVA') {
      const edit = results[0]!;
      if (edit.status === 'fulfilled')
        expect((recordsets[1]![0] as { prioridad: string }).prioridad).toBe('CRITICA');
      else
        expect(edit).toMatchObject({
          reason: { code: 'PRIORIDAD_POLITICA_INMUTABLE', status: 422 },
        });
    } else {
      expect(state.estado).toBe('BORRADOR');
      expect(results[1]).toMatchObject({
        status: 'rejected',
        reason: { code: 'PRIORIDAD_POLITICA_VERSION_CONFLICTO', status: 409 },
      });
    }
  }, 60_000);

  it('serializa editar Politica contra activar con la misma version', async () => {
    const target = await draft('META');
    await complete(target.politicaId);
    const results = await Promise.allSettled([
      politicas.actualizar(target.politicaId, {
        codigoVersion: `${tag}_META_EDIT`,
        nombre: 'Editada',
        version: target.version,
      }),
      politicas.activar(target.politicaId, target.version),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const state = await pool
      .request()
      .input('id', sql.Int, target.politicaId)
      .query(
        'SELECT codigo_version AS codigoVersion,nombre,estado,vigente_desde AS vigenteDesde,vigente_hasta AS vigenteHasta FROM cfg.politica_prioridad_incidencia WHERE politica_prioridad_incidencia_id=@id;',
      );
    const row = state.recordset[0] as {
      codigoVersion: string;
      nombre: string;
      estado: string;
      vigenteDesde: Date | null;
      vigenteHasta: Date | null;
    };
    if (row.estado === 'BORRADOR') {
      expect(row).toMatchObject({
        codigoVersion: `${tag}_META_EDIT`,
        nombre: 'Editada',
        vigenteDesde: null,
        vigenteHasta: null,
      });
      expect(results[1]).toMatchObject({
        status: 'rejected',
        reason: { code: 'PRIORIDAD_POLITICA_VERSION_CONFLICTO', status: 409 },
      });
    } else {
      expect(row).toMatchObject({ estado: 'ACTIVA', codigoVersion: `${tag}_META` });
      expect(row.vigenteDesde).not.toBeNull();
      expect(row.vigenteHasta).toBeNull();
    }
  }, 60_000);
});
