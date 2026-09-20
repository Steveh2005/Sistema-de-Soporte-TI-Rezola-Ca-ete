import assert from "node:assert/strict";
import test from "node:test";
import { loadSpikeSqlConfig } from "../src/config.js";
import { probeWithMssql, probeWithTypeOrm } from "../src/server-info.js";

const integrationEnabled = process.env.SPIKE_SQL_INTEGRATION === "true";

test("connects with mssql and reads server version", { skip: !integrationEnabled }, async () => {
  const result = await probeWithMssql(loadSpikeSqlConfig());
  assert.match(result.productMajorVersion, /^\d+$/);
});

test("connects with TypeORM and reads server version", { skip: !integrationEnabled }, async () => {
  const result = await probeWithTypeOrm(loadSpikeSqlConfig());
  assert.match(result.productMajorVersion, /^\d+$/);
});

