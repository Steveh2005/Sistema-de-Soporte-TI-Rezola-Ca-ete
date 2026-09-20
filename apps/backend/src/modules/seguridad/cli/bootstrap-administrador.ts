import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { createInterface, emitKeypressEvents } from 'node:readline';
import type { AutenticacionService } from '../application/autenticacion.service';
import type { BootstrapAdministradorInput } from '../domain/seguridad.models';

function question(prompt: string): Promise<string> {
  const readline = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) =>
    readline.question(prompt, (answer) => {
      readline.close();
      resolve(answer);
    }),
  );
}

function hiddenQuestion(prompt: string): Promise<string> {
  if (!process.stdin.isTTY || !process.stdout.isTTY || !process.stdin.setRawMode) {
    throw new Error('El bootstrap requiere una terminal interactiva para solicitar el password.');
  }
  process.stdout.write(prompt);
  emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  return new Promise((resolve, reject) => {
    let value = '';
    const onKeypress = (character: string, key: { name?: string; ctrl?: boolean }) => {
      if (key.ctrl && key.name === 'c') {
        cleanup();
        reject(new Error('Bootstrap cancelado.'));
      } else if (key.name === 'return') {
        cleanup();
        process.stdout.write('\n');
        resolve(value);
      } else if (key.name === 'backspace') {
        value = value.slice(0, -1);
      } else if (character && !key.ctrl) {
        value += character;
      }
    };
    const cleanup = () => {
      process.stdin.off('keypress', onKeypress);
      process.stdin.setRawMode(false);
      process.stdin.pause();
    };
    process.stdin.on('keypress', onKeypress);
  });
}

async function collectInput(
  authentication: AutenticacionService,
): Promise<BootstrapAdministradorInput> {
  const mode = (await question('Persona nueva o existente [n/e]: ')).trim().toLowerCase();
  let persona: BootstrapAdministradorInput['persona'];
  if (mode === 'e') {
    const personaId = Number((await question('persona_id exacto: ')).trim());
    if (!Number.isInteger(personaId) || personaId <= 0) throw new Error('persona_id inválido.');
    persona = { tipo: 'existente', personaId };
  } else if (mode === 'n') {
    const nombres = (await question('Nombres: ')).trim();
    const apellidos = (await question('Apellidos: ')).trim();
    const observaciones = (await question('Observaciones opcionales: ')).trim();
    if (!nombres || !apellidos) throw new Error('Nombres y apellidos son obligatorios.');
    persona = { tipo: 'nueva', nombres, apellidos, ...(observaciones ? { observaciones } : {}) };
  } else {
    throw new Error('Seleccione n o e.');
  }

  const nombreUsuario = (await question('Nombre de usuario: ')).trim().toLowerCase();
  if (!nombreUsuario) throw new Error('El nombre de usuario es obligatorio.');
  const password = await hiddenQuestion('Password: ');
  const confirmation = await hiddenQuestion('Confirmar password: ');
  if (password !== confirmation) throw new Error('Los passwords no coinciden.');
  const hashScrypt = await authentication.hashPassword(password);
  return { persona, nombreUsuario, hashScrypt };
}

async function main(): Promise<void> {
  if (process.argv.slice(2).some((argument) => /password/i.test(argument))) {
    throw new Error('El password no se acepta mediante argumentos CLI.');
  }
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error('El bootstrap requiere una terminal interactiva.');
  }
  const [{ AppModule }, { AutenticacionService }] = await Promise.all([
    import('../../../app.module'),
    import('../application/autenticacion.service'),
  ]);
  const context = await NestFactory.createApplicationContext(AppModule, { logger: false });
  try {
    const authentication = context.get(AutenticacionService);
    const result = await authentication.bootstrap(await collectInput(authentication));
    process.stdout.write(`${result}\n`);
  } finally {
    await context.close();
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
