import { httpGet } from '../../../shared/api/http-client';
export type Indicador = { etiqueta: string; cantidad: number };
export type Actividad = { accion: string; tipoObjeto: string; claveObjeto: string | null; fechaEvento: string; nombreUsuario: string | null; resultado: string };
export type Dashboard = {
  generadoEn: string;
  bienes: Indicador[];
  incidencias: Indicador[];
  componentes: Indicador[];
  fichasPedido: Indicador[];
  atenciones: Indicador[];
  fichasBaja: Indicador[];
  stock: Indicador[];
  licencias: Indicador[];
  usuariosActivos: Indicador[];
  mensual: Indicador[];
  actividad: Actividad[];
  incidenciasEstado: Indicador[];
  incidenciasHoy: number;
  incidenciasAtendidas: number;
  incidenciasPrioritarias: Array<{
    incidenciaId: number;
    codigo: string;
    problema: string;
    estado: string;
    prioridad: string | null;
  }>;
};
export const reportesApi = {
  dashboard: (range: { from: string; to: string }, signal?: AbortSignal) =>
    httpGet<Dashboard>(`/api/v1/reportes/dashboard?from=${range.from}&to=${range.to}`, signal),
};
