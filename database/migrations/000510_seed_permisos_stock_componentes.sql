DECLARE @rol_administrador_id INT;

SELECT @rol_administrador_id = rol_sistema_id
FROM seg.rol_sistema
WHERE codigo = 'administrador';

IF @rol_administrador_id IS NULL
BEGIN
    RAISERROR('No existe el rol tecnico administrador requerido por el seed de Stock.', 16, 1);
END;

DECLARE @permisos TABLE
(
    codigo VARCHAR(150) NOT NULL,
    nombre NVARCHAR(150) NOT NULL
);

INSERT INTO @permisos(codigo, nombre)
VALUES
    ('stock.componentes.consultar', N'Consultar componentes y accesorios'),
    ('stock.componentes.crear', N'Crear componentes y accesorios'),
    ('stock.componentes.actualizar', N'Actualizar componentes y accesorios');

INSERT INTO seg.permiso(codigo, nombre, descripcion, ambito_funcional, estado)
SELECT p.codigo, p.nombre, NULL, 'stock', 'ACTIVO'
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
GO
