import { httpGet, httpPatchForm, httpPost, httpPostForm } from '../../../shared/api/http-client';
export type EstadoFichaPedido = 'PENDIENTE' | 'EN_PROCESO' | 'ATENDIDO';
export type FichaResumen = {
  fichaPedidoId: number;
  numeroDocumento: string;
  numeroExpediente: string;
  fechaEmision: string;
  fechaAprobacionFisica: string;
  fechaRegistro: string;
  estado: EstadoFichaPedido;
  unidadSolicitante: { unidadId: number; nombre: string };
  version: string;
};
export type FichaDetalle = FichaResumen & {
  contenidoPedido?: Record<'registroDocumento' | 'destinatario' | 'cargoDestinatario' | 'remitente' | 'cargoRemitente' | 'asunto' | 'lugar' | 'cuerpo' | 'equipos' | 'lema', string> | null;
  requiereFichaSoporte: boolean | null;
  requiereFichaBaja?: boolean | null;
  observaciones: string | null;
  incidenciaId: number | null;
  personaSolicitante: { personaId: number; nombres: string; apellidos: string } | null;
  archivo: {
    archivoId: number;
    nombreOriginal: string;
    tipoMime: string;
    tamanoBytes: number;
  } | null;
};
export type FichasPage = {
  items: FichaResumen[];
  pagination: { page: number; pageSize: number; totalItems: number; totalPages: number };
};
const query = (values: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams();
  Object.entries(values).forEach(([k, v]) => v !== undefined && p.set(k, String(v)));
  return p.size ? `?${p}` : '';
};
export const fichasPedidoApi = {
  revisiones: (id: number) => httpGet<Array<{ revisionId: number; decision: string; fechaDecision: string; observaciones: string | null; vigente: boolean; cuentaRevisora: string }>>(`/api/v1/fichas-pedido/${id}/revisiones`),
  revisar: (id: number, decision: 'APROBADA' | 'RECHAZADA', observaciones?: string) =>
    httpPost(`/api/v1/fichas-pedido/${id}/revision`, { decision, observaciones }),
  listar: (
    page: number,
    pageSize: number,
    filters: {
      q?: string | undefined;
      unidadId?: number | undefined;
      estado?: EstadoFichaPedido | undefined;
    } = {},
    signal?: AbortSignal,
  ) => httpGet<FichasPage>(`/api/v1/fichas-pedido${query({ page, pageSize, ...filters })}`, signal),
  detalle: (id: number, signal?: AbortSignal) =>
    httpGet<FichaDetalle>(`/api/v1/fichas-pedido/${id}`, signal),
  crear: (form: FormData) =>
    httpPostForm<{ fichaPedidoId: number; version: string }>('/api/v1/fichas-pedido', form),
  actualizar: (id: number, form: FormData) =>
    httpPatchForm<{ fichaPedidoId: number; version: string }>(`/api/v1/fichas-pedido/${id}`, form),
};
