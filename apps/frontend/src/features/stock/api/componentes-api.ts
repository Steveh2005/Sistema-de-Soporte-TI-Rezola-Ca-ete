import { httpGet, httpPost } from '../../../shared/api/http-client';

export type Componente = {
  componenteId: number;
  tipoId: number;
  denominacion: string;
  modalidad: 'INDIVIDUAL' | 'POR_CANTIDAD';
  estado: 'ACTIVO' | 'INACTIVO';
  tipoNombre: string;
  marcaNombre: string | null;
  modeloDenominacion: string | null;
  color: string | null;
  version: string;
};
export type ComponentesPage = {
  items: Componente[];
  pagination: { page: number; pageSize: number; totalItems: number; totalPages: number };
};
export type SaldoComponente = {
  componenteId: number;
  ubicacionId: number;
  cantidadDisponible: number;
};
export type MovimientoComponente = {
  movimientoId: number;
  tipo: string;
  cantidad: number;
  fechaEfectiva: string;
  procedencia: string | null;
};
export type UnidadComponente = {
  unidadComponenteId: number;
  componenteId: number;
  codigo: string | null;
  serie: string | null;
  estado: 'NORMAL' | 'REGULAR' | 'DE_BAJA';
  observaciones: string | null;
};
export const componentesApi = {
  listar: (page: number, pageSize: number, search?: string, signal?: AbortSignal) =>
    httpGet<ComponentesPage>(
      `/api/v1/componentes-accesorios?page=${page}&pageSize=${pageSize}${search ? `&search=${encodeURIComponent(search)}` : ''}`,
      signal,
    ),
  crear: (input: {
    tipoId: number;
    marcaId?: number | null;
    modeloId?: number | null;
    modeloManual?: string | null;
    color?: string | null;
    denominacion: string;
    modalidad: 'INDIVIDUAL' | 'POR_CANTIDAD';
  }) => httpPost<Componente>('/api/v1/componentes-accesorios', input),
  crearUnidad: (input: {
    componenteId: number;
    codigo?: string;
    serie?: string;
    estado?: 'NORMAL' | 'REGULAR' | 'DE_BAJA';
    observaciones?: string;
  }) => httpPost<{ unidadComponenteId: number }>('/api/v1/stock/unidades', input),
  unidades: (componenteId: number, signal?: AbortSignal) =>
    httpGet<UnidadComponente[]>(`/api/v1/stock/unidades?componenteId=${componenteId}`, signal),
  saldo: (componenteId: number, ubicacionId: number, signal?: AbortSignal) =>
    httpGet<SaldoComponente>(
      `/api/v1/stock/saldos?componenteId=${componenteId}&ubicacionId=${ubicacionId}`,
      signal,
    ),
  movimientos: (componenteId: number, signal?: AbortSignal) =>
    httpGet<MovimientoComponente[]>(
      `/api/v1/stock/movimientos?componenteId=${componenteId}`,
      signal,
    ),
  registrarEntrada: (input: {
    componenteId: number;
    cantidad: number;
    ubicacionDestinoId: number;
    fechaEfectiva: string;
    procedencia?: string;
    observaciones?: string;
  }) =>
    httpPost<{ movimientoId: number }>('/api/v1/stock/movimientos', { ...input, tipo: 'ENTRADA' }),
};
