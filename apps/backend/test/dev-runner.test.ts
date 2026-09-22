import backendPackage from '../package.json';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('runner de desarrollo backend', () => {
  it('compila con TypeScript antes de ejecutar Node y no usa tsx', () => {
    expect(backendPackage.scripts.dev).toBe(
      'node --env-file-if-exists=../../.env.local --env-file-if-exists=.env.local ../../scripts/dev-backend.mjs',
    );
  });

  it('usa un único node --watch y verifica el puerto antes de crear watchers', () => {
    const runner = readFileSync(resolve(__dirname, '../../../scripts/dev-backend.mjs'), 'utf8');
    expect(runner).toContain('assertPortAvailable');
    expect(runner).toContain("'--watch', '--enable-source-maps', 'dist/main.js'");
    expect(runner).not.toContain('tsx watch');
  });
});
