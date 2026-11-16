import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import {
  ActivarUnidadOrganizacionalUseCase,
  AsignarFuncionInstitucionalUseCase,
  AsignarPersonaAUnidadUseCase,
  CambiarUnidadPadreUseCase,
  CrearFuncionInstitucionalUseCase,
  FinalizarAsignacionOrganizacionalUseCase,
  InactivarUnidadOrganizacionalUseCase,
  ReasignarPersonaAUnidadUseCase,
  RegistrarAliasUnidadUseCase,
} from '../src/modules/organizacion/application/organizacion.use-cases';
import { FakeClock } from '../src/modules/organizacion/domain/clock';
import { OrganizacionError } from '../src/modules/organizacion/domain/organizacion.errors';
import type { ActorOperacion } from '../src/modules/organizacion/domain/organizacion.models';
import { encodeVersion, utcSecond } from '../src/modules/organizacion/domain/organizacion.values';
import type {
  AsignacionFuncionInstitucionalRepository,
  AsignacionOrganizacionalRepository,
  FuncionInstitucionalRepository,
  UnidadOrganizacionalRepository,
} from '../src/modules/organizacion/domain/repositories/organizacion.repositories';
import {
  AsignacionesOrganizacionController,
  FuncionesInstitucionalesController,
  PersonasOrganizacionController,
  UbicacionesFisicasController,
  UnidadesOrganizacionalesController,
} from '../src/modules/organizacion/presentation/organizacion.controllers';
import { CsrfGuard } from '../src/modules/seguridad/presentation/csrf.guard';
import { REQUIRED_PERMISSION } from '../src/modules/seguridad/presentation/require-permission.decorator';

const actor: ActorOperacion = { cuentaId: 7, operationId: randomUUID() };
const version = encodeVersion(Buffer.from('0000000000000001', 'hex'));

function unitRepository(): UnidadOrganizacionalRepository {
  return {
    changeParent: vi.fn(),
    setActive: vi.fn(),
    addAlias: vi.fn(),
  } as unknown as UnidadOrganizacionalRepository;
}

function assignmentRepository(): AsignacionOrganizacionalRepository {
  return {
    assign: vi.fn(),
    reassign: vi.fn(),
    finish: vi.fn(),
  } as unknown as AsignacionOrganizacionalRepository;
}

function functionRepository(): FuncionInstitucionalRepository {
  return {
    create: vi.fn(),
  } as unknown as FuncionInstitucionalRepository;
}

function functionAssignmentRepository(): AsignacionFuncionInstitucionalRepository {
  return { assign: vi.fn() } as unknown as AsignacionFuncionInstitucionalRepository;
}

