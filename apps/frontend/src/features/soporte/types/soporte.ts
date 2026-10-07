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
