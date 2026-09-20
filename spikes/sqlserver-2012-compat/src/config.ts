export type TdsVersion = "7_1" | "7_2" | "7_3_A" | "7_3_B" | "7_4";

export const AUTHORIZED_SPIKE_DATABASE = "REZOLA_SPIKE_SQL2012_COMPAT_DISPOSABLE";

export interface SpikeSqlConfig {
  readonly server: string;
  readonly port: number;
  readonly database: string;
  readonly user: string;
  readonly password: string;
  readonly encrypt: boolean;
  readonly trustServerCertificate: boolean;
  readonly connectionTimeoutMs: number;
  readonly requestTimeoutMs: number;
  readonly tdsVersion?: TdsVersion;
  readonly allowDdl: boolean;
}

const TRUE_VALUES = new Set(["1", "true", "yes", "on"]);
const FALSE_VALUES = new Set(["0", "false", "no", "off"]);
const TDS_VERSIONS = new Set<TdsVersion>(["7_1", "7_2", "7_3_A", "7_3_B", "7_4"]);

function readBoolean(value: string | undefined, fallback: boolean, name: string): boolean {
  if (value === undefined || value.trim() === "") return fallback;
  const normalized = value.trim().toLowerCase();
  if (TRUE_VALUES.has(normalized)) return true;
  if (FALSE_VALUES.has(normalized)) return false;
  throw new Error(`${name} debe ser true/false.`);
}

function readPositiveInteger(value: string | undefined, fallback: number, name: string): number {
  if (value === undefined || value.trim() === "") return fallback;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} debe ser un entero positivo.`);
  }
  return parsed;
}

function readTdsVersion(value: string | undefined): TdsVersion | undefined {
  if (value === undefined || value.trim() === "") return undefined;
  if (!TDS_VERSIONS.has(value as TdsVersion)) {
    throw new Error("SPIKE_SQL_TDS_VERSION no es una versión TDS admitida por el harness.");
  }
  return value as TdsVersion;
}

export function loadSpikeSqlConfig(env: NodeJS.ProcessEnv = process.env): SpikeSqlConfig {
  const database = env.SPIKE_SQL_DATABASE?.trim() ?? "";
  const user = env.SPIKE_SQL_USER?.trim() ?? "";
  const password = env.SPIKE_SQL_PASSWORD ?? "";
  const tdsVersion = readTdsVersion(env.SPIKE_SQL_TDS_VERSION);

  if ((user === "") !== (password === "")) {
    throw new Error("SPIKE_SQL_USER y SPIKE_SQL_PASSWORD deben proporcionarse juntos.");
  }

  return {
    server: env.SPIKE_SQL_SERVER?.trim() || "127.0.0.1",
    port: readPositiveInteger(env.SPIKE_SQL_PORT, 1433, "SPIKE_SQL_PORT"),
    database,
    user,
    password,
    encrypt: readBoolean(env.SPIKE_SQL_ENCRYPT, true, "SPIKE_SQL_ENCRYPT"),
    trustServerCertificate: readBoolean(
      env.SPIKE_SQL_TRUST_SERVER_CERTIFICATE,
      false,
      "SPIKE_SQL_TRUST_SERVER_CERTIFICATE",
    ),
    connectionTimeoutMs: readPositiveInteger(
      env.SPIKE_SQL_CONNECTION_TIMEOUT_MS,
      5_000,
      "SPIKE_SQL_CONNECTION_TIMEOUT_MS",
    ),
    requestTimeoutMs: readPositiveInteger(
      env.SPIKE_SQL_REQUEST_TIMEOUT_MS,
      15_000,
      "SPIKE_SQL_REQUEST_TIMEOUT_MS",
    ),
    ...(tdsVersion === undefined ? {} : { tdsVersion }),
    allowDdl: readBoolean(env.SPIKE_SQL_ALLOW_DDL, false, "SPIKE_SQL_ALLOW_DDL"),
  };
}

export function assertConnectionConfig(config: SpikeSqlConfig): void {
  if (config.database === "") {
    throw new Error("SPIKE_SQL_DATABASE es obligatorio para conectar.");
  }
  if (config.user === "" || config.password === "") {
    throw new Error(
      "El perfil A usa el driver tedious y requiere credenciales SQL explícitas para este harness; no se inventarán credenciales.",
    );
  }
}

export function assertDdlAllowed(config: SpikeSqlConfig): void {
  assertConnectionConfig(config);
  if (!config.allowDdl) {
    throw new Error("SPIKE_SQL_ALLOW_DDL=true es obligatorio para ejecutar fixtures.");
  }
  if (config.database.toUpperCase() !== AUTHORIZED_SPIKE_DATABASE) {
    throw new Error(
      `DDL bloqueado: la única base autorizada es ${AUTHORIZED_SPIKE_DATABASE}.`,
    );
  }
}

export function publicSqlConfig(config: SpikeSqlConfig): Record<string, unknown> {
  return {
    server: config.server,
    port: config.port,
    database: config.database || "<sin configurar>",
    userConfigured: config.user !== "",
    encrypt: config.encrypt,
    trustServerCertificate: config.trustServerCertificate,
    connectionTimeoutMs: config.connectionTimeoutMs,
    requestTimeoutMs: config.requestTimeoutMs,
    tdsVersion: config.tdsVersion ?? "negociada por el driver",
    allowDdl: config.allowDdl,
  };
}
