import { createHash, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const integration =
  process.env.INVENTORY_CATALOG_SQL_INTEGRATION === 'true' ? describe : describe.skip;
const rootMigrationsDirectory = resolve(process.cwd(), 'database/migrations');
const migrationsDirectory = existsSync(rootMigrationsDirectory)
  ? rootMigrationsDirectory
  : resolve(process.cwd(), '../../database/migrations');
const migrationIds = [
  '000180_create_inv_tipo_elemento_tecnologico.sql',
  '000190_create_inv_marca.sql',
  '000200_create_inv_unidad_medida.sql',
  '000210_create_inv_caracteristica_tecnica.sql',
] as const;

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

integration('persistencia SQL de catálogos base de Inventario', () => {
  const tag = `INV_CAT_${randomBytes(6).toString('hex').toUpperCase()}`;
  let pool: sql.ConnectionPool;
  let unidadMedidaId: number;
  let caracteristicaId: number;

  beforeAll(async () => {
    expect(process.env.MIGRATION_SQL_DATABASE).toBe('REZOLA_SOPORTE_TI_DEV');
    pool = await new sql.ConnectionPool(connectionConfig()).connect();
  }, 30_000);

  afterAll(async () => {
    if (!pool) return;
    await pool.request().input('tag', sql.VarChar(100), tag).query(`
      DELETE FROM inv.caracteristica_tecnica WHERE codigo LIKE @tag + '%';
      DELETE FROM inv.unidad_medida WHERE codigo LIKE @tag + '%';
      DELETE FROM inv.tipo_elemento_tecnologico WHERE codigo LIKE @tag + '%';
      DELETE FROM inv.marca WHERE nombre LIKE @tag + N'%';
    `);
    await pool.close();
  }, 30_000);

  it('registra 000180–000210 en orden con checksums SHA-256 y deja el bloque sin pendientes', async () => {
    const ledger = await pool.request().query(`
      SELECT migration_id, checksum_sha256
      FROM dbo.schema_migration
      WHERE migration_id >= '000180' AND migration_id <= '000210_create_inv_caracteristica_tecnica.sql'
      ORDER BY migration_id;
    `);
    expect(ledger.recordset.map(({ migration_id }) => migration_id)).toEqual(migrationIds);
    for (const row of ledger.recordset) {
      const bytes = await readFile(resolve(migrationsDirectory, row.migration_id));
      expect(Buffer.from(row.checksum_sha256)).toEqual(createHash('sha256').update(bytes).digest());
    }
  });

  it('crea las cuatro tablas con PK, tipos, defaults, índices y rowversion documentados', async () => {
    const schema = await pool.request().query(`
      SELECT t.name AS table_name, c.name AS column_name, ty.name AS type_name,
             c.max_length, c.is_nullable, c.is_identity
      FROM sys.tables t
      INNER JOIN sys.schemas s ON s.schema_id = t.schema_id
      INNER JOIN sys.columns c ON c.object_id = t.object_id
      INNER JOIN sys.types ty ON ty.user_type_id = c.user_type_id
      WHERE s.name = 'inv' AND t.name IN (
        'tipo_elemento_tecnologico', 'marca', 'unidad_medida', 'caracteristica_tecnica'
      );
    `);
    const expected = [
      ['tipo_elemento_tecnologico', 'tipo_elemento_tecnologico_id'],
      ['marca', 'marca_id'],
      ['unidad_medida', 'unidad_medida_id'],
      ['caracteristica_tecnica', 'caracteristica_tecnica_id'],
    ];
    for (const [table, identity] of expected) {
      const id = schema.recordset.find(
        (row) => row.table_name === table && row.column_name === identity,
      );
      const rowVersion = schema.recordset.find(
        (row) => row.table_name === table && row.column_name === 'row_version',
      );
      expect(id).toMatchObject({ type_name: 'int', is_nullable: false, is_identity: true });
      expect(rowVersion).toMatchObject({
        type_name: 'timestamp',
        is_nullable: false,
      });
    }

    const indexes = await pool.request().query(`
      SELECT i.name
      FROM sys.indexes i
      INNER JOIN sys.tables t ON t.object_id = i.object_id
      INNER JOIN sys.schemas s ON s.schema_id = t.schema_id
      WHERE s.name = 'inv' AND i.name IN (
        'pk_tipo_elemento_tecnologico', 'uq_tipo_elemento_tecnologico_codigo',
        'ix_tipo_elemento_tecnologico_nombre', 'pk_marca', 'uq_marca_nombre',
        'pk_unidad_medida', 'uq_unidad_medida_codigo', 'ix_unidad_medida_nombre',
        'pk_caracteristica_tecnica', 'uq_caracteristica_tecnica_codigo',
        'ix_caracteristica_tecnica_nombre', 'ix_caracteristica_tecnica_unidad_medida'
      );
    `);
    expect(indexes.recordset.map(({ name }) => name).sort()).toEqual([
      'ix_caracteristica_tecnica_nombre',
      'ix_caracteristica_tecnica_unidad_medida',
      'ix_tipo_elemento_tecnologico_nombre',
      'ix_unidad_medida_nombre',
      'pk_caracteristica_tecnica',
      'pk_marca',
      'pk_tipo_elemento_tecnologico',
      'pk_unidad_medida',
      'uq_caracteristica_tecnica_codigo',
      'uq_marca_nombre',
      'uq_tipo_elemento_tecnologico_codigo',
      'uq_unidad_medida_codigo',
    ]);
  });

  it('aplica defaults, unicidad y CHECK de estado en los catálogos', async () => {
    const tipo = await pool.request().input('tag', sql.VarChar(100), tag).query(`
      INSERT INTO inv.tipo_elemento_tecnologico(codigo, nombre)
      OUTPUT inserted.tipo_elemento_tecnologico_id, inserted.estado, inserted.row_version
      VALUES (@tag + '_TIPO', N'Tipo de prueba');
    `);
    const marca = await pool.request().input('tag', sql.VarChar(100), tag).query(`
      INSERT INTO inv.marca(nombre)
      OUTPUT inserted.marca_id, inserted.estado, inserted.row_version
      VALUES (@tag + N'_MARCA');
    `);
    const unidadMedida = await pool.request().input('tag', sql.VarChar(100), tag).query(`
      INSERT INTO inv.unidad_medida(codigo, nombre, simbolo)
      OUTPUT inserted.unidad_medida_id, inserted.estado, inserted.row_version
      VALUES (@tag + '_UM', N'Unidad de prueba', N'u');
    `);
    const inserted = [tipo.recordset[0], marca.recordset[0], unidadMedida.recordset[0]];
    for (const value of inserted) {
      expect(value).toMatchObject({ estado: 'ACTIVO' });
      expect(Buffer.from(value.row_version)).toHaveLength(8);
    }
    unidadMedidaId = unidadMedida.recordset[0].unidad_medida_id;
    await expect(
      pool.request().input('tag', sql.VarChar(100), tag).query(`
        INSERT INTO inv.tipo_elemento_tecnologico(codigo, nombre, estado)
        VALUES (@tag + '_TIPO', N'Duplicado', 'ACTIVO');
      `),
    ).rejects.toThrow(/uq_tipo_elemento_tecnologico_codigo/i);
    await expect(
      pool.request().input('tag', sql.VarChar(100), tag).query(`
        INSERT INTO inv.marca(nombre, estado) VALUES (@tag + N'_ESTADO', 'ACTIVA');
      `),
    ).rejects.toThrow(/ck_marca_estado/i);
    await expect(
      pool.request().input('tag', sql.VarChar(100), tag).query(`
        INSERT INTO inv.unidad_medida(codigo, nombre, simbolo, estado)
        VALUES (@tag + '_UM_ESTADO', N'Inválida', N'i', 'ACTIVA');
      `),
    ).rejects.toThrow(/ck_unidad_medida_estado/i);
  });

  it('aplica tipo_valor, unidad_medida, FK sin cascade y rowversion en Característica', async () => {
    const created = await pool
      .request()
      .input('tag', sql.VarChar(100), tag)
      .input('unidadMedidaId', sql.Int, unidadMedidaId).query(`
        INSERT INTO inv.caracteristica_tecnica
          (codigo, nombre, tipo_valor, unidad_medida_id)
        OUTPUT inserted.caracteristica_tecnica_id, inserted.estado, inserted.row_version
        VALUES (@tag + '_DECIMAL', N'Característica decimal', 'DECIMAL', @unidadMedidaId);
      `);
    caracteristicaId = created.recordset[0].caracteristica_tecnica_id;
    const initialVersion = Buffer.from(created.recordset[0].row_version);
    expect(created.recordset[0].estado).toBe('ACTIVO');
    await expect(
      pool.request().input('tag', sql.VarChar(100), tag).query(`
        INSERT INTO inv.caracteristica_tecnica(codigo, nombre, tipo_valor)
        VALUES (@tag + '_TIPO_INVALIDO', N'Inválida', 'LISTA');
      `),
    ).rejects.toThrow(/ck_caracteristica_tecnica_tipo_valor/i);
    await expect(
      pool
        .request()
        .input('tag', sql.VarChar(100), tag)
        .input('unidadMedidaId', sql.Int, unidadMedidaId).query(`
          INSERT INTO inv.caracteristica_tecnica(codigo, nombre, tipo_valor, unidad_medida_id)
          VALUES (@tag + '_TEXTO_CON_UNIDAD', N'Inválida', 'TEXTO', @unidadMedidaId);
        `),
    ).rejects.toThrow(/ck_caracteristica_tecnica_unidad_medida/i);
    await expect(
      pool.request().input('tag', sql.VarChar(100), tag).query(`
        INSERT INTO inv.caracteristica_tecnica(codigo, nombre, tipo_valor, unidad_medida_id)
        VALUES (@tag + '_FK_INVALIDA', N'Inválida', 'ENTERO', -2147483648);
      `),
    ).rejects.toThrow(/fk_caracteristica_tecnica_unidad_medida/i);
    await expect(
      pool.request().input('unidadMedidaId', sql.Int, unidadMedidaId).query(`
        DELETE FROM inv.unidad_medida WHERE unidad_medida_id = @unidadMedidaId;
      `),
    ).rejects.toThrow(/fk_caracteristica_tecnica_unidad_medida/i);
    const updated = await pool.request().input('id', sql.Int, caracteristicaId).query(`
      UPDATE inv.caracteristica_tecnica SET descripcion = N'Actualizada'
      OUTPUT inserted.row_version
      WHERE caracteristica_tecnica_id = @id;
    `);
    expect(Buffer.from(updated.recordset[0].row_version)).not.toEqual(initialVersion);
  });
});
