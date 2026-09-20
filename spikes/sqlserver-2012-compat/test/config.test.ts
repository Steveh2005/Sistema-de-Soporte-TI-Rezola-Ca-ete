import assert from "node:assert/strict";
import test from "node:test";
import {
  assertDdlAllowed,
  AUTHORIZED_SPIKE_DATABASE,
  loadSpikeSqlConfig,
  publicSqlConfig,
} from "../src/config.js";

test("uses secure connection defaults without inventing credentials", () => {
  const config = loadSpikeSqlConfig({});
  assert.equal(config.server, "127.0.0.1");
  assert.equal(config.port, 1433);
  assert.equal(config.encrypt, true);
  assert.equal(config.trustServerCertificate, false);
  assert.equal(config.allowDdl, false);
  assert.equal(config.user, "");
  assert.equal(config.password, "");
});

test("requires user and password together", () => {
  assert.throws(() => loadSpikeSqlConfig({ SPIKE_SQL_USER: "technical_user" }));
});

test("never exposes the password through public configuration", () => {
  const config = loadSpikeSqlConfig({
    SPIKE_SQL_DATABASE: "spike_db",
    SPIKE_SQL_USER: "technical_user",
    SPIKE_SQL_PASSWORD: "not-for-output",
  });
  assert.equal(JSON.stringify(publicSqlConfig(config)).includes("not-for-output"), false);
});

test("blocks DDL for system databases", () => {
  const config = loadSpikeSqlConfig({
    SPIKE_SQL_DATABASE: "master",
    SPIKE_SQL_USER: "technical_user",
    SPIKE_SQL_PASSWORD: "test-only",
    SPIKE_SQL_ALLOW_DDL: "true",
  });
  assert.throws(() => assertDdlAllowed(config), /única base autorizada/);
});

test("allows DDL only for the fixed disposable database", () => {
  const allowed = loadSpikeSqlConfig({
    SPIKE_SQL_DATABASE: AUTHORIZED_SPIKE_DATABASE,
    SPIKE_SQL_USER: "technical_user",
    SPIKE_SQL_PASSWORD: "test-only",
    SPIKE_SQL_ALLOW_DDL: "true",
  });
  assert.doesNotThrow(() => assertDdlAllowed(allowed));

  const wrongDatabase = loadSpikeSqlConfig({
    SPIKE_SQL_DATABASE: "another_database",
    SPIKE_SQL_USER: "technical_user",
    SPIKE_SQL_PASSWORD: "test-only",
    SPIKE_SQL_ALLOW_DDL: "true",
  });
  assert.throws(() => assertDdlAllowed(wrongDatabase), /única base autorizada/);
});
