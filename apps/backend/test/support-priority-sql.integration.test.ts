import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrationChecksumMatches } from '../../../database/scripts/migrate/checksum.mjs';

const integration =
  process.env.SUPPORT_PRIORITY_SQL_INTEGRATION === 'true' ? describe : describe.skip;
const root = resolve(process.cwd(), 'database/migrations');
const migrationsDirectory = existsSync(root)
  ? root
  : resolve(process.cwd(), '../../database/migrations');
const migrationIds = [
  '000380_create_support_priority_schemas.sql',
  '000390_create_sop_solicitud_soporte.sql',
  '000400_create_sop_clasificacion_incidencia.sql',
  '000410_create_sop_incidencia.sql',
  '000420_create_sop_cambio_estado_incidencia.sql',
  '000430_create_cfg_politica_prioridad_incidencia.sql',
  '000440_create_cfg_regla_politica_prioridad.sql',
  '000450_create_sop_determinacion_prioridad_incidencia.sql',
  '000480_create_sop_seq_codigo_incidencia.sql',
] as const;
type Row = Record<string, unknown>;
function config(): sql.config {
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
  };
}

integration('persistencia SQL de Soporte y Prioridad', () => {
  const tag = `SOP_${randomBytes(6).toString('hex').toUpperCase()}`;
  let pool: sql.ConnectionPool;
  let unidadId = 0;
  let solicitudId = 0;
  let clasificacionId = 0;
  let incidenciaId = 0;
  let incidenciaDosId = 0;
  let politicaId = 0;
  let reglaId = 0;
  beforeAll(async () => {
    pool = await new sql.ConnectionPool(config()).connect();
    const setup = await pool.request().input('tag', sql.VarChar(100), tag).query(`
      INSERT INTO org.unidad_organizacional(unidad_padre_id,nombre_oficial,tipo_unidad,criticidad_configurada,estado,observaciones) OUTPUT INSERTED.unidad_organizacional_id VALUES(NULL,@tag,N'TIPO',NULL,'ACTIVA',NULL);
      INSERT INTO sop.clasificacion_incidencia(codigo,nombre,descripcion,estado) OUTPUT INSERTED.clasificacion_incidencia_id VALUES(@tag,@tag,NULL,'ACTIVO');`);
    const setupRecordsets = setup.recordsets as unknown as Row[][];
    unidadId = Number(setupRecordsets[0]![0]!.unidad_organizacional_id);
    clasificacionId = Number(setupRecordsets[1]![0]!.clasificacion_incidencia_id);
    const solicitud = await pool
      .request()
      .input('u', sql.Int, unidadId)
      .input('tag', sql.NVarChar(300), tag)
      .query(
        'INSERT INTO sop.solicitud_soporte(asunto,descripcion,unidad_solicitante_id) OUTPUT INSERTED.solicitud_soporte_id VALUES(@tag,@tag,@u)',
      );
    solicitudId = Number(solicitud.recordset[0].solicitud_soporte_id);
    const incidencias = await pool
      .request()
      .input('s', sql.Int, solicitudId)
      .input('c', sql.Int, clasificacionId)
      .input('tag', sql.VarChar(50), tag)
      .query(
        "INSERT INTO sop.incidencia(codigo,solicitud_soporte_id,clasificacion_incidencia_id,problema,impacto,severidad) OUTPUT INSERTED.incidencia_id VALUES(@tag+'1',@s,@c,N'problema','BAJO','BAJA'); INSERT INTO sop.incidencia(codigo,solicitud_soporte_id,clasificacion_incidencia_id,problema,impacto,severidad) OUTPUT INSERTED.incidencia_id VALUES(@tag+'2',@s,@c,N'problema','BAJO','BAJA');",
      );
    const incidenciaRecordsets = incidencias.recordsets as unknown as Row[][];
    incidenciaId = Number(incidenciaRecordsets[0]![0]!.incidencia_id);
    incidenciaDosId = Number(incidenciaRecordsets[1]![0]!.incidencia_id);
    const policy = await pool
      .request()
      .input('tag', sql.VarChar(50), tag)
      .query(
        "INSERT INTO cfg.politica_prioridad_incidencia(codigo_version,nombre) OUTPUT INSERTED.politica_prioridad_incidencia_id VALUES(@tag,N'Politica')",
      );
    politicaId = policy.recordset[0].politica_prioridad_incidencia_id;
    const rule = await pool
      .request()
      .input('p', sql.Int, politicaId)
      .query(
        "INSERT INTO cfg.regla_politica_prioridad(politica_prioridad_incidencia_id,criticidad,impacto,severidad,prioridad_resultante) OUTPUT INSERTED.regla_politica_prioridad_id VALUES(@p,'NORMAL','BAJO','BAJA','BAJA')",
      );
    reglaId = rule.recordset[0].regla_politica_prioridad_id;
  }, 30000);
  afterAll(async () => {
    if (!pool) return;
    await pool
      .request()
      .input('tag', sql.VarChar(100), `${tag}%`)
      .query(
        `DELETE d FROM sop.determinacion_prioridad_incidencia d INNER JOIN sop.incidencia i ON i.incidencia_id=d.incidencia_id WHERE i.codigo LIKE @tag; DELETE e FROM sop.cambio_estado_incidencia e INNER JOIN sop.incidencia i ON i.incidencia_id=e.incidencia_id WHERE i.codigo LIKE @tag; DELETE FROM sop.incidencia WHERE codigo LIKE @tag; DELETE FROM sop.solicitud_soporte WHERE solicitud_soporte_id=${solicitudId}; DELETE FROM sop.clasificacion_incidencia WHERE codigo=@tag; DELETE FROM cfg.regla_politica_prioridad WHERE politica_prioridad_incidencia_id=${politicaId}; DELETE FROM cfg.politica_prioridad_incidencia WHERE politica_prioridad_incidencia_id=${politicaId}; DELETE FROM org.unidad_organizacional WHERE unidad_organizacional_id=${unidadId};`,
      );
    await pool.close();
  }, 30000);
  it('registra el bloque con hashes y crea schemas/tablas sin triggers ni cascades', async () => {
    const r = await pool
      .request()
      .query(
        "SELECT migration_id,checksum_sha256 FROM dbo.schema_migration WHERE migration_id IN ('000380_create_support_priority_schemas.sql','000390_create_sop_solicitud_soporte.sql','000400_create_sop_clasificacion_incidencia.sql','000410_create_sop_incidencia.sql','000420_create_sop_cambio_estado_incidencia.sql','000430_create_cfg_politica_prioridad_incidencia.sql','000440_create_cfg_regla_politica_prioridad.sql','000450_create_sop_determinacion_prioridad_incidencia.sql','000480_create_sop_seq_codigo_incidencia.sql') ORDER BY migration_id; SELECT s.name schema_name,t.name table_name FROM sys.schemas s INNER JOIN sys.tables t ON t.schema_id=s.schema_id WHERE (s.name='sop' AND t.name IN ('solicitud_soporte','clasificacion_incidencia','incidencia','cambio_estado_incidencia','determinacion_prioridad_incidencia')) OR (s.name='cfg' AND t.name IN ('politica_prioridad_incidencia','regla_politica_prioridad')); SELECT COUNT(*) total FROM sys.triggers tr INNER JOIN sys.tables t ON t.object_id=tr.parent_id INNER JOIN sys.schemas s ON s.schema_id=t.schema_id WHERE s.name IN ('sop','cfg'); SELECT COUNT(*) total FROM sys.foreign_keys WHERE delete_referential_action<>0 OR update_referential_action<>0 AND parent_object_id IN (SELECT t.object_id FROM sys.tables t INNER JOIN sys.schemas s ON s.schema_id=t.schema_id WHERE s.name IN ('sop','cfg')); SELECT CAST(t.name AS VARCHAR(20)) AS tipo,increment,is_cycling AS ciclo FROM sys.sequences s INNER JOIN sys.types t ON t.user_type_id=s.user_type_id WHERE SCHEMA_NAME(s.schema_id)='sop' AND s.name='seq_codigo_incidencia';",
      );
    const recordsets = r.recordsets as unknown as Row[][];
    expect(recordsets[0]!.map((x) => x.migration_id)).toEqual(migrationIds);
    for (const row of recordsets[0]!) {
      const migrationId = String(row.migration_id);
      expect(
        migrationChecksumMatches(
          Buffer.from(row.checksum_sha256 as Uint8Array),
          await readFile(resolve(migrationsDirectory, migrationId)),
        ),
      ).toBe(true);
    }
    expect(recordsets[1]).toHaveLength(7);
    expect(recordsets[2]![0]!.total).toBe(0);
    expect(recordsets[3]![0]!.total).toBe(0);
    expect(recordsets[4]).toEqual([{ tipo: 'bigint', increment: '1', ciclo: false }]);
  });
  it('aplica cadenas, determinaciones, reglas y politica activa unica', async () => {
    await pool
      .request()
      .input('i', sql.Int, incidenciaId)
      .query(
        "INSERT INTO sop.cambio_estado_incidencia(incidencia_id,secuencia,estado_anterior,estado_nuevo) VALUES(@i,1,NULL,'REGISTRADA')",
      );
    await expect(
      pool
        .request()
        .input('i', sql.Int, incidenciaId)
        .query(
          "INSERT INTO sop.cambio_estado_incidencia(incidencia_id,secuencia,estado_anterior,estado_nuevo) VALUES(@i,1,'REGISTRADA','EN_ATENCION')",
        ),
    ).rejects.toThrow();
    await expect(
      pool
        .request()
        .input('i', sql.Int, incidenciaDosId)
        .query(
          "INSERT INTO sop.cambio_estado_incidencia(incidencia_id,secuencia,estado_anterior,estado_nuevo) VALUES(@i,1,NULL,'REGISTRADA')",
        ),
    ).resolves.toBeDefined();
    await pool
      .request()
      .input('i', sql.Int, incidenciaId)
      .input('r', sql.Int, reglaId)
      .query(
        "INSERT INTO sop.determinacion_prioridad_incidencia(incidencia_id,secuencia,tipo,criticidad_snapshot,impacto_snapshot,severidad_snapshot,prioridad_snapshot,regla_politica_prioridad_id) VALUES(@i,1,'CALCULADA','NORMAL','BAJO','BAJA','BAJA',@r)",
      );
    await expect(
      pool
        .request()
        .input('i', sql.Int, incidenciaId)
        .query(
          "INSERT INTO sop.determinacion_prioridad_incidencia(incidencia_id,secuencia,tipo,criticidad_snapshot,impacto_snapshot,severidad_snapshot,prioridad_snapshot,motivo_ajuste) VALUES(@i,2,'CALCULADA','NORMAL','BAJO','BAJA','BAJA',N'x')",
        ),
    ).rejects.toThrow();
    await expect(
      pool
        .request()
        .input('p', sql.Int, politicaId)
        .query(
          "INSERT INTO cfg.regla_politica_prioridad(politica_prioridad_incidencia_id,criticidad,impacto,severidad,prioridad_resultante) VALUES(@p,'NORMAL','BAJO','BAJA','BAJA')",
        ),
    ).rejects.toThrow();
    await pool
      .request()
      .input('p', sql.Int, politicaId)
      .query(
        "UPDATE cfg.politica_prioridad_incidencia SET estado='ACTIVA',vigente_desde='2026-01-01' WHERE politica_prioridad_incidencia_id=@p",
      );
    await expect(
      pool
        .request()
        .input('tag', sql.VarChar(50), `${tag}X`)
        .query(
          "INSERT INTO cfg.politica_prioridad_incidencia(codigo_version,nombre,estado,vigente_desde) VALUES(@tag,N'X','ACTIVA','2026-01-02')",
        ),
    ).rejects.toThrow();
  });
});
