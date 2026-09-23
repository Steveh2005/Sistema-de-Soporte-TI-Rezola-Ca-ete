import { InventarioError } from './inventario.errors';

export function encodeVersion(value: Buffer): string {
  return value.toString('base64url');
}

export function decodeVersion(value: string): Buffer {
  try {
    const decoded = Buffer.from(value, 'base64url');
    if (decoded.length !== 8 || decoded.toString('base64url') !== value) throw new Error();
    return decoded;
  } catch {
    throw new InventarioError(
      'INVENTARIO_VERSION_INVALIDA',
      'La versión proporcionada no es válida.',
      400,
    );
  }
}

export function requiredText(value: string, field: string): string {
  const normalized = value.trim();
  if (!normalized) {
    throw new InventarioError(
      'INVENTARIO_SOLICITUD_INVALIDA',
      `${field} no puede estar vacío.`,
      400,
    );
  }
  return normalized;
}
