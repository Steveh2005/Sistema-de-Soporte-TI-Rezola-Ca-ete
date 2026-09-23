DECLARE @rol_administrador_id INT;

SELECT @rol_administrador_id = rol_sistema_id
FROM seg.rol_sistema
WHERE codigo = 'administrador';

IF @rol_administrador_id IS NULL
BEGIN
    RAISERROR('No existe el rol tecnico administrador requerido por el seed de Asignaciones y Movimientos de Inventario.', 16, 1);
END;

DECLARE @permisos TABLE
(
    codigo VARCHAR(150) NOT NULL,
    nombre NVARCHAR(150) NOT NULL
);

INSERT INTO @permisos(codigo, nombre)
VALUES
    ('inventario.asignaciones.consultar', N'Consultar asignaciones de bienes'),
    ('inventario.asignaciones.crear', N'Crear asignaciones de bienes'),
    ('inventario.asignaciones.actualizar', N'Actualizar asignaciones de bienes'),
    ('inventario.movimientos.consultar', N'Consultar movimientos de bienes'),
    ('inventario.movimientos.registrar', N'Registrar movimientos de bienes');

INSERT INTO seg.permiso(codigo, nombre, descripcion, ambito_funcional, estado)
SELECT p.codigo, p.nombre, NULL, 'inventario', 'ACTIVO'
FROM @permisos p
WHERE NOT EXISTS
(
    SELECT 1
    FROM seg.permiso existente
    WHERE existente.codigo = p.codigo
);

INSERT INTO seg.rol_permiso(rol_sistema_id, permiso_id)
SELECT @rol_administrador_id, permiso.permiso_id
FROM seg.permiso permiso
INNER JOIN @permisos requerido ON requerido.codigo = permiso.codigo
WHERE NOT EXISTS
(
    SELECT 1
    FROM seg.rol_permiso existente
    WHERE existente.rol_sistema_id = @rol_administrador_id
      AND existente.permiso_id = permiso.permiso_id
);
