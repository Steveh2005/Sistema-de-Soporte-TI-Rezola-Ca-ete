import assert from "node:assert/strict";
import test from "node:test";
import { splitSqlBatches } from "../src/sql-batches.js";

test("splits SQL Server GO batch delimiters", () => {
  assert.deepEqual(splitSqlBatches("SELECT 1;\nGO\nSELECT 2;\ngo;\n"), ["SELECT 1;", "SELECT 2;"]);
});

test("does not split GO inside ordinary text", () => {
  assert.deepEqual(splitSqlBatches("SELECT 'GO' AS value;"), ["SELECT 'GO' AS value;"]);
});

