import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSupportPermissions } from './use-support-permissions';

let permissions: string[] = [];
vi.mock('../../auth/hooks/use-current-session', () => ({
  useCurrentSession: () => ({ data: { permisos: permissions } }),
}));

describe('useSupportPermissions', () => {
  beforeEach(() => {
    permissions = [];
  });

  it('exige ambos permisos para crear una Solicitud con su primera Incidencia', () => {
    permissions = ['soporte.solicitudes.crear'];
    expect(renderHook(() => useSupportPermissions()).result.current.crearSolicitud).toBe(false);

    permissions = ['soporte.solicitudes.crear', 'soporte.incidencias.crear'];
    expect(renderHook(() => useSupportPermissions()).result.current.crearSolicitud).toBe(true);
  });

  it('expone consulta, actualización y creación de Incidencias sin conceder ausentes', () => {
    permissions = [
      'soporte.solicitudes.consultar',
      'soporte.solicitudes.actualizar',
      'soporte.incidencias.crear',
    ];
    expect(renderHook(() => useSupportPermissions()).result.current).toMatchObject({
      solicitudesConsultar: true,
      solicitudesActualizar: true,
      incidenciasCrear: true,
      incidenciasConsultar: false,
      crearSolicitud: false,
    });
  });
});
