import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrationChecksumMatches } from '../../../database/scripts/migrate/checksum.mjs';

const integration = process.env.ORGANIZATION_SQL_INTEGRATION === 'true' ? describe : describe.skip;
const rootMigrationsDirectory = resolve(process.cwd(), 'database/migrations');
const migrationsDirectory = existsSync(rootMigrationsDirectory)
  ? rootMigrationsDirectory
  : resolve(process.cwd(), '../../database/migrations');
const migrationIds = [
  '000110_create_org_unidad_organizacional.sql',
  '000120_create_org_alias_unidad_organizacional.sql',
  '000130_create_org_ubicacion_fisica.sql',
  '000140_create_org_asignacion_organizacional_persona.sql',
  '000150_create_org_funcion_institucional.sql',
  '000160_create_org_asignacion_funcion_institucional.sql',
  '000170_seed_permisos_organizacion.sql',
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
    pool: { min: 0, max: 5 },
  };
}

integration('persistencia SQL de Organización', () => {
  const tag = `ORG_SQL_${randomBytes(6).toString('hex').toUpperCase()}`;
  let migrator: sql.ConnectionPool;
  let runtime: sql.ConnectionPool;
  let unidadId: number;
  let ubicacionId: number;
  let funcionUnoId: number;
  let funcionDosId: number;
  let personaUnoId: number;
  let personaDosId: number;
  let personaConcurrenciaId: number;

  beforeAll(async () => {
    expect(process.env.MIGRATION_SQL_DATABASE).toBe('REZOLA_SOPORTE_TI_DEV');
    expect(process.env.SQL_DATABASE).toBe('REZOLA_SOPORTE_TI_DEV');
    migrator = await new sql.ConnectionPool(connectionConfig('MIGRATION_SQL')).connect();
    runtime = await new sql.ConnectionPool(connectionConfig('SQL')).connect();

    const fixture = await migrator.request().input('tag', sql.NVarChar(100), tag).query(`
      INSERT INTO org.unidad_organizacional
        (unidad_padre_id, nombre_oficial, tipo_unidad, criticidad_configurada, estado, observaciones)
      VALUES (NULL, @tag + N'_UNIDAD', 'SERVICIO_PRUEBA', NULL, 'ACTIVA', N'Fixture efímero');
      DECLARE @unidad_id INT = SCOPE_IDENTITY();

      INSERT INTO org.ubicacion_fisica
        (ubicacion_padre_id, nombre, tipo_ubicacion, estado, observaciones)
      VALUES (NULL, @tag + N'_UBICACION', 'SEDE', 'ACTIVA', N'Fixture efímero');
      DECLARE @ubicacion_id INT = SCOPE_IDENTITY();

      INSERT INTO org.funcion_institucional(codigo, nombre, descripcion, estado)
      VALUES (@tag + '_FUNCION_1', @tag + N'_FUNCIÓN_1', N'Fixture efímero', 'ACTIVA');
      DECLARE @funcion_uno_id INT = SCOPE_IDENTITY();
      INSERT INTO org.funcion_institucional(codigo, nombre, descripcion, estado)
      VALUES (@tag + '_FUNCION_2', @tag + N'_FUNCIÓN_2', N'Fixture efímero', 'ACTIVA');
      DECLARE @funcion_dos_id INT = SCOPE_IDENTITY();

      INSERT INTO org.persona(nombres, apellidos, observaciones, estado)
      VALUES (@tag, N'PERSONA_1', N'Fixture efímero', 'ACTIVO');
      DECLARE @persona_uno_id INT = SCOPE_IDENTITY();
      INSERT INTO org.persona(nombres, apellidos, observaciones, estado)
      VALUES (@tag, N'PERSONA_2', N'Fixture efímero', 'ACTIVO');
      DECLARE @persona_dos_id INT = SCOPE_IDENTITY();
      INSERT INTO org.persona(nombres, apellidos, observaciones, estado)
      VALUES (@tag, N'PERSONA_CONCURRENCIA', N'Fixture efímero', 'ACTIVO');
      DECLARE @persona_concurrencia_id INT = SCOPE_IDENTITY();

      SELECT
        @unidad_id AS unidadId,
        @ubicacion_id AS ubicacionId,
        @funcion_uno_id AS funcionUnoId,
        @funcion_dos_id AS funcionDosId,
        @persona_uno_id AS personaUnoId,
        @persona_dos_id AS personaDosId,
        @persona_concurrencia_id AS personaConcurrenciaId;
    `);
    ({
      unidadId,
      ubicacionId,
      funcionUnoId,
      funcionDosId,
      personaUnoId,
      personaDosId,
      personaConcurrenciaId,
    } = fixture.recordset[0]);
  }, 30_000);

  afterAll(async () => {
    if (migrator) {
      await migrator.request().input('tag', sql.NVarChar(100), tag).query(`
        DELETE af
        FROM org.asignacion_funcion_institucional af
        INNER JOIN org.persona p ON p.persona_id = af.persona_id
        WHERE p.nombres = @tag;

        DELETE ao
        FROM org.asignacion_organizacional_persona ao
        INNER JOIN org.persona p ON p.persona_id = ao.persona_id
        WHERE p.nombres = @tag;

        DELETE a
        FROM org.alias_unidad_organizacional a
        INNER JOIN org.unidad_organizacional u
          ON u.unidad_organizacional_id = a.unidad_organizacional_id
        WHERE u.nombre_oficial LIKE @tag + N'%';

        DELETE FROM org.funcion_institucional WHERE codigo LIKE @tag + '%';
        DELETE FROM org.ubicacion_fisica WHERE nombre LIKE @tag + N'%';
        DELETE FROM org.unidad_organizacional
        WHERE nombre_oficial LIKE @tag + N'%' AND unidad_padre_id IS NOT NULL;
        DELETE FROM org.unidad_organizacional WHERE nombre_oficial LIKE @tag + N'%';
        DELETE FROM org.persona WHERE nombres = @tag;
      `);
      await migrator.close();
    }
    if (runtime) await runtime.close();
  }, 30_000);

  it('registra 000110–000170 en orden y con sus checksums SHA-256', async () => {
    const ledger = await migrator.request().query(`
      SELECT migration_id, checksum_sha256
      FROM dbo.schema_migration
      WHERE migration_id >= '000110' AND migration_id <= '000170_seed_permisos_organizacion.sql'
      ORDER BY migration_id;
    `);
    expect(ledger.recordset.map(({ migration_id }) => migration_id)).toEqual(migrationIds);

    for (const row of ledger.recordset) {
      const bytes = await readFile(resolve(migrationsDirectory, row.migration_id));
      expect(migrationChecksumMatches(Buffer.from(row.checksum_sha256), bytes)).toBe(true);
    }
  });

  it('crea unidades válidas y aplica FK, CHECK, rowversion y no-cascade', async () => {
    const child = await migrator
      .request()
      .input('parent', sql.Int, unidadId)
      .input('name', sql.NVarChar(200), `${tag}_UNIDAD_HIJA`).query(`
        INSERT INTO org.unidad_organizacional
          (unidad_padre_id, nombre_oficial, tipo_unidad, criticidad_configurada, estado, observaciones)
        OUTPUT inserted.unidad_organizacional_id, inserted.row_version
        VALUES (@parent, @name, NULL, 'ALTA', 'ACTIVA', NULL);
      `);
    const childId = child.recordset[0].unidad_organizacional_id;
    const firstVersion = Buffer.from(child.recordset[0].row_version);

    await expect(
      migrator.request().input('id', sql.Int, childId).query(`
        UPDATE org.unidad_organizacional SET unidad_padre_id = @id
        WHERE unidad_organizacional_id = @id;
      `),
    ).rejects.toThrow(/ck_unidad_organizacional_no_auto_padre/i);
    await expect(
      migrator.request().input('name', sql.NVarChar(200), `${tag}_FK_INVALIDA`).query(`
        INSERT INTO org.unidad_organizacional
          (unidad_padre_id, nombre_oficial, tipo_unidad, criticidad_configurada, estado, observaciones)
        VALUES (-2147483648, @name, NULL, NULL, 'ACTIVA', NULL);
      `),
    ).rejects.toThrow(/fk_unidad_organizacional_padre/i);
    await expect(
      migrator.request().input('name', sql.NVarChar(200), `${tag}_CRITICIDAD_INVALIDA`).query(`
        INSERT INTO org.unidad_organizacional
          (unidad_padre_id, nombre_oficial, tipo_unidad, criticidad_configurada, estado, observaciones)
        VALUES (NULL, @name, NULL, 'EXTREMA', 'ACTIVA', NULL);
      `),
    ).rejects.toThrow(/ck_unidad_organizacional_criticidad/i);
    await expect(
      migrator.request().input('name', sql.NVarChar(200), `${tag}_ESTADO_INVALIDO`).query(`
        INSERT INTO org.unidad_organizacional
          (unidad_padre_id, nombre_oficial, tipo_unidad, criticidad_configurada, estado, observaciones)
        VALUES (NULL, @name, NULL, NULL, 'ACTIVO', NULL);
      `),
    ).rejects.toThrow(/ck_unidad_organizacional_estado/i);
    await expect(
      migrator
        .request()
        .input('parent', sql.Int, unidadId)
        .query(`DELETE FROM org.unidad_organizacional WHERE unidad_organizacional_id = @parent;`),
    ).rejects.toThrow(/fk_unidad_organizacional_padre/i);

    const updated = await migrator.request().input('id', sql.Int, childId).query(`
      UPDATE org.unidad_organizacional SET observaciones = N'Actualizada'
      OUTPUT inserted.row_version
      WHERE unidad_organizacional_id = @id;
    `);
    expect(Buffer.from(updated.recordset[0].row_version)).not.toEqual(firstVersion);
  });

  it('protege alias por FK, contenido y unicidad dentro de la unidad', async () => {
    await migrator
      .request()
      .input('unit', sql.Int, unidadId)
      .input('alias', sql.NVarChar(200), `${tag}_ALIAS`).query(`
        INSERT INTO org.alias_unidad_organizacional(unidad_organizacional_id, alias)
        VALUES (@unit, @alias);
      `);
    await expect(
      migrator
        .request()
        .input('unit', sql.Int, unidadId)
        .input('alias', sql.NVarChar(200), `${tag}_ALIAS`).query(`
          INSERT INTO org.alias_unidad_organizacional(unidad_organizacional_id, alias)
          VALUES (@unit, @alias);
        `),
    ).rejects.toThrow(/uq_alias_unidad_organizacional_unidad_alias/i);
    await expect(
      migrator.request().query(`
        INSERT INTO org.alias_unidad_organizacional(unidad_organizacional_id, alias)
        VALUES (-2147483648, N'ALIAS SIN UNIDAD');
      `),
    ).rejects.toThrow(/fk_alias_unidad_organizacional_unidad/i);
  });

  it('protege tipo, auto-padre y rowversion de Ubicación Física', async () => {
    const initial = await migrator.request().input('id', sql.Int, ubicacionId).query(`
      SELECT row_version FROM org.ubicacion_fisica WHERE ubicacion_fisica_id = @id;
    `);
    await expect(
      migrator.request().input('id', sql.Int, ubicacionId).query(`
        UPDATE org.ubicacion_fisica SET ubicacion_padre_id = @id WHERE ubicacion_fisica_id = @id;
      `),
    ).rejects.toThrow(/ck_ubicacion_fisica_no_auto_padre/i);
    await expect(
      migrator.request().input('name', sql.NVarChar(200), `${tag}_TIPO_INVALIDO`).query(`
        INSERT INTO org.ubicacion_fisica
          (ubicacion_padre_id, nombre, tipo_ubicacion, estado, observaciones)
        VALUES (NULL, @name, 'CONSULTORIO', 'ACTIVA', NULL);
      `),
    ).rejects.toThrow(/ck_ubicacion_fisica_tipo/i);
    const updated = await migrator.request().input('id', sql.Int, ubicacionId).query(`
      UPDATE org.ubicacion_fisica SET observaciones = N'Actualizada'
      OUTPUT inserted.row_version
      WHERE ubicacion_fisica_id = @id;
    `);
    expect(Buffer.from(updated.recordset[0].row_version)).not.toEqual(
      Buffer.from(initial.recordset[0].row_version),
    );
  });

  it('aplica temporalidad y máximo una asignación organizacional abierta por Persona', async () => {
    await migrator.request().input('person', sql.Int, personaUnoId).input('unit', sql.Int, unidadId)
      .query(`
        INSERT INTO org.asignacion_organizacional_persona
          (persona_id, unidad_organizacional_id, cargo_referencia, vigente_desde, vigente_hasta, observaciones)
        VALUES (@person, @unit, NULL, '2024-01-01', '2024-02-01', NULL);
        INSERT INTO org.asignacion_organizacional_persona
          (persona_id, unidad_organizacional_id, cargo_referencia, vigente_desde, vigente_hasta, observaciones)
        VALUES (@person, @unit, NULL, '2025-01-01', NULL, NULL);
      `);
    await migrator.request().input('person', sql.Int, personaDosId).input('unit', sql.Int, unidadId)
      .query(`
        INSERT INTO org.asignacion_organizacional_persona
          (persona_id, unidad_organizacional_id, cargo_referencia, vigente_desde, vigente_hasta, observaciones)
        VALUES (@person, @unit, NULL, '2025-01-01', NULL, NULL);
      `);
    await expect(
      migrator.request().input('person', sql.Int, personaUnoId).input('unit', sql.Int, unidadId)
        .query(`
          INSERT INTO org.asignacion_organizacional_persona
            (persona_id, unidad_organizacional_id, cargo_referencia, vigente_desde, vigente_hasta, observaciones)
          VALUES (@person, @unit, NULL, '2026-01-01', NULL, NULL);
        `),
    ).rejects.toThrow(/ux_asignacion_organizacional_persona_abierta/i);
    await expect(
      migrator
        .request()
        .input('person', sql.Int, personaConcurrenciaId)
        .input('unit', sql.Int, unidadId).query(`
          INSERT INTO org.asignacion_organizacional_persona
            (persona_id, unidad_organizacional_id, cargo_referencia, vigente_desde, vigente_hasta, observaciones)
          VALUES (@person, @unit, NULL, '2025-02-01', '2025-01-01', NULL);
        `),
    ).rejects.toThrow(/ck_asignacion_organizacional_persona_vigencia/i);
  });

  it('protege código, estado y rowversion de Función Institucional', async () => {
    const initial = await migrator.request().input('id', sql.Int, funcionUnoId).query(`
      SELECT codigo, row_version FROM org.funcion_institucional WHERE funcion_institucional_id = @id;
    `);
    await expect(
      migrator.request().input('code', sql.VarChar(100), initial.recordset[0].codigo).query(`
        INSERT INTO org.funcion_institucional(codigo, nombre, descripcion, estado)
        VALUES (@code, N'Duplicada', NULL, 'ACTIVA');
      `),
    ).rejects.toThrow(/uq_funcion_institucional_codigo/i);
    await expect(
      migrator.request().input('code', sql.VarChar(100), `${tag}_FUNCION_INVALIDA`).query(`
        INSERT INTO org.funcion_institucional(codigo, nombre, descripcion, estado)
        VALUES (@code, N'Inválida', NULL, 'ACTIVO');
      `),
    ).rejects.toThrow(/ck_funcion_institucional_estado/i);
    const updated = await migrator.request().input('id', sql.Int, funcionUnoId).query(`
      UPDATE org.funcion_institucional SET descripcion = N'Actualizada'
      OUTPUT inserted.row_version
      WHERE funcion_institucional_id = @id;
    `);
    expect(Buffer.from(updated.recordset[0].row_version)).not.toEqual(
      Buffer.from(initial.recordset[0].row_version),
    );
  });

  it('permite cardinalidades aprobadas de funciones y rechaza modalidad e intervalo inválidos', async () => {
    await migrator
      .request()
      .input('personOne', sql.Int, personaUnoId)
      .input('personTwo', sql.Int, personaDosId)
      .input('functionOne', sql.Int, funcionUnoId)
      .input('functionTwo', sql.Int, funcionDosId).query(`
        INSERT INTO org.asignacion_funcion_institucional
          (persona_id, funcion_institucional_id, modalidad, vigente_desde, vigente_hasta, observaciones)
        VALUES
          (@personOne, @functionOne, 'TITULAR', '2025-01-01', NULL, NULL),
          (@personOne, @functionTwo, 'ENCARGADO', '2025-01-01', NULL, NULL),
          (@personTwo, @functionOne, 'SUPLENTE', '2025-01-01', NULL, NULL);
      `);
    await expect(
      migrator
        .request()
        .input('person', sql.Int, personaConcurrenciaId)
        .input('function', sql.Int, funcionUnoId).query(`
          INSERT INTO org.asignacion_funcion_institucional
            (persona_id, funcion_institucional_id, modalidad, vigente_desde, vigente_hasta, observaciones)
          VALUES (@person, @function, 'INTERINO', '2025-01-01', NULL, NULL);
        `),
    ).rejects.toThrow(/ck_asignacion_funcion_institucional_modalidad/i);
    await expect(
      migrator
        .request()
        .input('person', sql.Int, personaConcurrenciaId)
        .input('function', sql.Int, funcionUnoId).query(`
          INSERT INTO org.asignacion_funcion_institucional
            (persona_id, funcion_institucional_id, modalidad, vigente_desde, vigente_hasta, observaciones)
          VALUES (@person, @function, 'TITULAR', '2025-02-01', '2025-01-01', NULL);
        `),
    ).rejects.toThrow(/ck_asignacion_funcion_institucional_vigencia/i);
  });

  it('serializa por índice dos altas concurrentes abiertas para la misma Persona', async () => {
    const insert = () =>
      migrator
        .request()
        .input('person', sql.Int, personaConcurrenciaId)
        .input('unit', sql.Int, unidadId).query(`
          INSERT INTO org.asignacion_organizacional_persona
            (persona_id, unidad_organizacional_id, cargo_referencia, vigente_desde, vigente_hasta, observaciones)
          VALUES (@person, @unit, NULL, SYSUTCDATETIME(), NULL, N'Prueba concurrente');
        `);
    const results = await Promise.allSettled([insert(), insert()]);
    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
    expect(results.filter(({ status }) => status === 'rejected')).toHaveLength(1);

    const count = await migrator.request().input('person', sql.Int, personaConcurrenciaId).query(`
      SELECT COUNT(*) AS total
      FROM org.asignacion_organizacional_persona
      WHERE persona_id = @person AND vigente_hasta IS NULL;
    `);
    expect(count.recordset[0].total).toBe(1);
  });

  it('mantiene separación migrator/runtime y la política append-only de auditoría', async () => {
    const migratorPermissions = await migrator.request().query(`
      SELECT
        HAS_PERMS_BY_NAME(DB_NAME(), 'DATABASE', 'CREATE TABLE') AS createTable,
        IS_ROLEMEMBER('db_owner') AS dbOwner;
    `);
    expect(migratorPermissions.recordset[0]).toMatchObject({ createTable: 1, dbOwner: 0 });

    const runtimePermissions = await runtime.request().query(`
      SELECT
        HAS_PERMS_BY_NAME(DB_NAME(), 'DATABASE', 'CREATE TABLE') AS createTable,
        IS_ROLEMEMBER('db_owner') AS dbOwner,
        HAS_PERMS_BY_NAME('org.unidad_organizacional', 'OBJECT', 'SELECT') AS orgSelect,
        HAS_PERMS_BY_NAME('org.unidad_organizacional', 'OBJECT', 'INSERT') AS orgInsert,
        HAS_PERMS_BY_NAME('org.unidad_organizacional', 'OBJECT', 'UPDATE') AS orgUpdate,
        HAS_PERMS_BY_NAME('aud.registro_auditoria', 'OBJECT', 'INSERT') AS auditInsert,
        HAS_PERMS_BY_NAME('aud.registro_auditoria', 'OBJECT', 'UPDATE') AS auditUpdate,
        HAS_PERMS_BY_NAME('aud.registro_auditoria', 'OBJECT', 'DELETE') AS auditDelete;
    `);
    expect(runtimePermissions.recordset[0]).toMatchObject({
      createTable: 0,
      dbOwner: 0,
      orgSelect: 1,
      orgInsert: 1,
      orgUpdate: 1,
      auditInsert: 1,
      auditUpdate: 0,
      auditDelete: 0,
    });

    const runtimeUnit = await runtime.request().input('name', sql.NVarChar(200), `${tag}_RUNTIME`)
      .query(`
      INSERT INTO org.unidad_organizacional
        (unidad_padre_id, nombre_oficial, tipo_unidad, criticidad_configurada, estado, observaciones)
      OUTPUT inserted.unidad_organizacional_id
      VALUES (NULL, @name, NULL, NULL, 'ACTIVA', NULL);
    `);
    await runtime.request().input('id', sql.Int, runtimeUnit.recordset[0].unidad_organizacional_id)
      .query(`
        UPDATE org.unidad_organizacional SET observaciones = N'DML runtime verificado'
        WHERE unidad_organizacional_id = @id;
        SELECT observaciones FROM org.unidad_organizacional WHERE unidad_organizacional_id = @id;
      `);
  });

  it('crea los cuatro permisos aprobados y los asocia a administrador', async () => {
    const permissions = await migrator.request().query(`
      SELECT p.codigo
      FROM seg.permiso p
      INNER JOIN seg.rol_permiso rp ON rp.permiso_id = p.permiso_id
      INNER JOIN seg.rol_sistema r ON r.rol_sistema_id = rp.rol_sistema_id
      WHERE r.codigo = 'administrador' AND p.codigo LIKE 'organizacion.%'
      ORDER BY p.codigo;
    `);
    expect(permissions.recordset.map(({ codigo }) => codigo)).toEqual([
      'organizacion.consultar',
      'organizacion.estructura.administrar',
      'organizacion.funciones.asignar',
      'organizacion.personas.asignar',
    ]);
  });
});
