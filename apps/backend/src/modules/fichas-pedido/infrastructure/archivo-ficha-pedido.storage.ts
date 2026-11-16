import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import type { Environment } from '../../../config/environment';
import { FichaPedidoError } from '../domain/fichas-pedido.errors';

export type ArchivoRecibido = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};
export type ArchivoGuardado = {
  clave: string;
  nombreOriginal: string;
  tipoMime: string;
  tamanoBytes: number;
  hash: Buffer;
};

@Injectable()
export class ArchivoFichaPedidoStorage {
  private readonly root: string;
  private readonly maxBytes: number;
  constructor(config: ConfigService<Environment, true>) {
    this.root = resolve(process.cwd(), config.get('FICHAS_PEDIDO_STORAGE_PATH', { infer: true }));
    this.maxBytes = config.get('FICHAS_PEDIDO_MAX_FILE_BYTES', { infer: true });
  }
  async guardar(file: ArchivoRecibido): Promise<ArchivoGuardado> {
    this.validar(file);
    const extension =
      file.mimetype === 'application/pdf' ? 'pdf' : file.mimetype === 'image/png' ? 'png' : 'jpg';
    const clave = `fichas-pedido/${randomUUID()}.${extension}`;
    const target = this.path(clave);
    await mkdir(dirname(target), { recursive: true });
    const temporal = `${target}.${randomUUID()}.tmp`;
    await writeFile(temporal, file.buffer, { flag: 'wx' });
    await rename(temporal, target);
    return {
      clave,
      nombreOriginal: file.originalname.slice(0, 255),
      tipoMime: file.mimetype,
      tamanoBytes: file.size,
      hash: createHash('sha256').update(file.buffer).digest(),
    };
  }
  abrir(clave: string) {
    return createReadStream(this.path(clave));
  }
  async eliminar(clave: string): Promise<void> {
    await rm(this.path(clave), { force: true });
  }
  private validar(file: ArchivoRecibido): void {
    if (!file || !Buffer.isBuffer(file.buffer) || file.size < 1)
      throw new FichaPedidoError(
        'FICHA_PEDIDO_ARCHIVO_OBLIGATORIO',
        'Debe adjuntar el documento principal.',
        422,
      );
    if (file.size > this.maxBytes)
      throw new FichaPedidoError(
        'FICHA_PEDIDO_ARCHIVO_EXCEDE_TAMANO',
        `El archivo supera el límite configurado de ${this.maxBytes} bytes.`,
        422,
      );
    const magic: Record<string, number[]> = {
      'application/pdf': [0x25, 0x50, 0x44, 0x46, 0x2d],
      'image/jpeg': [0xff, 0xd8, 0xff],
      'image/png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    };
    const expected = magic[file.mimetype];
    if (!expected || !expected.every((byte, index) => file.buffer[index] === byte))
      throw new FichaPedidoError(
        'FICHA_PEDIDO_ARCHIVO_INVALIDO',
        'El archivo debe ser un PDF, JPG o PNG válido.',
        422,
      );
  }
  private path(clave: string): string {
    const candidate = resolve(this.root, clave);
    if (!candidate.startsWith(`${this.root}${sep}`))
      throw new Error('Clave de almacenamiento inválida.');
    return candidate;
  }
}
