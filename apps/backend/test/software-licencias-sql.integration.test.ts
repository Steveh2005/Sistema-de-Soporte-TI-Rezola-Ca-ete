import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const integration = process.env.SOFTWARE_SQL_INTEGRATION === 'true' ? describe : describe.skip;
const database = 'REZOLA_SOPORTE_TI_INTEGRATION_TEST';
const tag = `SW_IT_${randomBytes(6).toString('hex').toUpperCase()}`;

function config(): sql.config {
  return {
    server: process.env.MIGRATION_SQL_SERVER!,
    port: Number(process.env.MIGRATION_SQL_PORT ?? 1433),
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

integration('Software y licencias en SQL Server', () => {
  let pool: sql.ConnectionPool;
  let licenciaId: number;
  let bienAId: number;
  let bienBId: number;
  beforeAll(async () => {
    expect(process.env.MIGRATION_SQL_DATABASE).toBe(database);
    expect(process.env.SOFTWARE_SQL_ISOLATION_APPROVED).toBe('true');
    pool = await new sql.ConnectionPool(config()).connect();
    const fixture = await pool.request().input('tag', sql.VarChar(100), tag).query(`
      INSERT inv.tipo_elemento_tecnologico(codigo,nombre,estado) VALUES(@tag,@tag,N'ACTIVO'); DECLARE @tipo INT=SCOPE_IDENTITY();
      INSERT inv.bien_tecnologico(tipo_elemento_tecnologico_id,descripcion_institucional,condicion,estado_tecnico,estado_patrimonial) VALUES(@tipo,@tag+N' A','OPERATIVO','BUENO','ACTIVO'),(@tipo,@tag+N' B','OPERATIVO','BUENO','ACTIVO');
      INSERT sw.producto_software(nombre,regimen_control) VALUES(@tag,N'CONTROLADO'); DECLARE @producto INT=SCOPE_IDENTITY();
      INSERT sw.licencia_software(producto_software_id,cantidad_derechos,modalidad) VALUES(@producto,1,N'PERPETUA');
      SELECT SCOPE_IDENTITY() licenciaId,(SELECT MIN(bien_tecnologico_id) FROM inv.bien_tecnologico WHERE descripcion_institucional=@tag+N' A') bienAId,(SELECT MIN(bien_tecnologico_id) FROM inv.bien_tecnologico WHERE descripcion_institucional=@tag+N' B') bienBId;
    `);
    ({ licenciaId, bienAId, bienBId } = fixture.recordset[0]);
  }, 30_000);
  afterAll(async () => {
    if (!pool) return;
    await pool.request().input('tag', sql.VarChar(100), `${tag}%`).query(`
      DELETE a FROM sw.asignacion_licencia a JOIN sw.licencia_software l ON l.licencia_software_id=a.licencia_software_id JOIN sw.producto_software p ON p.producto_software_id=l.producto_software_id WHERE p.nombre LIKE @tag;
      DELETE l FROM sw.licencia_software l JOIN sw.producto_software p ON p.producto_software_id=l.producto_software_id WHERE p.nombre LIKE @tag;
      DELETE FROM sw.producto_software WHERE nombre LIKE @tag;
      DELETE FROM inv.bien_tecnologico WHERE descripcion_institucional LIKE @tag; DELETE FROM inv.tipo_elemento_tecnologico WHERE codigo LIKE @tag;
    `);
    await pool.close();
  }, 30_000);
  it('serializa el último cupo: solo una asignación alcanza a persistirse', async () => {
    const assign = async (bienId: number) => {
      const tx = new sql.Transaction(pool);
      await tx.begin(sql.ISOLATION_LEVEL.READ_COMMITTED);
      try {
        const license = (
          await new sql.Request(tx)
            .input('licencia', sql.Int, licenciaId)
            .query(
              `SELECT cantidad_derechos derechos FROM sw.licencia_software WITH(UPDLOCK,HOLDLOCK) WHERE licencia_software_id=@licencia;`,
            )
        ).recordset[0];
        const count = (
          await new sql.Request(tx)
            .input('licencia', sql.Int, licenciaId)
            .query(
              `SELECT COUNT(*) cantidad FROM sw.asignacion_licencia WITH(UPDLOCK,HOLDLOCK) WHERE licencia_software_id=@licencia AND vigente_hasta IS NULL;`,
            )
        ).recordset[0];
        if (Number(count.cantidad) >= Number(license.derechos)) {
          await tx.rollback();
          return false;
        }
        await new sql.Request(tx)
          .input('licencia', sql.Int, licenciaId)
          .input('bien', sql.Int, bienId)
          .query(
            `INSERT sw.asignacion_licencia(licencia_software_id,bien_tecnologico_id) VALUES(@licencia,@bien);`,
          );
        await tx.commit();
        return true;
      } catch (error) {
        await tx.rollback().catch(() => undefined);
        throw error;
      }
    };
    expect((await Promise.all([assign(bienAId), assign(bienBId)])).filter(Boolean)).toHaveLength(1);
    const assigned = await pool
      .request()
      .input('licencia', sql.Int, licenciaId)
      .query(
        `SELECT COUNT(*) cantidad FROM sw.asignacion_licencia WHERE licencia_software_id=@licencia AND vigente_hasta IS NULL;`,
      );
    expect(Number(assigned.recordset[0].cantidad)).toBe(1);
  }, 30_000);
});
