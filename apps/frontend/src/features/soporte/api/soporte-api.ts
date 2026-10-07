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
};
