/* eslint-disable @typescript-eslint/no-explicit-any -- Respuestas pendientes de generación OpenAPI para el submódulo Fichas de Baja. */
import { httpGet, httpPatch, httpPost } from '../../../shared/api/http-client';
export type FbInput = {
  fechaEvaluacion: string;
  bienTecnologicoId?: number;
  componenteAccesorioId?: number;
  identificacionManual?: string;
  caracteristicasManual?: string;
  diagnostico?: string;
  justificacionBaja?: string;
  observaciones?: string;
  recomendacion: 'DAR_DE_BAJA' | 'RECUPERAR' | 'REASIGNAR';
  causales: Array<{
    codigo:
      | 'EXCEDENCIA'
      | 'OBSOLESCENCIA_TECNICA'
      | 'REPARACION_ONEROSA'
      | 'SINIESTRO_DESTRUCCION'
      | 'REPOSICION'
      | 'CHATARRA'
      | 'RAEE'
      | 'OTROS';
    detalleOtros?: string;
  }>;
};
export type PdfFichaBajaGenerado = { versionId: number; numeroVersion: number };
export const fichasBajaApi = {
  requisito: (id: number, requiereFichaBaja: boolean) =>
    httpPost(`/api/v1/fichas-pedido/${id}/requisito-ficha-baja`, { requiereFichaBaja }),
  listar: (id: number) => httpGet<any[]>(`/api/v1/fichas-pedido/${id}/fichas-baja`),
  crear: (id: number, x: FbInput) => httpPost(`/api/v1/fichas-pedido/${id}/fichas-baja`, x),
  detalle: (id: number) => httpGet<any>(`/api/v1/fichas-baja/${id}`),
  actualizar: (id: number, x: FbInput & { version: string }) =>
    httpPatch(`/api/v1/fichas-baja/${id}`, x),
  pdf: (id: number) => httpPost<PdfFichaBajaGenerado>(`/api/v1/fichas-baja/${id}/pdf-provisional`),
  firmaSimulada: (id: number) =>
    httpPost<PdfFichaBajaGenerado>(`/api/v1/fichas-baja/${id}/firma-simulada`),
  versiones: (id: number) => httpGet<any[]>(`/api/v1/fichas-baja/${id}/versiones`),
};
