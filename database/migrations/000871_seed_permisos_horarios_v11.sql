DECLARE @rol INT;
SELECT @rol = rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'administrador';
IF @rol IS NULL RAISERROR('No existe rol administrador.', 16, 1);

IF NOT EXISTS (SELECT 1 FROM seg.permiso WHERE codigo = 'horarios.consultar')
    INSERT seg.permiso(codigo, nombre, descripcion, ambito_funcional, estado)
    VALUES ('horarios.consultar', N'Consultar horarios', N'Consultar horarios mensuales del personal.', 'horarios', 'ACTIVO');
IF NOT EXISTS (SELECT 1 FROM seg.permiso WHERE codigo = 'horarios.editar')
    INSERT seg.permiso(codigo, nombre, descripcion, ambito_funcional, estado)
    VALUES ('horarios.editar', N'Editar horarios', N'Agregar personas y modificar turnos y horas del rol mensual.', 'horarios', 'ACTIVO');

INSERT seg.rol_permiso(rol_sistema_id, permiso_id)
SELECT @rol, p.permiso_id FROM seg.permiso p
WHERE p.codigo IN ('horarios.consultar', 'horarios.editar')
  AND NOT EXISTS (SELECT 1 FROM seg.rol_permiso rp WHERE rp.rol_sistema_id = @rol AND rp.permiso_id = p.permiso_id);
GO
