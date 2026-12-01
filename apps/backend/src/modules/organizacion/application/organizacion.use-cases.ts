import { Injectable } from '@nestjs/common';
import { OrganizacionMutationExecutor } from './organizacion-mutation.executor';
import { Clock } from '../domain/clock';
import { OrganizacionError } from '../domain/organizacion.errors';
import type {
  ActorOperacion,
  CriticidadUnidad,
  ModalidadFuncion,
  TipoUbicacion,
} from '../domain/organizacion.models';
import { assertInterval, decodeVersion, utcSecond } from '../domain/organizacion.values';
import {
  AsignacionFuncionInstitucionalRepository,
  AsignacionOrganizacionalRepository,
  FuncionInstitucionalRepository,
  PersonaRepository,
  UbicacionFisicaRepository,
  UnidadOrganizacionalRepository,
} from '../domain/repositories/organizacion.repositories';

function requiredTrim(value: string, field: string): string {
  const result = value.trim();
  if (!result) {
    throw new OrganizacionError(
      'ORGANIZACION_RECURSO_NO_UTILIZABLE',
      `${field} no puede estar vacío.`,
      400,
    );
  }
  return result;
}

function optionalTrim(value: string | null | undefined): string | null | undefined {
  if (value === undefined || value === null) return value;
  const result = value.trim();
  return result || null;
}

@Injectable()
export class CrearPersonaUseCase {
  constructor(
    private readonly repository: PersonaRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}

  execute(
    input: {
      nombres: string;
      apellidos: string;
        apellidoPaterno?: string | null;
        apellidoMaterno?: string | null;
        dni?: string | null;
        fechaNacimiento?: string | null;
        correoElectronico?: string | null;
        numeroTelefonico?: string | null;
        regimenLaboral?: 'NOMBRADO' | 'CAS' | 'LOCADOR' | null;
      observaciones?: string | null;
      estado?: 'ACTIVO' | 'INACTIVO';
    },
    actor: ActorOperacion,
  ) {
    return this.mutations.execute(
      actor,
      'CREAR_PERSONA',
      'Persona',
      (result) => result.personaId,
      () =>
        this.repository.create(
          {
            nombres: requiredTrim(input.nombres, 'nombres'),
            apellidos: requiredTrim(input.apellidos, 'apellidos'),
              apellidoPaterno: input.apellidoPaterno?.trim() || null,
              apellidoMaterno: input.apellidoMaterno?.trim() || null,
              dni: input.dni?.trim() || null,
              fechaNacimiento: input.fechaNacimiento ?? null,
              correoElectronico: input.correoElectronico?.trim() || null,
              numeroTelefonico: input.numeroTelefonico?.trim() || null,
              regimenLaboral: input.regimenLaboral ?? null,
            observaciones: optionalTrim(input.observaciones) ?? null,
            estado: input.estado ?? 'ACTIVO',
          },
          actor,
        ),
    );
  }
}

@Injectable()
export class ActualizarPersonaUseCase {
  constructor(
    private readonly repository: PersonaRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}

  execute(
    id: number,
    input: {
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
      version: string;
    },
    actor: ActorOperacion,
  ) {
    return this.mutations.execute(
      actor,
      'ACTUALIZAR_PERSONA',
      'Persona',
      (result) => result.personaId,
      () =>
        this.repository.update(
          id,
          {
            ...(input.nombres === undefined
              ? {}
              : { nombres: requiredTrim(input.nombres, 'nombres') }),
            ...(input.apellidos === undefined
              ? {}
              : { apellidos: requiredTrim(input.apellidos, 'apellidos') }),
              ...(input.apellidoPaterno === undefined ? {} : { apellidoPaterno: input.apellidoPaterno?.trim() || null }),
              ...(input.apellidoMaterno === undefined ? {} : { apellidoMaterno: input.apellidoMaterno?.trim() || null }),
              ...(input.dni === undefined ? {} : { dni: input.dni?.trim() || null }),
              ...(input.fechaNacimiento === undefined ? {} : { fechaNacimiento: input.fechaNacimiento }),
              ...(input.correoElectronico === undefined ? {} : { correoElectronico: input.correoElectronico?.trim() || null }),
              ...(input.numeroTelefonico === undefined ? {} : { numeroTelefonico: input.numeroTelefonico?.trim() || null }),
              ...(input.regimenLaboral === undefined ? {} : { regimenLaboral: input.regimenLaboral }),
            ...(input.observaciones === undefined
              ? {}
              : { observaciones: optionalTrim(input.observaciones) ?? null }),
            ...(input.estado === undefined ? {} : { estado: input.estado }),
            version: decodeVersion(input.version),
          },
          actor,
        ),
    );
  }
}

