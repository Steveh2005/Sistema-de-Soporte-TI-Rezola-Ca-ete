import { httpGet, httpPost } from '../../../shared/api/http-client';

export type ActaEntrega = {
  actaEntregaId: number;
  fechaEntrega: string;
  unidadDestinoId: number;
  unidadNombre: string;
  ubicacionDestinoId: number;
  ubicacionNombre: string;
  estado: 'BORRADOR' | 'PREPARADA';
  cantidadBienes: number;
  observaciones?: string | null;
};
export type CrearActa = {
  unidadDestinoId: number;
  ubicacionDestinoId: number;
  receptorPersonaId: number;
  observaciones?: string;
  items: { codigoPatrimonial: string }[];
};

export const actasEntregaApi = {
  listar: (signal?: AbortSignal) => httpGet<ActaEntrega[]>('/api/v1/actas-entrega', signal),
  crear: (body: CrearActa) => httpPost<{ actaEntregaId: number }>('/api/v1/actas-entrega', body),
  crearResponsablePrueba: (unidadDestinoId: number) =>
    httpPost<{ personaId: number; nombre: string }>('/api/v1/actas-entrega/opciones-prueba/receptor', { unidadDestinoId }),
  preparar: (actaId: number) =>
    httpPost<{ actaEntregaId: number; estado: 'PREPARADA' }>(
      `/api/v1/actas-entrega/${actaId}/preparacion-firma`,
    ),
  pdfProvisional: (actaId: number) => `/api/v1/actas-entrega/${actaId}/pdf-provisional`,
};
