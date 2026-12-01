import type {
  ActorOperacion,
  AliasUnidad,
  AsignacionFuncionInstitucional,
  AsignacionOrganizacional,
  CriticidadUnidad,
  FuncionInstitucional,
  ModalidadFuncion,
  Paginated,
  Persona,
  PersonaResumen,
  TipoUbicacion,
  UbicacionFisica,
  UnidadOrganizacional,
} from '../organizacion.models';

export interface PersonaCreateInput {
  nombres: string;
  apellidos: string;
  apellidoPaterno?: string | null;
  apellidoMaterno?: string | null;
  dni?: string | null;
  fechaNacimiento?: string | null;
  correoElectronico?: string | null;
  numeroTelefonico?: string | null;
  regimenLaboral?: 'NOMBRADO' | 'CAS' | 'LOCADOR' | null;
  observaciones: string | null;
  estado: 'ACTIVO' | 'INACTIVO';
}

export interface PersonaUpdateInput {
  nombres?: string;
  apellidos?: string;
  apellidoPaterno?: string | null;
  apellidoMaterno?: string | null;
  dni?: string | null;
  fechaNacimiento?: string | null;
  correoElectronico?: string | null;
  numeroTelefonico?: string | null;
  regimenLaboral?: 'NOMBRADO' | 'CAS' | 'LOCADOR' | null;
  observaciones?: string | null;
  estado?: 'ACTIVO' | 'INACTIVO';
  version: Buffer;
}

export abstract class PersonaRepository {
  abstract create(input: PersonaCreateInput, actor: ActorOperacion): Promise<Persona>;
  abstract update(id: number, input: PersonaUpdateInput, actor: ActorOperacion): Promise<Persona>;
  abstract get(id: number): Promise<Persona>;
  abstract list(page: number, size: number, search?: string): Promise<Paginated<Persona>>;
}

export interface UnidadCreateInput {
  unidadPadreId: number | null;
  nombreOficial: string;
  tipoUnidad: string | null;
  criticidadConfigurada: CriticidadUnidad | null;
  observaciones: string | null;
}

export interface UnidadUpdateInput {
  nombreOficial?: string;
  tipoUnidad?: string | null;
  criticidadConfigurada?: CriticidadUnidad | null;
  observaciones?: string | null;
  version: Buffer;
}

export abstract class UnidadOrganizacionalRepository {
  abstract create(input: UnidadCreateInput, actor: ActorOperacion): Promise<UnidadOrganizacional>;
  abstract update(
    id: number,
    input: UnidadUpdateInput,
    actor: ActorOperacion,
  ): Promise<UnidadOrganizacional>;
  abstract changeParent(
    id: number,
    parentId: number | null,
    version: Buffer,
    actor: ActorOperacion,
  ): Promise<UnidadOrganizacional>;
  abstract setActive(
    id: number,
    active: boolean,
    version: Buffer,
    instant: Date,
    actor: ActorOperacion,
  ): Promise<UnidadOrganizacional>;
  abstract addAlias(id: number, value: string, actor: ActorOperacion): Promise<AliasUnidad>;
  abstract aliases(id: number, search?: string): Promise<AliasUnidad[]>;
  abstract get(id: number): Promise<UnidadOrganizacional>;
  abstract list(
    page: number,
    size: number,
    search?: string,
  ): Promise<Paginated<UnidadOrganizacional>>;
  abstract tree(): Promise<UnidadOrganizacional[]>;
}

export interface UbicacionCreateInput {
  ubicacionPadreId: number | null;
  nombre: string;
  tipoUbicacion: TipoUbicacion;
  observaciones: string | null;
}

export interface UbicacionUpdateInput {
  nombre?: string;
  tipoUbicacion?: TipoUbicacion;
  observaciones?: string | null;
  version: Buffer;
}

export abstract class UbicacionFisicaRepository {
  abstract create(input: UbicacionCreateInput, actor: ActorOperacion): Promise<UbicacionFisica>;
  abstract update(
    id: number,
    input: UbicacionUpdateInput,
    actor: ActorOperacion,
  ): Promise<UbicacionFisica>;
  abstract changeParent(
    id: number,
    parentId: number | null,
    version: Buffer,
    actor: ActorOperacion,
  ): Promise<UbicacionFisica>;
  abstract setActive(
    id: number,
    active: boolean,
    version: Buffer,
    actor: ActorOperacion,
  ): Promise<UbicacionFisica>;
  abstract get(id: number): Promise<UbicacionFisica>;
  abstract list(page: number, size: number, search?: string): Promise<Paginated<UbicacionFisica>>;
  abstract tree(): Promise<UbicacionFisica[]>;
}

export interface AsignacionOrganizacionalInput {
  personaId: number;
  unidadId: number;
  cargoReferencia: string | null;
  vigenteDesde: Date;
  vigenteHasta: Date | null;
  observaciones: string | null;
}

export abstract class AsignacionOrganizacionalRepository {
  abstract assign(
    input: AsignacionOrganizacionalInput,
    actor: ActorOperacion,
  ): Promise<AsignacionOrganizacional>;
  abstract reassign(
    personaId: number,
    input: {
      unidadId: number;
      cargoReferencia: string | null;
      instante: Date;
      observaciones: string | null;
    },
    actor: ActorOperacion,
  ): Promise<AsignacionOrganizacional>;
  abstract finish(
    id: number,
    until: Date,
    actor: ActorOperacion,
  ): Promise<AsignacionOrganizacional>;
  abstract people(page: number, size: number, search?: string): Promise<Paginated<PersonaResumen>>;
  abstract history(personaId: number): Promise<AsignacionOrganizacional[]>;
  abstract peopleByUnit(
    unidadId: number,
    instant: Date,
    page: number,
    size: number,
  ): Promise<Paginated<PersonaResumen>>;
}

export interface FuncionCreateInput {
  codigo: string;
  nombre: string;
  descripcion: string | null;
}

export interface FuncionUpdateInput {
  nombre?: string;
  descripcion?: string | null;
  version: Buffer;
}

export interface AsignacionFuncionInput {
  personaId: number;
  funcionId: number;
  modalidad: ModalidadFuncion;
  vigenteDesde: Date;
  vigenteHasta: Date | null;
  observaciones: string | null;
}

export abstract class FuncionInstitucionalRepository {
  abstract create(input: FuncionCreateInput, actor: ActorOperacion): Promise<FuncionInstitucional>;
  abstract update(
    id: number,
    input: FuncionUpdateInput,
    actor: ActorOperacion,
  ): Promise<FuncionInstitucional>;
  abstract setActive(
    id: number,
    active: boolean,
    version: Buffer,
    instant: Date,
    actor: ActorOperacion,
  ): Promise<FuncionInstitucional>;
  abstract get(id: number): Promise<FuncionInstitucional>;
  abstract list(
    page: number,
    size: number,
    search?: string,
  ): Promise<Paginated<FuncionInstitucional>>;
}

export abstract class AsignacionFuncionInstitucionalRepository {
  abstract assign(
    input: AsignacionFuncionInput,
    actor: ActorOperacion,
  ): Promise<AsignacionFuncionInstitucional>;
  abstract finishAssignment(
    id: number,
    until: Date,
    actor: ActorOperacion,
  ): Promise<AsignacionFuncionInstitucional>;
  abstract history(personaId: number): Promise<AsignacionFuncionInstitucional[]>;
  abstract peopleByFunction(
    funcionId: number,
    instant: Date,
    page: number,
    size: number,
  ): Promise<Paginated<PersonaResumen>>;
}
