import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sql from 'mssql';
import { canonicalMigrationChecksum, migrationChecksumMatches } from './checksum.mjs';

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const databaseDirectory = resolve(scriptDirectory, '..', '..');
const migrationsDirectory = join(databaseDirectory, 'migrations');
const bootstrapPath = join(databaseDirectory, 'bootstrap', '000000_create_schema_migration.sql');

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Falta la variable requerida ${name}.`);
  return value;
}

function booleanValue(name, fallback) {
  const value = process.env[name];
  if (value === undefined) return fallback;
  if (value !== 'true' && value !== 'false') throw new Error(`${name} debe ser true o false.`);
  return value === 'true';
}

function connectionConfig() {
  return {
    server: required('MIGRATION_SQL_SERVER'),
    port: Number(process.env.MIGRATION_SQL_PORT ?? '1433'),
    database: required('MIGRATION_SQL_DATABASE'),
    user: required('MIGRATION_SQL_USER'),
    password: required('MIGRATION_SQL_PASSWORD'),
    options: {
      encrypt: booleanValue('MIGRATION_SQL_ENCRYPT', true),
      trustServerCertificate: booleanValue('MIGRATION_SQL_TRUST_SERVER_CERTIFICATE', false),
      useUTC: true,
    },
    pool: { min: 0, max: 1 },
  };
}

function splitBatches(source) {
  return source
    .split(/^\s*GO\s*(?:--.*)?$/gim)
    .map((batch) => batch.trim())
    .filter(Boolean);
}

async function migrationFiles() {
  const names = (await readdir(migrationsDirectory))
    .filter((name) => /^\d{6}_[a-z0-9_]+\.sql$/.test(name))
    .sort();
  if (names.length === 0) throw new Error('No se encontraron migrations SQL.');
  return names;
}

async function executeBatches(transaction, source) {
  for (const batch of splitBatches(source)) await new sql.Request(transaction).batch(batch);
}

async function main() {
  const statusOnly = process.argv.includes('--status');
  const pool = await new sql.ConnectionPool(connectionConfig()).connect();
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
    const lockResult = await new sql.Request(transaction).query(`
      DECLARE @result INT;
      EXEC @result = sys.sp_getapplock
        @Resource = N'REZOLA_SOPORTE_TI_SCHEMA_MIGRATIONS',
        @LockMode = 'Exclusive',
        @LockOwner = 'Transaction',
        @LockTimeout = 30000;
      SELECT @result AS result;
    `);
    if (Number(lockResult.recordset[0]?.result) < 0) {
      throw new Error('No se pudo obtener el lock exclusivo de migrations.');
    }

    await executeBatches(transaction, await readFile(bootstrapPath, 'utf8'));
    const appliedResult = await new sql.Request(transaction).query(`
      SELECT migration_id, checksum_sha256
      FROM dbo.schema_migration WITH (UPDLOCK, HOLDLOCK);
    `);
    const applied = new Map(
      appliedResult.recordset.map((row) => [row.migration_id, Buffer.from(row.checksum_sha256)]),
    );

    let pending = 0;
    for (const migrationId of await migrationFiles()) {
      const bytes = await readFile(join(migrationsDirectory, migrationId));
      const checksum = canonicalMigrationChecksum(bytes);
      const previous = applied.get(migrationId);
      if (previous && !migrationChecksumMatches(previous, bytes)) {
        throw new Error(`Checksum distinto para la migration aplicada ${migrationId}.`);
      }
      if (previous) continue;
      pending += 1;
      if (statusOnly) continue;
      await executeBatches(transaction, bytes.toString('utf8'));
      await new sql.Request(transaction)
        .input('migrationId', sql.VarChar(200), migrationId)
        .input('checksum', sql.Binary(32), checksum).query(`
          INSERT INTO dbo.schema_migration(migration_id, checksum_sha256, aplicada_en_utc)
          VALUES (@migrationId, @checksum, SYSUTCDATETIME());
        `);
      process.stdout.write(`APPLIED ${migrationId}\n`);
    }

    if (statusOnly) process.stdout.write(`PENDING ${pending}\n`);
    else process.stdout.write(`MIGRATIONS_OK pending_before=${pending}\n`);
    await transaction.commit();
  } catch (error) {
    if (transaction._aborted !== true) await transaction.rollback().catch(() => undefined);
    throw error;
  } finally {
    await pool.close();
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