@Injectable()
export class CrearUnidadOrganizacionalUseCase {
  constructor(
    private readonly repository: UnidadOrganizacionalRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(
    input: {
      unidadPadreId?: number;
      nombreOficial: string;
      tipoUnidad?: string;
      criticidadConfigurada?: CriticidadUnidad;
      observaciones?: string;
    },
    actor: ActorOperacion,
  ) {
    return this.mutations.execute(
      actor,
      'CREAR_UNIDAD_ORGANIZACIONAL',
      'UnidadOrganizacional',
      (result) => result.unidadId,
      () =>
        this.repository.create(
          {
            unidadPadreId: input.unidadPadreId ?? null,
            nombreOficial: requiredTrim(input.nombreOficial, 'nombreOficial'),
            tipoUnidad: optionalTrim(input.tipoUnidad)?.toUpperCase() ?? null,
            criticidadConfigurada: input.criticidadConfigurada ?? null,
            observaciones: optionalTrim(input.observaciones) ?? null,
          },
          actor,
        ),
    );
  }
}

@Injectable()
export class ActualizarUnidadOrganizacionalUseCase {
  constructor(
    private readonly repository: UnidadOrganizacionalRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(
    id: number,
    input: {
      nombreOficial?: string;
      tipoUnidad?: string | null;
      criticidadConfigurada?: CriticidadUnidad | null;
      observaciones?: string | null;
      version: string;
    },
    actor: ActorOperacion,
  ) {
    return this.mutations.execute(
      actor,
      'ACTUALIZAR_UNIDAD_ORGANIZACIONAL',
      'UnidadOrganizacional',
      (r) => r.unidadId,
      () =>
        this.repository.update(
          id,
          {
            ...(input.nombreOficial === undefined
              ? {}
              : { nombreOficial: requiredTrim(input.nombreOficial, 'nombreOficial') }),
            ...(input.tipoUnidad === undefined
              ? {}
              : { tipoUnidad: optionalTrim(input.tipoUnidad)?.toUpperCase() ?? null }),
            ...(input.criticidadConfigurada === undefined
              ? {}
              : { criticidadConfigurada: input.criticidadConfigurada }),
            ...(input.observaciones === undefined
              ? {}
              : { observaciones: optionalTrim(input.observaciones) ?? null }),
            version: decodeVersion(input.version),
          },
          actor,
        ),
    );
  }
}

@Injectable()
export class CambiarUnidadPadreUseCase {
  constructor(
    private readonly repository: UnidadOrganizacionalRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(id: number, parentId: number | null, version: string, actor: ActorOperacion) {
    return this.mutations.execute(
      actor,
      'CAMBIAR_PADRE_UNIDAD',
      'UnidadOrganizacional',
      (r) => r.unidadId,
      () => this.repository.changeParent(id, parentId, decodeVersion(version), actor),
    );
  }
}

@Injectable()
export class ActivarUnidadOrganizacionalUseCase {
  constructor(
    private readonly repository: UnidadOrganizacionalRepository,
    private readonly clock: Clock,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(id: number, version: string, actor: ActorOperacion) {
    return this.mutations.execute(
      actor,
      'ACTIVAR_UNIDAD',
      'UnidadOrganizacional',
      (r) => r.unidadId,
      () => this.repository.setActive(id, true, decodeVersion(version), this.clock.now(), actor),
    );
  }
}

@Injectable()
export class InactivarUnidadOrganizacionalUseCase {
  constructor(
    private readonly repository: UnidadOrganizacionalRepository,
    private readonly clock: Clock,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(id: number, version: string, actor: ActorOperacion) {
    return this.mutations.execute(
      actor,
      'INACTIVAR_UNIDAD',
      'UnidadOrganizacional',
      (r) => r.unidadId,
      () => this.repository.setActive(id, false, decodeVersion(version), this.clock.now(), actor),
    );
  }
}

@Injectable()
export class RegistrarAliasUnidadUseCase {
  constructor(
    private readonly repository: UnidadOrganizacionalRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(id: number, alias: string, actor: ActorOperacion) {
    return this.mutations.execute(
      actor,
      'REGISTRAR_ALIAS_UNIDAD',
      'UnidadOrganizacional',
      () => id,
      () => this.repository.addAlias(id, requiredTrim(alias, 'alias'), actor),
    );
  }
}

@Injectable()
export class CrearUbicacionFisicaUseCase {
  constructor(
    private readonly repository: UbicacionFisicaRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(
    input: {
      ubicacionPadreId?: number;
      nombre: string;
      tipoUbicacion: TipoUbicacion;
      observaciones?: string;
    },
    actor: ActorOperacion,
  ) {
    return this.mutations.execute(
      actor,
      'CREAR_UBICACION_FISICA',
      'UbicacionFisica',
      (r) => r.ubicacionId,
      () =>
        this.repository.create(
          {
            ubicacionPadreId: input.ubicacionPadreId ?? null,
            nombre: requiredTrim(input.nombre, 'nombre'),
            tipoUbicacion: input.tipoUbicacion,
            observaciones: optionalTrim(input.observaciones) ?? null,
          },
          actor,
        ),
    );
  }
}

@Injectable()
export class ActualizarUbicacionFisicaUseCase {
  constructor(
    private readonly repository: UbicacionFisicaRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(
    id: number,
    input: {
      nombre?: string;
      tipoUbicacion?: TipoUbicacion;
      observaciones?: string | null;
      version: string;
    },
    actor: ActorOperacion,
  ) {
    return this.mutations.execute(
      actor,
      'ACTUALIZAR_UBICACION_FISICA',
      'UbicacionFisica',
      (r) => r.ubicacionId,
      () =>
        this.repository.update(
          id,
          {
            ...(input.nombre === undefined ? {} : { nombre: requiredTrim(input.nombre, 'nombre') }),
            ...(input.tipoUbicacion === undefined ? {} : { tipoUbicacion: input.tipoUbicacion }),
            ...(input.observaciones === undefined
              ? {}
              : { observaciones: optionalTrim(input.observaciones) ?? null }),
            version: decodeVersion(input.version),
          },
          actor,
        ),
    );
  }
}

@Injectable()
export class CambiarUbicacionPadreUseCase {
  constructor(
    private readonly repository: UbicacionFisicaRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(id: number, parentId: number | null, version: string, actor: ActorOperacion) {
    return this.mutations.execute(
      actor,
      'CAMBIAR_PADRE_UBICACION',
      'UbicacionFisica',
      (r) => r.ubicacionId,
      () => this.repository.changeParent(id, parentId, decodeVersion(version), actor),
    );
  }
}

@Injectable()
export class ActivarUbicacionFisicaUseCase {
  constructor(
    private readonly repository: UbicacionFisicaRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(id: number, version: string, actor: ActorOperacion) {
    return this.mutations.execute(
      actor,
      'ACTIVAR_UBICACION',
      'UbicacionFisica',
      (r) => r.ubicacionId,
      () => this.repository.setActive(id, true, decodeVersion(version), actor),
    );
  }
}

@Injectable()
export class InactivarUbicacionFisicaUseCase {
  constructor(
    private readonly repository: UbicacionFisicaRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(id: number, version: string, actor: ActorOperacion) {
    return this.mutations.execute(
      actor,
      'INACTIVAR_UBICACION',
      'UbicacionFisica',
      (r) => r.ubicacionId,
      () => this.repository.setActive(id, false, decodeVersion(version), actor),
    );
  }
}

@Injectable()
export class AsignarPersonaAUnidadUseCase {
  constructor(
    private readonly repository: AsignacionOrganizacionalRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(
    input: {
      personaId: number;
      unidadId: number;
      cargoReferencia?: string;
      vigenteDesde: string;
      vigenteHasta?: string;
      observaciones?: string;
    },
    actor: ActorOperacion,
  ) {
    const from = utcSecond(input.vigenteDesde);
    const to = input.vigenteHasta ? utcSecond(input.vigenteHasta) : null;
    assertInterval(from, to);
    return this.mutations.execute(
      actor,
      'ASIGNAR_PERSONA_UNIDAD',
      'AsignacionOrganizacionalPersona',
      (r) => r.asignacionId,
      () =>
        this.repository.assign(
          {
            personaId: input.personaId,
            unidadId: input.unidadId,
            cargoReferencia: optionalTrim(input.cargoReferencia) ?? null,
            vigenteDesde: from,
            vigenteHasta: to,
            observaciones: optionalTrim(input.observaciones) ?? null,
          },
          actor,
        ),
    );
  }
}

@Injectable()
export class ReasignarPersonaAUnidadUseCase {
  constructor(
    private readonly repository: AsignacionOrganizacionalRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(
    personaId: number,
    input: {
      unidadId: number;
      cargoReferencia?: string;
      instante: string;
      observaciones?: string;
    },
    actor: ActorOperacion,
  ) {
    return this.mutations.execute(
      actor,
      'REASIGNAR_PERSONA_UNIDAD',
      'AsignacionOrganizacionalPersona',
      (r) => r.asignacionId,
      () =>
        this.repository.reassign(
          personaId,
          {
            unidadId: input.unidadId,
            cargoReferencia: optionalTrim(input.cargoReferencia) ?? null,
            instante: utcSecond(input.instante),
            observaciones: optionalTrim(input.observaciones) ?? null,
          },
          actor,
        ),
    );
  }
}

@Injectable()
export class FinalizarAsignacionOrganizacionalUseCase {
  constructor(
    private readonly repository: AsignacionOrganizacionalRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(id: number, until: string, actor: ActorOperacion) {
    return this.mutations.execute(
      actor,
      'FINALIZAR_ASIGNACION_ORGANIZACIONAL',
      'AsignacionOrganizacionalPersona',
      (r) => r.asignacionId,
      () => this.repository.finish(id, utcSecond(until), actor),
    );
  }
}

@Injectable()
export class CrearFuncionInstitucionalUseCase {
  constructor(
    private readonly repository: FuncionInstitucionalRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(input: { codigo: string; nombre: string; descripcion?: string }, actor: ActorOperacion) {
    const codigo = requiredTrim(input.codigo, 'codigo').toUpperCase();
    if (!/^[A-Z0-9_]+$/.test(codigo)) {
      throw new OrganizacionError(
        'ORGANIZACION_RECURSO_NO_UTILIZABLE',
        'El código solo admite mayúsculas, números y guion bajo.',
        400,
      );
    }
    return this.mutations.execute(
      actor,
      'CREAR_FUNCION_INSTITUCIONAL',
      'FuncionInstitucional',
      (r) => r.funcionId,
      () =>
        this.repository.create(
          {
            codigo,
            nombre: requiredTrim(input.nombre, 'nombre'),
            descripcion: optionalTrim(input.descripcion) ?? null,
          },
          actor,
        ),
    );
  }
}

@Injectable()
export class ActualizarFuncionInstitucionalUseCase {
  constructor(
    private readonly repository: FuncionInstitucionalRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(
    id: number,
    input: { nombre?: string; descripcion?: string | null; version: string },
    actor: ActorOperacion,
  ) {
    return this.mutations.execute(
      actor,
      'ACTUALIZAR_FUNCION_INSTITUCIONAL',
      'FuncionInstitucional',
      (r) => r.funcionId,
      () =>
        this.repository.update(
          id,
          {
            ...(input.nombre === undefined ? {} : { nombre: requiredTrim(input.nombre, 'nombre') }),
            ...(input.descripcion === undefined
              ? {}
              : { descripcion: optionalTrim(input.descripcion) ?? null }),
            version: decodeVersion(input.version),
          },
          actor,
        ),
    );
  }
}

@Injectable()
export class ActivarFuncionInstitucionalUseCase {
  constructor(
    private readonly repository: FuncionInstitucionalRepository,
    private readonly clock: Clock,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(id: number, version: string, actor: ActorOperacion) {
    return this.mutations.execute(
      actor,
      'ACTIVAR_FUNCION_INSTITUCIONAL',
      'FuncionInstitucional',
      (r) => r.funcionId,
      () => this.repository.setActive(id, true, decodeVersion(version), this.clock.now(), actor),
    );
  }
}

@Injectable()
export class InactivarFuncionInstitucionalUseCase {
  constructor(
    private readonly repository: FuncionInstitucionalRepository,
    private readonly clock: Clock,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(id: number, version: string, actor: ActorOperacion) {
    return this.mutations.execute(
      actor,
      'INACTIVAR_FUNCION_INSTITUCIONAL',
      'FuncionInstitucional',
      (r) => r.funcionId,
      () => this.repository.setActive(id, false, decodeVersion(version), this.clock.now(), actor),
    );
  }
}

@Injectable()
export class AsignarFuncionInstitucionalUseCase {
  constructor(
    private readonly repository: AsignacionFuncionInstitucionalRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(
    input: {
      personaId: number;
      funcionId: number;
      modalidad: ModalidadFuncion;
      vigenteDesde: string;
      vigenteHasta?: string;
      observaciones?: string;
    },
    actor: ActorOperacion,
  ) {
    const from = utcSecond(input.vigenteDesde);
    const to = input.vigenteHasta ? utcSecond(input.vigenteHasta) : null;
    assertInterval(from, to);
    return this.mutations.execute(
      actor,
      'ASIGNAR_FUNCION_INSTITUCIONAL',
      'AsignacionFuncionInstitucional',
      (r) => r.asignacionId,
      () =>
        this.repository.assign(
          {
            personaId: input.personaId,
            funcionId: input.funcionId,
            modalidad: input.modalidad,
            vigenteDesde: from,
            vigenteHasta: to,
            observaciones: optionalTrim(input.observaciones) ?? null,
          },
          actor,
        ),
    );
  }
}

@Injectable()
export class FinalizarAsignacionFuncionInstitucionalUseCase {
  constructor(
    private readonly repository: AsignacionFuncionInstitucionalRepository,
    private readonly mutations: OrganizacionMutationExecutor = new OrganizacionMutationExecutor(),
  ) {}
  execute(id: number, until: string, actor: ActorOperacion) {
    return this.mutations.execute(
      actor,
      'FINALIZAR_FUNCION_INSTITUCIONAL',
      'AsignacionFuncionInstitucional',
      (r) => r.asignacionId,
      () => this.repository.finishAssignment(id, utcSecond(until), actor),
    );
  }
}

@Injectable()
export class OrganizacionQueryService {
  constructor(
    private readonly units: UnidadOrganizacionalRepository,
    private readonly locations: UbicacionFisicaRepository,
    private readonly assignments: AsignacionOrganizacionalRepository,
    private readonly functions: FuncionInstitucionalRepository,
    private readonly functionAssignments: AsignacionFuncionInstitucionalRepository,
    private readonly personasRepository: PersonaRepository,
  ) {}

