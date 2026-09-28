import { createHash, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const integration =
  process.env.INVENTORY_RUNTIME_PERMISSION_SQL_INTEGRATION === 'true' ? describe : describe.skip;
const rootMigrationsDirectory = resolve(process.cwd(), 'database/migrations');
const migrationsDirectory = existsSync(rootMigrationsDirectory)
  ? rootMigrationsDirectory
  : resolve(process.cwd(), '../../database/migrations');
const migrationId = '000330_grant_inventory_asset_runtime_permissions.sql';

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

integration('permisos runtime de Bienes de Inventario', () => {
  const tag = `INV_RUNTIME_${randomBytes(6).toString('hex').toUpperCase()}`;
  let migrator: sql.ConnectionPool;
  let runtime: sql.ConnectionPool;
  let tipoId: number;
  let caracteristicaId: number;

  beforeAll(async () => {
    expect(process.env.MIGRATION_SQL_DATABASE).toBe('REZOLA_SOPORTE_TI_DEV');
    expect(process.env.SQL_DATABASE).toBe('REZOLA_SOPORTE_TI_DEV');
    migrator = await new sql.ConnectionPool(connectionConfig('MIGRATION_SQL')).connect();
    runtime = await new sql.ConnectionPool(connectionConfig('SQL')).connect();
    const fixture = await migrator.request().input('tag', sql.VarChar(100), tag).query(`
      INSERT INTO inv.tipo_elemento_tecnologico(codigo, nombre, descripcion, estado)
      VALUES (@tag + '_TIPO', @tag + N' Tipo', NULL, 'ACTIVO');
      DECLARE @tipo_id INT = SCOPE_IDENTITY();
      INSERT INTO inv.caracteristica_tecnica(codigo, nombre, descripcion, tipo_valor, unidad_medida_id, estado)
      VALUES (@tag + '_CARACTERISTICA', @tag + N' CaracterÃ­stica', NULL, 'TEXTO', NULL, 'ACTIVO');
      DECLARE @caracteristica_id INT = SCOPE_IDENTITY();
      INSERT INTO inv.tipo_elemento_caracteristica
        (tipo_elemento_tecnologico_id, caracteristica_tecnica_id, es_obligatoria, participa_diferenciacion_componente, orden, estado)
      VALUES (@tipo_id, @caracteristica_id, 0, 0, 1, 'ACTIVO');
      SELECT @tipo_id AS tipoId, @caracteristica_id AS caracteristicaId;
    `);
    ({ tipoId, caracteristicaId } = fixture.recordset[0]);
  }, 30_000);

  afterAll(async () => {
    if (migrator) {
      await migrator.request().input('tag', sql.VarChar(100), tag).query(`
        DELETE v FROM inv.valor_caracteristica_bien v
        INNER JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id = v.bien_tecnologico_id
        WHERE b.descripcion_institucional LIKE @tag + N'%';
        DELETE FROM inv.bien_tecnologico WHERE descripcion_institucional LIKE @tag + N'%';
        DELETE tc FROM inv.tipo_elemento_caracteristica tc
        INNER JOIN inv.caracteristica_tecnica c ON c.caracteristica_tecnica_id = tc.caracteristica_tecnica_id
        WHERE c.codigo LIKE @tag + '%';
        DELETE FROM inv.caracteristica_tecnica WHERE codigo LIKE @tag + '%';
        DELETE FROM inv.tipo_elemento_tecnologico WHERE codigo LIKE @tag + '%';
      `);
      await migrator.close();
    }
    if (runtime) await runtime.close();
  }, 30_000);

  it('registra el checksum de la migration y concede solo el conjunto positivo requerido', async () => {
    const ledger = await migrator.request().query(`
      SELECT checksum_sha256 FROM dbo.schema_migration WHERE migration_id = '${migrationId}';
    `);
    expect(ledger.recordset).toHaveLength(1);
    const bytes = await readFile(resolve(migrationsDirectory, migrationId));
    expect(Buffer.from(ledger.recordset[0].checksum_sha256)).toEqual(
      createHash('sha256').update(bytes).digest(),
    );

    const permissions = await runtime.request().query(`
      SELECT
        HAS_PERMS_BY_NAME('inv.tipo_elemento_tecnologico', 'OBJECT', 'SELECT') AS tipoSelect,
        HAS_PERMS_BY_NAME('inv.marca', 'OBJECT', 'SELECT') AS marcaSelect,
        HAS_PERMS_BY_NAME('inv.modelo_tecnologico', 'OBJECT', 'SELECT') AS modeloSelect,
        HAS_PERMS_BY_NAME('inv.unidad_medida', 'OBJECT', 'SELECT') AS unidadMedidaSelect,
        HAS_PERMS_BY_NAME('inv.caracteristica_tecnica', 'OBJECT', 'SELECT') AS caracteristicaSelect,
        HAS_PERMS_BY_NAME('inv.tipo_elemento_caracteristica', 'OBJECT', 'SELECT') AS configuracionSelect,
        HAS_PERMS_BY_NAME('inv.opcion_caracteristica', 'OBJECT', 'SELECT') AS opcionSelect,
        HAS_PERMS_BY_NAME('inv.bien_tecnologico', 'OBJECT', 'SELECT') AS bienSelect,
        HAS_PERMS_BY_NAME('inv.bien_tecnologico', 'OBJECT', 'INSERT') AS bienInsert,
        HAS_PERMS_BY_NAME('inv.bien_tecnologico', 'OBJECT', 'UPDATE') AS bienUpdate,
        HAS_PERMS_BY_NAME('inv.valor_caracteristica_bien', 'OBJECT', 'SELECT') AS valorSelect,
        HAS_PERMS_BY_NAME('inv.valor_caracteristica_bien', 'OBJECT', 'INSERT') AS valorInsert,
        HAS_PERMS_BY_NAME('inv.valor_caracteristica_bien', 'OBJECT', 'UPDATE') AS valorUpdate;
    `);
    expect(permissions.recordset[0]).toMatchObject({
      tipoSelect: 1,
      marcaSelect: 1,
      modeloSelect: 1,
      unidadMedidaSelect: 1,
      caracteristicaSelect: 1,
      configuracionSelect: 1,
      opcionSelect: 1,
      bienSelect: 1,
      bienInsert: 1,
      bienUpdate: 1,
      valorSelect: 1,
      valorInsert: 1,
      valorUpdate: 1,
    });
  });

  it('permite DML runtime aprobado y lo revierte completamente', async () => {
    const transaction = new sql.Transaction(runtime);
    await transaction.begin();
    try {
      const bien = await new sql.Request(transaction)
        .input('tipo', sql.Int, tipoId)
        .input('descripcion', sql.NVarChar(500), `${tag} Bien runtime`).query(`
        INSERT INTO inv.bien_tecnologico
          (tipo_elemento_tecnologico_id, marca_id, modelo_tecnologico_id, descripcion_institucional, color, fecha_adquisicion, condicion, estado_tecnico, estado_patrimonial, estado_validacion, observaciones)
        OUTPUT inserted.bien_tecnologico_id AS bienId
        VALUES (@tipo, NULL, NULL, @descripcion, NULL, NULL, 'OPERATIVO', 'BUENO', 'ACTIVO', 'PENDIENTE_VALIDACION', NULL);
      `);
      const bienId = bien.recordset[0].bienId;
      const value = await new sql.Request(transaction)
        .input('bien', sql.Int, bienId)
        .input('caracteristica', sql.Int, caracteristicaId).query(`
        INSERT INTO inv.valor_caracteristica_bien
          (bien_tecnologico_id, caracteristica_tecnica_id, valor_texto, valor_entero, valor_decimal, valor_booleano, valor_fecha, opcion_caracteristica_id)
        OUTPUT inserted.valor_caracteristica_bien_id AS valorId
        VALUES (@bien, @caracteristica, N'inicial', NULL, NULL, NULL, NULL, NULL);
      `);
      await new sql.Request(transaction)
        .input('bien', sql.Int, bienId)
        .input('valor', sql.Int, value.recordset[0].valorId).query(`
        UPDATE inv.bien_tecnologico SET color = N'Gris' WHERE bien_tecnologico_id = @bien;
        UPDATE inv.valor_caracteristica_bien SET valor_texto = N'actualizado' WHERE valor_caracteristica_bien_id = @valor;
        SELECT color FROM inv.bien_tecnologico WHERE bien_tecnologico_id = @bien;
        SELECT valor_texto FROM inv.valor_caracteristica_bien WHERE valor_caracteristica_bien_id = @valor;
      `);
    } finally {
      await transaction.rollback();
    }
  });

  it('no amplÃ­a DELETE ni habilita tablas futuras', async () => {
    const permissions = await runtime.request().query(`
      SELECT
        HAS_PERMS_BY_NAME('inv.bien_tecnologico', 'OBJECT', 'DELETE') AS bienDelete,
        HAS_PERMS_BY_NAME('inv.valor_caracteristica_bien', 'OBJECT', 'DELETE') AS valorDelete,
        HAS_PERMS_BY_NAME('inv.identificador_bien', 'OBJECT', 'SELECT') AS identificadorSelect,
        HAS_PERMS_BY_NAME('inv.asignacion_bien', 'OBJECT', 'SELECT') AS asignacionSelect,
        HAS_PERMS_BY_NAME('inv.movimiento_bien', 'OBJECT', 'SELECT') AS movimientoSelect;
    `);
    expect(permissions.recordset[0]).toMatchObject({
      bienDelete: 0,
      valorDelete: 0,
      identificadorSelect: 1,
      asignacionSelect: 1,
      movimientoSelect: 1,
    });
    await expect(
      runtime.request().query('DELETE TOP (0) FROM inv.bien_tecnologico;'),
    ).rejects.toThrow(/DELETE permission/i);
    await expect(
      runtime.request().query('DELETE TOP (0) FROM inv.valor_caracteristica_bien;'),
    ).rejects.toThrow(/DELETE permission/i);
  });
});
