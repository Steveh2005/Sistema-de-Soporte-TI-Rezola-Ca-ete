import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrationChecksumMatches } from '../../../database/scripts/migrate/checksum.mjs';

const integration =
  process.env.INVENTORY_HISTORY_SQL_INTEGRATION === 'true' ? describe : describe.skip;
const rootMigrationsDirectory = resolve(process.cwd(), 'database/migrations');
const migrationsDirectory = existsSync(rootMigrationsDirectory)
  ? rootMigrationsDirectory
  : resolve(process.cwd(), '../../database/migrations');
const migrationIds = [
  '000290_create_inv_asignacion_bien.sql',
  '000300_create_inv_movimiento_bien.sql',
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

integration('persistencia SQL de asignacion e historia fisica de Inventario', () => {
  const tag = `INV_HIST_${randomBytes(6).toString('hex').toUpperCase()}`;
  let pool: sql.ConnectionPool;
  let tipoId: number;
  let unidadId: number;
  let ubicacionId: number;
  let personaId: number;
  let bienAsignacionId: number;
  let bienUnidadId: number;
  let bienMovimientoId: number;
  let bienTiposMovimientoId: number;

  async function createBien(suffix: string): Promise<number> {
    const result = await pool
      .request()
      .input('tipoId', sql.Int, tipoId)
      .input('descripcion', sql.NVarChar(500), `${tag}_${suffix}`).query(`
        INSERT INTO inv.bien_tecnologico(
          tipo_elemento_tecnologico_id, marca_id, modelo_tecnologico_id,
          descripcion_institucional, color, fecha_adquisicion, condicion,
          estado_tecnico, estado_patrimonial, estado_validacion, observaciones
        )
        OUTPUT INSERTED.bien_tecnologico_id
        VALUES (
          @tipoId, NULL, NULL, @descripcion, NULL, NULL, 'OPERATIVO',
          'BUENO', 'ACTIVO', 'PENDIENTE_VALIDACION', NULL
        );
      `);
    return result.recordset[0].bien_tecnologico_id;
  }

  beforeAll(async () => {
    expect(['REZOLA_SOPORTE_TI_M03_TEST', 'REZOLA_SOPORTE_TI_INTEGRATION_TEST']).toContain(
      process.env.MIGRATION_SQL_DATABASE,
    );
    expect(process.env.M03_SQL_ISOLATION_APPROVED).toBe('true');
    pool = await new sql.ConnectionPool(connectionConfig()).connect();

    const setup = await pool.request().input('tag', sql.VarChar(100), tag).query(`
      INSERT INTO inv.tipo_elemento_tecnologico(codigo, nombre, descripcion, estado)
      OUTPUT INSERTED.tipo_elemento_tecnologico_id
      VALUES (@tag, @tag + N'_TIPO', NULL, 'ACTIVO');

      INSERT INTO org.unidad_organizacional(
        unidad_padre_id, nombre_oficial, tipo_unidad, criticidad_configurada, estado, observaciones
      )
      OUTPUT INSERTED.unidad_organizacional_id
      VALUES (NULL, @tag + N'_UNIDAD', NULL, NULL, 'ACTIVA', NULL);

      INSERT INTO org.ubicacion_fisica(
        ubicacion_padre_id, nombre, tipo_ubicacion, estado, observaciones
      )
      OUTPUT INSERTED.ubicacion_fisica_id
      VALUES (NULL, @tag + N'_UBICACION', 'AMBIENTE', 'ACTIVA', NULL);

      INSERT INTO org.persona(nombres, apellidos, observaciones, estado)
      OUTPUT INSERTED.persona_id
      VALUES (@tag, N'PERSONA', NULL, 'ACTIVO');
    `);
    const setupRecordsets = setup.recordsets as unknown as Row[][];
    tipoId = Number(setupRecordsets[0]![0]!.tipo_elemento_tecnologico_id);
    unidadId = Number(setupRecordsets[1]![0]!.unidad_organizacional_id);
    ubicacionId = Number(setupRecordsets[2]![0]!.ubicacion_fisica_id);
    personaId = Number(setupRecordsets[3]![0]!.persona_id);
    bienAsignacionId = await createBien('ASIGNACION');
    bienUnidadId = await createBien('UNIDAD');
    bienMovimientoId = await createBien('MOVIMIENTO');
    bienTiposMovimientoId = await createBien('TIPOS_MOVIMIENTO');
  }, 30_000);

  afterAll(async () => {
    if (!pool) return;
    await pool.request().input('tag', sql.NVarChar(500), `${tag}%`).query(`
      DELETE mb
      FROM inv.movimiento_bien mb
      INNER JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id = mb.bien_tecnologico_id
      WHERE b.descripcion_institucional LIKE @tag;
      DELETE ab
      FROM inv.asignacion_bien ab
      INNER JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id = ab.bien_tecnologico_id
      WHERE b.descripcion_institucional LIKE @tag;
      DELETE FROM inv.bien_tecnologico WHERE descripcion_institucional LIKE @tag;
      DELETE FROM org.persona WHERE nombres = LEFT(@tag, LEN(@tag) - 1);
      DELETE FROM org.ubicacion_fisica WHERE nombre LIKE @tag;
      DELETE FROM org.unidad_organizacional WHERE nombre_oficial LIKE @tag;
      DELETE FROM inv.tipo_elemento_tecnologico WHERE codigo = LEFT(@tag, LEN(@tag) - 1);
    `);
    await pool.close();
  }, 30_000);

  it('registra 000290-000300 con checksums SHA-256 y deja el bloque sin pendientes', async () => {
    const ledger = await pool.request().query(`
      SELECT migration_id, checksum_sha256
      FROM dbo.schema_migration
      WHERE migration_id >= '000290' AND migration_id <= '000300_create_inv_movimiento_bien.sql'
      ORDER BY migration_id;
    `);
    expect(ledger.recordset.map(({ migration_id }) => migration_id)).toEqual(migrationIds);
    for (const row of ledger.recordset) {
      const bytes = await readFile(resolve(migrationsDirectory, row.migration_id));
      expect(migrationChecksumMatches(Buffer.from(row.checksum_sha256), bytes)).toBe(true);
    }
  });

  it('aplica la modalidad, temporalidad, unicidad abierta y rowversion de asignacion', async () => {
    const historical = await pool
      .request()
      .input('bienId', sql.Int, bienAsignacionId)
      .input('unidadId', sql.Int, unidadId)
      .input('personaId', sql.Int, personaId).query(`
        INSERT INTO inv.asignacion_bien(
          bien_tecnologico_id, modalidad, unidad_organizacional_id, persona_id,
          vigente_desde, vigente_hasta, observaciones
        ) VALUES (@bienId, 'INDIVIDUAL', @unidadId, @personaId, '2025-01-01', '2025-02-01', NULL);
      `);
    expect(historical.rowsAffected[0]).toBe(1);

    const open = await pool
      .request()
      .input('bienId', sql.Int, bienAsignacionId)
      .input('unidadId', sql.Int, unidadId)
      .input('personaId', sql.Int, personaId).query(`
        INSERT INTO inv.asignacion_bien(
          bien_tecnologico_id, modalidad, unidad_organizacional_id, persona_id,
          vigente_desde, vigente_hasta, observaciones
        ) OUTPUT INSERTED.asignacion_bien_id, INSERTED.row_version
        VALUES (@bienId, 'INDIVIDUAL', @unidadId, @personaId, '2025-02-01', NULL, NULL);
      `);
    expect(open.recordset[0].row_version).toBeInstanceOf(Buffer);

    await expect(
      pool.request().input('bienId', sql.Int, bienAsignacionId).input('unidadId', sql.Int, unidadId)
        .query(`
          INSERT INTO inv.asignacion_bien(
            bien_tecnologico_id, modalidad, unidad_organizacional_id, persona_id, vigente_desde
          ) VALUES (@bienId, 'UNIDAD_ORGANIZACIONAL', @unidadId, NULL, '2025-03-01');
        `),
    ).rejects.toThrow();
    await expect(
      pool.request().input('bienId', sql.Int, bienUnidadId).input('unidadId', sql.Int, unidadId)
        .query(`
          INSERT INTO inv.asignacion_bien(
            bien_tecnologico_id, modalidad, unidad_organizacional_id, persona_id, vigente_desde
          ) VALUES (@bienId, 'INDIVIDUAL', @unidadId, NULL, '2025-01-01');
        `),
    ).rejects.toThrow();
    await expect(
      pool
        .request()
        .input('bienId', sql.Int, bienUnidadId)
        .input('unidadId', sql.Int, unidadId)
        .input('personaId', sql.Int, personaId).query(`
          INSERT INTO inv.asignacion_bien(
            bien_tecnologico_id, modalidad, unidad_organizacional_id, persona_id, vigente_desde
          ) VALUES (@bienId, 'UNIDAD_ORGANIZACIONAL', @unidadId, @personaId, '2025-01-01');
        `),
    ).rejects.toThrow();
    await expect(
      pool.request().input('bienId', sql.Int, bienUnidadId).input('unidadId', sql.Int, unidadId)
        .query(`
          INSERT INTO inv.asignacion_bien(
            bien_tecnologico_id, modalidad, unidad_organizacional_id, persona_id, vigente_desde, vigente_hasta
          ) VALUES (@bienId, 'UNIDAD_ORGANIZACIONAL', @unidadId, NULL, '2025-01-01', '2025-01-01');
        `),
    ).rejects.toThrow();
    await expect(
      pool.request().input('bienId', sql.Int, bienUnidadId).input('unidadId', sql.Int, unidadId)
        .query(`
          INSERT INTO inv.asignacion_bien(
            bien_tecnologico_id, modalidad, unidad_organizacional_id, persona_id, vigente_desde
          ) VALUES (@bienId, 'UNIDAD_ORGANIZACIONAL', @unidadId, NULL, '2025-01-01');
        `),
    ).resolves.toBeDefined();
  });

  it('mantiene las reglas locales documentadas para la historia fisica', async () => {
    const initial = await pool
      .request()
      .input('bienId', sql.Int, bienMovimientoId)
      .input('unidadId', sql.Int, unidadId)
      .input('ubicacionId', sql.Int, ubicacionId).query(`
        INSERT INTO inv.movimiento_bien(
          bien_tecnologico_id, secuencia, tipo_movimiento, fecha_efectiva,
          unidad_origen_id, ubicacion_origen_id, unidad_destino_id, ubicacion_destino_id, motivo, observaciones
        ) OUTPUT INSERTED.movimiento_bien_id, INSERTED.fecha_registro
        VALUES (@bienId, 1, 'REGULARIZACION_INICIAL', '2025-01-01', NULL, NULL,
                @unidadId, @ubicacionId, NULL, NULL);
      `);
    expect(initial.recordset[0].fecha_registro).toBeInstanceOf(Date);

    await expect(
      pool
        .request()
        .input('bienId', sql.Int, bienMovimientoId)
        .input('unidadId', sql.Int, unidadId)
        .input('ubicacionId', sql.Int, ubicacionId).query(`
          INSERT INTO inv.movimiento_bien(
            bien_tecnologico_id, secuencia, tipo_movimiento, fecha_efectiva,
            unidad_origen_id, ubicacion_origen_id, unidad_destino_id, ubicacion_destino_id
          ) VALUES (@bienId, 0, 'REGULARIZACION_INICIAL', '2025-01-02', NULL, NULL, @unidadId, @ubicacionId);
        `),
    ).rejects.toThrow();
    await expect(
      pool
        .request()
        .input('bienId', sql.Int, bienMovimientoId)
        .input('unidadId', sql.Int, unidadId)
        .input('ubicacionId', sql.Int, ubicacionId).query(`
          INSERT INTO inv.movimiento_bien(
            bien_tecnologico_id, secuencia, tipo_movimiento, fecha_efectiva,
            unidad_origen_id, ubicacion_origen_id, unidad_destino_id, ubicacion_destino_id
          ) VALUES (@bienId, 3, 'NO_APROBADO', '2025-01-02', @unidadId, @ubicacionId, @unidadId, @ubicacionId);
        `),
    ).rejects.toThrow();

    await expect(
      pool
        .request()
        .input('bienId', sql.Int, bienMovimientoId)
        .input('unidadId', sql.Int, unidadId)
        .input('ubicacionId', sql.Int, ubicacionId).query(`
          INSERT INTO inv.movimiento_bien(
            bien_tecnologico_id, secuencia, tipo_movimiento, fecha_efectiva,
            unidad_origen_id, ubicacion_origen_id, unidad_destino_id, ubicacion_destino_id
          ) VALUES (@bienId, 1, 'ENTREGA', '2025-01-02', @unidadId, @ubicacionId, @unidadId, @ubicacionId);
        `),
    ).rejects.toThrow();
    await expect(
      pool
        .request()
        .input('bienId', sql.Int, bienMovimientoId)
        .input('unidadId', sql.Int, unidadId)
        .input('ubicacionId', sql.Int, ubicacionId).query(`
          INSERT INTO inv.movimiento_bien(
            bien_tecnologico_id, secuencia, tipo_movimiento, fecha_efectiva,
            unidad_origen_id, ubicacion_origen_id, unidad_destino_id, ubicacion_destino_id
          ) VALUES (@bienId, 2, 'REGULARIZACION_INICIAL', '2025-01-02', NULL, NULL, @unidadId, @ubicacionId);
        `),
    ).rejects.toThrow();
    await expect(
      pool
        .request()
        .input('bienId', sql.Int, bienMovimientoId)
        .input('unidadId', sql.Int, unidadId)
        .input('ubicacionId', sql.Int, ubicacionId).query(`
          INSERT INTO inv.movimiento_bien(
            bien_tecnologico_id, secuencia, tipo_movimiento, fecha_efectiva,
            unidad_origen_id, ubicacion_origen_id, unidad_destino_id, ubicacion_destino_id
          ) VALUES (@bienId, 2, 'ENTREGA', '2025-01-02', NULL, NULL, @unidadId, @ubicacionId);
        `),
    ).rejects.toThrow();
    await expect(
      pool.request().input('bienId', sql.Int, bienMovimientoId).input('unidadId', sql.Int, unidadId)
        .query(`
          INSERT INTO inv.movimiento_bien(
            bien_tecnologico_id, secuencia, tipo_movimiento, fecha_efectiva,
            unidad_origen_id, ubicacion_origen_id, unidad_destino_id, ubicacion_destino_id
          ) VALUES (@bienId, 2, 'ENTREGA', '2025-01-02', @unidadId, @unidadId, @unidadId, NULL);
        `),
    ).rejects.toThrow();

    const subsequent = await pool
      .request()
      .input('bienId', sql.Int, bienMovimientoId)
      .input('unidadId', sql.Int, unidadId)
      .input('ubicacionId', sql.Int, ubicacionId).query(`
        INSERT INTO inv.movimiento_bien(
          bien_tecnologico_id, secuencia, tipo_movimiento, fecha_efectiva,
          unidad_origen_id, ubicacion_origen_id, unidad_destino_id, ubicacion_destino_id, motivo, observaciones
        ) VALUES (@bienId, 2, 'ENTREGA', '2025-01-02', @unidadId, @ubicacionId,
                  @unidadId, @ubicacionId, NULL, NULL);
      `);
    expect(subsequent.rowsAffected[0]).toBe(1);

    await pool
      .request()
      .input('bienId', sql.Int, bienTiposMovimientoId)
      .input('unidadId', sql.Int, unidadId)
      .input('ubicacionId', sql.Int, ubicacionId).query(`
        INSERT INTO inv.movimiento_bien(
          bien_tecnologico_id, secuencia, tipo_movimiento, fecha_efectiva,
          unidad_origen_id, ubicacion_origen_id, unidad_destino_id, ubicacion_destino_id
        ) VALUES (@bienId, 1, 'REGULARIZACION_INICIAL', '2025-01-01', NULL, NULL, @unidadId, @ubicacionId);
      `);
    for (const [index, tipoMovimiento] of [
      'ENTREGA',
      'REASIGNACION',
      'TRASLADO_TEMPORAL_SOPORTE',
      'RETORNO_AREA',
      'RETORNO_DEFINITIVO_SOPORTE',
      'CAMBIO_AMBIENTE',
    ].entries()) {
      await pool
        .request()
        .input('bienId', sql.Int, bienTiposMovimientoId)
        .input('secuencia', sql.Int, index + 2)
        .input('tipoMovimiento', sql.VarChar(35), tipoMovimiento)
        .input('unidadId', sql.Int, unidadId)
        .input('ubicacionId', sql.Int, ubicacionId).query(`
          INSERT INTO inv.movimiento_bien(
            bien_tecnologico_id, secuencia, tipo_movimiento, fecha_efectiva,
            unidad_origen_id, ubicacion_origen_id, unidad_destino_id, ubicacion_destino_id
          ) VALUES (@bienId, @secuencia, @tipoMovimiento, '2025-01-02',
                    @unidadId, @ubicacionId, @unidadId, @ubicacionId);
        `);
    }
  });

  it('expone exclusivamente columnas, FKs, precision e indices documentados y no crea triggers', async () => {
    const metadata = await pool.request().query(`
      SELECT t.name AS table_name, c.name AS column_name, ty.name AS type_name, c.scale,
             c.is_identity, c.is_nullable
      FROM sys.tables t
      INNER JOIN sys.schemas s ON s.schema_id = t.schema_id
      INNER JOIN sys.columns c ON c.object_id = t.object_id
      INNER JOIN sys.types ty ON ty.user_type_id = c.user_type_id
      WHERE s.name = 'inv' AND t.name IN ('asignacion_bien', 'movimiento_bien');

      SELECT fk.name, fk.delete_referential_action, fk.update_referential_action
      FROM sys.foreign_keys fk
      INNER JOIN sys.tables t ON t.object_id = fk.parent_object_id
      INNER JOIN sys.schemas s ON s.schema_id = t.schema_id
      WHERE s.name = 'inv' AND t.name IN ('asignacion_bien', 'movimiento_bien');

      SELECT i.name
      FROM sys.indexes i
      INNER JOIN sys.tables t ON t.object_id = i.object_id
      INNER JOIN sys.schemas s ON s.schema_id = t.schema_id
      WHERE s.name = 'inv' AND i.name IN (
        'ux_asignacion_bien_abierta', 'ix_asignacion_bien_bien_desde',
        'ix_asignacion_bien_unidad_desde', 'ix_asignacion_bien_persona_desde',
        'ix_movimiento_bien_bien_secuencia_desc', 'ix_movimiento_bien_bien_fecha_efectiva'
      );

      SELECT tr.name
      FROM sys.triggers tr
      INNER JOIN sys.tables t ON t.object_id = tr.parent_id
      INNER JOIN sys.schemas s ON s.schema_id = t.schema_id
      WHERE s.name = 'inv' AND t.name IN ('asignacion_bien', 'movimiento_bien');

      SELECT i.name AS index_name, ic.key_ordinal, c.name AS column_name,
             ic.is_descending_key, i.has_filter, i.filter_definition
      FROM sys.indexes i
      INNER JOIN sys.tables t ON t.object_id = i.object_id
      INNER JOIN sys.schemas s ON s.schema_id = t.schema_id
      INNER JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
      INNER JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
      WHERE s.name = 'inv' AND i.name IN (
        'ux_asignacion_bien_abierta', 'ix_asignacion_bien_bien_desde',
        'ix_asignacion_bien_unidad_desde', 'ix_asignacion_bien_persona_desde',
        'ix_movimiento_bien_bien_secuencia_desc', 'ix_movimiento_bien_bien_fecha_efectiva'
      ) AND ic.is_included_column = 0
      ORDER BY i.name, ic.key_ordinal;

      SELECT cc.name
      FROM sys.check_constraints cc
      INNER JOIN sys.tables t ON t.object_id = cc.parent_object_id
      INNER JOIN sys.schemas s ON s.schema_id = t.schema_id
      WHERE s.name = 'inv' AND t.name IN ('asignacion_bien', 'movimiento_bien');

      SELECT dc.name, t.name AS table_name
      FROM sys.default_constraints dc
      INNER JOIN sys.tables t ON t.object_id = dc.parent_object_id
      INNER JOIN sys.schemas s ON s.schema_id = t.schema_id
      WHERE s.name = 'inv' AND t.name IN ('asignacion_bien', 'movimiento_bien');
    `);
    const metadataRecordsets = metadata.recordsets as unknown as Row[][];
    const columns = metadataRecordsets[0]!;
    for (const table of ['asignacion_bien', 'movimiento_bien']) {
      const identity = columns.find(
        (column) => column.table_name === table && column.column_name === `${table}_id`,
      );
      expect(identity).toMatchObject({ type_name: 'int', is_identity: true, is_nullable: false });
    }
    expect(columns.find((column) => column.column_name === 'row_version')).toMatchObject({
      type_name: 'timestamp',
      is_nullable: false,
    });
    for (const columnName of [
      'vigente_desde',
      'vigente_hasta',
      'fecha_efectiva',
      'fecha_registro',
    ]) {
      expect(columns.find((column) => column.column_name === columnName)).toMatchObject({
        type_name: 'datetime2',
        scale: 0,
      });
    }
    expect(
      columns
        .filter((column) => column.table_name === 'movimiento_bien')
        .map((column) => column.column_name),
    ).not.toEqual(expect.arrayContaining(['row_version', 'estado', 'persona_id', 'anulado']));
    expect(metadataRecordsets[1]!.map(({ name }) => name).sort()).toEqual([
      'fk_asignacion_bien_bien',
      'fk_asignacion_bien_persona',
      'fk_asignacion_bien_unidad_organizacional',
      'fk_movimiento_bien_bien',
      'fk_movimiento_bien_ubicacion_destino',
      'fk_movimiento_bien_ubicacion_origen',
      'fk_movimiento_bien_unidad_destino',
      'fk_movimiento_bien_unidad_origen',
    ]);
    expect(
      metadataRecordsets[1]!.every(
        (fk) => fk.delete_referential_action === 0 && fk.update_referential_action === 0,
      ),
    ).toBe(true);
    expect(metadataRecordsets[2]!.map(({ name }) => name).sort()).toEqual([
      'ix_asignacion_bien_bien_desde',
      'ix_asignacion_bien_persona_desde',
      'ix_asignacion_bien_unidad_desde',
      'ix_movimiento_bien_bien_fecha_efectiva',
      'ix_movimiento_bien_bien_secuencia_desc',
      'ux_asignacion_bien_abierta',
    ]);
    expect(metadataRecordsets[3]!).toEqual([]);

    const indexColumns = metadataRecordsets[4]!.map((row) => ({
      index: String(row.index_name),
      ordinal: Number(row.key_ordinal),
      column: String(row.column_name),
      descending: Boolean(row.is_descending_key),
      filtered: Boolean(row.has_filter),
      filter: row.filter_definition === null ? null : String(row.filter_definition),
    }));
    expect(indexColumns).toEqual([
      {
        index: 'ix_asignacion_bien_bien_desde',
        ordinal: 1,
        column: 'bien_tecnologico_id',
        descending: false,
        filtered: false,
        filter: null,
      },
      {
        index: 'ix_asignacion_bien_bien_desde',
        ordinal: 2,
        column: 'vigente_desde',
        descending: false,
        filtered: false,
        filter: null,
      },
      {
        index: 'ix_asignacion_bien_persona_desde',
        ordinal: 1,
        column: 'persona_id',
        descending: false,
        filtered: true,
        filter: '([persona_id] IS NOT NULL)',
      },
      {
        index: 'ix_asignacion_bien_persona_desde',
        ordinal: 2,
        column: 'vigente_desde',
        descending: false,
        filtered: true,
        filter: '([persona_id] IS NOT NULL)',
      },
      {
        index: 'ix_asignacion_bien_unidad_desde',
        ordinal: 1,
        column: 'unidad_organizacional_id',
        descending: false,
        filtered: false,
        filter: null,
      },
      {
        index: 'ix_asignacion_bien_unidad_desde',
        ordinal: 2,
        column: 'vigente_desde',
        descending: false,
        filtered: false,
        filter: null,
      },
      {
        index: 'ix_movimiento_bien_bien_fecha_efectiva',
        ordinal: 1,
        column: 'bien_tecnologico_id',
        descending: false,
        filtered: false,
        filter: null,
      },
      {
        index: 'ix_movimiento_bien_bien_fecha_efectiva',
        ordinal: 2,
        column: 'fecha_efectiva',
        descending: false,
        filtered: false,
        filter: null,
      },
      {
        index: 'ix_movimiento_bien_bien_fecha_efectiva',
        ordinal: 3,
        column: 'secuencia',
        descending: false,
        filtered: false,
        filter: null,
      },
      {
        index: 'ix_movimiento_bien_bien_secuencia_desc',
        ordinal: 1,
        column: 'bien_tecnologico_id',
        descending: false,
        filtered: false,
        filter: null,
      },
      {
        index: 'ix_movimiento_bien_bien_secuencia_desc',
        ordinal: 2,
        column: 'secuencia',
        descending: true,
        filtered: false,
        filter: null,
      },
      {
        index: 'ux_asignacion_bien_abierta',
        ordinal: 1,
        column: 'bien_tecnologico_id',
        descending: false,
        filtered: true,
        filter: '([vigente_hasta] IS NULL)',
      },
    ]);
    expect(metadataRecordsets[5]!.map(({ name }) => name).sort()).toEqual([
      'ck_asignacion_bien_modalidad',
      'ck_asignacion_bien_persona_modalidad',
      'ck_asignacion_bien_vigencia',
      'ck_movimiento_bien_inicio',
      'ck_movimiento_bien_origen',
      'ck_movimiento_bien_secuencia',
      'ck_movimiento_bien_tipo',
    ]);
    expect(metadataRecordsets[6]!).toEqual([
      { name: 'df_movimiento_bien_fecha_registro', table_name: 'movimiento_bien' },
    ]);
  });
});
