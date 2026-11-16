import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrationChecksumMatches } from '../../../database/scripts/migrate/checksum.mjs';

const integration =
  process.env.INVENTORY_ASSIGNMENT_MOVEMENT_PERMISSION_SQL_INTEGRATION === 'true'
    ? describe
    : describe.skip;
const migrationIds = [
  '000360_seed_permisos_inventario_asignaciones_movimientos.sql',
  '000370_grant_inventory_assignment_movement_runtime_permissions.sql',
] as const;
// Resolve relative to this test rather than process.cwd(): Vitest may run from the
// repository root or from apps/backend.
const rootMigrationsDirectory = resolve(__dirname, '../../../database/migrations');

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

integration('permisos funcionales y runtime de Asignaciones y Movimientos de Inventario', () => {
  const tag = `INV_HIST_PERM_${randomBytes(6).toString('hex').toUpperCase()}`;
  let migrator: sql.ConnectionPool;
  let runtime: sql.ConnectionPool;
  let bienId: number;
  let unidadId: number;
  let ubicacionId: number;

  beforeAll(async () => {
    expect(['REZOLA_SOPORTE_TI_M03_TEST', 'REZOLA_SOPORTE_TI_INTEGRATION_TEST']).toContain(
      process.env.MIGRATION_SQL_DATABASE,
    );
    expect(process.env.SQL_DATABASE).toBe(process.env.MIGRATION_SQL_DATABASE);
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
      INSERT INTO org.unidad_organizacional
        (unidad_padre_id, nombre_oficial, tipo_unidad, criticidad_configurada, estado, observaciones)
      VALUES (NULL, @tag + N' Unidad', NULL, NULL, 'ACTIVA', NULL);
      DECLARE @unidad_id INT = SCOPE_IDENTITY();
      INSERT INTO org.ubicacion_fisica
        (ubicacion_padre_id, nombre, tipo_ubicacion, estado, observaciones)
      VALUES (NULL, @tag + N' Ubicacion', 'AMBIENTE', 'ACTIVA', NULL);
      DECLARE @ubicacion_id INT = SCOPE_IDENTITY();
      SELECT @bien_id AS bienId, @unidad_id AS unidadId, @ubicacion_id AS ubicacionId;
    `);
    ({ bienId, unidadId, ubicacionId } = fixture.recordset[0]);
  }, 30_000);

  afterAll(async () => {
    if (migrator) {
      await migrator.request().input('tag', sql.VarChar(100), tag).query(`
        DELETE mb FROM inv.movimiento_bien mb
        INNER JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id = mb.bien_tecnologico_id
        WHERE b.descripcion_institucional LIKE @tag + N'%';
        DELETE ab FROM inv.asignacion_bien ab
        INNER JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id = ab.bien_tecnologico_id
        WHERE b.descripcion_institucional LIKE @tag + N'%';
        DELETE FROM inv.bien_tecnologico WHERE descripcion_institucional LIKE @tag + N'%';
        DELETE FROM org.ubicacion_fisica WHERE nombre LIKE @tag + N'%';
        DELETE FROM org.unidad_organizacional WHERE nombre_oficial LIKE @tag + N'%';
        DELETE FROM inv.tipo_elemento_tecnologico WHERE codigo LIKE @tag + '%';
      `);
      await migrator.close();
    }
    if (runtime) await runtime.close();
  }, 30_000);

  it('siembra exactamente los cinco permisos activos y una asociación al administrador', async () => {
    const result = await migrator.request().query(`
      SELECT p.codigo, p.ambito_funcional, p.estado, COUNT(*) OVER (PARTITION BY p.codigo) AS total
      FROM seg.permiso p
      WHERE p.codigo IN (
        'inventario.asignaciones.consultar',
        'inventario.asignaciones.crear',
        'inventario.asignaciones.actualizar',
        'inventario.movimientos.consultar',
        'inventario.movimientos.registrar'
      )
      ORDER BY p.codigo;
      SELECT p.codigo, COUNT(*) AS asignaciones
      FROM seg.rol_permiso rp
      INNER JOIN seg.rol_sistema r ON r.rol_sistema_id = rp.rol_sistema_id
      INNER JOIN seg.permiso p ON p.permiso_id = rp.permiso_id
      WHERE r.codigo = 'administrador'
        AND p.codigo IN (
          'inventario.asignaciones.consultar',
          'inventario.asignaciones.crear',
          'inventario.asignaciones.actualizar',
          'inventario.movimientos.consultar',
          'inventario.movimientos.registrar'
        )
      GROUP BY p.codigo
      ORDER BY p.codigo;
    `);
    const recordsets = result.recordsets as unknown as Array<Array<Record<string, unknown>>>;
    expect(recordsets[0]).toEqual([
      {
        codigo: 'inventario.asignaciones.actualizar',
        ambito_funcional: 'inventario',
        estado: 'ACTIVO',
        total: 1,
      },
      {
        codigo: 'inventario.asignaciones.consultar',
        ambito_funcional: 'inventario',
        estado: 'ACTIVO',
        total: 1,
      },
      {
        codigo: 'inventario.asignaciones.crear',
        ambito_funcional: 'inventario',
        estado: 'ACTIVO',
        total: 1,
      },
      {
        codigo: 'inventario.movimientos.consultar',
        ambito_funcional: 'inventario',
        estado: 'ACTIVO',
        total: 1,
      },
      {
        codigo: 'inventario.movimientos.registrar',
        ambito_funcional: 'inventario',
        estado: 'ACTIVO',
        total: 1,
      },
    ]);
    expect(recordsets[1]).toEqual([
      { codigo: 'inventario.asignaciones.actualizar', asignaciones: 1 },
      { codigo: 'inventario.asignaciones.consultar', asignaciones: 1 },
      { codigo: 'inventario.asignaciones.crear', asignaciones: 1 },
      { codigo: 'inventario.movimientos.consultar', asignaciones: 1 },
      { codigo: 'inventario.movimientos.registrar', asignaciones: 1 },
    ]);
  });

  it('registra ambos checksums y concede únicamente runtime mínimo', async () => {
    const ledger = await migrator.request().query(`
      SELECT migration_id, checksum_sha256 FROM dbo.schema_migration
      WHERE migration_id IN ('${migrationIds[0]}', '${migrationIds[1]}') ORDER BY migration_id;
    `);
    expect(ledger.recordset.map((row) => row.migration_id)).toEqual(migrationIds);
    for (const row of ledger.recordset) {
      const bytes = await readFile(resolve(rootMigrationsDirectory, row.migration_id));
      expect(migrationChecksumMatches(Buffer.from(row.checksum_sha256), bytes)).toBe(true);
    }
    const permissions = await runtime.request().query(`
      SELECT
        HAS_PERMS_BY_NAME('inv.asignacion_bien', 'OBJECT', 'SELECT') AS asignacionSelect,
        HAS_PERMS_BY_NAME('inv.asignacion_bien', 'OBJECT', 'INSERT') AS asignacionInsert,
        HAS_PERMS_BY_NAME('inv.asignacion_bien', 'OBJECT', 'UPDATE') AS asignacionUpdate,
        HAS_PERMS_BY_NAME('inv.asignacion_bien', 'OBJECT', 'DELETE') AS asignacionDelete,
        HAS_PERMS_BY_NAME('inv.movimiento_bien', 'OBJECT', 'SELECT') AS movimientoSelect,
        HAS_PERMS_BY_NAME('inv.movimiento_bien', 'OBJECT', 'INSERT') AS movimientoInsert,
        HAS_PERMS_BY_NAME('inv.movimiento_bien', 'OBJECT', 'UPDATE') AS movimientoUpdate,
        HAS_PERMS_BY_NAME('inv.movimiento_bien', 'OBJECT', 'DELETE') AS movimientoDelete;
    `);
    expect(permissions.recordset[0]).toEqual({
      asignacionSelect: 1,
      asignacionInsert: 1,
      asignacionUpdate: 1,
      asignacionDelete: 0,
      movimientoSelect: 1,
      movimientoInsert: 1,
      movimientoUpdate: 0,
      movimientoDelete: 0,
    });
  });

  it('permite solamente DML runtime aprobado dentro de una transacción que se revierte', async () => {
    const transaction = new sql.Transaction(runtime);
    await transaction.begin();
    try {
      await new sql.Request(transaction)
        .input('bien', sql.Int, bienId)
        .input('unidad', sql.Int, unidadId)
        .input('ubicacion', sql.Int, ubicacionId)
        .input('desde', sql.DateTime2, new Date()).query(`
          INSERT INTO inv.asignacion_bien
            (bien_tecnologico_id, modalidad, unidad_organizacional_id, persona_id, vigente_desde, vigente_hasta, observaciones)
          VALUES (@bien, 'UNIDAD_ORGANIZACIONAL', @unidad, NULL, @desde, NULL, NULL);
          UPDATE inv.asignacion_bien SET observaciones = N'prueba runtime' WHERE bien_tecnologico_id = @bien;
          INSERT INTO inv.movimiento_bien
            (bien_tecnologico_id, secuencia, tipo_movimiento, fecha_efectiva, unidad_origen_id, ubicacion_origen_id, unidad_destino_id, ubicacion_destino_id, motivo, observaciones)
          VALUES (@bien, 1, 'REGULARIZACION_INICIAL', @desde, NULL, NULL, @unidad, @ubicacion, NULL, NULL);
        `);
      await expect(
        new sql.Request(transaction).query('DELETE TOP (0) FROM inv.asignacion_bien;'),
      ).rejects.toThrow(/DELETE permission/i);
      await expect(
        new sql.Request(transaction).query(
          'UPDATE inv.movimiento_bien SET motivo = NULL WHERE 1 = 0;',
        ),
      ).rejects.toThrow(/UPDATE permission/i);
      await expect(
        new sql.Request(transaction).query('DELETE TOP (0) FROM inv.movimiento_bien;'),
      ).rejects.toThrow(/DELETE permission/i);
    } finally {
      await transaction.rollback();
    }
  });
});
