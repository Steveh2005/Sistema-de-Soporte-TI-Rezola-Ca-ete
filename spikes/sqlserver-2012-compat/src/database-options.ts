import type { config as MssqlConfig } from "mssql";
import type { DataSourceOptions } from "typeorm";
import type { SpikeSqlConfig } from "./config.js";

export function toMssqlConfig(config: SpikeSqlConfig): MssqlConfig {
  return {
    server: config.server,
    port: config.port,
    database: config.database,
    user: config.user,
    password: config.password,
    connectionTimeout: config.connectionTimeoutMs,
    requestTimeout: config.requestTimeoutMs,
    pool: { max: 5, min: 0, idleTimeoutMillis: 5_000 },
    options: {
      encrypt: config.encrypt,
      trustServerCertificate: config.trustServerCertificate,
      useUTC: true,
      abortTransactionOnError: true,
      ...(config.tdsVersion === undefined ? {} : { tdsVersion: config.tdsVersion }),
    },
  };
}

export function toTypeOrmOptions(config: SpikeSqlConfig): DataSourceOptions {
  return {
    type: "mssql",
    host: config.server,
    port: config.port,
    database: config.database,
    username: config.user,
    password: config.password,
    synchronize: false,
    migrationsRun: false,
    dropSchema: false,
    logging: false,
    entities: [],
    migrations: [],
    connectionTimeout: config.connectionTimeoutMs,
    requestTimeout: config.requestTimeoutMs,
    options: {
      encrypt: config.encrypt,
      trustServerCertificate: config.trustServerCertificate,
      useUTC: true,
      abortTransactionOnError: true,
      ...(config.tdsVersion === undefined ? {} : { tdsVersion: config.tdsVersion }),
    },
    pool: { max: 5, min: 0, idleTimeoutMillis: 5_000 },
  };
}

