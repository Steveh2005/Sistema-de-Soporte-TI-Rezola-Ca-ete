DECLARE @rol INT; SELECT @rol=rol_sistema_id FROM seg.rol_sistema WHERE codigo='administrador';
IF @rol IS NULL RAISERROR('No existe rol administrador.',16,1);
IF NOT EXISTS(SELECT 1 FROM seg.permiso WHERE codigo='reportes.dashboard.consultar')
 INSERT seg.permiso(codigo,nombre,descripcion,ambito_funcional,estado) VALUES('reportes.dashboard.consultar',N'Consultar dashboard operativo',N'Indicadores derivados de lectura.','reportes','ACTIVO');
INSERT seg.rol_permiso(rol_sistema_id,permiso_id)
SELECT @rol,permiso_id FROM seg.permiso WHERE codigo='reportes.dashboard.consultar' AND NOT EXISTS(SELECT 1 FROM seg.rol_permiso rp WHERE rp.rol_sistema_id=@rol AND rp.permiso_id=seg.permiso.permiso_id);
GO
