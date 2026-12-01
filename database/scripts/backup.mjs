import sql from 'mssql';

const required = (name) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Falta ${name}.`);
  return value;
};

const database = required('SQL_DATABASE');
const directory = required('SQL_BACKUP_DIRECTORY').replace(/[\\/]$/, '');
const timestamp = new Date()
  .toISOString()
  .replace(/[-:]/g, '')
  .replace(/\.\d{3}Z$/, 'Z');
const backupPath = `${directory}\\${database}_${timestamp}.bak`;
const pool = await sql.connect({
  server: required('SQL_SERVER'),
  database,
  user: required('SQL_USER'),
  password: required('SQL_PASSWORD'),
  options: {
    encrypt: process.env.SQL_ENCRYPT === 'true',
    trustServerCertificate: process.env.SQL_TRUST_SERVER_CERTIFICATE === 'true',
  },
});
try {
  await pool.request().input('path', sql.NVarChar(4000), backupPath).query(`
    BACKUP DATABASE [${database.replace(/]/g, ']]')} TO DISK = @path
    WITH INIT, CHECKSUM, STATS = 10;
  `);
  console.log(`BACKUP_OK database=${database} path=${backupPath}`);
} finally {
  await pool.close();
}
