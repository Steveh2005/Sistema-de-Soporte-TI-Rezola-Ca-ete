DECLARE @rol INT=(SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo='administrador');
IF @rol IS NULL RAISERROR('No existe rol administrador.',16,1);
DECLARE @p TABLE(codigo VARCHAR(150),nombre NVARCHAR(150));
INSERT @p VALUES('soporte.fichas.pedido.atender',N'Atender Fichas de Pedido');
INSERT seg.permiso(codigo,nombre,descripcion,ambito_funcional,estado) SELECT codigo,nombre,NULL,'soporte','ACTIVO' FROM @p x WHERE NOT EXISTS(SELECT 1 FROM seg.permiso p WHERE p.codigo=x.codigo);
INSERT seg.rol_permiso(rol_sistema_id,permiso_id) SELECT @rol,p.permiso_id FROM seg.permiso p JOIN @p x ON x.codigo=p.codigo WHERE NOT EXISTS(SELECT 1 FROM seg.rol_permiso r WHERE r.rol_sistema_id=@rol AND r.permiso_id=p.permiso_id);
GRANT SELECT,INSERT,UPDATE ON OBJECT::sop.atencion_ficha_pedido TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT,INSERT ON OBJECT::sop.intervencion_ficha_pedido TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT,INSERT ON OBJECT::sop.participante_atencion_ficha_pedido TO [rezola_soporte_ti_dev_runtime];
GO
