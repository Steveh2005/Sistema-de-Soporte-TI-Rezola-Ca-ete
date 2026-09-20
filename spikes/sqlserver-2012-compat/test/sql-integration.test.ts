import assert from "node:assert/strict";
import test from "node:test";
import mssql from "mssql";
import { DataSource } from "typeorm";
import {
  assertDdlAllowed,
  AUTHORIZED_SPIKE_DATABASE,
  loadSpikeSqlConfig,
} from "../src/config.js";
import { toMssqlConfig, toTypeOrmOptions } from "../src/database-options.js";
import { runExplicitMigrations } from "../src/migration-runner.js";
import { probeWithMssql, probeWithTypeOrm } from "../src/server-info.js";

const integrationEnabled = process.env.SPIKE_SQL_INTEGRATION === "true";

async function expectSqlFailure(action: () => Promise<unknown>): Promise<void> {
  await assert.rejects(action);
}

test(
  "runs the disposable SQL Server integration matrix",
  { skip: !integrationEnabled, timeout: 60_000 },
  async (context) => {
    const config = loadSpikeSqlConfig();
    assertDdlAllowed(config);
    assert.equal(config.database, AUTHORIZED_SPIKE_DATABASE);

    await context.test("connects through mssql", async () => {
      const info = await probeWithMssql(config);
      assert.match(info.productMajorVersion, /^\d+$/);
      assert.equal(info.databaseName, AUTHORIZED_SPIKE_DATABASE);
    });

    await context.test("connects through TypeORM with synchronize false", async () => {
      const options = toTypeOrmOptions(config);
      assert.equal(options.synchronize, false);
      const info = await probeWithTypeOrm(config);
      assert.equal(info.databaseName, AUTHORIZED_SPIKE_DATABASE);
    });

    const pool = new mssql.ConnectionPool(toMssqlConfig(config));
    await pool.connect();
    try {
      await context.test("validates effective database and minimal privileges", async () => {
        const result = await pool.request().query<{
          currentDatabase: string;
          originalLogin: string;
          effectiveLogin: string;
          databaseUser: string;
          isSysadmin: number;
          isSecurityadmin: number;
          isServeradmin: number;
          isDbOwner: number;
          canCreateSchema: number;
          canCreateTable: number;
          existingSpikeSchema: number | null;
        }>(`
          SELECT
            DB_NAME() AS currentDatabase,
            ORIGINAL_LOGIN() AS originalLogin,
            SUSER_SNAME() AS effectiveLogin,
            USER_NAME() AS databaseUser,
            IS_SRVROLEMEMBER('sysadmin') AS isSysadmin,
            IS_SRVROLEMEMBER('securityadmin') AS isSecurityadmin,
            IS_SRVROLEMEMBER('serveradmin') AS isServeradmin,
            IS_MEMBER('db_owner') AS isDbOwner,
            HAS_PERMS_BY_NAME(DB_NAME(), 'DATABASE', 'CREATE SCHEMA') AS canCreateSchema,
            HAS_PERMS_BY_NAME(DB_NAME(), 'DATABASE', 'CREATE TABLE') AS canCreateTable,
            SCHEMA_ID(N'spike_compat') AS existingSpikeSchema;
        `);
        const row = result.recordset[0];
        assert.ok(row);
        assert.equal(row.currentDatabase, AUTHORIZED_SPIKE_DATABASE);
        assert.equal(row.originalLogin, "rezola_spike_sql2012_compat_login");
        assert.equal(row.effectiveLogin, "rezola_spike_sql2012_compat_login");
        assert.equal(row.databaseUser, "rezola_spike_sql2012_compat_user");
        assert.equal(row.isSysadmin, 0);
        assert.equal(row.isSecurityadmin, 0);
        assert.equal(row.isServeradmin, 0);
        assert.equal(row.isDbOwner, 0);
        assert.equal(row.canCreateSchema, 1);
        assert.equal(row.canCreateTable, 1);
        assert.equal(row.existingSpikeSchema, null);
      });

      await context.test("applies explicit technical migrations", async () => {
        assert.deepEqual(await runExplicitMigrations(config), [
          "000-bootstrap.sql",
          "001-technical-fixtures.sql",
        ]);
      });

      await context.test("round-trips types and enforces integrity", async () => {
        const parent = await pool
          .request()
          .input("code", mssql.VarChar(40), "TYPE_PARENT")
          .query<{ parentId: number }>(`
            INSERT INTO spike_compat.technical_parent (technical_code)
            OUTPUT INSERTED.parent_id AS parentId
            VALUES (@code);
          `);
        const parentId = parent.recordset[0]?.parentId;
        assert.ok(parentId);

        const civilDate = new Date(Date.UTC(2026, 8, 20));
        const instantSeconds = new Date("2026-09-20T12:34:56.000Z");
        const instantMillis = new Date("2026-09-20T12:34:56.789Z");
        const addressBytes = Buffer.from([
          0x20, 0x01, 0x0d, 0xb8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1,
        ]);
        const payload = "Compatibilidad técnica — Cañete — ñáéíóú";

        const inserted = await pool
          .request()
          .input("parentId", mssql.Int, parentId)
          .input("parentCode", mssql.VarChar(40), "TYPE_PARENT")
          .input("civilDate", mssql.Date, civilDate)
          .input("instantSeconds", mssql.DateTime2(0), instantSeconds)
          .input("instantMillis", mssql.DateTime2(3), instantMillis)
          .input("addressBytes", mssql.VarBinary(16), addressBytes)
          .input("payload", mssql.NVarChar(mssql.MAX), payload)
          .input("status", mssql.VarChar(10), "READY")
          .query<{ recordId: number; rowVersion: Buffer }>(`
            INSERT INTO spike_compat.technical_record
              (parent_id, parent_code, civil_date, utc_instant_seconds,
               utc_instant_millis, address_bytes, unicode_payload, technical_status)
            OUTPUT INSERTED.record_id AS recordId, INSERTED.row_version AS rowVersion
            VALUES
              (@parentId, @parentCode, @civilDate, @instantSeconds,
               @instantMillis, @addressBytes, @payload, @status);
          `);
        assert.ok(inserted.recordset[0]?.recordId);
        assert.equal(inserted.recordset[0]?.rowVersion.length, 8);

        const selected = await pool.request().input("parentId", mssql.Int, parentId).query<{
          civilDate: Date;
          instantSeconds: Date;
          instantMillis: Date;
          addressBytes: Buffer;
          payload: string;
        }>(`
          SELECT
            civil_date AS civilDate,
            utc_instant_seconds AS instantSeconds,
            utc_instant_millis AS instantMillis,
            address_bytes AS addressBytes,
            unicode_payload AS payload
          FROM spike_compat.technical_record
          WHERE parent_id = @parentId;
        `);
        const row = selected.recordset[0];
        assert.ok(row);
        assert.equal(row.civilDate.toISOString().slice(0, 10), "2026-09-20");
        assert.equal(row.instantSeconds.toISOString(), instantSeconds.toISOString());
        assert.equal(row.instantMillis.toISOString(), instantMillis.toISOString());
        assert.deepEqual(row.addressBytes, addressBytes);
        assert.equal(row.payload, payload);

        await expectSqlFailure(async () =>
          pool
            .request()
            .input("parentId", mssql.Int, parentId)
            .input("parentCode", mssql.VarChar(40), "WRONG_CODE")
            .query(`
              INSERT INTO spike_compat.technical_record
                (parent_id, parent_code, civil_date, utc_instant_seconds,
                 utc_instant_millis, address_bytes, unicode_payload, technical_status,
                 valid_until)
              VALUES
                (@parentId, @parentCode, '20260920', SYSUTCDATETIME(),
                 SYSUTCDATETIME(), 0x00000000000000000000000000000001,
                 N'FK test', 'CLOSED', SYSUTCDATETIME());
            `),
        );

        await expectSqlFailure(async () =>
          pool.request().input("parentId", mssql.Int, parentId).query(`
            INSERT INTO spike_compat.technical_record
              (parent_id, parent_code, civil_date, utc_instant_seconds,
               utc_instant_millis, address_bytes, unicode_payload, technical_status)
            VALUES
              (@parentId, 'TYPE_PARENT', '20260920', SYSUTCDATETIME(),
               SYSUTCDATETIME(), 0x00000000000000000000000000000001,
               N'unique filtered test', 'READY');
          `),
        );

        const checkParent = await pool.request().query<{ parentId: number }>(`
          INSERT INTO spike_compat.technical_parent (technical_code)
          OUTPUT INSERTED.parent_id AS parentId
          VALUES ('CHECK_PARENT');
        `);
        await expectSqlFailure(async () =>
          pool
            .request()
            .input("parentId", mssql.Int, checkParent.recordset[0]?.parentId)
            .query(`
              INSERT INTO spike_compat.technical_record
                (parent_id, parent_code, civil_date, utc_instant_seconds,
                 utc_instant_millis, address_bytes, unicode_payload, technical_status)
              VALUES
                (@parentId, 'CHECK_PARENT', '20260920', SYSUTCDATETIME(),
                 SYSUTCDATETIME(), 0x00000000000000000000000000000001,
                 N'check test', 'INVALID');
            `),
        );
      });

      await context.test("reexecutes migrations without duplicate effects", async () => {
        assert.deepEqual(await runExplicitMigrations(config), []);
      });

      await context.test("rolls back a failed transaction", async () => {
        const transaction = new mssql.Transaction(pool);
        await transaction.begin(mssql.ISOLATION_LEVEL.READ_COMMITTED);
        try {
          await transaction.request().query(`
            INSERT INTO spike_compat.technical_parent (technical_code)
            VALUES ('ROLLBACK_PARENT');
          `);
          await transaction.rollback();
        } catch (error) {
          await transaction.rollback();
          throw error;
        }
        const result = await pool.request().query<{ total: number }>(`
          SELECT COUNT(*) AS total
          FROM spike_compat.technical_parent
          WHERE technical_code = 'ROLLBACK_PARENT';
        `);
        assert.equal(result.recordset[0]?.total, 0);
      });

      await context.test("serializes last-resource consumption and sequences", async () => {
        const resource = await pool.request().query<{ resourceId: number }>(`
          INSERT INTO spike_compat.technical_resource (quantity_available)
          OUTPUT INSERTED.resource_id AS resourceId
          VALUES (1);
        `);
        const resourceId = resource.recordset[0]?.resourceId;
        assert.ok(resourceId);

        const consume = async (): Promise<number> => {
          const transaction = new mssql.Transaction(pool);
          await transaction.begin(mssql.ISOLATION_LEVEL.READ_COMMITTED);
          try {
            const result = await transaction
              .request()
              .input("resourceId", mssql.Int, resourceId)
              .query(`
                UPDATE spike_compat.technical_resource WITH (UPDLOCK, ROWLOCK)
                SET quantity_available = quantity_available - 1
                WHERE resource_id = @resourceId AND quantity_available > 0;
              `);
            await transaction.commit();
            return result.rowsAffected[0] ?? 0;
          } catch (error) {
            await transaction.rollback();
            throw error;
          }
        };

        const consumptionResults = await Promise.all([consume(), consume()]);
        assert.deepEqual(consumptionResults.sort(), [0, 1]);

        const nextSequence = async (): Promise<number> => {
          const result = await pool
            .request()
            .input("resourceId", mssql.Int, resourceId)
            .query<{ sequenceValue: number }>(`
              UPDATE spike_compat.technical_resource WITH (UPDLOCK, ROWLOCK)
              SET next_sequence = next_sequence + 1
              OUTPUT DELETED.next_sequence AS sequenceValue
              WHERE resource_id = @resourceId;
            `);
          const value = result.recordset[0]?.sequenceValue;
          assert.ok(value);
          return value;
        };
        assert.deepEqual((await Promise.all([nextSequence(), nextSequence()])).sort(), [1, 2]);
      });

      await context.test("rejects a stale rowversion update", async () => {
        const resource = await pool.request().query<{ resourceId: number; rowVersion: Buffer }>(`
          INSERT INTO spike_compat.technical_resource (quantity_available)
          OUTPUT INSERTED.resource_id AS resourceId, INSERTED.row_version AS rowVersion
          VALUES (3);
        `);
        const row = resource.recordset[0];
        assert.ok(row);

        const first = await pool
          .request()
          .input("resourceId", mssql.Int, row.resourceId)
          .input("rowVersion", mssql.VarBinary(8), row.rowVersion)
          .query(`
            UPDATE spike_compat.technical_resource
            SET quantity_available = 2
            WHERE resource_id = @resourceId AND row_version = @rowVersion;
          `);
        assert.equal(first.rowsAffected[0], 1);

        const stale = await pool
          .request()
          .input("resourceId", mssql.Int, row.resourceId)
          .input("rowVersion", mssql.VarBinary(8), row.rowVersion)
          .query(`
            UPDATE spike_compat.technical_resource
            SET quantity_available = 1
            WHERE resource_id = @resourceId AND row_version = @rowVersion;
          `);
        assert.equal(stale.rowsAffected[0], 0);
      });

      await context.test("returns equivalent data through TypeORM and mssql", async () => {
        const direct = await pool.request().query<{ total: number }>(`
          SELECT COUNT(*) AS total FROM spike_compat.technical_parent;
        `);
        const dataSource = new DataSource(toTypeOrmOptions(config));
        try {
          await dataSource.initialize();
          const ormRows: unknown = await dataSource.query(
            "SELECT COUNT(*) AS total FROM spike_compat.technical_parent;",
          );
          assert.ok(Array.isArray(ormRows));
          assert.equal(Number((ormRows[0] as { total: number }).total), direct.recordset[0]?.total);
        } finally {
          if (dataSource.isInitialized) await dataSource.destroy();
        }
      });
    } finally {
      await pool.close();
    }
  },
);
