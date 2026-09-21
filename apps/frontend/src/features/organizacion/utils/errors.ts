import { ApiError } from '../../../shared/api/http-client';

const messages: Record<string, string> = {
  ORGANIZACION_JERARQUIA_CICLO: 'El cambio produciría un ciclo en la jerarquía.',
  ORGANIZACION_VERSION_CONFLICTO:
    'El registro fue modificado por otra operación. Se actualizarán los datos para que puedas revisar los cambios.',
  ORGANIZACION_ALIAS_DUPLICADO: 'Ese alias ya está registrado.',
  ORGANIZACION_CODIGO_FUNCION_DUPLICADO: 'Ya existe una función con ese código.',
  ORGANIZACION_INACTIVACION_BLOQUEADA:
    'No se puede inactivar el registro mientras conserve relaciones activas.',
  ORGANIZACION_ASIGNACION_SOLAPADA: 'El intervalo se superpone con otra asignación.',
  ORGANIZACION_ASIGNACION_NO_ABIERTA: 'La asignación ya se encuentra finalizada.',
  ORGANIZACION_INTERVALO_INVALIDO: 'El intervalo de vigencia no es válido.',
  ORGANIZACION_RECURSO_NO_UTILIZABLE: 'El recurso seleccionado no se encuentra disponible.',
};

export function organizationError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 403) return 'No tienes permiso para realizar esta operación.';
    if (error.code && messages[error.code]) return messages[error.code] ?? error.message;
    return error.message;
  }
  return 'No fue posible completar la operación. Intenta nuevamente.';
}

export function isVersionConflict(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 409 &&
    error.code === 'ORGANIZACION_VERSION_CONFLICTO'
  );
}
