import { describe, expect, it, vi } from 'vitest';
import { RedController } from '../src/modules/red/presentation/red.controller';

describe('RedController', () => {
  it('expone el inventario simplificado de red', async () => {
    const inventarioSimple = vi.fn().mockResolvedValue([]);
    const controller = new RedController({ inventarioSimple } as never);
    await controller.inventarioSimple();
    expect(inventarioSimple).toHaveBeenCalledOnce();
  });

  it('usa las claves de recurso de la API para los listados', async () => {
    const listar = vi.fn().mockResolvedValue([]);
    const controller = new RedController({ listar } as never);

    await controller.vlans();
    await controller.subredes();
    await controller.pools();
    await controller.direcciones();
    await controller.interfaces();

    expect(listar).toHaveBeenNthCalledWith(1, 'vlans');
    expect(listar).toHaveBeenNthCalledWith(2, 'subredes');
    expect(listar).toHaveBeenNthCalledWith(3, 'pools');
    expect(listar).toHaveBeenNthCalledWith(4, 'direcciones');
    expect(listar).toHaveBeenNthCalledWith(5, 'interfaces');
  });
});
