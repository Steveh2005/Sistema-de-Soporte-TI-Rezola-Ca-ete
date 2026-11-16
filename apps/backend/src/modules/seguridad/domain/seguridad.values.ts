import { BadRequestException } from '@nestjs/common';

export function encodeVersion(value: Buffer | Uint8Array): string {
  return Buffer.from(value).toString('base64url');
}

export function decodeVersion(value: string): Buffer {
  try {
    const decoded = Buffer.from(value, 'base64url');
    if (decoded.length !== 8 || decoded.toString('base64url') !== value) throw new Error();
    return decoded;
  } catch {
    throw new BadRequestException('La versión proporcionada no es válida.');
  }
}
