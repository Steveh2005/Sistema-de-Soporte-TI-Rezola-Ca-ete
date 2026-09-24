import { describe, expect, it, vi } from 'vitest';
import { AsignacionMovimientoService } from '../src/modules/inventario/application/asignacion-movimiento.service';
import { AsignacionMovimientoRepository } from '../src/modules/inventario/infrastructure/persistence/asignacion-movimiento.repository';

const version = Buffer.alloc(8, 1);
const now = () => new Date(Date.now() - 60_000).toISOString();
const assignment = (overrides: Record<string, unknown> = {}) => ({
  asignacionId: 10,
  modalidad: 'UNIDAD_ORGANIZACIONAL',
  unidadOrganizacionalId: 20,
  personaId: null,
  vigenteDesde: new Date(Date.now() - 120_000),
  vigenteHasta: null,
  observaciones: null,
  rowVersion: version,
  ...overrides,
});
const movement = (overrides: Record<string, unknown> = {}) => ({
  movimientoId: 10,
  secuencia: 1,
  unidadDestinoId: 20,
  ubicacionDestinoId: 30,
  fechaEfectiva: new Date(Date.now() - 120_000),
  ...overrides,
});

function createService(overrides: Record<string, unknown> = {}) {
  const repository = {
    asignaciones: vi.fn().mockResolvedValue([]),
    movimientos: vi.fn().mockResolvedValue([]),
    bien: vi.fn().mockResolvedValue([{ existe: 1 }]),
    cadenaAsignacion: vi.fn().mockResolvedValue([]),
    pertenecePersonaUnidad: vi.fn().mockResolvedValue([{ existe: 1 }]),
    bloquearPersona: vi.fn().mockResolvedValue([{ personaId: 2 }]),
    unidadActiva: vi.fn().mockResolvedValue([{ estado: 'ACTIVA' }]),
    ubicacionActiva: vi.fn().mockResolvedValue([{ estado: 'ACTIVA' }]),
    insertarAsignacion: vi.fn().mockResolvedValue([{ asignacionId: 10, rowVersion: version }]),
    cerrarAsignacion: vi.fn().mockResolvedValue([{ rowVersion: version }]),
    cadenaMovimiento: vi.fn().mockResolvedValue([]),
    insertarMovimiento: vi.fn().mockResolvedValue([{ movimientoId: 10 }]),
    ...overrides,
  };
  const database = { transaction: <T>(work: (runner: object) => Promise<T>) => work({}) };
  return {
    repository,
    service: new AsignacionMovimientoService(
      database as never,
      repository as unknown as AsignacionMovimientoRepository,
    ),
  };
}

