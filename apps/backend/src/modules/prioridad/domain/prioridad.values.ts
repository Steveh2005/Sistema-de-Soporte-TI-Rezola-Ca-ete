import { PrioridadError } from './prioridad.errors';

export const criticidades = ['NORMAL', 'ALTA', 'CRITICA'] as const;
export const impactos = ['BAJO', 'MEDIO', 'ALTO'] as const;
export const severidades = ['BAJA', 'MEDIA', 'ALTA'] as const;
export const prioridades = ['BAJA', 'MEDIA', 'ALTA', 'CRITICA'] as const;
export type Criticidad = (typeof criticidades)[number];
export type Impacto = (typeof impactos)[number];
export type Severidad = (typeof severidades)[number];
export type Prioridad = (typeof prioridades)[number];

export function textoRequerido(value: string, field: string): string {
  const normalized = value.trim();
  if (!normalized)
    throw new PrioridadError('PRIORIDAD_SOLICITUD_INVALIDA', `${field} no puede estar vacio.`, 400);
  return normalized;
}
export function decodeVersion(value: string): Buffer {
  const decoded = Buffer.from(value, 'base64url');
  if (decoded.length !== 8 || decoded.toString('base64url') !== value)
    throw new PrioridadError(
      'PRIORIDAD_VERSION_INVALIDA',
      'La version proporcionada no es valida.',
      400,
    );
  return decoded;
}
export function encodeVersion(value: Buffer): string {
  return value.toString('base64url');
}
export function dominio<T extends readonly string[]>(
  value: string,
  values: T,
  field: string,
): T[number] {
  if (!values.includes(value))
    throw new PrioridadError('PRIORIDAD_REGLA_INVALIDA', `${field} no es valido.`, 422);
  return value as T[number];
}
