/* El Jefe de la UEI administra y supervisa todas las capacidades del sistema.
   Se copian los permisos vigentes del Administrador sin copiar cuentas ni roles. */
SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @administrador INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'administrador');
DECLARE @jefeUei INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'jefe.uei');

IF @administrador IS NULL OR @jefeUei IS NULL
    RAISERROR('No existen los roles administrador y jefe.uei requeridos.', 16, 1);

INSERT seg.rol_permiso(rol_sistema_id, permiso_id)
SELECT @jefeUei, origen.permiso_id
FROM seg.rol_permiso origen
WHERE origen.rol_sistema_id = @administrador
  AND NOT EXISTS (
    SELECT 1
    FROM seg.rol_permiso actual
    WHERE actual.rol_sistema_id = @jefeUei
      AND actual.permiso_id = origen.permiso_id
  );

COMMIT TRANSACTION;
GO
