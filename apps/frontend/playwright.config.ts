import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { resolve } from 'node:path';

if (process.env.REZOLA_E2E_ENV !== 'test')
  throw new Error('E2E requiere REZOLA_E2E_ENV=test; no se permite fallback a DEV.');
const environmentFile = resolve(import.meta.dirname, '../../.env.integration-test.local');
if (!existsSync(environmentFile))
  throw new Error('Falta .env.integration-test.local para E2E TEST.');
loadEnvFile(environmentFile);
if (process.env.SQL_DATABASE !== 'REZOLA_SOPORTE_TI_INTEGRATION_TEST')
  throw new Error('E2E debe apuntar exclusivamente a REZOLA_SOPORTE_TI_INTEGRATION_TEST.');

export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://127.0.0.1:4173' },
  webServer: [
    {
      command: 'set PORT=3100&& node --env-file=../../.env.integration-test.local dist/main.js',
      cwd: '../backend',
      port: 3100,
      reuseExistingServer: false,
    },
    {
      command: 'set VITE_API_TARGET=http://127.0.0.1:3100&& npm run preview',
      port: 4173,
      reuseExistingServer: false,
    },
  ],
});
