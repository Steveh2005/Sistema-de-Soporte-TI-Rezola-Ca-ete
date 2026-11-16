import { randomBytes } from 'node:crypto';
import sql from 'mssql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const integration = process.env.M06_SQL_INTEGRATION === 'true' ? describe : describe.skip;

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

const saldoBloqueado = `
  SELECT COALESCE(
    SUM(CASE WHEN ubicacion_destino_id=@ubicacion THEN cantidad ELSE 0 END)
    - SUM(CASE WHEN ubicacion_origen_id=@ubicacion THEN cantidad ELSE 0 END), 0) cantidad
  FROM stock.movimiento_componente WITH(UPDLOCK,HOLDLOCK)
  WHERE componente_accesorio_id=@componente AND estado='EFECTIVO'
    AND (ubicacion_origen_id=@ubicacion OR ubicacion_destino_id=@ubicacion);
`;

integration('M06 concurrencia SQL de stock', () => {
  const tag = `M06_IT_${randomBytes(6).toString('hex').toUpperCase()}`;
  let pool: sql.ConnectionPool;
  let componentId: number;
  let locationId: number;

  beforeAll(async () => {
    expect(process.env.MIGRATION_SQL_DATABASE).toBe('REZOLA_SOPORTE_TI_INTEGRATION_TEST');
    expect(process.env.M06_SQL_ISOLATION_APPROVED).toBe('true');
    pool = await new sql.ConnectionPool(config()).connect();
    const seeded = await pool.request().input('tag', sql.VarChar(100), tag).query(`
      INSERT org.ubicacion_fisica(ubicacion_padre_id,nombre,tipo_ubicacion,estado,observaciones)
      VALUES(NULL,@tag + N'_UBICACION','SEDE','ACTIVA',N'Fixture M06 aislada');
      DECLARE @ubicacion INT=SCOPE_IDENTITY();
      INSERT inv.tipo_elemento_tecnologico(codigo,nombre,descripcion,estado)
      VALUES(@tag + '_TIPO',@tag + N' Tipo',NULL,'ACTIVO');
      DECLARE @tipo INT=SCOPE_IDENTITY();
      INSERT stock.componente_accesorio(tipo_elemento_tecnologico_id,marca_id,modelo_tecnologico_id,denominacion,modalidad,estado,observaciones)
      VALUES(@tipo,NULL,NULL,@tag + N' Componente','POR_CANTIDAD','ACTIVO',N'Fixture M06 aislada');
      DECLARE @componente INT=SCOPE_IDENTITY();
      INSERT stock.movimiento_componente(componente_accesorio_id,unidad_componente_id,tipo,cantidad,ubicacion_origen_id,ubicacion_destino_id,fecha_efectiva,procedencia,motivo,observaciones,estado)
      VALUES(@componente,NULL,'ENTRADA',1,NULL,@ubicacion,SYSUTCDATETIME(),N'Fixture M06',NULL,NULL,'EFECTIVO');
      SELECT @componente componenteId,@ubicacion locationId;
    `);
    componentId = seeded.recordset[0].componenteId;
    locationId = seeded.recordset[0].locationId;
    expect(componentId).toEqual(expect.any(Number));
    expect(locationId).toEqual(expect.any(Number));
    const balance = await pool
      .request()
      .input('componente', sql.Int, componentId)
      .input('ubicacion', sql.Int, locationId)
      .query(saldoBloqueado);
    expect(Number(balance.recordset[0].cantidad)).toBe(1);
  }, 30_000);

  afterAll(async () => {
    if (!pool) return;
    await pool.request().input('tag', sql.VarChar(100), tag).query(`
      DELETE m FROM stock.movimiento_componente m
      INNER JOIN stock.componente_accesorio c ON c.componente_accesorio_id=m.componente_accesorio_id
      WHERE c.denominacion LIKE @tag + N'%';
      DELETE FROM stock.componente_accesorio WHERE denominacion LIKE @tag + N'%';
      DELETE FROM inv.tipo_elemento_tecnologico WHERE codigo LIKE @tag + '%';
      DELETE FROM org.ubicacion_fisica WHERE nombre LIKE @tag + N'%';
    `);
    await pool.close();
  }, 30_000);

  it('serializa el último saldo: el segundo consumo ve cero después del primero', async () => {
    const first = new sql.Transaction(pool);
    const second = new sql.Transaction(pool);
    let firstOpen = false;
    let secondOpen = false;
    await first.begin(sql.ISOLATION_LEVEL.READ_COMMITTED);
    firstOpen = true;
    await second.begin(sql.ISOLATION_LEVEL.READ_COMMITTED);
    secondOpen = true;
    try {
      const firstBalance = await new sql.Request(first)
        .input('componente', sql.Int, componentId)
        .input('ubicacion', sql.Int, locationId)
        .query(saldoBloqueado);
      expect(Number(firstBalance.recordset[0].cantidad)).toBe(1);

      let secondFinished = false;
      const secondBalance = new sql.Request(second)
        .input('componente', sql.Int, componentId)
        .input('ubicacion', sql.Int, locationId)
        .query(saldoBloqueado)
        .then((result) => {
          secondFinished = true;
          return result;
        });
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(secondFinished).toBe(false);

      await new sql.Request(first)
        .input('componente', sql.Int, componentId)
        .input('ubicacion', sql.Int, locationId).query(`
          INSERT stock.movimiento_componente(componente_accesorio_id,unidad_componente_id,tipo,cantidad,ubicacion_origen_id,ubicacion_destino_id,fecha_efectiva,procedencia,motivo,observaciones)
          VALUES(@componente,NULL,'CONSUMO',1,@ubicacion,NULL,SYSUTCDATETIME(),NULL,N'Prueba concurrencia M06',NULL);
        `);
      await first.commit();
      firstOpen = false;

      const afterFirst = await secondBalance;
      expect(Number(afterFirst.recordset[0].cantidad)).toBe(0);
      await second.rollback();
      secondOpen = false;
    } catch (error) {
      if (firstOpen) await first.rollback().catch(() => undefined);
      if (secondOpen) await second.rollback().catch(() => undefined);
      throw error;
    }
  }, 30_000);
});
