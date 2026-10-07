import { afterEach, describe, expect, it, vi } from 'vitest';
import { soporteApi } from './soporte-api';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('soporteApi', () => {
  afterEach(() => vi.restoreAllMocks());

  it('usa los endpoints aprobados para listar y consultar Solicitudes', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ items: [], pagination: {} }))
      .mockResolvedValueOnce(jsonResponse({ solicitudId: 7, incidencias: [] }));

    await soporteApi.solicitudes(2, 25, { unidadSolicitanteId: 4 });
    await soporteApi.solicitud(7);

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      '/api/v1/solicitudes-soporte?page=2&pageSize=25&unidadSolicitanteId=4',
    );
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/solicitudes-soporte/7');
  });

  it('envía creación, actualización de unidad e Incidencia sin campos calculados', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ solicitudId: 7, incidenciaId: 11 }, 201))
      .mockResolvedValueOnce(jsonResponse({ solicitudId: 7, version: 'opaque-v2' }))
      .mockResolvedValueOnce(jsonResponse({ incidenciaId: 12, version: 'iv1' }, 201));
    const incidence = {
      clasificacionIncidenciaId: 3,
      bienTecnologicoId: null,
      referenciaOriginalBien: null,
      problema: 'Sin acceso a red',
      impacto: 'MEDIO' as const,
      severidad: 'ALTA' as const,
      observaciones: null,
    };
    const request = {
      referenciasExternas: null,
      asunto: 'Falla de conectividad',
      descripcion: 'La estación no tiene conexión.',
      unidadSolicitanteId: 4,
      personaSolicitanteId: null,
      remitenteSnapshot: null,
      observaciones: null,
      primeraIncidencia: incidence,
    };

    await soporteApi.crearSolicitud(request);
    await soporteApi.actualizarUnidad(7, { version: 'opaque-v1', unidadSolicitanteId: 8 });
    await soporteApi.agregarIncidencia(7, incidence);

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/solicitudes-soporte');
    expect(fetchMock.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({ method: 'POST', body: JSON.stringify(request) }),
    );
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/solicitudes-soporte/7/unidad');
    expect(fetchMock.mock.calls[1]?.[1]).toEqual(
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ version: 'opaque-v1', unidadSolicitanteId: 8 }),
      }),
    );
    expect(fetchMock.mock.calls[2]?.[0]).toBe('/api/v1/solicitudes-soporte/7/incidencias');
  });
});
