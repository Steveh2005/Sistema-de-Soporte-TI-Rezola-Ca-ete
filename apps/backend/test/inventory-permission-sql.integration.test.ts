import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrationChecksumMatches } from '../../../database/scripts/migrate/checksum.mjs';

const integration =
  process.env.INVENTORY_PERMISSION_SQL_INTEGRATION === 'true' ? describe : describe.skip;
const rootMigrationsDirectory = resolve(process.cwd(), 'database/migrations');
const migrationsDirectory = existsSync(rootMigrationsDirectory)
  ? rootMigrationsDirectory
  : resolve(process.cwd(), '../../database/migrations');
const migrationIds = [
  '000310_seed_permiso_inventario_bienes_actualizar.sql',
  '000320_seed_permisos_inventario_bienes_base.sql',
] as const;

type Row = Record<string, unknown>;

function connectionConfig(): sql.config {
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
    pool: { min: 0, max: 2 },
  };
}

integration('seeds SQL de permisos de Bienes', () => {
  let pool: sql.ConnectionPool;

  beforeAll(async () => {
    expect(['REZOLA_SOPORTE_TI_M03_TEST', 'REZOLA_SOPORTE_TI_INTEGRATION_TEST']).toContain(
      process.env.MIGRATION_SQL_DATABASE,
    );
    pool = await new sql.ConnectionPool(connectionConfig()).connect();
  }, 30_000);

  afterAll(async () => {
    await pool?.close();
  });

  it('crea un único permiso activo por código y lo asigna al rol técnico administrador', async () => {
    const result = await pool.request().query(`
      SELECT p.permiso_id, p.codigo, p.nombre, p.ambito_funcional, p.estado,
             COUNT(*) OVER (PARTITION BY p.codigo) AS total
      FROM seg.permiso p
      WHERE p.codigo IN (
        'inventario.bienes.consultar',
        'inventario.bienes.crear',
        'inventario.bienes.actualizar'
      )
      ORDER BY p.codigo;

      SELECT p.codigo, COUNT(*) AS asignaciones
      FROM seg.rol_permiso rp
      INNER JOIN seg.rol_sistema r ON r.rol_sistema_id = rp.rol_sistema_id
      INNER JOIN seg.permiso p ON p.permiso_id = rp.permiso_id
      WHERE r.codigo = 'administrador'
        AND p.codigo IN (
          'inventario.bienes.consultar',
          'inventario.bienes.crear',
          'inventario.bienes.actualizar'
        )
      GROUP BY p.codigo
      ORDER BY p.codigo;
    `);
    const recordsets = result.recordsets as unknown as Row[][];
    expect(recordsets[0]!).toEqual([
      expect.objectContaining({
        codigo: 'inventario.bienes.actualizar',
        nombre: 'Actualizar bienes tecnológicos',
        ambito_funcional: 'inventario',
        estado: 'ACTIVO',
        total: 1,
      }),
      expect.objectContaining({
        codigo: 'inventario.bienes.consultar',
        nombre: 'Consultar bienes tecnológicos',
        ambito_funcional: 'inventario',
        estado: 'ACTIVO',
        total: 1,
      }),
      expect.objectContaining({
        codigo: 'inventario.bienes.crear',
        nombre: 'Crear bienes tecnológicos',
        ambito_funcional: 'inventario',
        estado: 'ACTIVO',
        total: 1,
      }),
    ]);
    expect(recordsets[1]!).toEqual([
      { codigo: 'inventario.bienes.actualizar', asignaciones: 1 },
      { codigo: 'inventario.bienes.consultar', asignaciones: 1 },
      { codigo: 'inventario.bienes.crear', asignaciones: 1 },
    ]);
  });

  it('registra ambas migrations con sus checksums SHA-256', async () => {
    const ledger = await pool.request().query(`
      SELECT migration_id, checksum_sha256
      FROM dbo.schema_migration
      WHERE migration_id IN (
        '000310_seed_permiso_inventario_bienes_actualizar.sql',
        '000320_seed_permisos_inventario_bienes_base.sql'
      )
      ORDER BY migration_id;
    `);
    expect(ledger.recordset.map(({ migration_id }) => migration_id)).toEqual(migrationIds);
    for (const row of ledger.recordset) {
      const bytes = await readFile(resolve(migrationsDirectory, row.migration_id));
      expect(migrationChecksumMatches(Buffer.from(row.checksum_sha256), bytes)).toBe(true);
    }
  });
});
