import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrationChecksumMatches } from '../../../database/scripts/migrate/checksum.mjs';

const integration =
  process.env.SUPPORT_PRIORITY_PERMISSION_SQL_INTEGRATION === 'true' ? describe : describe.skip;
const migrationIds = [
  '000460_seed_permisos_soporte_prioridad.sql',
  '000470_grant_support_priority_runtime_permissions.sql',
  '000490_grant_sop_seq_codigo_incidencia_runtime.sql',
] as const;
const migrationsDirectory = resolve(__dirname, '../../../database/migrations');
const codes = [
  'soporte.solicitudes.consultar',
  'soporte.solicitudes.crear',
  'soporte.solicitudes.actualizar',
  'soporte.incidencias.consultar',
  'soporte.incidencias.crear',
  'soporte.incidencias.actualizar',
  'soporte.incidencias.estado.cambiar',
  'soporte.incidencias.prioridad.ajustar',
  'soporte.clasificaciones.administrar',
  'prioridad.politicas.consultar',
  'prioridad.politicas.administrar',
] as const;
type Row = Record<string, unknown>;

function connectionConfig(prefix: 'MIGRATION_SQL' | 'SQL'): sql.config {
  return {
    server: process.env[`${prefix}_SERVER`]!,
    port: Number(process.env[`${prefix}_PORT`] ?? '1433'),
    database: process.env[`${prefix}_DATABASE`]!,
    user: process.env[`${prefix}_USER`]!,
    password: process.env[`${prefix}_PASSWORD`]!,
    options: {
      encrypt: process.env[`${prefix}_ENCRYPT`] !== 'false',
      trustServerCertificate: process.env[`${prefix}_TRUST_SERVER_CERTIFICATE`] === 'true',
      useUTC: true,
    },
  };
}

