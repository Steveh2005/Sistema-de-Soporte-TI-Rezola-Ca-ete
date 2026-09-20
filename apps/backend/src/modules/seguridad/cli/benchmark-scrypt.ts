import { performance } from 'node:perf_hooks';
import { ScryptPasswordHasher } from '../infrastructure/scrypt-password-hasher';

async function main(): Promise<void> {
  const hasher = new ScryptPasswordHasher();
  const samples: number[] = [];
  for (let index = 0; index < 3; index += 1) {
    const started = performance.now();
    const encoded = await hasher.hash('benchmark-only-password');
    if (!(await hasher.verify('benchmark-only-password', encoded))) {
      throw new Error('Falló la verificación del benchmark scrypt.');
    }
    samples.push(performance.now() - started);
  }
  const average = samples.reduce((sum, value) => sum + value, 0) / samples.length;
  process.stdout.write(
    `SCRYPT_BENCHMARK N=32768 r=8 p=1 samples_ms=${samples.map((value) => value.toFixed(2)).join(',')} average_ms=${average.toFixed(2)}\n`,
  );
}

void main();
