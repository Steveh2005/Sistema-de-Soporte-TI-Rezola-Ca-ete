/* Revision v1.1: acceso documental operativo para Informático y Practicante. */
SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @informatico INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'informatico');
DECLARE @practicante INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'practicante');

IF @informatico IS NULL OR @practicante IS NULL
    THROW 51000, 'No se encontraron los perfiles Informático y Practicante.', 1;

INSERT seg.rol_permiso(rol_sistema_id, permiso_id)
SELECT perfiles.rol_sistema_id, p.permiso_id
FROM (SELECT @informatico AS rol_sistema_id UNION ALL SELECT @practicante) perfiles
JOIN seg.permiso p ON p.codigo IN (
    'soporte.fichas.soporte.consultar',
    'soporte.fichas.soporte.crear',
    'soporte.fichas.soporte.actualizar',
    'soporte.fichas.soporte.generar.pdf',
    'actas.entrega.consultar',
    'actas.entrega.crear',
    'actas.entrega.preparar'
)
WHERE NOT EXISTS (
    SELECT 1 FROM seg.rol_permiso existente
    WHERE existente.rol_sistema_id = perfiles.rol_sistema_id
      AND existente.permiso_id = p.permiso_id
);

COMMIT TRANSACTION;
GO
