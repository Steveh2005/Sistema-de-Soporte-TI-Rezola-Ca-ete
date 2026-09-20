import assert from "node:assert/strict";
import test from "node:test";
import { assertDdlAllowed, loadSpikeSqlConfig, publicSqlConfig } from "../src/config.js";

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
  assert.throws(() => assertDdlAllowed(config), /base de datos del sistema/);
});

