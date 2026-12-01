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
export type PdfFichaBajaGenerado = {
  versionId: number;
  numeroVersion: number;
  paso?: 'ESPECIALISTA' | 'JEFE_UEI';
  flujoCompletado?: boolean;
  firmaEspecialista?: boolean;
  firmaJefeUei?: boolean;
  estadoFirma?: 'PENDIENTE_ESPECIALISTA' | 'PENDIENTE_JEFE_UEI' | 'FIRMAS_COMPLETAS';
};
export type FichaBajaPendienteFirmaEspecialista = {
  fichaBajaId: number;
  fichaPedidoId: number;
  numeroDocumento: string;
  numeroExpediente: string;
  referenciaObjeto: string;
  recomendacion: string;
  firmaJefeUei: boolean;
};
export type FichaBajaResumen = FichaBajaPendienteFirmaEspecialista & {
  estado: string;
  fechaEvaluacion: string;
  firmaEspecialista: boolean;
};
export const fichasBajaApi = {
  requisito: (id: number, requiereFichaBaja: boolean) =>
    httpPost(`/api/v1/fichas-pedido/${id}/requisito-ficha-baja`, { requiereFichaBaja }),
  listar: (id: number) => httpGet<any[]>(`/api/v1/fichas-pedido/${id}/fichas-baja`),
  listarTodas: () => httpGet<FichaBajaResumen[]>('/api/v1/fichas-baja'),
  crear: (id: number, x: FbInput) => httpPost(`/api/v1/fichas-pedido/${id}/fichas-baja`, x),
  detalle: (id: number) => httpGet<any>(`/api/v1/fichas-baja/${id}`),
  pendientesFirmaEspecialista: () =>
    httpGet<FichaBajaPendienteFirmaEspecialista[]>(
      '/api/v1/fichas-baja/pendientes-firma-especialista',
    ),
  actualizar: (id: number, x: FbInput & { version: string }) =>
    httpPatch(`/api/v1/fichas-baja/${id}`, x),
  pdf: (id: number) => httpPost<PdfFichaBajaGenerado>(`/api/v1/fichas-baja/${id}/pdf-provisional`),
  firmaEspecialista: (id: number, firmaDataUrl?: string, firmaX?: number, firmaY?: number) =>
    httpPost<PdfFichaBajaGenerado>(`/api/v1/fichas-baja/${id}/firma-especialista-simulada`, {
      firmaDataUrl,
      firmaX,
      firmaY,
    }),
  firmaJefeUei: (id: number, firmaDataUrl?: string, firmaX?: number, firmaY?: number) =>
    httpPost<PdfFichaBajaGenerado>(`/api/v1/fichas-baja/${id}/firma-jefe-uei-simulada`, {
      firmaDataUrl,
      firmaX,
      firmaY,
    }),
  versiones: (id: number) => httpGet<any[]>(`/api/v1/fichas-baja/${id}/versiones`),
};
