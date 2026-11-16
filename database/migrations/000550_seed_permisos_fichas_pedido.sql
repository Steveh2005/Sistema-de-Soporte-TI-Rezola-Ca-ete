DECLARE @rol_administrador_id INT;
SELECT @rol_administrador_id=rol_sistema_id FROM seg.rol_sistema WHERE codigo='administrador';
IF @rol_administrador_id IS NULL RAISERROR('No existe el rol administrador requerido para Fichas de Pedido.',16,1);
DECLARE @permisos TABLE(codigo VARCHAR(150) NOT NULL,nombre NVARCHAR(150) NOT NULL);
INSERT INTO @permisos(codigo,nombre) VALUES
 ('soporte.fichas.pedido.consultar',N'Consultar Fichas de Pedido'),
 ('soporte.fichas.pedido.crear',N'Registrar Fichas de Pedido'),
 ('soporte.fichas.pedido.actualizar',N'Actualizar Fichas de Pedido');
INSERT INTO seg.permiso(codigo,nombre,descripcion,ambito_funcional,estado)
SELECT codigo,nombre,NULL,'soporte','ACTIVO' FROM @permisos p
WHERE NOT EXISTS(SELECT 1 FROM seg.permiso e WHERE e.codigo=p.codigo);
INSERT INTO seg.rol_permiso(rol_sistema_id,permiso_id)
SELECT @rol_administrador_id,p.permiso_id FROM seg.permiso p INNER JOIN @permisos n ON n.codigo=p.codigo
WHERE NOT EXISTS(SELECT 1 FROM seg.rol_permiso rp WHERE rp.rol_sistema_id=@rol_administrador_id AND rp.permiso_id=p.permiso_id);
IF DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') IS NULL RAISERROR('No existe el principal runtime requerido para Fichas de Pedido.',16,1);
GO
GRANT SELECT, INSERT, UPDATE ON OBJECT::sop.ficha_pedido TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT, UPDATE ON OBJECT::sop.archivo_ficha_pedido TO [rezola_soporte_ti_dev_runtime];
GO
