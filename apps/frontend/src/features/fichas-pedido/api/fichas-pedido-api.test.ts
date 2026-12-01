import { afterEach, describe, expect, it, vi } from 'vitest';
import { fichasPedidoApi } from './fichas-pedido-api';

const response = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

describe('fichasPedidoApi revisión', () => {
  afterEach(() => vi.restoreAllMocks());

  it('registra y consulta decisiones de revisión separadas del estado de la ficha', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(response({ revisionId: 4, decision: 'APROBADA' }))
      .mockResolvedValueOnce(response([{ revisionId: 4, decision: 'APROBADA', vigente: true }]));
    await fichasPedidoApi.revisar(7, 'APROBADA', 'Conforme');
    await fichasPedidoApi.revisiones(7);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/fichas-pedido/7/revision');
    expect(fetchMock.mock.calls[0]?.[1]).toEqual(expect.objectContaining({ method: 'POST' }));
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/fichas-pedido/7/revisiones');
  });
});
