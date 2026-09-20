import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import mssql, { type ConnectionPool, type Transaction } from "mssql";
import { assertDdlAllowed, type SpikeSqlConfig } from "./config.js";
import { toMssqlConfig } from "./database-options.js";
import { splitSqlBatches } from "./sql-batches.js";

const WORKSPACE_ROOT = fileURLToPath(new URL("../../", import.meta.url));
const MIGRATIONS_DIR = join(WORKSPACE_ROOT, "sql", "migrations");

async function executeBatches(target: ConnectionPool | Transaction, sql: string): Promise<void> {
  for (const batch of splitSqlBatches(sql)) {
    await target.request().batch(batch);
  }
}

export async function runExplicitMigrations(config: SpikeSqlConfig): Promise<readonly string[]> {
  assertDdlAllowed(config);
  const files = (await readdir(MIGRATIONS_DIR)).filter((name) => name.endsWith(".sql")).sort();
  const bootstrap = files[0];
  if (bootstrap !== "000-bootstrap.sql") {
    throw new Error("La primera migration debe ser 000-bootstrap.sql.");
  }

  const pool = new mssql.ConnectionPool(toMssqlConfig(config));
  const applied: string[] = [];
  try {
    await pool.connect();
    const bootstrapSql = await readFile(join(MIGRATIONS_DIR, bootstrap), "utf8");
    const bootstrapSha256 = createHash("sha256").update(bootstrapSql).digest("hex");
    const ledgerState = await pool.request().query<{ ledgerExists: number }>(
      "SELECT CASE WHEN OBJECT_ID('spike_compat.migration_history', 'U') IS NULL THEN 0 ELSE 1 END AS ledgerExists;",
    );

    if (ledgerState.recordset[0]?.ledgerExists === 1) {
      const priorBootstrap = await pool
        .request()
        .input("migrationName", mssql.NVarChar(200), bootstrap)
        .query<{ sha256: string }>(
          "SELECT sha256 FROM spike_compat.migration_history WHERE migration_name = @migrationName;",
        );
      const priorHash = priorBootstrap.recordset[0]?.sha256;
      if (priorHash !== undefined && priorHash !== bootstrapSha256) {
        throw new Error(`La migration aplicada ${bootstrap} cambió de contenido.`);
      }
      if (priorHash === undefined) {
        await pool
          .request()
          .input("migrationName", mssql.NVarChar(200), bootstrap)
          .input("sha256", mssql.NVarChar(64), bootstrapSha256)
          .query(
            "INSERT INTO spike_compat.migration_history (migration_name, sha256) VALUES (@migrationName, @sha256);",
          );
      }
    } else {
      await executeBatches(pool, bootstrapSql);
      await pool
        .request()
        .input("migrationName", mssql.NVarChar(200), bootstrap)
        .input("sha256", mssql.NVarChar(64), bootstrapSha256)
        .query(
          "INSERT INTO spike_compat.migration_history (migration_name, sha256) VALUES (@migrationName, @sha256);",
        );
      applied.push(bootstrap);
    }

    for (const fileName of files.slice(1)) {
      const sql = await readFile(join(MIGRATIONS_DIR, fileName), "utf8");
      const sha256 = createHash("sha256").update(sql).digest("hex");
      const existing = await pool
        .request()
        .input("migrationName", mssql.NVarChar(200), fileName)
        .query<{ sha256: string }>(
          "SELECT sha256 FROM spike_compat.migration_history WHERE migration_name = @migrationName;",
        );

      const prior = existing.recordset[0];
      if (prior !== undefined) {
        if (prior.sha256 !== sha256) {
          throw new Error(`La migration aplicada ${fileName} cambió de contenido.`);
        }
        continue;
      }

      const transaction = new mssql.Transaction(pool);
      await transaction.begin();
      try {
        await executeBatches(transaction, sql);
        await transaction
          .request()
          .input("migrationName", mssql.NVarChar(200), fileName)
          .input("sha256", mssql.NVarChar(64), sha256)
          .query(
            "INSERT INTO spike_compat.migration_history (migration_name, sha256) VALUES (@migrationName, @sha256);",
          );
        await transaction.commit();
        applied.push(fileName);
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    }
    return applied;
  } finally {
    await pool.close();
  }
}
