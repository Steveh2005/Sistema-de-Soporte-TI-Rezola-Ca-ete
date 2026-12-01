/*
   Restablece el flujo de tickets de soporte aprobado:
   - Usuario registra y consulta su aviso/ticket.
   - Personal técnico toma y actualiza el estado de las incidencias.
   - Administrador y Jefe UEI conservan supervisión integral.
   No se crean estados ni estructuras nuevas; se reutiliza la Incidencia existente.
*/
SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @administrador INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'administrador');
DECLARE @jefeUei INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'jefe.uei');
DECLARE @usuario INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'usuario');
DECLARE @informatico INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'informatico');
DECLARE @practicante INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'practicante');
DECLARE @especialista INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'ingeniero.tecnico');

DECLARE @permisosUsuario TABLE(codigo VARCHAR(150) NOT NULL PRIMARY KEY);
INSERT @permisosUsuario(codigo) VALUES
 ('soporte.solicitudes.consultar'),
 ('soporte.solicitudes.crear'),
 ('soporte.incidencias.consultar'),
 ('soporte.incidencias.crear');

DECLARE @permisosTecnicos TABLE(codigo VARCHAR(150) NOT NULL PRIMARY KEY);
INSERT @permisosTecnicos(codigo)
SELECT codigo FROM @permisosUsuario;
INSERT @permisosTecnicos(codigo) VALUES
 ('soporte.solicitudes.actualizar'),
 ('soporte.incidencias.actualizar'),
 ('soporte.incidencias.estado.cambiar'),
 ('soporte.incidencias.prioridad.ajustar');

INSERT seg.rol_permiso(rol_sistema_id, permiso_id)
SELECT perfiles.rol_sistema_id, permiso.permiso_id
FROM (SELECT @usuario AS rol_sistema_id) perfiles
JOIN @permisosUsuario requerido ON 1 = 1
JOIN seg.permiso permiso ON permiso.codigo = requerido.codigo
WHERE perfiles.rol_sistema_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM seg.rol_permiso actual
    WHERE actual.rol_sistema_id = perfiles.rol_sistema_id
      AND actual.permiso_id = permiso.permiso_id
  );

INSERT seg.rol_permiso(rol_sistema_id, permiso_id)
SELECT perfiles.rol_sistema_id, permiso.permiso_id
FROM (
  SELECT @informatico AS rol_sistema_id
  UNION ALL SELECT @practicante
  UNION ALL SELECT @especialista
  UNION ALL SELECT @administrador
  UNION ALL SELECT @jefeUei
) perfiles
JOIN @permisosTecnicos requerido ON 1 = 1
JOIN seg.permiso permiso ON permiso.codigo = requerido.codigo
WHERE perfiles.rol_sistema_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM seg.rol_permiso actual
    WHERE actual.rol_sistema_id = perfiles.rol_sistema_id
      AND actual.permiso_id = permiso.permiso_id
  );

COMMIT TRANSACTION;
GO
