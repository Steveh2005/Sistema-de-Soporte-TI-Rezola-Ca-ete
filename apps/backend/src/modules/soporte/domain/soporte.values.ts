import { SoporteError } from './soporte.errors';

export function textoRequerido(value: string, field: string): string {
  const normalized = value.trim();
  if (!normalized)
    throw new SoporteError('SOPORTE_SOLICITUD_INVALIDA', `${field} no puede estar vacio.`, 400);
  return normalized;
}

export function encodeVersion(value: Buffer): string {
  return value.toString('base64url');
}

export function decodeVersion(value: string): Buffer {
  const decoded = Buffer.from(value, 'base64url');
  if (decoded.length !== 8 || decoded.toString('base64url') !== value)
    throw new SoporteError(
      'SOPORTE_VERSION_INVALIDA',
      'La version proporcionada no es valida.',
      400,
    );
  return decoded;
}
