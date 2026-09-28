import { createHash, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const integration =
  process.env.INVENTORY_IDENTIFIER_PERMISSION_SQL_INTEGRATION === 'true' ? describe : describe.skip;
const rootMigrationsDirectory = resolve(process.cwd(), 'database/migrations');
const migrationsDirectory = existsSync(rootMigrationsDirectory)
  ? rootMigrationsDirectory
  : resolve(process.cwd(), '../../database/migrations');
const migrationIds = [
  '000340_seed_permisos_inventario_identificadores.sql',
  '000350_grant_inventory_identifier_runtime_permissions.sql',
] as const;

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

integration('permisos funcionales y runtime de Identificadores de Inventario', () => {
  const tag = `INV_IDENT_${randomBytes(6).toString('hex').toUpperCase()}`;
  let migrator: sql.ConnectionPool;
  let runtime: sql.ConnectionPool;
  let bienId: number;
  let tipoIdentificadorId: number;

  beforeAll(async () => {
    expect(process.env.MIGRATION_SQL_DATABASE).toBe('REZOLA_SOPORTE_TI_DEV');
    expect(process.env.SQL_DATABASE).toBe('REZOLA_SOPORTE_TI_DEV');
    migrator = await new sql.ConnectionPool(connectionConfig('MIGRATION_SQL')).connect();
    runtime = await new sql.ConnectionPool(connectionConfig('SQL')).connect();
    const fixture = await migrator.request().input('tag', sql.VarChar(100), tag).query(`
      INSERT INTO inv.tipo_elemento_tecnologico(codigo, nombre, estado)
      VALUES (@tag + '_TIPO', @tag + N' Tipo', 'ACTIVO');
      DECLARE @tipo_id INT = SCOPE_IDENTITY();
      INSERT INTO inv.bien_tecnologico
        (tipo_elemento_tecnologico_id, marca_id, modelo_tecnologico_id, descripcion_institucional, color, fecha_adquisicion, condicion, estado_tecnico, estado_patrimonial, estado_validacion, observaciones)
      VALUES (@tipo_id, NULL, NULL, @tag + N' Bien', NULL, NULL, 'OPERATIVO', 'BUENO', 'ACTIVO', 'PENDIENTE_VALIDACION', NULL);
      DECLARE @bien_id INT = SCOPE_IDENTITY();
      INSERT INTO inv.tipo_identificador_bien(codigo, nombre, alcance_unicidad, estado)
      VALUES (@tag + '_TIPO_IDENT', @tag + N' Tipo identificador', 'NINGUNA', 'ACTIVO');
      DECLARE @tipo_identificador_id INT = SCOPE_IDENTITY();
      SELECT @bien_id AS bienId, @tipo_identificador_id AS tipoIdentificadorId;
    `);
    ({ bienId, tipoIdentificadorId } = fixture.recordset[0]);
  }, 30_000);

  afterAll(async () => {
    if (migrator) {
      await migrator.request().input('tag', sql.VarChar(100), tag).query(`
        DELETE ib FROM inv.identificador_bien ib
        INNER JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id = ib.bien_tecnologico_id
        WHERE b.descripcion_institucional LIKE @tag + N'%';
        DELETE FROM inv.tipo_identificador_bien WHERE codigo LIKE @tag + '%';
        DELETE FROM inv.bien_tecnologico WHERE descripcion_institucional LIKE @tag + N'%';
        DELETE FROM inv.tipo_elemento_tecnologico WHERE codigo LIKE @tag + '%';
      `);
      await migrator.close();
    }
    if (runtime) await runtime.close();
  }, 30_000);

  it('siembra exactamente los tres permisos activos y una asociación al administrador', async () => {
    const result = await migrator.request().query(`
      SELECT p.codigo, p.ambito_funcional, p.estado, COUNT(*) OVER (PARTITION BY p.codigo) AS total
      FROM seg.permiso p
      WHERE p.codigo IN (
        'inventario.identificadores.consultar',
        'inventario.identificadores.crear',
        'inventario.identificadores.actualizar'
      )
      ORDER BY p.codigo;
      SELECT p.codigo, COUNT(*) AS asignaciones
      FROM seg.rol_permiso rp
      INNER JOIN seg.rol_sistema r ON r.rol_sistema_id = rp.rol_sistema_id
      INNER JOIN seg.permiso p ON p.permiso_id = rp.permiso_id
      WHERE r.codigo = 'administrador'
        AND p.codigo IN (
          'inventario.identificadores.consultar',
          'inventario.identificadores.crear',
          'inventario.identificadores.actualizar'
        )
      GROUP BY p.codigo
      ORDER BY p.codigo;
    `);
    const recordsets = result.recordsets as unknown as Array<Array<Record<string, unknown>>>;
    expect(recordsets[0]).toEqual([
      {
        codigo: 'inventario.identificadores.actualizar',
        ambito_funcional: 'inventario',
        estado: 'ACTIVO',
        total: 1,
      },
      {
        codigo: 'inventario.identificadores.consultar',
        ambito_funcional: 'inventario',
        estado: 'ACTIVO',
        total: 1,
      },
      {
        codigo: 'inventario.identificadores.crear',
        ambito_funcional: 'inventario',
        estado: 'ACTIVO',
        total: 1,
      },
    ]);
    expect(recordsets[1]).toEqual([
      { codigo: 'inventario.identificadores.actualizar', asignaciones: 1 },
      { codigo: 'inventario.identificadores.consultar', asignaciones: 1 },
      { codigo: 'inventario.identificadores.crear', asignaciones: 1 },
    ]);
  });

  it('registra ambos checksums y concede únicamente runtime mínimo', async () => {
    const ledger = await migrator.request().query(`
      SELECT migration_id, checksum_sha256 FROM dbo.schema_migration
      WHERE migration_id IN ('${migrationIds[0]}', '${migrationIds[1]}') ORDER BY migration_id;
    `);
    expect(ledger.recordset.map((row) => row.migration_id)).toEqual(migrationIds);
    for (const row of ledger.recordset) {
      const bytes = await readFile(resolve(migrationsDirectory, row.migration_id));
      expect(Buffer.from(row.checksum_sha256)).toEqual(createHash('sha256').update(bytes).digest());
    }
    const permissions = await runtime.request().query(`
      SELECT
        HAS_PERMS_BY_NAME('inv.tipo_identificador_bien', 'OBJECT', 'SELECT') AS tipoSelect,
        HAS_PERMS_BY_NAME('inv.identificador_bien', 'OBJECT', 'SELECT') AS identificadorSelect,
        HAS_PERMS_BY_NAME('inv.identificador_bien', 'OBJECT', 'INSERT') AS identificadorInsert,
        HAS_PERMS_BY_NAME('inv.identificador_bien', 'OBJECT', 'UPDATE') AS identificadorUpdate,
        HAS_PERMS_BY_NAME('inv.identificador_bien', 'OBJECT', 'DELETE') AS identificadorDelete,
        HAS_PERMS_BY_NAME('inv.asignacion_bien', 'OBJECT', 'SELECT') AS asignacionSelect,
        HAS_PERMS_BY_NAME('inv.movimiento_bien', 'OBJECT', 'SELECT') AS movimientoSelect;
    `);
    expect(permissions.recordset[0]).toEqual({
      tipoSelect: 1,
      identificadorSelect: 1,
      identificadorInsert: 1,
      identificadorUpdate: 1,
      identificadorDelete: 0,
      asignacionSelect: 1,
      movimientoSelect: 1,
    });
    await runtime
      .request()
      .query('SELECT TOP (1) tipo_identificador_bien_id FROM inv.tipo_identificador_bien;');
    await runtime
      .request()
      .query('SELECT TOP (1) identificador_bien_id FROM inv.identificador_bien;');
    await expect(
      runtime.request().query('DELETE TOP (0) FROM inv.identificador_bien;'),
    ).rejects.toThrow(/DELETE permission/i);
  });

  it('permite INSERT y UPDATE runtime dentro de una transacción que se revierte', async () => {
    const transaction = new sql.Transaction(runtime);
    await transaction.begin();
    try {
      const inserted = await new sql.Request(transaction)
        .input('bien', sql.Int, bienId)
        .input('tipo', sql.Int, tipoIdentificadorId)
        .input('valor', sql.VarChar(200), `${tag}_VALOR`)
        .input('desde', sql.DateTime2, new Date()).query(`
          INSERT INTO inv.identificador_bien(bien_tecnologico_id, tipo_identificador_bien_id, valor, vigente_desde)
          OUTPUT inserted.identificador_bien_id AS identificadorId
          VALUES (@bien, @tipo, @valor, @desde);
        `);
      await new sql.Request(transaction)
        .input('identificador', sql.Int, inserted.recordset[0].identificadorId)
        .input('hasta', sql.DateTime2, new Date(Date.now() + 1000)).query(`
          UPDATE inv.identificador_bien SET vigente_hasta = @hasta
          WHERE identificador_bien_id = @identificador;
        `);
    } finally {
      await transaction.rollback();
    }
  });
});
