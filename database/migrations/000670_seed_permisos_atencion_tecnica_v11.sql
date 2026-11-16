DECLARE @rol_administrador_id INT;
SELECT @rol_administrador_id=rol_sistema_id FROM seg.rol_sistema WHERE codigo='administrador';
IF @rol_administrador_id IS NULL RAISERROR('No existe el rol administrador.',16,1);
DECLARE @permisos TABLE(codigo VARCHAR(150) NOT NULL,nombre NVARCHAR(150) NOT NULL);
INSERT @permisos VALUES ('soporte.incidencias.atender',N'Elaborar atenciones técnicas'),('mantenimiento.confirmar',N'Confirmar mantenimientos'),('evaluaciones.tecnicas.confirmar',N'Confirmar evaluaciones técnicas'),('atenciones.tecnicas.consultar',N'Consultar atenciones técnicas');
INSERT seg.permiso(codigo,nombre,descripcion,ambito_funcional,estado)
SELECT codigo,nombre,NULL,'atencion-tecnica','ACTIVO' FROM @permisos p WHERE NOT EXISTS(SELECT 1 FROM seg.permiso x WHERE x.codigo=p.codigo);
INSERT seg.rol_permiso(rol_sistema_id,permiso_id)
SELECT @rol_administrador_id,p.permiso_id FROM seg.permiso p JOIN @permisos x ON x.codigo=p.codigo WHERE NOT EXISTS(SELECT 1 FROM seg.rol_permiso rp WHERE rp.rol_sistema_id=@rol_administrador_id AND rp.permiso_id=p.permiso_id);
GO
