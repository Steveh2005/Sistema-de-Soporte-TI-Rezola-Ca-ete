export type EstadoOrganizacion = 'ACTIVA' | 'INACTIVA';
export type CriticidadUnidad = 'NORMAL' | 'ALTA' | 'CRITICA';
export type TipoUbicacion = 'SEDE' | 'EDIFICIO' | 'PABELLON' | 'PISO' | 'AMBIENTE';
export type ModalidadFuncion = 'TITULAR' | 'ENCARGADO' | 'SUPLENTE';

export interface ActorOperacion {
  cuentaId: number;
  operationId: string;
}

export interface UnidadOrganizacional {
  unidadId: number;
  unidadPadreId: number | null;
  nombreOficial: string;
  tipoUnidad: string | null;
  criticidadConfigurada: CriticidadUnidad | null;
  estado: EstadoOrganizacion;
  observaciones: string | null;
  version: string;
}

export interface AliasUnidad {
  aliasId: number;
  unidadId: number;
  alias: string;
}

export interface UbicacionFisica {
  ubicacionId: number;
  ubicacionPadreId: number | null;
  nombre: string;
  tipoUbicacion: TipoUbicacion;
  estado: EstadoOrganizacion;
  observaciones: string | null;
  version: string;
}

export interface PersonaResumen {
  personaId: number;
  nombres: string;
  apellidos: string;
  apellidoPaterno?: string | null;
  apellidoMaterno?: string | null;
  dni?: string | null;
  fechaNacimiento?: string | null;
  correoElectronico?: string | null;
  numeroTelefonico?: string | null;
  regimenLaboral?: 'NOMBRADO' | 'CAS' | 'LOCADOR' | null;
  estado: 'ACTIVO' | 'INACTIVO';
}

export interface Persona extends PersonaResumen {
  observaciones: string | null;
  version: string;
}

export interface AsignacionOrganizacional {
  asignacionId: number;
  personaId: number;
  unidadId: number;
  cargoReferencia: string | null;
  vigenteDesde: string;
  vigenteHasta: string | null;
  observaciones: string | null;
}

export interface FuncionInstitucional {
  funcionId: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  estado: EstadoOrganizacion;
  version: string;
}

export interface AsignacionFuncionInstitucional {
  asignacionId: number;
  personaId: number;
  funcionId: number;
  modalidad: ModalidadFuncion;
  vigenteDesde: string;
  vigenteHasta: string | null;
  observaciones: string | null;
}

export interface Paginated<T> {
  items: T[];
  pagination: { page: number; pageSize: number; totalItems: number; totalPages: number };
}
