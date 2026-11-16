import { httpGet, httpPatch, httpPost } from '../../../shared/api/http-client';
export type FsInput = {
  fechaIntervencion: string;
  bienTecnologicoId?: number;
  componenteAccesorioId?: number;
  identificacionManual?: string;
  caracteristicasManual?: string;
  problemaReportado?: string;
  diagnostico?: string;
  trabajoRealizado?: string;
  solucionResultado?: string;
  observaciones?: string;
};
export type FichaSoporte = {
  fichaSoporteTecnicoId: number;
  fichaPedidoId: number;
  fechaIntervencion: string;
  estado: string;
  numeroDocumento?: string;
  numeroExpediente?: string;
  identificacionManual?: string | null;
  bienTecnologicoId?: number | null;
  componenteAccesorioId?: number | null;
  caracteristicasManual?: string | null;
  problemaReportado?: string | null;
  diagnostico?: string | null;
  trabajoRealizado?: string | null;
  solucionResultado?: string | null;
  observaciones?: string | null;
  referenciaEquipo?: string;
  version: string;
};
export const fichasSoporteApi = {
  requisito: (fp: number, requiereFichaSoporte: boolean) =>
    httpPost(`/api/v1/fichas-pedido/${fp}/requisito-ficha-soporte`, { requiereFichaSoporte }),
  listar: (fp: number, signal?: AbortSignal) =>
    httpGet<FichaSoporte[]>(`/api/v1/fichas-pedido/${fp}/fichas-soporte`, signal),
  crear: (fp: number, data: FsInput) =>
    httpPost<{ fichaSoporteTecnicoId: number; version: string }>(
      `/api/v1/fichas-pedido/${fp}/fichas-soporte`,
      data,
    ),
  detalle: (id: number, signal?: AbortSignal) =>
    httpGet<FichaSoporte>(`/api/v1/fichas-soporte/${id}`, signal),
  actualizar: (id: number, data: FsInput & { version: string }) =>
    httpPatch(`/api/v1/fichas-soporte/${id}`, data),
  pdf: (id: number) =>
    httpPost<{ versionId: number; numeroVersion: number }>(
      `/api/v1/fichas-soporte/${id}/pdf-provisional`,
    ),
  firmaSimulada: (id: number) =>
    httpPost<{ versionId: number; numeroVersion: number }>(
      `/api/v1/fichas-soporte/${id}/firma-simulada`,
    ),
  versiones: (id: number, signal?: AbortSignal) =>
    httpGet<Array<{ versionId: number; numeroVersion: number; fechaGeneracion: string }>>(
      `/api/v1/fichas-soporte/${id}/versiones`,
      signal,
    ),
  archivoVersion: (id: number, versionId: number) =>
    `/api/v1/fichas-soporte/${id}/versiones/${versionId}/archivo`,
};
