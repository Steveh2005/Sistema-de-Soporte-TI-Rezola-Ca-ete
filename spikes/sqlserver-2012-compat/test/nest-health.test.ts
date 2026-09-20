import assert from "node:assert/strict";
import test from "node:test";
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { SpikeModule } from "../src/spike.module.js";
import { SpikeService } from "../src/spike.service.js";

test("boots and closes the Nest application context without a database", async () => {
  const app = await NestFactory.createApplicationContext(SpikeModule, { logger: false });
  try {
    assert.deepEqual(app.get(SpikeService).health(), {
      status: "PASS",
      scope: "technical-harness",
    });
  } finally {
    await app.close();
  }
});

