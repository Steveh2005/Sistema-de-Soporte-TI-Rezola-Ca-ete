import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const integration =
  process.env.INVENTORY_PERMISSION_SQL_INTEGRATION === 'true' ? describe : describe.skip;
const rootMigrationsDirectory = resolve(process.cwd(), 'database/migrations');
const migrationsDirectory = existsSync(rootMigrationsDirectory)
  ? rootMigrationsDirectory
  : resolve(process.cwd(), '../../database/migrations');
const migrationId = '000310_seed_permiso_inventario_bienes_actualizar.sql';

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

integration('seed SQL del permiso de actualización de Bienes', () => {
  let pool: sql.ConnectionPool;

  beforeAll(async () => {
    expect(process.env.MIGRATION_SQL_DATABASE).toBe('REZOLA_SOPORTE_TI_DEV');
    pool = await new sql.ConnectionPool(connectionConfig()).connect();
  }, 30_000);

  afterAll(async () => {
    await pool?.close();
  });

  it('crea un único permiso activo y lo asigna al rol técnico administrador', async () => {
    const result = await pool.request().query(`
      SELECT p.permiso_id, p.codigo, p.nombre, p.ambito_funcional, p.estado,
             COUNT(*) OVER () AS total
      FROM seg.permiso p
      WHERE p.codigo = 'inventario.bienes.actualizar';

      SELECT COUNT(*) AS asignaciones
      FROM seg.rol_permiso rp
      INNER JOIN seg.rol_sistema r ON r.rol_sistema_id = rp.rol_sistema_id
      INNER JOIN seg.permiso p ON p.permiso_id = rp.permiso_id
      WHERE r.codigo = 'administrador'
        AND p.codigo = 'inventario.bienes.actualizar';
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
    ]);
    expect(recordsets[1]!).toEqual([{ asignaciones: 1 }]);
  });

  it('registra la migration con su checksum SHA-256 y permite reejecutar el runner', async () => {
    const ledger = await pool.request().input('migrationId', sql.VarChar(255), migrationId).query(`
        SELECT migration_id, checksum_sha256
        FROM dbo.schema_migration
        WHERE migration_id = @migrationId;
      `);
    expect(ledger.recordset).toHaveLength(1);
    const bytes = await readFile(resolve(migrationsDirectory, migrationId));
    expect(Buffer.from(ledger.recordset[0].checksum_sha256)).toEqual(
      createHash('sha256').update(bytes).digest(),
    );
  });
});
