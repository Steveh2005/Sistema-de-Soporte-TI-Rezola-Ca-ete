import { ScryptPasswordHasher } from '../../src/modules/seguridad/infrastructure/scrypt-password-hasher';

async function main(): Promise<void> {
  const password = process.env.SMOKE_AUTH_PASSWORD;
  if (!password) throw new Error('Falta SMOKE_AUTH_PASSWORD.');
  const encoded = await new ScryptPasswordHasher().hash(password);
  process.stdout.write(encoded);
}

void main();
