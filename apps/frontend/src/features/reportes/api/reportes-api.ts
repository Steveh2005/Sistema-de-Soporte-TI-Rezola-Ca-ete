import { httpGet } from '../../../shared/api/http-client';
export type Indicador = { etiqueta: string; cantidad: number };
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
};
export const reportesApi = {
  dashboard: (signal?: AbortSignal) => httpGet<Dashboard>('/api/v1/reportes/dashboard', signal),
};
