DECLARE @rol_administrador_id INT;
SELECT @rol_administrador_id=rol_sistema_id FROM seg.rol_sistema WHERE codigo='administrador';
IF @rol_administrador_id IS NULL RAISERROR('No existe el rol administrador requerido.',16,1);
DECLARE @permisos TABLE(codigo VARCHAR(150) NOT NULL,nombre NVARCHAR(150) NOT NULL);
INSERT @permisos VALUES
('red.consultar',N'Consultar configuración de Red/IP'),
('red.configurar',N'Configurar VLAN, subredes, pools y direcciones IP'),
('red.interfaces.consultar',N'Consultar interfaces y asignaciones de red'),
('red.interfaces.configurar',N'Configurar interfaces y asignaciones de red');
INSERT seg.permiso(codigo,nombre,descripcion,ambito_funcional,estado)
SELECT codigo,nombre,NULL,'red','ACTIVO' FROM @permisos p WHERE NOT EXISTS(SELECT 1 FROM seg.permiso x WHERE x.codigo=p.codigo);
INSERT seg.rol_permiso(rol_sistema_id,permiso_id)
SELECT @rol_administrador_id,p.permiso_id FROM seg.permiso p JOIN @permisos r ON r.codigo=p.codigo WHERE NOT EXISTS(SELECT 1 FROM seg.rol_permiso x WHERE x.rol_sistema_id=@rol_administrador_id AND x.permiso_id=p.permiso_id);
GO
