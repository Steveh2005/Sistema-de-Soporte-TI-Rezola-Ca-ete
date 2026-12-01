import { httpGet, httpPatch, httpPost } from '../../../shared/api/http-client';
import type {
  ActualizarUnidadSolicitudInput,
  ClasificacionIncidencia,
  CrearIncidenciaInput,
  CrearSolicitudInput,
  IncidenciaCommandResponse,
  SolicitudCommandResponse,
  SolicitudDetalle,
  SolicitudesPage,
  IncidenciasPage,
  IncidenciaDetalle,
  ActualizarImpactoSeveridadInput,
  IdentificarBienInput,
  CambioEstadoInput,
  AjustarPrioridadInput,
  PoliticaPrioridad,
  PoliticaPrioridadDetalle,
  CrearPoliticaPrioridadInput,
  ActualizarPoliticaPrioridadInput,
  CrearReglaPrioridadInput,
  ActualizarReglaPrioridadInput,
} from '../types/soporte';

const query = (values: Record<string, string | number | undefined>) => {
  const params = new URLSearchParams();
  Object.entries(values).forEach(
    ([key, value]) => value !== undefined && params.set(key, String(value)),
  );
  return params.size ? `?${params.toString()}` : '';
};

export const soporteApi = {
  solicitudes: (
    page: number,
    pageSize: number,
    filters: {
      unidadSolicitanteId?: number;
      fechaRecepcionDesde?: string;
      fechaRecepcionHasta?: string;
    } = {},
    signal?: AbortSignal,
  ) =>
    httpGet<SolicitudesPage>(
      `/api/v1/solicitudes-soporte${query({ page, pageSize, ...filters })}`,
      signal,
    ),
  solicitud: (solicitudId: number, signal?: AbortSignal) =>
    httpGet<SolicitudDetalle>(`/api/v1/solicitudes-soporte/${solicitudId}`, signal),
  crearSolicitud: (input: CrearSolicitudInput) =>
    httpPost<SolicitudCommandResponse>('/api/v1/solicitudes-soporte', input),
  actualizarUnidad: (solicitudId: number, input: ActualizarUnidadSolicitudInput) =>
    httpPatch<SolicitudCommandResponse>(`/api/v1/solicitudes-soporte/${solicitudId}/unidad`, input),
  agregarIncidencia: (solicitudId: number, input: CrearIncidenciaInput) =>
    httpPost<IncidenciaCommandResponse>(
      `/api/v1/solicitudes-soporte/${solicitudId}/incidencias`,
      input,
    ),
  clasificaciones: (signal?: AbortSignal) =>
    httpGet<ClasificacionIncidencia[]>('/api/v1/clasificaciones-incidencia', signal),
  incidencia: (incidenciaId: number, signal?: AbortSignal) =>
    httpGet<IncidenciaDetalle>(`/api/v1/incidencias/${incidenciaId}`, signal),
  incidencias: (page = 1, pageSize = 25, q?: string, signal?: AbortSignal) =>
    httpGet<IncidenciasPage>(
      `/api/v1/incidencias?${new URLSearchParams({ page: String(page), pageSize: String(pageSize), ...(q ? { q } : {}) }).toString()}`,
      signal,
    ),
  actualizarImpactoSeveridad: (incidenciaId: number, input: ActualizarImpactoSeveridadInput) =>
    httpPatch<IncidenciaCommandResponse>(
      `/api/v1/incidencias/${incidenciaId}/impacto-severidad`,
      input,
    ),
  identificarBien: (incidenciaId: number, input: IdentificarBienInput) =>
    httpPatch<IncidenciaCommandResponse>(`/api/v1/incidencias/${incidenciaId}/bien`, input),
  cambiarEstado: (incidenciaId: number, input: CambioEstadoInput) =>
    httpPost(`/api/v1/incidencias/${incidenciaId}/cambios-estado`, input),
  ajustarPrioridad: (incidenciaId: number, input: AjustarPrioridadInput) =>
    httpPost(`/api/v1/incidencias/${incidenciaId}/ajustes-prioridad`, input),
  politicas: (signal?: AbortSignal) =>
    httpGet<PoliticaPrioridad[]>('/api/v1/politicas-prioridad', signal),
  politica: (politicaId: number, signal?: AbortSignal) =>
    httpGet<PoliticaPrioridadDetalle>(`/api/v1/politicas-prioridad/${politicaId}`, signal),
  activarPolitica: (politicaId: number, version: string) =>
    httpPost(`/api/v1/politicas-prioridad/${politicaId}/activar`, { version }),
  crearPolitica: (input: CrearPoliticaPrioridadInput) =>
    httpPost('/api/v1/politicas-prioridad', input),
  actualizarPolitica: (id: number, input: ActualizarPoliticaPrioridadInput) =>
    httpPatch(`/api/v1/politicas-prioridad/${id}`, input),
  crearRegla: (id: number, input: CrearReglaPrioridadInput) =>
    httpPost(`/api/v1/politicas-prioridad/${id}/reglas`, input),
  actualizarRegla: (id: number, ruleId: number, input: ActualizarReglaPrioridadInput) =>
    httpPatch(`/api/v1/politicas-prioridad/${id}/reglas/${ruleId}`, input),
};
