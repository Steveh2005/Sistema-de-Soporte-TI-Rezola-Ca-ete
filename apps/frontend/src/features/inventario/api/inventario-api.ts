import { httpGet, httpPatch, httpPost } from '../../../shared/api/http-client';
import type {
  AbrirIdentificadorInput,
  BienesPage,
  BienTecnologico,
  CerrarIdentificadorInput,
  ConfiguracionCaracteristica,
  CrearBienInput,
  IdentificadorBien,
  Marca,
  ModeloTecnologico,
  ReemplazarIdentificadorInput,
  TipoElementoTecnologico,
  TipoIdentificadorBien,
  ActualizarBienInput,
  AsignacionesBien,
  CambiarAmbienteInput,
  CerrarAsignacionInput,
  CrearAsignacionInput,
  EntregarBienInput,
  MovimientosBien,
  ReasignarAsignacionInput,
  ReasignarConMovimientoInput,
  RegularizarMovimientoInput,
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
  crearBien: (input: CrearBienInput) =>
    httpPost<BienTecnologico>('/api/v1/bienes-tecnologicos', input),
  actualizarBien: (bienId: number, input: ActualizarBienInput) =>
    httpPatch<BienTecnologico>(`/api/v1/bienes-tecnologicos/${bienId}`, input),
  validarBien: (bienId: number, version: string) =>
    httpPatch<BienTecnologico>(`/api/v1/bienes-tecnologicos/${bienId}`, {
      version,
      estadoValidacion: 'VALIDADO',
    }),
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
  abrirIdentificador: (bienId: number, input: AbrirIdentificadorInput) =>
    httpPost(`/api/v1/bienes-tecnologicos/${bienId}/identificadores`, input),
  cerrarIdentificador: (bienId: number, identificadorId: number, input: CerrarIdentificadorInput) =>
    httpPost(
      `/api/v1/bienes-tecnologicos/${bienId}/identificadores/${identificadorId}/cerrar`,
      input,
    ),
  reemplazarIdentificador: (
    bienId: number,
    identificadorId: number,
    input: ReemplazarIdentificadorInput,
  ) =>
    httpPost(
      `/api/v1/bienes-tecnologicos/${bienId}/identificadores/${identificadorId}/reemplazar`,
      input,
    ),
  tiposIdentificador: (signal?: AbortSignal) =>
    httpGet<TipoIdentificadorBien[]>('/api/v1/tipos-identificador-bien', signal),
  asignaciones: (bienId: number, signal?: AbortSignal) =>
    httpGet<AsignacionesBien>(`/api/v1/bienes-tecnologicos/${bienId}/asignaciones`, signal),
  crearAsignacion: (bienId: number, input: CrearAsignacionInput) =>
    httpPost(`/api/v1/bienes-tecnologicos/${bienId}/asignaciones`, input),
  cerrarAsignacion: (bienId: number, asignacionId: number, input: CerrarAsignacionInput) =>
    httpPost(`/api/v1/bienes-tecnologicos/${bienId}/asignaciones/${asignacionId}/cerrar`, input),
  reasignarAsignacion: (bienId: number, asignacionId: number, input: ReasignarAsignacionInput) =>
    httpPost(`/api/v1/bienes-tecnologicos/${bienId}/asignaciones/${asignacionId}/reasignar`, input),
  movimientos: (bienId: number, signal?: AbortSignal) =>
    httpGet<MovimientosBien>(`/api/v1/bienes-tecnologicos/${bienId}/movimientos`, signal),
  regularizarMovimiento: (bienId: number, input: RegularizarMovimientoInput) =>
    httpPost(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/regularizar`, input),
  cambiarAmbiente: (bienId: number, input: CambiarAmbienteInput) =>
    httpPost(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/cambiar-ambiente`, input),
  entregar: (bienId: number, input: EntregarBienInput) =>
    httpPost(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/entregar`, input),
  reasignarConMovimiento: (bienId: number, input: ReasignarConMovimientoInput) =>
    httpPost(`/api/v1/bienes-tecnologicos/${bienId}/movimientos/reasignar`, input),
};