describe('Asignaciones y Movimientos simples de Inventario', () => {
  it('abre una primera asignación y codifica ROWVERSION', async () => {
    const { repository, service } = createService();
    const result = await service.abrir(1, {
      modalidad: 'UNIDAD_ORGANIZACIONAL',
      unidadOrganizacionalId: 20,
      fecha: now(),
    });
    expect(result).toEqual({ asignacionId: 10, version: 'AQEBAQEBAQE' });
    expect(repository.cadenaAsignacion).toHaveBeenCalledWith({}, 1);
    expect(repository.insertarAsignacion).toHaveBeenCalledOnce();
  });

  it('rechaza una segunda asignación abierta y una inserción intermedia', async () => {
    const { service: open } = createService({
      cadenaAsignacion: vi.fn().mockResolvedValue([assignment()]),
    });
    await expect(
      open.abrir(1, {
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: 20,
        fecha: now(),
      }),
    ).rejects.toMatchObject({ code: 'INVENTARIO_ASIGNACION_ABIERTA' });
    const { service: middle } = createService({
      cadenaAsignacion: vi
        .fn()
        .mockResolvedValue([assignment({ vigenteHasta: new Date(Date.now() - 30_000) })]),
    });
    await expect(
      middle.abrir(1, {
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: 20,
        fecha: new Date(Date.now() - 60_000).toISOString(),
      }),
    ).rejects.toMatchObject({ code: 'INVENTARIO_VIGENCIA_INVALIDA' });
  });

  it('valida la modalidad INDIVIDUAL y la pertenencia temporal Persona-Unidad', async () => {
    const { service: missing } = createService();
    await expect(
      missing.abrir(1, { modalidad: 'INDIVIDUAL', unidadOrganizacionalId: 20, fecha: now() }),
    ).rejects.toMatchObject({ code: 'INVENTARIO_RESPONSABILIDAD_INVALIDA' });
    const { service: outside } = createService({
      pertenecePersonaUnidad: vi.fn().mockResolvedValue([]),
    });
    await expect(
      outside.abrir(1, {
        modalidad: 'INDIVIDUAL',
        unidadOrganizacionalId: 20,
        personaId: 2,
        fecha: now(),
      }),
    ).rejects.toMatchObject({ code: 'INVENTARIO_PERSONA_FUERA_UNIDAD' });
  });

  it('cierra por ROWVERSION y reasigna solo con una responsabilidad distinta', async () => {
    const { service } = createService({
      cadenaAsignacion: vi.fn().mockResolvedValue([assignment()]),
    });
    await expect(
      service.cerrar(1, 10, { fechaCierre: now(), version: 'AQEBAQEBAQE' }),
    ).resolves.toMatchObject({ asignacionId: 10 });
    const { service: same } = createService({
      cadenaAsignacion: vi.fn().mockResolvedValue([assignment()]),
    });
    await expect(
      same.reasignar(1, 10, {
        modalidad: 'UNIDAD_ORGANIZACIONAL',
        unidadOrganizacionalId: 20,
        fecha: now(),
        version: 'AQEBAQEBAQE',
      }),
    ).rejects.toMatchObject({ code: 'INVENTARIO_RESPONSABILIDAD_SIN_CAMBIO' });
  });

  it('regulariza una única vez y deriva el cambio de ambiente desde la cadena', async () => {
    const { repository, service } = createService();
    await service.regularizar(1, {
      unidadDestinoId: 20,
      ubicacionDestinoId: 30,
      fechaEfectiva: '2026-09-22T10:15:30-05:00',
    });
    expect(repository.insertarMovimiento).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        secuencia: 1,
        tipo: 'REGULARIZACION_INICIAL',
        unidadOrigenId: null,
        ubicacionOrigenId: null,
        fecha: new Date('2026-09-22T15:15:30.000Z'),
      }),
    );
    const { repository: changeRepository, service: change } = createService({
      cadenaMovimiento: vi.fn().mockResolvedValue([movement()]),
    });
    await change.cambiarAmbiente(1, { ubicacionDestinoId: 31, fechaEfectiva: now() });
    expect(changeRepository.insertarMovimiento).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        secuencia: 2,
        tipo: 'CAMBIO_AMBIENTE',
        unidadOrigenId: 20,
        unidadDestinoId: 20,
        ubicacionOrigenId: 30,
        ubicacionDestinoId: 31,
      }),
    );
  });

  it('rechaza movimiento sin historia, misma ubicación, fecha anterior y fecha futura', async () => {
    const { service: noHistory } = createService();
    await expect(
      noHistory.cambiarAmbiente(1, { ubicacionDestinoId: 31, fechaEfectiva: now() }),
    ).rejects.toMatchObject({ code: 'INVENTARIO_HISTORIA_FISICA_NO_INICIALIZADA' });
    const { service: sameLocation } = createService({
      cadenaMovimiento: vi.fn().mockResolvedValue([movement()]),
    });
    await expect(
      sameLocation.cambiarAmbiente(1, { ubicacionDestinoId: 30, fechaEfectiva: now() }),
    ).rejects.toMatchObject({ code: 'INVENTARIO_UBICACION_SIN_CAMBIO' });
    const { service: oldDate } = createService({
      cadenaMovimiento: vi
        .fn()
        .mockResolvedValue([movement({ fechaEfectiva: new Date(Date.now() - 30_000) })]),
    });
    await expect(
      oldDate.cambiarAmbiente(1, {
        ubicacionDestinoId: 31,
        fechaEfectiva: new Date(Date.now() - 60_000).toISOString(),
      }),
    ).rejects.toMatchObject({ code: 'INVENTARIO_FECHA_EFECTIVA_INVALIDA' });
    const { service: future } = createService();
    await expect(
      future.regularizar(1, {
        unidadDestinoId: 20,
        ubicacionDestinoId: 30,
        fechaEfectiva: new Date(Date.now() + 60_000).toISOString(),
      }),
    ).rejects.toMatchObject({ code: 'INVENTARIO_VIGENCIA_INVALIDA' });
  });
});
