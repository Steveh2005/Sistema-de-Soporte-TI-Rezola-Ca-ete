import { describe, expect, it, vi } from 'vitest';
import { ReportesService } from '../src/modules/reportes/application/reportes.service';

describe('M12 dashboard operativo', () => {
  it('deriva los cinco indicadores sin persistir contadores', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce([{ etiqueta: 'OPERATIVO', cantidad: 2 }])
      .mockResolvedValueOnce([{ etiqueta: 'INCIDENCIAS', cantidad: 3 }])
      .mockResolvedValueOnce([{ etiqueta: 'ACTIVOS', cantidad: 4 }])
      .mockResolvedValueOnce([{ etiqueta: 'PENDIENTE', cantidad: 5 }])
      .mockResolvedValueOnce([{ etiqueta: 'EN_ELABORACION', cantidad: 6 }])
      .mockResolvedValueOnce([{ etiqueta: 'BORRADOR', cantidad: 1 }])
      .mockResolvedValueOnce([{ etiqueta: 'MOVIMIENTOS_EFECTIVOS', cantidad: 7 }])
      .mockResolvedValueOnce([{ etiqueta: 'HABILITADA', cantidad: 8 }]);
    const service = new ReportesService({ query } as never);

    await expect(service.dashboard()).resolves.toMatchObject({
      bienes: [{ etiqueta: 'OPERATIVO', cantidad: 2 }],
      incidencias: [{ etiqueta: 'INCIDENCIAS', cantidad: 3 }],
      componentes: [{ etiqueta: 'ACTIVOS', cantidad: 4 }],
      fichasPedido: [{ etiqueta: 'PENDIENTE', cantidad: 5 }],
      atenciones: [{ etiqueta: 'EN_ELABORACION', cantidad: 6 }],
      fichasBaja: [{ etiqueta: 'BORRADOR', cantidad: 1 }],
      stock: [{ etiqueta: 'MOVIMIENTOS_EFECTIVOS', cantidad: 7 }],
      licencias: [{ etiqueta: 'HABILITADA', cantidad: 8 }],
    });
    expect(query).toHaveBeenCalledTimes(8);
    expect(query.mock.calls.flat().join(' ')).not.toContain('INSERT');
  });
});
