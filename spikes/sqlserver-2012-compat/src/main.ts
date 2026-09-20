import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { loadSpikeSqlConfig, publicSqlConfig } from "./config.js";
import { runExplicitMigrations } from "./migration-runner.js";
import { probeWithMssql, probeWithTypeOrm } from "./server-info.js";
import { SpikeModule } from "./spike.module.js";
import { SpikeService } from "./spike.service.js";

function safeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(SpikeModule, { logger: false });
  try {
    const command = process.argv[2] ?? "health";
    if (command === "health") {
      console.log(JSON.stringify(app.get(SpikeService).health(), null, 2));
      return;
    }

    const config = loadSpikeSqlConfig();
    console.log(JSON.stringify({ configuration: publicSqlConfig(config) }, null, 2));

    if (command === "migrate") {
      const applied = await runExplicitMigrations(config);
      console.log(JSON.stringify({ status: "PASS_LOCAL", applied }, null, 2));
      return;
    }

    if (command !== "probe") throw new Error(`Comando desconocido: ${command}`);

    let failed = false;
    for (const [adapter, probe] of [
      ["mssql", probeWithMssql],
      ["typeorm", probeWithTypeOrm],
    ] as const) {
      try {
        const server = await probe(config);
        console.log(JSON.stringify({ adapter, status: "PASS_LOCAL", server }, null, 2));
      } catch (error) {
        failed = true;
        console.error(JSON.stringify({ adapter, status: "FAIL", error: safeError(error) }, null, 2));
      }
    }
    if (failed) process.exitCode = 1;
  } finally {
    await app.close();
  }
}

await main().catch((error: unknown) => {
  console.error(JSON.stringify({ status: "FAIL", error: safeError(error) }, null, 2));
  process.exitCode = 1;
});

