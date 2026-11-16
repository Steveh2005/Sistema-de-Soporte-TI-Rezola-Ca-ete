import { describe, expect, it, vi } from 'vitest';
import { StockOperativoService } from '../src/modules/stock/application/stock-operativo.service';

function serviceWithSaldo(saldo: number) {
  const query = vi
    .fn()
    .mockResolvedValueOnce([{ estado: 'ACTIVO', modalidad: 'POR_CANTIDAD' }])
    .mockResolvedValueOnce([{ cantidad: saldo }])
    .mockResolvedValueOnce([{ movimientoId: 41 }])
    .mockResolvedValueOnce([]);
  const runner = { query };
  return {
    query,
    service: new StockOperativoService({
      transaction: (work: (r: typeof runner) => unknown) => work(runner),
    } as never),
  };
}

const consumo = {
  componenteId: 9,
  tipo: 'CONSUMO' as const,
  cantidad: 2,
  ubicacionOrigenId: 4,
  fechaEfectiva: '2026-10-27T12:00:00Z',
};

describe('M06 movimientos de stock', () => {
  it('registra CONSUMO solamente después de bloquear y revalidar el saldo', async () => {
    const { query, service } = serviceWithSaldo(3);

    await expect(service.registrar(7, consumo)).resolves.toEqual({ movimientoId: 41 });
    expect(query).toHaveBeenNthCalledWith(2, expect.stringContaining('UPDLOCK,HOLDLOCK'), [9, 4]);
    expect(query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('INSERT stock.movimiento_componente'),
      expect.arrayContaining(['CONSUMO']),
    );
  });

  it('rechaza CONSUMO sin saldo suficiente sin insertar un movimiento', async () => {
    const { query, service } = serviceWithSaldo(1);

    await expect(service.registrar(7, consumo)).rejects.toMatchObject({
      code: 'STOCK_INSUFICIENTE',
      status: 422,
    });
    expect(query).toHaveBeenCalledTimes(2);
  });
});
