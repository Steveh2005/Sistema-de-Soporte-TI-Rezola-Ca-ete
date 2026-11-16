import { httpGet, httpPost } from '../../../shared/api/http-client';

type Intervencion = {
  secuencia: number;
  fecha: string;
  diagnostico: string | null;
  accionesRealizadas: string;
  solucionAplicada: string | null;
};

export const atencionFichaPedidoApi = {
  listarIntervenciones: (id: number, signal?: AbortSignal) =>
    httpGet<Intervencion[]>(`/api/v1/fichas-pedido/${id}/atencion/intervenciones`, signal),
  iniciar: (id: number) => httpPost(`/api/v1/fichas-pedido/${id}/atencion/inicio`),
  intervenir: (
    id: number,
    b: {
      diagnostico?: string;
      accionesRealizadas: string;
      solucionAplicada?: string;
      observaciones?: string;
    },
  ) => httpPost(`/api/v1/fichas-pedido/${id}/atencion/intervenciones`, b),
  confirmar: (id: number) =>
    httpPost<{ estado: 'EN_PROCESO' | 'ATENDIDO' }>(
      `/api/v1/fichas-pedido/${id}/atencion/confirmacion`,
    ),
  cerrarSimple: (
    id: number,
    intervencion?: { diagnostico: string; accionesRealizadas: string; solucionAplicada: string },
  ) =>
    httpPost<{ estado: 'ATENDIDO' }>(
      `/api/v1/fichas-pedido/${id}/atencion/cierre-simple`,
      intervencion ?? {},
    ),
  retomar: (id: number, motivo: string) =>
    httpPost(`/api/v1/fichas-pedido/${id}/atencion/retoma`, { motivo }),
};
