import sql from 'mssql';

const expectedDatabase = 'REZOLA_SOPORTE_TI_INTEGRATION_TEST';

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Falta ${name}.`);
  return value;
}

function config(prefix) {
  const name = (suffix) => (prefix ? `${prefix}_${suffix}` : suffix);
  return {
    server: required(name('SQL_SERVER')),
    port: Number(process.env[name('SQL_PORT')] ?? '1433'),
    database: required(name('SQL_DATABASE')),
    user: required(name('SQL_USER')),
    password: required(name('SQL_PASSWORD')),
    options: {
      encrypt: process.env[name('SQL_ENCRYPT')] !== 'false',
      trustServerCertificate: process.env[name('SQL_TRUST_SERVER_CERTIFICATE')] === 'true',
      useUTC: true,
    },
  };
}

async function verify(label, prefix, expectedLogin) {
  const pool = await new sql.ConnectionPool(config(prefix)).connect();
  try {
    const {
      recordset: [row],
    } = await pool.request().query(`
      SELECT
        CAST(SERVERPROPERTY('ServerName') AS NVARCHAR(128)) AS serverName,
        DB_NAME() AS databaseName,
        SUSER_SNAME() AS loginName,
        DATABASEPROPERTYEX(DB_NAME(), 'Status') AS databaseStatus,
        compatibility_level AS compatibilityLevel
      FROM sys.databases
      WHERE name = DB_NAME();
    `);
    if (
      row.databaseName !== expectedDatabase ||
      row.databaseStatus !== 'ONLINE' ||
      row.loginName !== expectedLogin
    ) {
      throw new Error(`${label} no está conectado al destino/usuario de integración esperado.`);
    }
    const details = await pool.request().query(
      expectedLogin === 'rezola_soporte_ti_integration_migrator'
        ? `SELECT
             (SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped = 0) AS userTableCount,
             (SELECT COUNT(*) FROM dbo.schema_migration) AS migrationCount;`
        : `SELECT (SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped = 0) AS userTableCount;`,
    );
    const counts = details.recordset[0];
    const migrationCount =
      counts.migrationCount === undefined ? 'restricted' : counts.migrationCount;
    console.log(
      `${label}_OK server=${row.serverName} database=${row.databaseName} compatibility=${row.compatibilityLevel} tables=${counts.userTableCount} migrations=${migrationCount}`,
    );
  } finally {
    await pool.close();
  }
}

await verify('RUNTIME', '', 'rezola_soporte_ti_integration_runtime');
await verify('MIGRATOR', 'MIGRATION', 'rezola_soporte_ti_integration_migrator');
