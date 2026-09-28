import { afterEach, describe, expect, it, vi } from 'vitest';
import { setCsrfToken } from '../../../shared/api/http-client';
import { inventarioApi } from './inventario-api';

describe('inventarioApi', () => {
  afterEach(() => vi.restoreAllMocks());

  it('consulta las historias del Bien por los contratos existentes', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ actual: null, historial: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    await inventarioApi.asignaciones(42);
    await inventarioApi.movimientos(42);

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/bienes-tecnologicos/42/asignaciones');
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/bienes-tecnologicos/42/movimientos');
  });

  it('envía la reasignación combinada al comando explícito con CSRF', async () => {
    setCsrfToken('csrf-inventory');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ asignacionId: 3, asignacionVersion: 'v2', movimientoId: 8 }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const payload = {
      version: 'v1',
      modalidad: 'UNIDAD_ORGANIZACIONAL' as const,
      unidadOrganizacionalId: 5,
      personaId: null,
      ubicacionDestinoId: 9,
      fechaEfectiva: '2026-09-27T15:00:00.000Z',
    };

    await inventarioApi.reasignarConMovimiento(42, payload);

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/bienes-tecnologicos/42/movimientos/reasignar',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'X-CSRF-Token': 'csrf-inventory' }),
        body: JSON.stringify(payload),
      }),
    );
  });
});
