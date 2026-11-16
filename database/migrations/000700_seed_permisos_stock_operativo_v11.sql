DECLARE @rol INT; SELECT @rol=rol_sistema_id FROM seg.rol_sistema WHERE codigo='administrador';
IF @rol IS NULL RAISERROR('No existe rol administrador.',16,1);
DECLARE @p TABLE(codigo VARCHAR(150),nombre NVARCHAR(150));
INSERT @p VALUES('stock.saldos.consultar',N'Consultar saldos de Stock'),('stock.movimientos.consultar',N'Consultar movimientos de Stock'),('stock.movimientos.registrar',N'Registrar movimientos de Stock'),('stock.unidades.registrar',N'Registrar unidades de Stock');
INSERT seg.permiso(codigo,nombre,descripcion,ambito_funcional,estado) SELECT codigo,nombre,NULL,'stock','ACTIVO' FROM @p a WHERE NOT EXISTS(SELECT 1 FROM seg.permiso b WHERE b.codigo=a.codigo);
INSERT seg.rol_permiso(rol_sistema_id,permiso_id) SELECT @rol,p.permiso_id FROM seg.permiso p JOIN @p a ON a.codigo=p.codigo WHERE NOT EXISTS(SELECT 1 FROM seg.rol_permiso x WHERE x.rol_sistema_id=@rol AND x.permiso_id=p.permiso_id);
GO
