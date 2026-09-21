import { OrganizacionError } from './organizacion.errors';

export function encodeVersion(value: Buffer): string {
  return value.toString('base64url');
}

export function decodeVersion(value: string): Buffer {
  try {
    const decoded = Buffer.from(value, 'base64url');
    if (decoded.length !== 8 || decoded.toString('base64url') !== value) throw new Error();
    return decoded;
  } catch {
    throw new OrganizacionError(
      'ORGANIZACION_VERSION_INVALIDA',
      'La versión proporcionada no es válida.',
      400,
    );
  }
}

export function utcSecond(value: string): Date {
  if (!/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    throw new OrganizacionError(
      'ORGANIZACION_INTERVALO_INVALIDO',
      'La fecha debe incluir zona horaria explícita.',
      400,
    );
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new OrganizacionError(
      'ORGANIZACION_INTERVALO_INVALIDO',
      'La fecha proporcionada no es válida.',
      400,
    );
  }
  return new Date(Math.floor(parsed.getTime() / 1000) * 1000);
}

export function assertInterval(from: Date, to: Date | null): void {
  if (to !== null && to <= from) {
    throw new OrganizacionError(
      'ORGANIZACION_INTERVALO_INVALIDO',
      'El fin debe ser posterior al inicio del intervalo.',
      409,
    );
  }
}

export function toUtc(value: Date | null): string | null {
  return value?.toISOString().replace('.000Z', 'Z') ?? null;
}
