/* Los perfiles que pueden crear Actas requieren consultar sus listas de destino y receptor. */
SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @permisoConsultaOrganizacion INT = (
  SELECT permiso_id FROM seg.permiso WHERE codigo = 'organizacion.consultar' AND estado = 'ACTIVO'
);
DECLARE @permisoCrearActa INT = (
  SELECT permiso_id FROM seg.permiso WHERE codigo = 'actas.entrega.crear' AND estado = 'ACTIVO'
);

IF @permisoConsultaOrganizacion IS NULL OR @permisoCrearActa IS NULL
  THROW 51000, 'No se encontraron los permisos requeridos para Actas de Entrega.', 1;

INSERT seg.rol_permiso(rol_sistema_id, permiso_id)
SELECT creador.rol_sistema_id, @permisoConsultaOrganizacion
FROM seg.rol_permiso creador
WHERE creador.permiso_id = @permisoCrearActa
  AND NOT EXISTS (
    SELECT 1 FROM seg.rol_permiso existente
    WHERE existente.rol_sistema_id = creador.rol_sistema_id
      AND existente.permiso_id = @permisoConsultaOrganizacion
  );

COMMIT TRANSACTION;
GO