describe('Organización application/domain', () => {
  it('rechaza timestamps sin timezone y normaliza timestamps válidos a UTC/segundos', () => {
    expect(() => utcSecond('2026-09-20T10:00:00')).toThrow(OrganizacionError);
    expect(utcSecond('2026-09-20T10:00:00.999-05:00').toISOString()).toBe(
      '2026-09-20T15:00:00.000Z',
    );
  });

  it('propaga ciclo directo o indirecto con código estable', async () => {
    const repository = unitRepository();
    vi.mocked(repository.changeParent).mockRejectedValue(
      new OrganizacionError('ORGANIZACION_JERARQUIA_CICLO', 'El cambio produciría un ciclo.', 409),
    );
    const useCase = new CambiarUnidadPadreUseCase(repository);
    await expect(useCase.execute(1, 2, version, actor)).rejects.toMatchObject({
      code: 'ORGANIZACION_JERARQUIA_CICLO',
    });
  });

  it('envía el cambio válido de padre con ROWVERSION decodificada', async () => {
    const repository = unitRepository();
    vi.mocked(repository.changeParent).mockResolvedValue({} as never);
    await new CambiarUnidadPadreUseCase(repository).execute(1, 3, version, actor);
    expect(repository.changeParent).toHaveBeenCalledWith(
      1,
      3,
      Buffer.from('0000000000000001', 'hex'),
      actor,
    );
  });

  it('preserva el conflicto por stale rowversion', async () => {
    const repository = unitRepository();
    vi.mocked(repository.setActive).mockRejectedValue(
      new OrganizacionError('ORGANIZACION_VERSION_CONFLICTO', 'El registro fue modificado.', 409),
    );
    await expect(
      new ActivarUnidadOrganizacionalUseCase(
        repository,
        new FakeClock(new Date('2026-01-01T00:00:00Z')),
      ).execute(1, version, actor),
    ).rejects.toMatchObject({ code: 'ORGANIZACION_VERSION_CONFLICTO' });
  });

  it('usa FakeClock para evaluar una inactivación bloqueada', async () => {
    const repository = unitRepository();
    const now = new Date('2026-04-10T12:00:00Z');
    vi.mocked(repository.setActive).mockRejectedValue(
      new OrganizacionError('ORGANIZACION_INACTIVACION_BLOQUEADA', 'Existen dependencias.', 409),
    );
    const useCase = new InactivarUnidadOrganizacionalUseCase(repository, new FakeClock(now));
    await expect(useCase.execute(1, version, actor)).rejects.toMatchObject({
      code: 'ORGANIZACION_INACTIVACION_BLOQUEADA',
    });
    expect(repository.setActive).toHaveBeenCalledWith(1, false, expect.any(Buffer), now, actor);
  });

  it('normaliza alias y preserva conflicto de duplicidad', async () => {
    const repository = unitRepository();
    vi.mocked(repository.addAlias).mockRejectedValue(
      new OrganizacionError('ORGANIZACION_ALIAS_DUPLICADO', 'Alias duplicado.', 409),
    );
    await expect(
      new RegistrarAliasUnidadUseCase(repository).execute(1, '  U.E.I.  ', actor),
    ).rejects.toMatchObject({ code: 'ORGANIZACION_ALIAS_DUPLICADO' });
    expect(repository.addAlias).toHaveBeenCalledWith(1, 'U.E.I.', actor);
  });

  it('permite intervalos adyacentes y fechas futuras al asignar', async () => {
    const repository = assignmentRepository();
    vi.mocked(repository.assign).mockResolvedValue({} as never);
    await new AsignarPersonaAUnidadUseCase(repository).execute(
      {
        personaId: 1,
        unidadId: 2,
        vigenteDesde: '2030-01-01T00:00:00Z',
        vigenteHasta: '2030-02-01T00:00:00Z',
      },
      actor,
    );
    expect(repository.assign).toHaveBeenCalledWith(
      expect.objectContaining({
        vigenteDesde: new Date('2030-01-01T00:00:00Z'),
        vigenteHasta: new Date('2030-02-01T00:00:00Z'),
      }),
      actor,
    );
  });

  it('preserva conflicto de solapamiento organizacional', async () => {
    const repository = assignmentRepository();
    vi.mocked(repository.assign).mockRejectedValue(
      new OrganizacionError('ORGANIZACION_ASIGNACION_SOLAPADA', 'Solapamiento.', 409),
    );
    await expect(
      new AsignarPersonaAUnidadUseCase(repository).execute(
        { personaId: 1, unidadId: 2, vigenteDesde: '2026-01-01T00:00:00Z' },
        actor,
      ),
    ).rejects.toMatchObject({ code: 'ORGANIZACION_ASIGNACION_SOLAPADA' });
  });

  it('reasigna mediante una sola operación atómica de repositorio', async () => {
    const repository = assignmentRepository();
    vi.mocked(repository.reassign).mockResolvedValue({} as never);
    await new ReasignarPersonaAUnidadUseCase(repository).execute(
      1,
      { unidadId: 3, instante: '2026-05-01T00:00:00Z' },
      actor,
    );
    expect(repository.reassign).toHaveBeenCalledOnce();
    expect(repository.assign).not.toHaveBeenCalled();
    expect(repository.finish).not.toHaveBeenCalled();
  });

  it('rechaza finalización repetida con código estable', async () => {
    const repository = assignmentRepository();
    vi.mocked(repository.finish).mockRejectedValue(
      new OrganizacionError('ORGANIZACION_ASIGNACION_NO_ABIERTA', 'Asignación cerrada.', 409),
    );
    await expect(
      new FinalizarAsignacionOrganizacionalUseCase(repository).execute(
        4,
        '2026-06-01T00:00:00Z',
        actor,
      ),
    ).rejects.toMatchObject({ code: 'ORGANIZACION_ASIGNACION_NO_ABIERTA' });
  });

  it('admite funciones distintas simultáneas y preserva conflicto para la misma función', async () => {
    const repository = functionAssignmentRepository();
    vi.mocked(repository.assign)
      .mockResolvedValueOnce({} as never)
      .mockResolvedValueOnce({} as never)
      .mockRejectedValueOnce(
        new OrganizacionError('ORGANIZACION_ASIGNACION_SOLAPADA', 'Solapamiento.', 409),
      );
    const useCase = new AsignarFuncionInstitucionalUseCase(repository);
    const base = {
      personaId: 1,
      modalidad: 'TITULAR' as const,
      vigenteDesde: '2026-01-01T00:00:00Z',
    };
    await useCase.execute({ ...base, funcionId: 10 }, actor);
    await useCase.execute({ ...base, funcionId: 11 }, actor);
    await expect(useCase.execute({ ...base, funcionId: 10 }, actor)).rejects.toMatchObject({
      code: 'ORGANIZACION_ASIGNACION_SOLAPADA',
    });
  });

  it('normaliza FunciónInstitucional sin crear ni consultar RolSistema', async () => {
    const repository = functionRepository();
    vi.mocked(repository.create).mockResolvedValue({} as never);
    await new CrearFuncionInstitucionalUseCase(repository).execute(
      { codigo: ' jefe_uei ', nombre: ' Jefatura UEI ' },
      actor,
    );
    expect(repository.create).toHaveBeenCalledWith(
      { codigo: 'JEFE_UEI', nombre: 'Jefatura UEI', descripcion: null },
      actor,
    );
  });

  it('mapea permisos por operación sin bypass de rol', () => {
    expect(
      Reflect.getMetadata(REQUIRED_PERMISSION, UnidadesOrganizacionalesController.prototype.list),
    ).toBe('organizacion.consultar');
    expect(
      Reflect.getMetadata(REQUIRED_PERMISSION, UnidadesOrganizacionalesController.prototype.create),
    ).toBe('organizacion.estructura.administrar');
    expect(
      Reflect.getMetadata(
        REQUIRED_PERMISSION,
        AsignacionesOrganizacionController.prototype.assignPerson,
      ),
    ).toBe('organizacion.personas.asignar');
    expect(
      Reflect.getMetadata(
        REQUIRED_PERMISSION,
        AsignacionesOrganizacionController.prototype.assignInstitutionalFunction,
      ),
    ).toBe('organizacion.funciones.asignar');
    expect(
      Reflect.getMetadata(REQUIRED_PERMISSION, FuncionesInstitucionalesController.prototype.create),
    ).toBe('organizacion.estructura.administrar');
  });
  it('protege los 29 handlers con permiso y CSRF en toda mutación', () => {
    const entries: ReadonlyArray<readonly [object, string, string, boolean]> = [
      ...['list', 'tree', 'detail', 'aliases', 'people'].map(
        (method) =>
          [
            UnidadesOrganizacionalesController.prototype,
            method,
            'organizacion.consultar',
            false,
          ] as const,
      ),
      ...[
        'create',
        'update',
        'changeUnitParent',
        'activateUnit',
        'deactivateUnit',
        'addUnitAlias',
      ].map(
        (method) =>
          [
            UnidadesOrganizacionalesController.prototype,
            method,
            'organizacion.estructura.administrar',
            true,
          ] as const,
      ),
      ...['list', 'tree', 'detail'].map(
        (method) =>
          [
            UbicacionesFisicasController.prototype,
            method,
            'organizacion.consultar',
            false,
          ] as const,
      ),
      ...['create', 'update', 'changeLocationParent', 'activateLocation', 'deactivateLocation'].map(
        (method) =>
          [
            UbicacionesFisicasController.prototype,
            method,
            'organizacion.estructura.administrar',
            true,
          ] as const,
      ),
      ...['list', 'person', 'organizationHistory', 'functionHistory'].map(
        (method) =>
          [
            PersonasOrganizacionController.prototype,
            method,
            'organizacion.consultar',
            false,
          ] as const,
      ),
      [
        PersonasOrganizacionController.prototype,
        'createPerson',
        'organizacion.personas.asignar',
        true,
      ],
      [
        PersonasOrganizacionController.prototype,
        'updatePerson',
        'organizacion.personas.asignar',
        true,
      ],
      [
        PersonasOrganizacionController.prototype,
        'reassignPerson',
        'organizacion.personas.asignar',
        true,
      ],
      [
        AsignacionesOrganizacionController.prototype,
        'assignPerson',
        'organizacion.personas.asignar',
        true,
      ],
      [
        AsignacionesOrganizacionController.prototype,
        'finishPersonAssignment',
        'organizacion.personas.asignar',
        true,
      ],
      [
        AsignacionesOrganizacionController.prototype,
        'assignInstitutionalFunction',
        'organizacion.funciones.asignar',
        true,
      ],
      [
        AsignacionesOrganizacionController.prototype,
        'finishInstitutionalFunction',
        'organizacion.funciones.asignar',
        true,
      ],
      ...['list', 'detail', 'people'].map(
        (method) =>
          [
            FuncionesInstitucionalesController.prototype,
            method,
            'organizacion.consultar',
            false,
          ] as const,
      ),
      ...['create', 'update', 'activateFunction', 'deactivateFunction'].map(
        (method) =>
          [
            FuncionesInstitucionalesController.prototype,
            method,
            'organizacion.estructura.administrar',
            true,
          ] as const,
      ),
    ];

    expect(entries).toHaveLength(37);
    expect(entries.filter(([, , , csrf]) => !csrf)).toHaveLength(15);
    expect(entries.filter(([, , , csrf]) => csrf)).toHaveLength(22);
    for (const [prototype, method, permission, csrf] of entries) {
      const handler = (prototype as Record<string, object>)[method]!;
      expect(Reflect.getMetadata(REQUIRED_PERMISSION, handler)).toBe(permission);
      const guards = (Reflect.getMetadata('__guards__', handler) ?? []) as unknown[];
      expect(guards.includes(CsrfGuard)).toBe(csrf);
    }
  });
});
