import sql from 'mssql';

const required = (name) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Falta ${name}.`);
  return value;
};

const database = required('M03_SQL_ISOLATED_DATABASE');
const allowedDatabases = new Set([
  'REZOLA_SOPORTE_TI_M03_TEST',
  'REZOLA_SOPORTE_TI_INTEGRATION_TEST',
]);
if (!allowedDatabases.has(database))
  throw new Error('La base aislada M03 no pertenece a la lista cerrada de destinos autorizados.');
if (
  process.env.M03_SQL_ISOLATION_APPROVED !== 'true' ||
  process.env.REZOLA_SQL_TEST_APPROVED !== 'true'
)
  throw new Error(
    'Defina las aprobaciones explícitas de aislamiento antes de ejecutar pruebas M03.',
  );
const pool = await sql.connect({
  server: required('M03_SQL_ISOLATED_SERVER'),
  port: Number(process.env.M03_SQL_ISOLATED_PORT ?? '1433'),
  database,
  user: required('M03_SQL_ISOLATED_USER'),
  password: required('M03_SQL_ISOLATED_PASSWORD'),
  options: {
    encrypt: process.env.M03_SQL_ISOLATED_ENCRYPT !== 'false',
    trustServerCertificate: process.env.M03_SQL_ISOLATED_TRUST_SERVER_CERTIFICATE === 'true',
    useUTC: true,
  },
});
try {
  const {
    recordset: [row],
  } = await pool
    .request()
    .query(
      `SELECT DB_NAME() databaseName, (SELECT COUNT(*) FROM seg.cuenta_usuario WHERE nombre_usuario NOT LIKE 'm03_it_%') nonFixtureAccounts, (SELECT COUNT(*) FROM org.persona WHERE observaciones IS NULL OR observaciones NOT LIKE N'Fixture M03%') nonFixturePeople;`,
    );
  if (row.databaseName !== database || row.nonFixtureAccounts !== 0 || row.nonFixturePeople !== 0)
    throw new Error('La base no está aislada: contiene identidades ajenas a fixtures M03.');
  console.log(`M03_SQL_ISOLATED_OK database=${row.databaseName}`);
} finally {
  await pool.close();
}
