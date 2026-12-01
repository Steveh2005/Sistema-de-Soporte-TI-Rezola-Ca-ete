import type { components } from '../../../shared/api/generated/schema';

export type BienTecnologicoResumen = components['schemas']['BienTecnologicoResumenResponseDto'];
export type BienesPage = components['schemas']['BienesPageResponseDto'];
export type BienTecnologico = components['schemas']['BienTecnologicoResponseDto'];
export type CaracteristicaValor = components['schemas']['CaracteristicaValorResponseDto'];
export type ConfiguracionCaracteristica =
  components['schemas']['ConfiguracionCaracteristicaResponseDto'];
export type TipoElementoTecnologico = components['schemas']['TipoElementoTecnologicoResponseDto'];
export type Marca = components['schemas']['MarcaResponseDto'];
export type ModeloTecnologico = components['schemas']['ModeloTecnologicoResponseDto'];
export type IdentificadorBien = components['schemas']['IdentificadorBienResponseDto'];
export type TipoIdentificadorBien = components['schemas']['TipoIdentificadorBienResponseDto'];
export type CrearBienInput = components['schemas']['CrearBienDto'] & {
  codigoInventario?: string | null;
};
export type ActualizarBienInput = components['schemas']['ActualizarBienDto'];
export type AbrirIdentificadorInput = components['schemas']['AbrirIdentificadorDto'] & {
  periodoAnual?: number;
};
export type CerrarIdentificadorInput = components['schemas']['CerrarIdentificadorDto'];
export type ReemplazarIdentificadorInput = components['schemas']['ReemplazarIdentificadorDto'];
export interface AsignacionBien {
  asignacionId: number;
  modalidad: 'INDIVIDUAL' | 'UNIDAD_ORGANIZACIONAL';
  unidadOrganizacionalId: number;
  unidadNombre: string;
  personaId: number | null;
  personaNombre: string | null;
  vigenteDesde: string;
  vigenteHasta: string | null;
  observaciones: string | null;
  version: string;
}
export interface AsignacionesBien {
  actual: AsignacionBien | null;
  historial: AsignacionBien[];
}
export interface MovimientoBien {
  movimientoId: number;
  secuencia: number;
  tipoMovimiento: string;
  fechaEfectiva: string;
  fechaRegistro: string;
  unidadOrigenId: number | null;
  unidadOrigenNombre: string | null;
  ubicacionOrigenId: number | null;
  ubicacionOrigenNombre: string | null;
  unidadDestinoId: number;
  unidadDestinoNombre: string;
  ubicacionDestinoId: number;
  ubicacionDestinoNombre: string;
  motivo: string | null;
  observaciones: string | null;
}
export interface MovimientosBien {
  situacionActual: MovimientoBien | null;
  historial: MovimientoBien[];
}

export type ModalidadAsignacion = 'INDIVIDUAL' | 'UNIDAD_ORGANIZACIONAL';

// OpenAPI genera actualmente `Record<string, never>` para algunos nullable del módulo.
// Estas formas reflejan literalmente los DTO HTTP existentes hasta corregir el artefacto.
export interface CrearAsignacionInput {
  modalidad: ModalidadAsignacion;
  unidadOrganizacionalId: number;
  personaId?: number | null;
  vigenteDesde: string;
  observaciones?: string | null;
}

export interface CerrarAsignacionInput {
  version: string;
  fechaCierre: string;
}

export interface ReasignarAsignacionInput {
  version: string;
  modalidad: ModalidadAsignacion;
  unidadOrganizacionalId: number;
  personaId?: number | null;
  fechaEfectiva: string;
  observaciones?: string | null;
}

export interface RegularizarMovimientoInput {
  unidadDestinoId: number;
  ubicacionDestinoId: number;
  fechaEfectiva: string;
  motivo?: string | null;
  observaciones?: string | null;
}

export interface CambiarAmbienteInput {
  ubicacionDestinoId: number;
  fechaEfectiva: string;
  motivo?: string | null;
  observaciones?: string | null;
}

export interface EntregarBienInput {
  modalidad: ModalidadAsignacion;
  unidadOrganizacionalId: number;
  personaId?: number | null;
  ubicacionDestinoId: number;
  fechaEfectiva: string;
  observacionesAsignacion?: string | null;
  motivo?: string | null;
  observacionesMovimiento?: string | null;
}

export interface ReasignarConMovimientoInput extends EntregarBienInput {
  version: string;
}
