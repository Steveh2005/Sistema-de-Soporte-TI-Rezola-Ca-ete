/* Revision v1.1: consulta de horarios para perfiles operativos, sin edición. */
SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @informatico INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'informatico');
DECLARE @practicante INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'practicante');
DECLARE @permiso INT = (SELECT permiso_id FROM seg.permiso WHERE codigo = 'horarios.consultar');

IF @informatico IS NULL OR @practicante IS NULL OR @permiso IS NULL
    THROW 51000, 'No se encontraron los perfiles o el permiso de consulta de horarios.', 1;

INSERT seg.rol_permiso(rol_sistema_id, permiso_id)
SELECT perfiles.rol_sistema_id, @permiso
FROM (SELECT @informatico AS rol_sistema_id UNION ALL SELECT @practicante) perfiles
WHERE NOT EXISTS (
    SELECT 1 FROM seg.rol_permiso existente
    WHERE existente.rol_sistema_id = perfiles.rol_sistema_id
      AND existente.permiso_id = @permiso
);

COMMIT TRANSACTION;
GO
