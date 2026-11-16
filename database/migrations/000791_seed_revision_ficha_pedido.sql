DECLARE @rol INT=(SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo='administrador');
IF NOT EXISTS (SELECT 1 FROM seg.permiso WHERE codigo='soporte.fichas.pedido.revisar')
  INSERT seg.permiso(codigo,nombre,descripcion,ambito_funcional,estado)
  VALUES('soporte.fichas.pedido.revisar',N'Revisar Fichas de Pedido',N'Aprobar o rechazar una ficha según autoridad de unidad.',N'soporte','ACTIVO');
INSERT seg.rol_permiso(rol_sistema_id,permiso_id)
SELECT @rol,permiso_id FROM seg.permiso p
WHERE p.codigo='soporte.fichas.pedido.revisar' AND @rol IS NOT NULL
AND NOT EXISTS(SELECT 1 FROM seg.rol_permiso rp WHERE rp.rol_sistema_id=@rol AND rp.permiso_id=p.permiso_id);
GO
GRANT SELECT, INSERT, UPDATE ON OBJECT::sop.revision_ficha_pedido TO [rezola_soporte_ti_dev_runtime];
GO
