import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useOrganizationPermissions } from './use-organization-permissions';

const state = vi.hoisted(() => ({ permissions: [] as string[] }));
vi.mock('../../auth/hooks/use-current-session', () => ({
  useCurrentSession: () => ({ data: { permisos: state.permissions } }),
}));

describe('permisos efectivos de Organización', () => {
  beforeEach(() => {
    state.permissions = [];
  });
  it.each([
    [
      ['organizacion.consultar'],
      { consultar: true, estructura: false, personas: false, funciones: false },
    ],
    [
      ['organizacion.estructura.administrar'],
      { consultar: false, estructura: true, personas: false, funciones: false },
    ],
    [
      ['organizacion.personas.asignar'],
      { consultar: false, estructura: false, personas: true, funciones: false },
    ],
    [
      ['organizacion.funciones.asignar'],
      { consultar: false, estructura: false, personas: false, funciones: true },
    ],
    [
      ['organizacion.consultar', 'organizacion.personas.asignar'],
      { consultar: true, estructura: false, personas: true, funciones: false },
    ],
  ])('resuelve la combinación %j', (permissions, expected) => {
    state.permissions = permissions;
    expect(renderHook(() => useOrganizationPermissions()).result.current).toEqual(expected);
  });
});
