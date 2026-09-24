import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useInventoryPermissions } from './use-inventory-permissions';

let permissions: string[] = [];
vi.mock('../../auth/hooks/use-current-session', () => ({
  useCurrentSession: () => ({ data: { permisos: permissions } }),
}));

describe('useInventoryPermissions', () => {
  beforeEach(() => {
    permissions = [];
  });

  it('expone exactamente los seis permisos de Inventario', () => {
    permissions = [
      'inventario.bienes.consultar',
      'inventario.bienes.crear',
      'inventario.bienes.actualizar',
      'inventario.identificadores.consultar',
      'inventario.identificadores.crear',
      'inventario.identificadores.actualizar',
    ];

    expect(renderHook(() => useInventoryPermissions()).result.current).toEqual({
      bienesConsultar: true,
      bienesCrear: true,
      bienesActualizar: true,
      identificadoresConsultar: true,
      identificadoresCrear: true,
      identificadoresActualizar: true,
    });
  });

  it('no concede permisos ausentes', () => {
    permissions = ['inventario.bienes.consultar'];
    expect(renderHook(() => useInventoryPermissions()).result.current).toMatchObject({
      bienesConsultar: true,
      bienesCrear: false,
      identificadoresConsultar: false,
    });
  });
});
