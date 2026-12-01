/* Revision v1.1: Incidencias fuera de uso temporalmente.
   Se conserva el catálogo y la información histórica; se retira el acceso efectivo. */
SET XACT_ABORT ON;
BEGIN TRANSACTION;

DELETE rp
FROM seg.rol_permiso rp
JOIN seg.permiso p ON p.permiso_id = rp.permiso_id
WHERE p.codigo IN (
    'soporte.incidencias.consultar',
    'soporte.incidencias.crear',
    'soporte.incidencias.actualizar',
    'soporte.incidencias.estado.cambiar',
    'soporte.incidencias.prioridad.ajustar',
    'soporte.incidencias.atender'
);

COMMIT TRANSACTION;
GO
