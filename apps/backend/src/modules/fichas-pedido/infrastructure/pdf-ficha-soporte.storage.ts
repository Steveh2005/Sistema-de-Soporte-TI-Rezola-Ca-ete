import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import type { Environment } from '../../../config/environment';

@Injectable()
export class PdfFichaSoporteStorage {
  private readonly root: string;
  constructor(config: ConfigService<Environment, true>) {
    this.root = resolve(process.cwd(), config.get('FICHAS_PEDIDO_STORAGE_PATH', { infer: true }));
  }
  async guardar(bytes: Buffer) {
    const clave = `fichas-soporte/${randomUUID()}.pdf`;
    const path = this.path(clave);
    await mkdir(dirname(path), { recursive: true });
    const temp = `${path}.${randomUUID()}.tmp`;
    await writeFile(temp, bytes, { flag: 'wx' });
    await rename(temp, path);
    return { clave, hash: createHash('sha256').update(bytes).digest() };
  }
  abrir(clave: string) {
    return createReadStream(this.path(clave));
  }
  private path(clave: string) {
    const candidate = resolve(this.root, clave);
    if (!candidate.startsWith(`${this.root}${sep}`))
      throw new Error('Clave de almacenamiento inválida.');
    return candidate;
  }
}
