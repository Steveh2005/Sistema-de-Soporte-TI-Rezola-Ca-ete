import sql from 'mssql';

const required = (name) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Falta ${name}.`);
  return value;
};

const database = required('M02_SQL_ISOLATED_DATABASE');
const allowedDatabases = new Set([
  'REZOLA_SOPORTE_TI_M02_TEST',
  'REZOLA_SOPORTE_TI_INTEGRATION_TEST',
]);
if (!allowedDatabases.has(database)) {
  throw new Error('La base aislada M02 no pertenece a la lista cerrada de destinos autorizados.');
}
if (
  process.env.M02_SQL_ISOLATION_APPROVED !== 'true' ||
  process.env.REZOLA_SQL_TEST_APPROVED !== 'true'
) {
  throw new Error('Defina M02_SQL_ISOLATION_APPROVED=true tras provisionar una base aislada.');
}

const pool = await sql.connect({
  server: required('M02_SQL_ISOLATED_SERVER'),
  port: Number(process.env.M02_SQL_ISOLATED_PORT ?? '1433'),
  database,
  user: required('M02_SQL_ISOLATED_USER'),
  password: required('M02_SQL_ISOLATED_PASSWORD'),
  options: {
    encrypt: process.env.M02_SQL_ISOLATED_ENCRYPT !== 'false',
    trustServerCertificate: process.env.M02_SQL_ISOLATED_TRUST_SERVER_CERTIFICATE === 'true',
    useUTC: true,
  },
});

try {
  const result = await pool.request().query(`
    SELECT
      DB_NAME() AS databaseName,
      (SELECT COUNT(*) FROM seg.cuenta_usuario WHERE nombre_usuario NOT LIKE 'm02_it_%') AS nonFixtureAccounts,
      (SELECT COUNT(*) FROM org.persona WHERE observaciones IS NULL OR observaciones NOT LIKE N'Fixture M02%') AS nonFixturePeople;
  `);
  const row = result.recordset[0];
  if (row.databaseName !== database || row.nonFixtureAccounts !== 0 || row.nonFixturePeople !== 0) {
    throw new Error('La base no está aislada: contiene cuentas o personas ajenas a fixtures M02.');
  }
  console.log(`M02_SQL_ISOLATED_OK database=${row.databaseName}`);
} finally {
  await pool.close();
}
