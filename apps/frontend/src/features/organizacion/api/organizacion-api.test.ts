import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setCsrfToken } from '../../../shared/api/http-client';
import { organizacionApi } from './organizacion-api';

const response = () =>
  Promise.resolve(
    new Response(JSON.stringify({}), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );

describe('comandos API de Organización', () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch');
  beforeEach(() => {
    fetchMock.mockReset().mockImplementation(response);
    setCsrfToken('csrf-test');
  });

  it.each([
    [
      'crear Unidad',
      () => organizacionApi.crearUnidad({ nombreOficial: 'Unidad temporal' }),
      'POST',
      '/api/v1/unidades-organizacionales',
    ],
    [
      'editar Unidad',
      () => organizacionApi.editarUnidad(1, { version: 'v1', nombreOficial: 'Unidad' }),
      'PATCH',
      '/api/v1/unidades-organizacionales/1',
    ],
    [
      'cambiar padre Unidad',
      () => organizacionApi.cambiarPadreUnidad(1, 'v1', 2),
      'POST',
      '/api/v1/unidades-organizacionales/1/cambio-padre',
    ],
    [
      'inactivar Unidad',
      () => organizacionApi.estadoUnidad(1, 'v1', false),
      'POST',
      '/api/v1/unidades-organizacionales/1/inactivacion',
    ],
    [
      'registrar alias',
      () => organizacionApi.crearAlias(1, 'Alias'),
      'POST',
      '/api/v1/unidades-organizacionales/1/aliases',
    ],
    [
      'crear Ubicación',
      () => organizacionApi.crearUbicacion({ nombre: 'Sede', tipoUbicacion: 'SEDE' }),
      'POST',
      '/api/v1/ubicaciones-fisicas',
    ],
    [
      'editar Ubicación',
      () => organizacionApi.editarUbicacion(1, { version: 'v1', nombre: 'Sede' }),
      'PATCH',
      '/api/v1/ubicaciones-fisicas/1',
    ],
    [
      'cambiar padre Ubicación',
      () => organizacionApi.cambiarPadreUbicacion(1, 'v1', null),
      'POST',
      '/api/v1/ubicaciones-fisicas/1/cambio-padre',
    ],
    [
      'crear Función',
      () => organizacionApi.crearFuncion({ codigo: 'TEST', nombre: 'Función' }),
      'POST',
      '/api/v1/funciones-institucionales',
    ],
    [
      'editar Función',
      () => organizacionApi.editarFuncion(1, { version: 'v1', nombre: 'Función' }),
      'PATCH',
      '/api/v1/funciones-institucionales/1',
    ],
    [
      'activar Función',
      () => organizacionApi.estadoFuncion(1, 'v1', true),
      'POST',
      '/api/v1/funciones-institucionales/1/activacion',
    ],
    [
      'crear Persona',
      () => organizacionApi.crearPersona({ nombres: 'E2E', apellidos: 'Pruebas' }),
      'POST',
      '/api/v1/personas',
    ],
    [
      'editar Persona',
      () => organizacionApi.editarPersona(1, { version: 'v1', estado: 'INACTIVO' }),
      'PATCH',
      '/api/v1/personas/1',
    ],
    [
      'asignar Persona',
      () =>
        organizacionApi.asignarPersona({
          personaId: 1,
          unidadId: 2,
          vigenteDesde: '2026-09-20T10:00:00-05:00',
        }),
      'POST',
      '/api/v1/asignaciones-organizacionales',
    ],
    [
      'reasignar Persona atómicamente',
      () =>
        organizacionApi.reasignarPersona(1, { unidadId: 2, instante: '2026-09-20T10:00:00-05:00' }),
      'POST',
      '/api/v1/personas/1/reasignacion-organizacional',
    ],
    [
      'finalizar asignación',
      () => organizacionApi.finalizarAsignacion(1, '2026-09-20T11:00:00-05:00'),
      'POST',
      '/api/v1/asignaciones-organizacionales/1/finalizacion',
    ],
    [
      'asignar función',
      () =>
        organizacionApi.asignarFuncion({
          personaId: 1,
          funcionId: 2,
          modalidad: 'TITULAR',
          vigenteDesde: '2026-09-20T10:00:00-05:00',
        }),
      'POST',
      '/api/v1/asignaciones-funciones-institucionales',
    ],
    [
      'finalizar función',
      () => organizacionApi.finalizarFuncion(1, '2026-09-20T11:00:00-05:00'),
      'POST',
      '/api/v1/asignaciones-funciones-institucionales/1/finalizacion',
    ],
  ] as const)('%s usa el endpoint contractual', async (_name, action, method, path) => {
    await action();
    const [url, init] = fetchMock.mock.calls.at(-1)!;
    expect(String(url)).toContain(path);
    expect(init?.method).toBe(method);
    const headers = init?.headers as Record<string, string> | undefined;
    expect(headers?.['X-CSRF-Token']).toBe('csrf-test');
  });

  it('la reasignación usa un único request', async () => {
    await organizacionApi.reasignarPersona(9, {
      unidadId: 8,
      instante: '2026-09-20T10:00:00-05:00',
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('consulta detalle de ubicación', async () => {
    await organizacionApi.ubicacion(5);
    const [url, init] = fetchMock.mock.calls.at(-1)!;
    expect(String(url)).toContain('/api/v1/ubicaciones-fisicas/5');
    expect(init?.method).toBe('GET');
  });

  it('consulta detalle de función', async () => {
    await organizacionApi.funcion(7);
    const [url, init] = fetchMock.mock.calls.at(-1)!;
    expect(String(url)).toContain('/api/v1/funciones-institucionales/7');
    expect(init?.method).toBe('GET');
  });

  it('consulta aliases de una unidad', async () => {
    await organizacionApi.aliases(3);
    const [url, init] = fetchMock.mock.calls.at(-1)!;
    expect(String(url)).toContain('/api/v1/unidades-organizacionales/3/aliases');
    expect(init?.method).toBe('GET');
  });

  it('consulta personas vigentes en una función con parámetros temporales', async () => {
    await organizacionApi.personasFuncion(2, '2026-09-20T12:00:00-05:00', 1, 25);
    const [url, init] = fetchMock.mock.calls.at(-1)!;
    expect(String(url)).toContain('/api/v1/funciones-institucionales/2/personas');
    expect(String(url)).toContain('en=2026-09-20T12%3A00%3A00-05%3A00');
    expect(init?.method).toBe('GET');
  });
});
