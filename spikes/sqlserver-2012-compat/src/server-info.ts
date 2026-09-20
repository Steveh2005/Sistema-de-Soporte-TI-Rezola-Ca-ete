import mssql from "mssql";
import { DataSource } from "typeorm";
import { assertConnectionConfig, type SpikeSqlConfig } from "./config.js";
import { toMssqlConfig, toTypeOrmOptions } from "./database-options.js";

const SERVER_INFO_SQL = `
SELECT
  CAST(SERVERPROPERTY('ProductVersion') AS VARCHAR(30)) AS productVersion,
  CAST(SERVERPROPERTY('ProductLevel') AS VARCHAR(30)) AS productLevel,
  CAST(SERVERPROPERTY('Edition') AS VARCHAR(100)) AS edition,
  CAST(SERVERPROPERTY('ProductMajorVersion') AS VARCHAR(10)) AS productMajorVersion,
  DB_NAME() AS databaseName;
`;

export interface ServerInfo {
  readonly productVersion: string;
  readonly productLevel: string;
  readonly edition: string;
  readonly productMajorVersion: string;
  readonly databaseName: string;
}

function normalizeServerInfo(row: Record<string, unknown> | undefined): ServerInfo {
  if (row === undefined) throw new Error("SQL Server no devolvió información de versión.");
  return {
    productVersion: String(row.productVersion),
    productLevel: String(row.productLevel),
    edition: String(row.edition),
    productMajorVersion: String(row.productMajorVersion),
    databaseName: String(row.databaseName),
  };
}

export async function probeWithMssql(config: SpikeSqlConfig): Promise<ServerInfo> {
  assertConnectionConfig(config);
  const pool = new mssql.ConnectionPool(toMssqlConfig(config));
  try {
    await pool.connect();
    const result = await pool.request().query<Record<string, unknown>>(SERVER_INFO_SQL);
    return normalizeServerInfo(result.recordset[0]);
  } finally {
    await pool.close();
  }
}

export async function probeWithTypeOrm(config: SpikeSqlConfig): Promise<ServerInfo> {
  assertConnectionConfig(config);
  const dataSource = new DataSource(toTypeOrmOptions(config));
  try {
    await dataSource.initialize();
    const rows: unknown = await dataSource.query(SERVER_INFO_SQL);
    if (!Array.isArray(rows)) throw new Error("TypeORM devolvió un resultado inesperado.");
    return normalizeServerInfo(rows[0] as Record<string, unknown> | undefined);
  } finally {
    if (dataSource.isInitialized) await dataSource.destroy();
  }
}
