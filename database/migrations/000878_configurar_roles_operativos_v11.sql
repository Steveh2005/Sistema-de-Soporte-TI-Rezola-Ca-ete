/* Revision v1.1: catálogo operativo mínimo de perfiles.
   Los perfiles antiguos se inactivan para conservar asignaciones e historial. */
SET XACT_ABORT ON;
BEGIN TRANSACTION;

IF NOT EXISTS (SELECT 1 FROM seg.rol_sistema WHERE codigo = 'informatico')
    INSERT seg.rol_sistema(codigo, nombre, descripcion, estado)
    VALUES ('informatico', N'Informático', N'Operación de inventario, incidencias y fichas técnicas.', 'ACTIVO');
ELSE
    UPDATE seg.rol_sistema SET nombre = N'Informático', descripcion = N'Operación de inventario, incidencias y fichas técnicas.', estado = 'ACTIVO'
    WHERE codigo = 'informatico';

IF NOT EXISTS (SELECT 1 FROM seg.rol_sistema WHERE codigo = 'usuario')
    INSERT seg.rol_sistema(codigo, nombre, descripcion, estado)
    VALUES ('usuario', N'Usuario', N'Registro y consulta de solicitudes de soporte.', 'ACTIVO');
ELSE
    UPDATE seg.rol_sistema SET nombre = N'Usuario', descripcion = N'Registro y consulta de solicitudes de soporte.', estado = 'ACTIVO'
    WHERE codigo = 'usuario';

UPDATE seg.rol_sistema SET estado = 'ACTIVO' WHERE codigo IN ('administrador', 'practicante');
UPDATE seg.rol_sistema SET estado = 'INACTIVO'
WHERE codigo IN ('jefe.uei', 'ingeniero.tecnico', 'firmante.area.usuaria', 'jefe.control.patrimonial');

DECLARE @informatico INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'informatico');
DECLARE @practicante INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'practicante');
DECLARE @usuario INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'usuario');

DECLARE @operativos TABLE(codigo VARCHAR(150) NOT NULL PRIMARY KEY);
INSERT @operativos(codigo) VALUES
 ('inventario.bienes.consultar'), ('inventario.bienes.crear'), ('inventario.bienes.actualizar'),
 ('inventario.identificadores.consultar'), ('inventario.identificadores.crear'), ('inventario.identificadores.actualizar'),
 ('inventario.asignaciones.consultar'), ('inventario.asignaciones.crear'), ('inventario.asignaciones.actualizar'),
 ('inventario.movimientos.consultar'), ('inventario.movimientos.registrar'),
 ('soporte.incidencias.consultar'), ('soporte.incidencias.crear'), ('soporte.incidencias.actualizar'),
 ('soporte.incidencias.estado.cambiar'), ('soporte.incidencias.prioridad.ajustar'),
 ('soporte.fichas.pedido.consultar'), ('soporte.fichas.pedido.crear'), ('soporte.fichas.pedido.actualizar'),
 ('soporte.fichas.pedido.atender'), ('soporte.fichas.pedido.definir.requisito.fs'),
 ('soporte.fichas.pedido.definir.requisito.fb'), ('soporte.fichas.baja.consultar'),
 ('soporte.fichas.baja.crear'), ('soporte.fichas.baja.actualizar'), ('soporte.fichas.baja.generar.pdf');

/* Informático y Practicante comparten exactamente el mismo conjunto operativo. */
INSERT seg.rol_permiso(rol_sistema_id, permiso_id)
SELECT r.rol_sistema_id, p.permiso_id
FROM (SELECT @informatico rol_sistema_id UNION ALL SELECT @practicante) r
JOIN @operativos x ON 1 = 1
JOIN seg.permiso p ON p.codigo = x.codigo
WHERE NOT EXISTS (SELECT 1 FROM seg.rol_permiso e WHERE e.rol_sistema_id = r.rol_sistema_id AND e.permiso_id = p.permiso_id);

INSERT seg.rol_permiso(rol_sistema_id, permiso_id)
SELECT @usuario, p.permiso_id
FROM seg.permiso p
WHERE p.codigo IN ('soporte.solicitudes.consultar', 'soporte.solicitudes.crear')
  AND NOT EXISTS (SELECT 1 FROM seg.rol_permiso e WHERE e.rol_sistema_id = @usuario AND e.permiso_id = p.permiso_id);

COMMIT TRANSACTION;
GO
