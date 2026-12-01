import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { assertPortAvailable } from './assert-port-available.mjs';

const backendDirectory = fileURLToPath(new URL('../apps/backend/', import.meta.url));
const tsc = fileURLToPath(new URL('../node_modules/typescript/bin/tsc', import.meta.url));
const host = '127.0.0.1';
const port = Number(process.env.PORT ?? 3000);

await assertPortAvailable(host, port);

const build = spawnSync(process.execPath, [tsc, '-p', 'tsconfig.build.json'], {
  cwd: backendDirectory,
  stdio: 'inherit',
});
if (build.status !== 0) process.exit(build.status ?? 1);

const compiler = spawn(process.execPath, [tsc, '-p', 'tsconfig.build.json', '--watch'], {
  cwd: backendDirectory,
  stdio: 'inherit',
});
// En Windows, Node no siempre incorpora la cadena de certificados del sistema.
// Usarla mantiene la validación TLS sin aceptar certificados no verificados.
const server = spawn(process.execPath, ['--use-system-ca', '--watch', '--enable-source-maps', 'dist/main.js'], {
  cwd: backendDirectory,
  stdio: 'inherit',
});

function stop() {
  compiler.kill();
  server.kill();
}

process.once('SIGINT', stop);
process.once('SIGTERM', stop);
compiler.once('exit', (code) => {
  server.kill();
  process.exit(code ?? 1);
});
server.once('exit', (code) => {
  compiler.kill();
  process.exit(code ?? 1);
});
