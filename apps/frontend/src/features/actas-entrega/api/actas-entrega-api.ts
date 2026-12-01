import { httpGet, httpPost } from '../../../shared/api/http-client';

export type ActaEntrega = {
  actaEntregaId: number;
  fechaEntrega: string;
  unidadDestinoId: number;
  unidadNombre: string;
  ubicacionDestinoId: number;
  ubicacionNombre: string;
  estado: 'BORRADOR' | 'PREPARADA' | 'FORMALIZADA';
  cantidadBienes: number;
  observaciones?: string | null;
  firmaEntregador: boolean;
  firmaReceptor: boolean;
};
export type CrearActa = {
  unidadDestinoId: number;
  ubicacionDestinoId: number;
  receptorPersonaId: number;
  entregadorPersonaId?: number;
  observaciones?: string;
  items: { codigoPatrimonial: string }[];
};
export type EntregadorDisponible = {
  personaId: number;
  nombre: string;
  codigoTurno: string;
};

export const actasEntregaApi = {
  listar: (signal?: AbortSignal) => httpGet<ActaEntrega[]>('/api/v1/actas-entrega', signal),
  crear: (body: CrearActa) => httpPost<{ actaEntregaId: number }>('/api/v1/actas-entrega', body),
  entregadoresDisponibles: (signal?: AbortSignal) =>
    httpGet<EntregadorDisponible[]>('/api/v1/actas-entrega/entregadores-disponibles', signal),
  crearResponsablePrueba: (unidadDestinoId: number) =>
    httpPost<{ personaId: number; nombre: string }>(
      '/api/v1/actas-entrega/opciones-prueba/receptor',
      { unidadDestinoId },
    ),
  preparar: (actaId: number) =>
    httpPost<{ actaEntregaId: number; estado: 'PREPARADA' }>(
      `/api/v1/actas-entrega/${actaId}/preparacion-firma`,
    ),
  pendientesEntrega: (signal?: AbortSignal) =>
    httpGet<ActaEntrega[]>('/api/v1/actas-entrega/pendientes-firma/entregador', signal),
  pendientesRecepcion: (signal?: AbortSignal) =>
    httpGet<ActaEntrega[]>('/api/v1/actas-entrega/pendientes-firma/receptor', signal),
  firmaEntregador: (actaId: number, firmaDataUrl: string) =>
    httpPost<{ actaEntregaId: number; formalizada: boolean }>(`/api/v1/actas-entrega/${actaId}/firma-entregador-simulada`, { firmaDataUrl }),
  firmaReceptor: (actaId: number, firmaDataUrl: string) =>
    httpPost<{ actaEntregaId: number; formalizada: boolean }>(`/api/v1/actas-entrega/${actaId}/firma-receptor-simulada`, { firmaDataUrl }),
  pdfProvisional: (actaId: number) => `/api/v1/actas-entrega/${actaId}/pdf-provisional`,
  pdfParaFirma: (actaId: number) => `/api/v1/actas-entrega/${actaId}/pdf-para-firma`,
};
