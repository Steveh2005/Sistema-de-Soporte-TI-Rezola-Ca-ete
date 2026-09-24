import { httpGet } from '../../../shared/api/http-client';
import type {
  BienesPage,
  BienTecnologico,
  ConfiguracionCaracteristica,
  IdentificadorBien,
  Marca,
  ModeloTecnologico,
  TipoElementoTecnologico,
  TipoIdentificadorBien,
} from '../types/inventario';

const query = (values: Record<string, string | number | undefined>) => {
  const params = new URLSearchParams();
  Object.entries(values).forEach(
    ([key, value]) => value !== undefined && params.set(key, String(value)),
  );
  return params.size ? `?${params.toString()}` : '';
};

export const inventarioApi = {
  bienes: (page: number, pageSize: number, search?: string, signal?: AbortSignal) =>
    httpGet<BienesPage>(`/api/v1/bienes-tecnologicos${query({ page, pageSize, search })}`, signal),
  bien: (bienId: number, signal?: AbortSignal) =>
    httpGet<BienTecnologico>(`/api/v1/bienes-tecnologicos/${bienId}`, signal),
  tiposElemento: (signal?: AbortSignal) =>
    httpGet<TipoElementoTecnologico[]>('/api/v1/tipos-elementos-tecnologicos', signal),
  marcas: (signal?: AbortSignal) => httpGet<Marca[]>('/api/v1/marcas', signal),
  modelos: (tipoId?: number, marcaId?: number, signal?: AbortSignal) =>
    httpGet<ModeloTecnologico[]>(
      `/api/v1/modelos-tecnologicos${query({ tipoId, marcaId })}`,
      signal,
    ),
  caracteristicas: (tipoId: number, signal?: AbortSignal) =>
    httpGet<ConfiguracionCaracteristica[]>(
      `/api/v1/tipos-elementos-tecnologicos/${tipoId}/caracteristicas`,
      signal,
    ),
  identificadores: (bienId: number, signal?: AbortSignal) =>
    httpGet<IdentificadorBien[]>(`/api/v1/bienes-tecnologicos/${bienId}/identificadores`, signal),
  tiposIdentificador: (signal?: AbortSignal) =>
    httpGet<TipoIdentificadorBien[]>('/api/v1/tipos-identificador-bien', signal),
};
