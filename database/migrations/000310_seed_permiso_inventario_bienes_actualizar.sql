DECLARE @rol_administrador_id INT;
DECLARE @permiso_id INT;

SELECT @rol_administrador_id = rol_sistema_id
FROM seg.rol_sistema
WHERE codigo = 'administrador';

IF @rol_administrador_id IS NULL
BEGIN
    RAISERROR('No existe el rol tecnico administrador requerido por el seed de Inventario.', 16, 1);
END;

SELECT @permiso_id = permiso_id
FROM seg.permiso
WHERE codigo = 'inventario.bienes.actualizar';

IF @permiso_id IS NULL
BEGIN
    INSERT INTO seg.permiso(codigo, nombre, descripcion, ambito_funcional, estado)
    VALUES
    (
        'inventario.bienes.actualizar',
        N'Actualizar bienes tecnológicos',
        NULL,
        'inventario',
        'ACTIVO'
    );
    SET @permiso_id = SCOPE_IDENTITY();
END;

IF NOT EXISTS
(
    SELECT 1
    FROM seg.rol_permiso
    WHERE rol_sistema_id = @rol_administrador_id
      AND permiso_id = @permiso_id
)
BEGIN
    INSERT INTO seg.rol_permiso(rol_sistema_id, permiso_id)
    VALUES (@rol_administrador_id, @permiso_id);
END;
