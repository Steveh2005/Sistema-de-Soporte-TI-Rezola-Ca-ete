DECLARE @rol_id INT;
DECLARE @permiso_id INT;

SELECT @rol_id = rol_sistema_id
FROM seg.rol_sistema
WHERE codigo = 'administrador';

IF @rol_id IS NULL
BEGIN
    INSERT INTO seg.rol_sistema(codigo, nombre, descripcion, estado)
    VALUES ('administrador', N'Administrador', NULL, 'ACTIVO');
    SET @rol_id = SCOPE_IDENTITY();
END;

SELECT @permiso_id = permiso_id
FROM seg.permiso
WHERE codigo = 'seguridad.usuarios.administrar';

IF @permiso_id IS NULL
BEGIN
    INSERT INTO seg.permiso(codigo, nombre, descripcion, ambito_funcional, estado)
    VALUES
    (
        'seguridad.usuarios.administrar',
        N'Administrar usuarios',
        NULL,
        'seguridad',
        'ACTIVO'
    );
    SET @permiso_id = SCOPE_IDENTITY();
END;

IF NOT EXISTS
(
    SELECT 1
    FROM seg.rol_permiso
    WHERE rol_sistema_id = @rol_id AND permiso_id = @permiso_id
)
BEGIN
    INSERT INTO seg.rol_permiso(rol_sistema_id, permiso_id)
    VALUES (@rol_id, @permiso_id);
END;
