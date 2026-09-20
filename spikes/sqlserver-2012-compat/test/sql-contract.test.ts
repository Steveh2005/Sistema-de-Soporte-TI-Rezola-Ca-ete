import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

const workspace = process.cwd();

test("fixtures are technical and exercise required SQL Server constructs", async () => {
  const sql = await readFile(join(workspace, "sql", "migrations", "001-technical-fixtures.sql"), "utf8");
  for (const required of [
    "spike_compat.technical_",
    "IDENTITY(1,1)",
    "DATE NOT NULL",
    "DATETIME2(0)",
    "DATETIME2(3)",
    "BINARY(16)",
    "NVARCHAR(MAX)",
    "ROWVERSION",
    "FOREIGN KEY",
    "CHECK",
    "CREATE UNIQUE INDEX",
    "WHERE valid_until IS NULL",
  ]) {
    assert.equal(sql.includes(required), true, `Falta el constructo: ${required}`);
  }
});

test("harness never enables TypeORM synchronize", async () => {
  const source = await readFile(join(workspace, "src", "database-options.ts"), "utf8");
  assert.equal(source.includes("synchronize: false"), true);
  assert.equal(source.includes("synchronize: true"), false);
});

