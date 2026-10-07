import { ApiError } from '../../../shared/api/http-client';

export const isConcurrencyConflict = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 409;

export function supportErrorMessage(error: unknown): string | undefined {
  if (isConcurrencyConflict(error)) {
    return 'La información cambió mientras realizabas la operación. Actualizamos los datos; revisa e inténtalo nuevamente.';
  }
  return error instanceof Error ? error.message : undefined;
}
