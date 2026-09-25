import { describe, expect, it, vi } from 'vitest';
import { PoliticaPrioridadService } from '../src/modules/prioridad/application/politica-prioridad.service';
import { PoliticaPrioridadRepository } from '../src/modules/prioridad/infrastructure/persistence/politica-prioridad.repository';
import { ClasificacionIncidenciaService } from '../src/modules/soporte/application/clasificacion-incidencia.service';
import { ClasificacionIncidenciaRepository } from '../src/modules/soporte/infrastructure/persistence/clasificacion-incidencia.repository';

const version = Buffer.alloc(8, 1);
const policy = (overrides: Record<string, unknown> = {}) => ({
  politicaId: 1,
  codigoVersion: 'V1',
  nombre: 'Politica',
  descripcion: null,
  observaciones: null,
  estado: 'BORRADOR',
  vigenteDesde: null,
  vigenteHasta: null,
  rowVersion: version,
  ...overrides,
});
const rule = (overrides: Record<string, unknown> = {}) => ({
  reglaId: 1,
  politicaId: 1,
  criticidad: 'NORMAL',
  impacto: 'BAJO',
  severidad: 'BAJA',
  prioridadResultante: 'BAJA',
  rowVersion: version,
  ...overrides,
});
const input = {
  criticidad: 'NORMAL' as const,
  impacto: 'BAJO' as const,
  severidad: 'BAJA' as const,
  prioridadResultante: 'BAJA' as const,
};
const db = { transaction: <T>(work: (runner: object) => Promise<T>) => work({}) };

function prioridad(overrides: Record<string, unknown> = {}) {
  const repository = {
    listar: vi.fn().mockResolvedValue([]),
    obtener: vi.fn().mockResolvedValue([policy()]),
    reglas: vi.fn().mockResolvedValue([]),
    activa: vi.fn().mockResolvedValue([]),
    reglaActiva: vi.fn().mockResolvedValue([]),
    crear: vi.fn().mockResolvedValue([{ politicaId: 1, rowVersion: version }]),
    bloquearConjunto: vi.fn().mockResolvedValue([]),
    bloquearPolitica: vi.fn().mockResolvedValue([policy()]),
    actualizar: vi.fn().mockResolvedValue([{ rowVersion: version }]),
    bloquearReglas: vi.fn().mockResolvedValue([]),
    insertarRegla: vi.fn().mockResolvedValue([{ reglaId: 1, rowVersion: version }]),
    bloquearRegla: vi.fn().mockResolvedValue([rule()]),
    actualizarRegla: vi.fn().mockResolvedValue([{ rowVersion: version }]),
    ahoraUtc: vi.fn().mockResolvedValue([{ ahora: new Date('2026-01-01T00:00:00Z') }]),
    activaBloqueada: vi.fn().mockResolvedValue([]),
    cerrarActiva: vi.fn().mockResolvedValue([]),
    activar: vi.fn().mockResolvedValue([{ rowVersion: version }]),
    ...overrides,
  };
  return {
    repository,
    service: new PoliticaPrioridadService(
      db as never,
      repository as unknown as PoliticaPrioridadRepository,
    ),
  };
}
function clasificaciones(overrides: Record<string, unknown> = {}) {
  const repository = {
    listar: vi.fn().mockResolvedValue([]),
    obtener: vi.fn().mockResolvedValue([]),
    crear: vi.fn().mockResolvedValue([{ clasificacionIncidenciaId: 1, rowVersion: version }]),
    actualizar: vi.fn().mockResolvedValue([{ rowVersion: version }]),
    ...overrides,
  };
  return {
    repository,
    service: new ClasificacionIncidenciaService(
      db as never,
      repository as unknown as ClasificacionIncidenciaRepository,
    ),
  };
}

