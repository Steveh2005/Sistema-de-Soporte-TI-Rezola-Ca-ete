import { describe, expect, it, vi } from 'vitest';
import { FichasPedidoService } from '../src/modules/fichas-pedido/application/fichas-pedido.service';

function serviceWith(rows: unknown[][]) {
  const runner = { query: vi.fn() };
  for (const row of rows) runner.query.mockResolvedValueOnce(row);
  const database = { transaction: (fn: (r: typeof runner) => unknown) => fn(runner) };
  const repository = { auditoria: vi.fn().mockResolvedValue(undefined) };
  return {
    service: new FichasPedidoService(database as never, repository as never, {} as never),
    runner,
    repository,
  };
}

describe('revisión de Ficha de Pedido', () => {
  it('rechaza una cuenta sin autoridad vigente sobre la unidad', async () => {
    const { service } = serviceWith([[{ unidadId: 4, estado: 'PENDIENTE' }], []]);
    await expect(service.registrarRevision(9, 7, 'APROBADA')).rejects.toMatchObject({
      code: 'FICHA_PEDIDO_REVISOR_NO_AUTORIZADO',
      status: 422,
    });
  });

  it('registra aprobación y conserva auditoría', async () => {
    const { service, repository } = serviceWith([
      [{ unidadId: 4, estado: 'PENDIENTE' }],
      [{ ok: 1 }],
      [],
      [{ revisionId: 3, decision: 'APROBADA' }],
    ]);
    await expect(service.registrarRevision(9, 7, 'APROBADA', 'Conforme')).resolves.toMatchObject({
      revisionId: 3,
      decision: 'APROBADA',
    });
    expect(repository.auditoria).toHaveBeenCalledWith(
      expect.anything(),
      9,
      7,
      'REVISAR_FICHA_PEDIDO',
      expect.stringContaining('APROBADA'),
    );
  });
});