integration('permisos y grants SQL de Soporte y Prioridad', () => {
  let migrator: sql.ConnectionPool;
  let runtime: sql.ConnectionPool;

  beforeAll(async () => {
    migrator = await new sql.ConnectionPool(connectionConfig('MIGRATION_SQL')).connect();
    runtime = await new sql.ConnectionPool(connectionConfig('SQL')).connect();
  }, 30_000);
  afterAll(async () => {
    await migrator?.close();
    await runtime?.close();
  });

  it('siembra exactamente los once permisos activos y una asociación al administrador', async () => {
    const listed = codes.map((code) => `'${code}'`).join(',');
    const result = await migrator.request().query(`
      SELECT codigo, ambito_funcional, estado, COUNT(*) OVER (PARTITION BY codigo) AS total
      FROM seg.permiso WHERE codigo IN (${listed}) ORDER BY codigo;
      SELECT p.codigo, COUNT(*) AS total
      FROM seg.rol_permiso rp
      INNER JOIN seg.rol_sistema r ON r.rol_sistema_id = rp.rol_sistema_id
      INNER JOIN seg.permiso p ON p.permiso_id = rp.permiso_id
      WHERE r.codigo = 'administrador' AND p.codigo IN (${listed})
      GROUP BY p.codigo ORDER BY p.codigo;
      SELECT codigo FROM seg.permiso WHERE codigo = 'soporte.incidencias.determinar-prioridad';
    `);
    const recordsets = result.recordsets as unknown as Row[][];
    expect(recordsets[0]).toHaveLength(11);
    expect(recordsets[0]!.every((row) => row.estado === 'ACTIVO' && row.total === 1)).toBe(true);
    expect(recordsets[1]).toHaveLength(11);
    expect(recordsets[1]!.every((row) => row.total === 1)).toBe(true);
    expect(recordsets[2]).toEqual([]);
  });

  it('registra checksums y concede exactamente los grants runtime mínimos', async () => {
    const ledger = await migrator.request().query(`
      SELECT migration_id, checksum_sha256 FROM dbo.schema_migration
      WHERE migration_id IN ('${migrationIds[0]}', '${migrationIds[1]}', '${migrationIds[2]}') ORDER BY migration_id;
    `);
    expect(ledger.recordset.map((row) => row.migration_id)).toEqual(migrationIds);
    for (const row of ledger.recordset) {
      expect(
        migrationChecksumMatches(
          Buffer.from(row.checksum_sha256),
          await readFile(resolve(migrationsDirectory, row.migration_id)),
        ),
      ).toBe(true);
    }
    const permissions = await runtime.request().query(`
      SELECT
        HAS_PERMS_BY_NAME('sop.solicitud_soporte', 'OBJECT', 'SELECT') AS solicitud_select,
        HAS_PERMS_BY_NAME('sop.solicitud_soporte', 'OBJECT', 'INSERT') AS solicitud_insert,
        HAS_PERMS_BY_NAME('sop.solicitud_soporte', 'OBJECT', 'UPDATE') AS solicitud_update,
        HAS_PERMS_BY_NAME('sop.solicitud_soporte', 'OBJECT', 'DELETE') AS solicitud_delete,
        HAS_PERMS_BY_NAME('sop.clasificacion_incidencia', 'OBJECT', 'SELECT') AS clasificacion_select,
        HAS_PERMS_BY_NAME('sop.clasificacion_incidencia', 'OBJECT', 'INSERT') AS clasificacion_insert,
        HAS_PERMS_BY_NAME('sop.clasificacion_incidencia', 'OBJECT', 'UPDATE') AS clasificacion_update,
        HAS_PERMS_BY_NAME('sop.clasificacion_incidencia', 'OBJECT', 'DELETE') AS clasificacion_delete,
        HAS_PERMS_BY_NAME('sop.incidencia', 'OBJECT', 'SELECT') AS incidencia_select,
        HAS_PERMS_BY_NAME('sop.incidencia', 'OBJECT', 'INSERT') AS incidencia_insert,
        HAS_PERMS_BY_NAME('sop.incidencia', 'OBJECT', 'UPDATE') AS incidencia_update,
        HAS_PERMS_BY_NAME('sop.incidencia', 'OBJECT', 'DELETE') AS incidencia_delete,
        HAS_PERMS_BY_NAME('sop.cambio_estado_incidencia', 'OBJECT', 'SELECT') AS estado_select,
        HAS_PERMS_BY_NAME('sop.cambio_estado_incidencia', 'OBJECT', 'INSERT') AS estado_insert,
        HAS_PERMS_BY_NAME('sop.cambio_estado_incidencia', 'OBJECT', 'UPDATE') AS estado_update,
        HAS_PERMS_BY_NAME('sop.cambio_estado_incidencia', 'OBJECT', 'DELETE') AS estado_delete,
        HAS_PERMS_BY_NAME('sop.determinacion_prioridad_incidencia', 'OBJECT', 'SELECT') AS determinacion_select,
        HAS_PERMS_BY_NAME('sop.determinacion_prioridad_incidencia', 'OBJECT', 'INSERT') AS determinacion_insert,
        HAS_PERMS_BY_NAME('sop.determinacion_prioridad_incidencia', 'OBJECT', 'UPDATE') AS determinacion_update,
        HAS_PERMS_BY_NAME('sop.determinacion_prioridad_incidencia', 'OBJECT', 'DELETE') AS determinacion_delete,
        HAS_PERMS_BY_NAME('cfg.politica_prioridad_incidencia', 'OBJECT', 'SELECT') AS politica_select,
        HAS_PERMS_BY_NAME('cfg.politica_prioridad_incidencia', 'OBJECT', 'INSERT') AS politica_insert,
        HAS_PERMS_BY_NAME('cfg.politica_prioridad_incidencia', 'OBJECT', 'UPDATE') AS politica_update,
        HAS_PERMS_BY_NAME('cfg.politica_prioridad_incidencia', 'OBJECT', 'DELETE') AS politica_delete,
        HAS_PERMS_BY_NAME('cfg.regla_politica_prioridad', 'OBJECT', 'SELECT') AS regla_select,
        HAS_PERMS_BY_NAME('cfg.regla_politica_prioridad', 'OBJECT', 'INSERT') AS regla_insert,
        HAS_PERMS_BY_NAME('cfg.regla_politica_prioridad', 'OBJECT', 'UPDATE') AS regla_update,
        HAS_PERMS_BY_NAME('cfg.regla_politica_prioridad', 'OBJECT', 'DELETE') AS regla_delete,
        HAS_PERMS_BY_NAME('sop.seq_codigo_incidencia', 'OBJECT', 'UPDATE') AS secuencia_update,
        HAS_PERMS_BY_NAME('sop.seq_codigo_incidencia', 'OBJECT', 'SELECT') AS secuencia_select;
    `);
    expect(permissions.recordset[0]).toEqual({
      solicitud_select: 1,
      solicitud_insert: 1,
      solicitud_update: 1,
      solicitud_delete: 0,
      clasificacion_select: 1,
      clasificacion_insert: 1,
      clasificacion_update: 1,
      clasificacion_delete: 0,
      incidencia_select: 1,
      incidencia_insert: 1,
      incidencia_update: 1,
      incidencia_delete: 0,
      estado_select: 1,
      estado_insert: 1,
      estado_update: 0,
      estado_delete: 0,
      determinacion_select: 1,
      determinacion_insert: 1,
      determinacion_update: 0,
      determinacion_delete: 0,
      politica_select: 1,
      politica_insert: 1,
      politica_update: 1,
      politica_delete: 0,
      regla_select: 1,
      regla_insert: 1,
      regla_update: 1,
      regla_delete: 0,
      secuencia_update: 1,
      secuencia_select: 0,
    });
    await expect(
      runtime.request().query('SELECT NEXT VALUE FOR sop.seq_codigo_incidencia AS correlativo;'),
    ).resolves.toMatchObject({ recordset: [{ correlativo: expect.anything() }] });
  });
});
