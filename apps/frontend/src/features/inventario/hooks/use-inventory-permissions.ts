import { useCurrentSession } from '../../auth/hooks/use-current-session';

export function useInventoryPermissions() {
  const session = useCurrentSession();
  const permisos = new Set(session.data?.permisos ?? []);
  return {
    bienesConsultar: permisos.has('inventario.bienes.consultar'),
    bienesCrear: permisos.has('inventario.bienes.crear'),
    bienesActualizar: permisos.has('inventario.bienes.actualizar'),
    identificadoresConsultar: permisos.has('inventario.identificadores.consultar'),
    identificadoresCrear: permisos.has('inventario.identificadores.crear'),
    identificadoresActualizar: permisos.has('inventario.identificadores.actualizar'),
    asignacionesConsultar: permisos.has('inventario.asignaciones.consultar'),
    asignacionesCrear: permisos.has('inventario.asignaciones.crear'),
    asignacionesActualizar: permisos.has('inventario.asignaciones.actualizar'),
    movimientosConsultar: permisos.has('inventario.movimientos.consultar'),
    movimientosRegistrar: permisos.has('inventario.movimientos.registrar'),
    organizacionConsultar: permisos.has('organizacion.consultar'),
  };
}
