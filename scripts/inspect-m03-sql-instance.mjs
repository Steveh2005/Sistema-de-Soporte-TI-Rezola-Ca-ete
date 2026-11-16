import sql from 'mssql';

const required = (name) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Falta ${name}.`);
  return value;
};
const pool = await sql.connect({
  server: required('MIGRATION_SQL_SERVER'),
  port: Number(process.env.MIGRATION_SQL_PORT ?? '1433'),
  database: required('MIGRATION_SQL_DATABASE'),
  user: required('MIGRATION_SQL_USER'),
  password: required('MIGRATION_SQL_PASSWORD'),
  options: {
    encrypt: process.env.MIGRATION_SQL_ENCRYPT !== 'false',
    trustServerCertificate: process.env.MIGRATION_SQL_TRUST_SERVER_CERTIFICATE === 'true',
    useUTC: true,
  },
});
try {
  const {
    recordset: [row],
  } = await pool
    .request()
    .query(
      "SELECT @@SERVERNAME AS serverName, DB_NAME() AS databaseName, CAST(SERVERPROPERTY('Edition') AS NVARCHAR(200)) AS edition, CAST(SERVERPROPERTY('ProductVersion') AS NVARCHAR(50)) AS productVersion, HAS_PERMS_BY_NAME(NULL, NULL, 'CREATE ANY DATABASE') AS canCreateDatabase;",
    );
  console.log(JSON.stringify(row));
} finally {
  await pool.close();
}
