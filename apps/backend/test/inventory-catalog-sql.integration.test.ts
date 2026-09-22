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
  '000220_create_inv_modelo_tecnologico.sql',
  '000230_create_inv_tipo_elemento_caracteristica.sql',
  '000240_create_inv_opcion_caracteristica.sql',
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

integration('persistencia SQL de configuración de Inventario', () => {
  const tag = `INV_CAT_${randomBytes(6).toString('hex').toUpperCase()}`;
  let pool: sql.ConnectionPool;
  let tipoId: number;
  let marcaId: number;
  let unidadMedidaId: number;
  let caracteristicaId: number;

  beforeAll(async () => {
    expect(process.env.MIGRATION_SQL_DATABASE).toBe('REZOLA_SOPORTE_TI_DEV');
    pool = await new sql.ConnectionPool(connectionConfig()).connect();
  }, 30_000);

  afterAll(async () => {
    if (!pool) return;
    await pool.request().input('tag', sql.VarChar(100), tag).query(`
      DELETE FROM inv.opcion_caracteristica WHERE codigo LIKE @tag + '%';
      DELETE tec
      FROM inv.tipo_elemento_caracteristica tec
      INNER JOIN inv.tipo_elemento_tecnologico t
        ON t.tipo_elemento_tecnologico_id = tec.tipo_elemento_tecnologico_id
      WHERE t.codigo LIKE @tag + '%';
      DELETE FROM inv.modelo_tecnologico
      WHERE denominacion LIKE @tag + N'%';
      DELETE FROM inv.caracteristica_tecnica WHERE codigo LIKE @tag + '%';
      DELETE FROM inv.unidad_medida WHERE codigo LIKE @tag + '%';
      DELETE FROM inv.tipo_elemento_tecnologico WHERE codigo LIKE @tag + '%';
      DELETE FROM inv.marca WHERE nombre LIKE @tag + N'%';
    `);
    await pool.close();
  }, 30_000);

  it('registra 000180–000240 en orden con checksums SHA-256 y deja el bloque sin pendientes', async () => {
    const ledger = await pool.request().query(`
      SELECT migration_id, checksum_sha256
      FROM dbo.schema_migration
      WHERE migration_id >= '000180' AND migration_id <= '000240_create_inv_opcion_caracteristica.sql'
      ORDER BY migration_id;
    `);
    expect(ledger.recordset.map(({ migration_id }) => migration_id)).toEqual(migrationIds);
    for (const row of ledger.recordset) {
      const bytes = await readFile(resolve(migrationsDirectory, row.migration_id));
      expect(Buffer.from(row.checksum_sha256)).toEqual(createHash('sha256').update(bytes).digest());
    }
  });

  it('crea las siete tablas con PK, tipos, defaults, índices y rowversion documentados', async () => {
    const schema = await pool.request().query(`
      SELECT t.name AS table_name, c.name AS column_name, ty.name AS type_name,
             c.max_length, c.is_nullable, c.is_identity
      FROM sys.tables t
      INNER JOIN sys.schemas s ON s.schema_id = t.schema_id
      INNER JOIN sys.columns c ON c.object_id = t.object_id
      INNER JOIN sys.types ty ON ty.user_type_id = c.user_type_id
      WHERE s.name = 'inv' AND t.name IN (
        'tipo_elemento_tecnologico', 'marca', 'unidad_medida', 'caracteristica_tecnica',
        'modelo_tecnologico', 'tipo_elemento_caracteristica', 'opcion_caracteristica'
      );
    `);
    const expected = [
      ['tipo_elemento_tecnologico', 'tipo_elemento_tecnologico_id'],
      ['marca', 'marca_id'],
      ['unidad_medida', 'unidad_medida_id'],
      ['caracteristica_tecnica', 'caracteristica_tecnica_id'],
      ['modelo_tecnologico', 'modelo_tecnologico_id'],
      ['opcion_caracteristica', 'opcion_caracteristica_id'],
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
        'ix_caracteristica_tecnica_nombre', 'ix_caracteristica_tecnica_unidad_medida',
        'pk_modelo_tecnologico', 'uq_modelo_tecnologico_tipo_marca_denominacion',
        'uq_modelo_tecnologico_id_tipo_marca', 'ix_modelo_tecnologico_marca_denominacion',
        'pk_tipo_elemento_caracteristica', 'ix_tipo_elemento_caracteristica_tipo_estado_orden',
        'pk_opcion_caracteristica', 'uq_opcion_caracteristica_caracteristica_codigo',
        'uq_opcion_caracteristica_id_caracteristica'
      );
    `);
    expect(indexes.recordset.map(({ name }) => name).sort()).toEqual([
      'ix_caracteristica_tecnica_nombre',
      'ix_caracteristica_tecnica_unidad_medida',
      'ix_modelo_tecnologico_marca_denominacion',
      'ix_tipo_elemento_caracteristica_tipo_estado_orden',
      'ix_tipo_elemento_tecnologico_nombre',
      'ix_unidad_medida_nombre',
      'pk_caracteristica_tecnica',
      'pk_marca',
      'pk_modelo_tecnologico',
      'pk_opcion_caracteristica',
      'pk_tipo_elemento_caracteristica',
      'pk_tipo_elemento_tecnologico',
      'pk_unidad_medida',
      'uq_caracteristica_tecnica_codigo',
      'uq_marca_nombre',
      'uq_modelo_tecnologico_id_tipo_marca',
      'uq_modelo_tecnologico_tipo_marca_denominacion',
      'uq_opcion_caracteristica_caracteristica_codigo',
      'uq_opcion_caracteristica_id_caracteristica',
      'uq_tipo_elemento_tecnologico_codigo',
      'uq_unidad_medida_codigo',
    ]);
    const oldIndex = await pool.request().query(`
      SELECT 1 AS exists_old_index
      FROM sys.indexes i
      INNER JOIN sys.tables t ON t.object_id = i.object_id
      INNER JOIN sys.schemas s ON s.schema_id = t.schema_id
      WHERE s.name = 'inv' AND t.name = 'tipo_elemento_caracteristica'
        AND i.name = 'ix_tipo_elemento_caracteristica_tipo_orden';
    `);
    expect(oldIndex.recordset).toHaveLength(0);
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
    tipoId = tipo.recordset[0].tipo_elemento_tecnologico_id;
    marcaId = marca.recordset[0].marca_id;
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

  it('protege ModeloTecnologico por FKs, unicidad, clave candidata y rowversion', async () => {
    const created = await pool
      .request()
      .input('tipoId', sql.Int, tipoId)
      .input('marcaId', sql.Int, marcaId)
      .input('denominacion', sql.NVarChar(200), `${tag}_MODELO`).query(`
        INSERT INTO inv.modelo_tecnologico
          (tipo_elemento_tecnologico_id, marca_id, denominacion)
        OUTPUT inserted.modelo_tecnologico_id, inserted.estado, inserted.row_version
        VALUES (@tipoId, @marcaId, @denominacion);
      `);
    const modeloId = created.recordset[0].modelo_tecnologico_id;
    const initialVersion = Buffer.from(created.recordset[0].row_version);
    expect(created.recordset[0].estado).toBe('ACTIVO');
    await expect(
      pool
        .request()
        .input('tipoId', sql.Int, tipoId)
        .input('marcaId', sql.Int, marcaId)
        .input('denominacion', sql.NVarChar(200), `${tag}_MODELO`).query(`
          INSERT INTO inv.modelo_tecnologico
            (tipo_elemento_tecnologico_id, marca_id, denominacion)
          VALUES (@tipoId, @marcaId, @denominacion);
        `),
    ).rejects.toThrow(/uq_modelo_tecnologico_tipo_marca_denominacion/i);
    await expect(
      pool.request().input('marcaId', sql.Int, marcaId).query(`
        INSERT INTO inv.modelo_tecnologico
          (tipo_elemento_tecnologico_id, marca_id, denominacion)
        VALUES (-2147483648, @marcaId, N'FK inválida');
      `),
    ).rejects.toThrow(/fk_modelo_tecnologico_tipo/i);
    await expect(
      pool.request().input('tipoId', sql.Int, tipoId).query(`
        INSERT INTO inv.modelo_tecnologico
          (tipo_elemento_tecnologico_id, marca_id, denominacion)
        VALUES (@tipoId, -2147483648, N'FK inválida');
      `),
    ).rejects.toThrow(/fk_modelo_tecnologico_marca/i);
    await expect(
      pool.request().input('tipoId', sql.Int, tipoId).input('marcaId', sql.Int, marcaId).query(`
        INSERT INTO inv.modelo_tecnologico
          (tipo_elemento_tecnologico_id, marca_id, denominacion, estado)
        VALUES (@tipoId, @marcaId, N'Estado inválido', 'ACTIVA');
      `),
    ).rejects.toThrow(/ck_modelo_tecnologico_estado/i);
    const updated = await pool.request().input('modeloId', sql.Int, modeloId).query(`
      UPDATE inv.modelo_tecnologico SET denominacion = denominacion + N'_ACTUALIZADO'
      OUTPUT inserted.row_version
      WHERE modelo_tecnologico_id = @modeloId;
    `);
    expect(Buffer.from(updated.recordset[0].row_version)).not.toEqual(initialVersion);
  });

  it('protege TipoElementoCaracteristica por PK compuesta, FKs, defaults y checks', async () => {
    const created = await pool
      .request()
      .input('tipoId', sql.Int, tipoId)
      .input('caracteristicaId', sql.Int, caracteristicaId).query(`
        INSERT INTO inv.tipo_elemento_caracteristica
          (tipo_elemento_tecnologico_id, caracteristica_tecnica_id)
        OUTPUT inserted.es_obligatoria, inserted.participa_diferenciacion_componente,
               inserted.orden, inserted.estado, inserted.row_version
        VALUES (@tipoId, @caracteristicaId);
      `);
    expect(created.recordset[0]).toMatchObject({
      es_obligatoria: false,
      participa_diferenciacion_componente: false,
      orden: 1,
      estado: 'ACTIVO',
    });
    expect(Buffer.from(created.recordset[0].row_version)).toHaveLength(8);
    const characteristicForChecks = await pool.request().input('tag', sql.VarChar(100), tag).query(`
        INSERT INTO inv.caracteristica_tecnica(codigo, nombre, tipo_valor)
        OUTPUT inserted.caracteristica_tecnica_id
        VALUES (@tag + '_CHECKS', N'Característica para checks', 'TEXTO');
      `);
    const characteristicForChecksId =
      characteristicForChecks.recordset[0].caracteristica_tecnica_id;
    await expect(
      pool
        .request()
        .input('tipoId', sql.Int, tipoId)
        .input('caracteristicaId', sql.Int, caracteristicaId).query(`
          INSERT INTO inv.tipo_elemento_caracteristica
            (tipo_elemento_tecnologico_id, caracteristica_tecnica_id)
          VALUES (@tipoId, @caracteristicaId);
        `),
    ).rejects.toThrow(/pk_tipo_elemento_caracteristica/i);
    await expect(
      pool.request().input('caracteristicaId', sql.Int, caracteristicaId).query(`
        INSERT INTO inv.tipo_elemento_caracteristica
          (tipo_elemento_tecnologico_id, caracteristica_tecnica_id)
        VALUES (-2147483648, @caracteristicaId);
      `),
    ).rejects.toThrow(/fk_tipo_elemento_caracteristica_tipo/i);
    await expect(
      pool.request().input('tipoId', sql.Int, tipoId).query(`
        INSERT INTO inv.tipo_elemento_caracteristica
          (tipo_elemento_tecnologico_id, caracteristica_tecnica_id)
        VALUES (@tipoId, -2147483648);
      `),
    ).rejects.toThrow(/fk_tipo_elemento_caracteristica_caracteristica/i);
    await expect(
      pool
        .request()
        .input('tipoId', sql.Int, tipoId)
        .input('caracteristicaId', sql.Int, characteristicForChecksId).query(`
          INSERT INTO inv.tipo_elemento_caracteristica
            (tipo_elemento_tecnologico_id, caracteristica_tecnica_id, orden)
          VALUES (@tipoId, @caracteristicaId, 0);
        `),
    ).rejects.toThrow(/ck_tipo_elemento_caracteristica_orden/i);
    await expect(
      pool
        .request()
        .input('tipoId', sql.Int, tipoId)
        .input('caracteristicaId', sql.Int, characteristicForChecksId).query(`
          INSERT INTO inv.tipo_elemento_caracteristica
            (tipo_elemento_tecnologico_id, caracteristica_tecnica_id, estado)
          VALUES (@tipoId, @caracteristicaId, 'ACTIVA');
        `),
    ).rejects.toThrow(/ck_tipo_elemento_caracteristica_estado/i);
  });

  it('protege OpcionCaracteristica por FK, unicidad, clave candidata, checks y rowversion', async () => {
    const created = await pool
      .request()
      .input('caracteristicaId', sql.Int, caracteristicaId)
      .input('codigo', sql.VarChar(100), `${tag}_OPCION`).query(`
        INSERT INTO inv.opcion_caracteristica(caracteristica_tecnica_id, codigo, nombre)
        OUTPUT inserted.opcion_caracteristica_id, inserted.estado, inserted.row_version
        VALUES (@caracteristicaId, @codigo, N'Opción de prueba');
      `);
    const opcionId = created.recordset[0].opcion_caracteristica_id;
    const initialVersion = Buffer.from(created.recordset[0].row_version);
    expect(created.recordset[0].estado).toBe('ACTIVO');
    await expect(
      pool
        .request()
        .input('caracteristicaId', sql.Int, caracteristicaId)
        .input('codigo', sql.VarChar(100), `${tag}_OPCION`).query(`
          INSERT INTO inv.opcion_caracteristica(caracteristica_tecnica_id, codigo, nombre)
          VALUES (@caracteristicaId, @codigo, N'Duplicada');
        `),
    ).rejects.toThrow(/uq_opcion_caracteristica_caracteristica_codigo/i);
    await expect(
      pool.request().input('codigo', sql.VarChar(100), `${tag}_FK_INVALIDA`).query(`
        INSERT INTO inv.opcion_caracteristica(caracteristica_tecnica_id, codigo, nombre)
        VALUES (-2147483648, @codigo, N'Inválida');
      `),
    ).rejects.toThrow(/fk_opcion_caracteristica_caracteristica/i);
    await expect(
      pool.request().input('caracteristicaId', sql.Int, caracteristicaId).query(`
        INSERT INTO inv.opcion_caracteristica(caracteristica_tecnica_id, codigo, nombre)
        VALUES (@caracteristicaId, '   ', N'Inválida');
      `),
    ).rejects.toThrow(/ck_opcion_caracteristica_codigo_no_vacio/i);
    await expect(
      pool
        .request()
        .input('caracteristicaId', sql.Int, caracteristicaId)
        .input('codigo', sql.VarChar(100), `${tag}_NOMBRE_VACIO`).query(`
          INSERT INTO inv.opcion_caracteristica(caracteristica_tecnica_id, codigo, nombre)
          VALUES (@caracteristicaId, @codigo, N'   ');
        `),
    ).rejects.toThrow(/ck_opcion_caracteristica_nombre_no_vacio/i);
    await expect(
      pool
        .request()
        .input('caracteristicaId', sql.Int, caracteristicaId)
        .input('codigo', sql.VarChar(100), `${tag}_ESTADO_INVALIDO`).query(`
          INSERT INTO inv.opcion_caracteristica(caracteristica_tecnica_id, codigo, nombre, estado)
          VALUES (@caracteristicaId, @codigo, N'Inválida', 'ACTIVA');
        `),
    ).rejects.toThrow(/ck_opcion_caracteristica_estado/i);
    const updated = await pool.request().input('opcionId', sql.Int, opcionId).query(`
      UPDATE inv.opcion_caracteristica SET nombre = N'Opción actualizada'
      OUTPUT inserted.row_version
      WHERE opcion_caracteristica_id = @opcionId;
    `);
    expect(Buffer.from(updated.recordset[0].row_version)).not.toEqual(initialVersion);
  });

  it('declara las claves candidatas compuestas y FKs sin cascade', async () => {
    const indexes = await pool.request().query(`
      SELECT i.name, ic.key_ordinal, c.name AS column_name
      FROM sys.indexes i
      INNER JOIN sys.index_columns ic
        ON ic.object_id = i.object_id AND ic.index_id = i.index_id
      INNER JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
      INNER JOIN sys.tables t ON t.object_id = i.object_id
      INNER JOIN sys.schemas s ON s.schema_id = t.schema_id
      WHERE s.name = 'inv' AND i.name IN (
        'uq_modelo_tecnologico_id_tipo_marca',
        'uq_opcion_caracteristica_id_caracteristica',
        'ix_tipo_elemento_caracteristica_tipo_estado_orden'
      ) AND ic.key_ordinal > 0
      ORDER BY i.name, ic.key_ordinal;
    `);
    expect(indexes.recordset).toEqual([
      {
        name: 'ix_tipo_elemento_caracteristica_tipo_estado_orden',
        key_ordinal: 1,
        column_name: 'tipo_elemento_tecnologico_id',
      },
      {
        name: 'ix_tipo_elemento_caracteristica_tipo_estado_orden',
        key_ordinal: 2,
        column_name: 'estado',
      },
      {
        name: 'ix_tipo_elemento_caracteristica_tipo_estado_orden',
        key_ordinal: 3,
        column_name: 'orden',
      },
      {
        name: 'uq_modelo_tecnologico_id_tipo_marca',
        key_ordinal: 1,
        column_name: 'modelo_tecnologico_id',
      },
      {
        name: 'uq_modelo_tecnologico_id_tipo_marca',
        key_ordinal: 2,
        column_name: 'tipo_elemento_tecnologico_id',
      },
      { name: 'uq_modelo_tecnologico_id_tipo_marca', key_ordinal: 3, column_name: 'marca_id' },
      {
        name: 'uq_opcion_caracteristica_id_caracteristica',
        key_ordinal: 1,
        column_name: 'opcion_caracteristica_id',
      },
      {
        name: 'uq_opcion_caracteristica_id_caracteristica',
        key_ordinal: 2,
        column_name: 'caracteristica_tecnica_id',
      },
    ]);
    const foreignKeys = await pool.request().query(`
      SELECT fk.name, fk.delete_referential_action, fk.update_referential_action
      FROM sys.foreign_keys fk
      INNER JOIN sys.tables t ON t.object_id = fk.parent_object_id
      INNER JOIN sys.schemas s ON s.schema_id = t.schema_id
      WHERE s.name = 'inv' AND fk.name IN (
        'fk_modelo_tecnologico_tipo', 'fk_modelo_tecnologico_marca',
        'fk_tipo_elemento_caracteristica_tipo', 'fk_tipo_elemento_caracteristica_caracteristica',
        'fk_opcion_caracteristica_caracteristica'
      );
    `);
    expect(foreignKeys.recordset).toHaveLength(5);
    for (const foreignKey of foreignKeys.recordset) {
      expect(foreignKey).toMatchObject({
        delete_referential_action: 0,
        update_referential_action: 0,
      });
    }
  });
});