describe('Clasificaciones y Politicas de Prioridad', () => {
  it('crea Clasificacion ACTIVA y actualiza con ROWVERSION', async () => {
    const { repository, service } = clasificaciones();
    await expect(service.crear({ codigo: 'HW', nombre: 'Hardware' })).resolves.toEqual({
      clasificacionIncidenciaId: 1,
      version: 'AQEBAQEBAQE',
    });
    await expect(
      service.actualizar(1, {
        codigo: 'HW',
        nombre: 'Hardware',
        estado: 'INACTIVO',
        version: 'AQEBAQEBAQE',
      }),
    ).resolves.toEqual({ clasificacionIncidenciaId: 1, version: 'AQEBAQEBAQE' });
    expect(repository.actualizar).toHaveBeenCalledOnce();
  });
  it('rechaza version obsoleta de Clasificacion y permite reactivacion', async () => {
    const stale = clasificaciones({ actualizar: vi.fn().mockResolvedValue([]) });
    await expect(
      stale.service.actualizar(1, {
        codigo: 'HW',
        nombre: 'Hardware',
        estado: 'ACTIVO',
        version: 'AQEBAQEBAQE',
      }),
    ).rejects.toMatchObject({ code: 'SOPORTE_CLASIFICACION_VERSION_CONFLICTO', status: 409 });
  });
  it('crea y edita una Politica BORRADOR', async () => {
    const { repository, service } = prioridad();
    await expect(service.crear({ codigoVersion: 'V1', nombre: 'Inicial' })).resolves.toEqual({
      politicaId: 1,
      version: 'AQEBAQEBAQE',
    });
    await expect(
      service.actualizar(1, { codigoVersion: 'V1', nombre: 'Editada', version: 'AQEBAQEBAQE' }),
    ).resolves.toEqual({ politicaId: 1, version: 'AQEBAQEBAQE' });
    expect(repository.actualizar).toHaveBeenCalledOnce();
  });
  it('prioriza version obsoleta y bloquea Politicas no BORRADOR', async () => {
    const stale = prioridad({
      bloquearPolitica: vi
        .fn()
        .mockResolvedValue([policy({ rowVersion: Buffer.alloc(8, 2), estado: 'ACTIVA' })]),
    });
    await expect(
      stale.service.actualizar(1, { codigoVersion: 'V1', nombre: 'X', version: 'AQEBAQEBAQE' }),
    ).rejects.toMatchObject({ code: 'PRIORIDAD_POLITICA_VERSION_CONFLICTO', status: 409 });
    const immutable = prioridad({
      bloquearPolitica: vi.fn().mockResolvedValue([policy({ estado: 'ACTIVA' })]),
    });
    await expect(
      immutable.service.actualizar(1, { codigoVersion: 'V1', nombre: 'X', version: 'AQEBAQEBAQE' }),
    ).rejects.toMatchObject({ code: 'PRIORIDAD_POLITICA_INMUTABLE', status: 422 });
  });
  it('crea y actualiza Reglas solo en BORRADOR', async () => {
    const { repository, service } = prioridad();
    await expect(service.crearRegla(1, input)).resolves.toEqual({
      reglaId: 1,
      version: 'AQEBAQEBAQE',
    });
    await expect(
      service.actualizarRegla(1, 1, {
        ...input,
        prioridadResultante: 'ALTA',
        version: 'AQEBAQEBAQE',
      }),
    ).resolves.toEqual({ reglaId: 1, version: 'AQEBAQEBAQE' });
    expect(repository.actualizarRegla).toHaveBeenCalledOnce();
  });
  it('rechaza regla duplicada, version obsoleta y Politica inmutable', async () => {
    const duplicate = prioridad({ insertarRegla: vi.fn().mockRejectedValue({ number: 2627 }) });
    await expect(duplicate.service.crearRegla(1, input)).rejects.toMatchObject({
      code: 'PRIORIDAD_REGLA_DIMENSION_DUPLICADA',
      status: 409,
    });
    const stale = prioridad({
      bloquearRegla: vi.fn().mockResolvedValue([rule({ rowVersion: Buffer.alloc(8, 2) })]),
    });
    await expect(
      stale.service.actualizarRegla(1, 1, { ...input, version: 'AQEBAQEBAQE' }),
    ).rejects.toMatchObject({ code: 'PRIORIDAD_REGLA_VERSION_CONFLICTO' });
    const immutable = prioridad({
      bloquearPolitica: vi.fn().mockResolvedValue([policy({ estado: 'INACTIVA' })]),
    });
    await expect(immutable.service.crearRegla(1, input)).rejects.toMatchObject({
      code: 'PRIORIDAD_POLITICA_INMUTABLE',
    });
  });
  it('rechaza activar una Politica incompleta', async () => {
    const { service } = prioridad({
      bloquearReglas: vi.fn().mockResolvedValue(Array.from({ length: 26 }, () => rule())),
    });
    await expect(service.activar(1, 'AQEBAQEBAQE')).rejects.toMatchObject({
      code: 'PRIORIDAD_POLITICA_INCOMPLETA',
      status: 422,
    });
  });
  it('activa 27 Reglas y cierra la Politica activa con el mismo instante', async () => {
    const previous = policy({
      politicaId: 2,
      estado: 'ACTIVA',
      vigenteDesde: new Date('2025-01-01T00:00:00Z'),
    });
    const { repository, service } = prioridad({
      bloquearReglas: vi.fn().mockResolvedValue(Array.from({ length: 27 }, () => rule())),
      activaBloqueada: vi.fn().mockResolvedValue([previous]),
    });
    await expect(service.activar(1, 'AQEBAQEBAQE')).resolves.toMatchObject({
      politicaId: 1,
      vigenteDesde: '2026-01-01T00:00:00.000Z',
    });
    expect(repository.cerrarActiva).toHaveBeenCalledWith({}, 2, new Date('2026-01-01T00:00:00Z'));
  });
  it('rechaza activar con version obsoleta o dentro del mismo segundo', async () => {
    const stale = prioridad({
      bloquearPolitica: vi.fn().mockResolvedValue([policy({ rowVersion: Buffer.alloc(8, 2) })]),
    });
    await expect(stale.service.activar(1, 'AQEBAQEBAQE')).rejects.toMatchObject({
      code: 'PRIORIDAD_POLITICA_VERSION_CONFLICTO',
    });
    const sameSecond = prioridad({
      bloquearReglas: vi.fn().mockResolvedValue(Array.from({ length: 27 }, () => rule())),
      activaBloqueada: vi.fn().mockResolvedValue([
        policy({
          politicaId: 2,
          estado: 'ACTIVA',
          vigenteDesde: new Date('2026-01-01T00:00:00Z'),
        }),
      ]),
    });
    await expect(sameSecond.service.activar(1, 'AQEBAQEBAQE')).rejects.toMatchObject({
      code: 'PRIORIDAD_POLITICA_ACTIVACION_INTERVALO_INVALIDO',
      status: 409,
    });
  });
});
