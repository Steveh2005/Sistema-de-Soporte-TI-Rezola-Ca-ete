/* Administrador y Jefe UEI pueden revisar/aprobar Fichas de Pedido de cualquier Unidad.
   Esta autorización no sustituye designaciones ni pasos de firma documental. */
SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @permisoId INT;
SELECT @permisoId=permiso_id FROM seg.permiso WHERE codigo='soporte.fichas.pedido.aprobar.global';
IF @permisoId IS NULL
BEGIN
  INSERT seg.permiso(codigo,nombre,descripcion,ambito_funcional,estado)
  VALUES('soporte.fichas.pedido.aprobar.global',N'Aprobar Fichas de Pedido de cualquier unidad',N'Autoridad de revisión global; no concede firma institucional.','soporte','ACTIVO');
  SET @permisoId=SCOPE_IDENTITY();
END;

INSERT seg.rol_permiso(rol_sistema_id,permiso_id)
SELECT r.rol_sistema_id,@permisoId
FROM seg.rol_sistema r
WHERE r.codigo IN ('administrador','jefe.uei')
  AND NOT EXISTS(SELECT 1 FROM seg.rol_permiso rp WHERE rp.rol_sistema_id=r.rol_sistema_id AND rp.permiso_id=@permisoId);

COMMIT TRANSACTION;
GO
