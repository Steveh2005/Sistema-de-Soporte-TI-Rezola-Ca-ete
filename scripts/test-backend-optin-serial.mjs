import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const backendDirectory = fileURLToPath(new URL('../apps/backend/', import.meta.url));
const testDirectory = new URL('../apps/backend/test/', import.meta.url);
const vitest = fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url));

const optInEnvironment = {
  AUTH_SQL_INTEGRATION: 'true',
  INVENTORY_API_INTEGRATION: 'true',
  INVENTORY_ASSIGNMENT_MOVEMENT_COMBINED_HTTP_INTEGRATION: 'true',
  INVENTORY_ASSIGNMENT_MOVEMENT_HTTP_INTEGRATION: 'true',
  INVENTORY_ASSIGNMENT_MOVEMENT_INTEGRATION: 'true',
  INVENTORY_ASSIGNMENT_MOVEMENT_PERMISSION_SQL_INTEGRATION: 'true',
  INVENTORY_CATALOG_SQL_INTEGRATION: 'true',
  INVENTORY_HISTORY_SQL_INTEGRATION: 'true',
  INVENTORY_IDENTIFIER_API_INTEGRATION: 'true',
  INVENTORY_IDENTIFIER_PERMISSION_SQL_INTEGRATION: 'true',
  INVENTORY_PERMISSION_SQL_INTEGRATION: 'true',
  INVENTORY_RUNTIME_PERMISSION_SQL_INTEGRATION: 'true',
  ORGANIZATION_API_INTEGRATION: 'true',
  ORGANIZATION_SQL_INTEGRATION: 'true',
  SUPPORT_PRIORITY_INCIDENCE_INTEGRATION: 'true',
  SUPPORT_PRIORITY_PERMISSION_SQL_INTEGRATION: 'true',
  SUPPORT_PRIORITY_POLICY_INTEGRATION: 'true',
  SUPPORT_PRIORITY_SQL_INTEGRATION: 'true',
};

function integrationFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = new URL(`${entry.name}${entry.isDirectory() ? '/' : ''}`, directory);
    if (entry.isDirectory()) return integrationFiles(path);
    if (!entry.name.endsWith('.integration.test.ts')) return [];
    return [relative(backendDirectory, fileURLToPath(path)).replaceAll('\\', '/')];
  });
}

const files = integrationFiles(testDirectory).sort();
if (files.length === 0) throw new Error('No se encontraron suites backend *.integration.test.ts.');

console.log(`Suites opt-in serial encontradas: ${files.length}`);
for (const file of files) console.log(`- ${file}`);

const runner = spawn(
  process.execPath,
  [
    '--env-file-if-exists=../../.env.local',
    '--env-file-if-exists=.env.local',
    vitest,
    'run',
    '--no-file-parallelism',
    ...files,
  ],
  {
    cwd: backendDirectory,
    env: { ...process.env, ...optInEnvironment },
    stdio: 'inherit',
  },
);

runner.once('error', (error) => {
  console.error(error);
  process.exitCode = 1;
});
runner.once('exit', (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
});
