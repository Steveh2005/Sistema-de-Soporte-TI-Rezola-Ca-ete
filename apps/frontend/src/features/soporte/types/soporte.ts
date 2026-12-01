import type { components } from '../../../shared/api/generated/schema';

export type SolicitudResumen = components['schemas']['SolicitudResumenResponseDto'];
export type SolicitudesPage = components['schemas']['SolicitudesPageResponseDto'];
export type SolicitudDetalle = components['schemas']['SolicitudDetalleResponseDto'];
export type CrearSolicitudInput = components['schemas']['CrearSolicitudDto'];
export type CrearIncidenciaInput = components['schemas']['CrearIncidenciaDto'];
export type ActualizarUnidadSolicitudInput = components['schemas']['ActualizarUnidadSolicitudDto'];
export type SolicitudCommandResponse = components['schemas']['SolicitudCommandResponseDto'];
export type IncidenciaCommandResponse = components['schemas']['CommandResponseDto'];
export type ClasificacionIncidencia = components['schemas']['ClasificacionResponseDto'];
export type IncidenciaDetalle = components['schemas']['IncidenciaDetalleResponseDto'] & {
  // El read model ya devuelve estas cadenas append-only. Se tipan aquí hasta que
  // OpenAPI las documente explícitamente en el DTO de detalle.
  historialEstado?: Array<{
    secuencia: number;
    estadoAnterior: string | null;
    estadoNuevo: string;
    fecha: string;
    motivo: string | null;
    observaciones: string | null;
  }>;
  historialPrioridad?: Array<{
    secuencia: number;
    tipo: 'CALCULADA' | 'AJUSTE_MANUAL';
    criticidadSnapshot: string;
    impactoSnapshot: string;
    severidadSnapshot: string;
    prioridadSnapshot: string;
    fecha: string;
    motivoAjuste: string | null;
  }>;
};
export type IncidenciaResumen = components['schemas']['IncidenciaResumenResponseDto'];
export type IncidenciasPage = components['schemas']['IncidenciasPageResponseDto'];
export type ActualizarImpactoSeveridadInput =
  components['schemas']['ActualizarImpactoSeveridadDto'];
export type IdentificarBienInput = components['schemas']['IdentificarBienDto'];
export type CambioEstadoInput = components['schemas']['CambioEstadoDto'];
export type AjustarPrioridadInput = components['schemas']['AjustarPrioridadDto'];
export type PoliticaPrioridad = components['schemas']['PoliticaPrioridadResponseDto'];
export type PoliticaPrioridadDetalle = components['schemas']['PoliticaPrioridadDetalleResponseDto'];
export type ReglaPrioridad = components['schemas']['ReglaPrioridadResponseDto'];
export type CrearPoliticaPrioridadInput = components['schemas']['CrearPoliticaPrioridadDto'];
export type ActualizarPoliticaPrioridadInput =
  components['schemas']['ActualizarPoliticaPrioridadDto'];
export type CrearReglaPrioridadInput = components['schemas']['CrearReglaPrioridadDto'];
export type ActualizarReglaPrioridadInput = components['schemas']['ActualizarReglaPrioridadDto'];