  unidades(page: number, size: number, search?: string) {
    return this.units.list(page, size, optionalTrim(search) ?? undefined);
  }
  arbolUnidades() {
    return this.units.tree();
  }
  unidad(id: number) {
    return this.units.get(id);
  }
  aliases(id: number, search?: string) {
    return this.units.aliases(id, optionalTrim(search) ?? undefined);
  }
  ubicaciones(page: number, size: number, search?: string) {
    return this.locations.list(page, size, optionalTrim(search) ?? undefined);
  }
  arbolUbicaciones() {
    return this.locations.tree();
  }
  ubicacion(id: number) {
    return this.locations.get(id);
  }
  personas(page: number, size: number, search?: string) {
    return this.personasRepository.list(page, size, optionalTrim(search) ?? undefined);
  }
  persona(id: number) {
    return this.personasRepository.get(id);
  }
  historialOrganizacional(personaId: number) {
    return this.assignments.history(personaId);
  }
  personasUnidad(unidadId: number, instant: string, page: number, size: number) {
    return this.assignments.peopleByUnit(unidadId, utcSecond(instant), page, size);
  }
  funciones(page: number, size: number, search?: string) {
    return this.functions.list(page, size, optionalTrim(search) ?? undefined);
  }
  funcion(id: number) {
    return this.functions.get(id);
  }
  historialFunciones(personaId: number) {
    return this.functionAssignments.history(personaId);
  }
  personasFuncion(funcionId: number, instant: string, page: number, size: number) {
    return this.functionAssignments.peopleByFunction(funcionId, utcSecond(instant), page, size);
  }
}
