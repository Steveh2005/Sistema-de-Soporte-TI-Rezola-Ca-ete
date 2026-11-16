import { httpGet, httpPost, httpPut } from '../../../shared/api/http-client';
export type Atencion = {
  atencionTecnicaId: number;
  bienId: number;
  incidenciaId: number | null;
  estado: 'EN_ELABORACION' | 'CONFIRMADA';
  fechaCreacion: string;
  fechaConfirmacion: string | null;
  subtipo: 'MANTENIMIENTO' | 'EVALUACION' | null;
  version: string;
};
export const atencionTecnicaApi = {
  listar: (signal?: AbortSignal) => httpGet<Atencion[]>('/api/v1/atenciones-tecnicas', signal),
  crear: (input: {
    bienId: number;
    incidenciaId?: number;
    subtipo: 'MANTENIMIENTO' | 'EVALUACION';
  }) => httpPost<Atencion>('/api/v1/atenciones-tecnicas', input),
  mantenimiento: (
    id: number,
    input: {
      version: string;
      tipo: 'PREVENTIVO' | 'CORRECTIVO';
      diagnostico: string;
      trabajoRealizado: string;
      resultadoTecnico: string;
    },
  ) => httpPut<Atencion>(`/api/v1/atenciones-tecnicas/${id}/mantenimiento`, input),
  evaluacion: (
    id: number,
    input: {
      version: string;
      resultadoTecnico: string;
      fundamentacion: string;
      recomendacion: 'DAR_DE_BAJA' | 'RECUPERAR' | 'REASIGNAR';
    },
  ) => httpPut<Atencion>(`/api/v1/atenciones-tecnicas/${id}/evaluacion-tecnica`, input),
  registrarUso: (
    id: number,
    input: {
      version: string;
      componenteId: number;
      unidadComponenteId?: number;
      cantidad: number;
      ubicacionOrigenId: number;
      observaciones?: string;
    },
  ) => httpPost<Atencion>(`/api/v1/atenciones-tecnicas/${id}/usos-componentes`, input),
  confirmar: (id: number, subtipo: 'MANTENIMIENTO' | 'EVALUACION', version: string) =>
    httpPost<Atencion>(
      `/api/v1/atenciones-tecnicas/${id}/${subtipo === 'MANTENIMIENTO' ? 'confirmacion-mantenimiento' : 'confirmacion-evaluacion'}`,
      { version },
    ),
};
