/* Reactiva el registro y consulta de Incidencias para empleados.
   Los empleados no reciben cambio de estado ni ajuste de prioridad. */
SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @usuario INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'usuario');
DECLARE @informatico INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'informatico');
DECLARE @practicante INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'practicante');

INSERT seg.rol_permiso(rol_sistema_id, permiso_id)
SELECT perfiles.rol_sistema_id, p.permiso_id
FROM (SELECT @usuario AS rol_sistema_id UNION ALL SELECT @informatico UNION ALL SELECT @practicante) perfiles
JOIN seg.permiso p ON p.codigo IN ('soporte.incidencias.consultar', 'soporte.incidencias.crear')
WHERE perfiles.rol_sistema_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM seg.rol_permiso actual
    WHERE actual.rol_sistema_id = perfiles.rol_sistema_id
      AND actual.permiso_id = p.permiso_id
  );

/* Los perfiles técnicos conservan la gestión operativa de incidencias. */
INSERT seg.rol_permiso(rol_sistema_id, permiso_id)
SELECT perfiles.rol_sistema_id, p.permiso_id
FROM (SELECT @informatico AS rol_sistema_id UNION ALL SELECT @practicante) perfiles
JOIN seg.permiso p ON p.codigo IN (
  'soporte.incidencias.actualizar',
  'soporte.incidencias.estado.cambiar',
  'soporte.incidencias.prioridad.ajustar'
)
WHERE perfiles.rol_sistema_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM seg.rol_permiso actual
    WHERE actual.rol_sistema_id = perfiles.rol_sistema_id
      AND actual.permiso_id = p.permiso_id
  );

COMMIT TRANSACTION;
GO
