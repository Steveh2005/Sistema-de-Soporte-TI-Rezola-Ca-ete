DECLARE @rol_administrador_id INT;

SELECT @rol_administrador_id = rol_sistema_id
FROM seg.rol_sistema
WHERE codigo = 'administrador';

IF @rol_administrador_id IS NULL
BEGIN
    RAISERROR('No existe el rol tecnico administrador requerido por el seed de Soporte y Prioridad.', 16, 1);
END;

DECLARE @permisos TABLE
(
    codigo VARCHAR(150) NOT NULL,
    nombre NVARCHAR(150) NOT NULL,
    ambito_funcional VARCHAR(100) NOT NULL
);

INSERT INTO @permisos(codigo, nombre, ambito_funcional)
VALUES
    ('soporte.solicitudes.consultar', N'Consultar solicitudes de soporte', 'soporte'),
    ('soporte.solicitudes.crear', N'Crear solicitudes de soporte', 'soporte'),
    ('soporte.solicitudes.actualizar', N'Actualizar solicitudes de soporte', 'soporte'),
    ('soporte.incidencias.consultar', N'Consultar incidencias', 'soporte'),
    ('soporte.incidencias.crear', N'Crear incidencias', 'soporte'),
    ('soporte.incidencias.actualizar', N'Actualizar incidencias', 'soporte'),
    ('soporte.incidencias.estado.cambiar', N'Cambiar estado de incidencias', 'soporte'),
    ('soporte.incidencias.prioridad.ajustar', N'Ajustar prioridad de incidencias', 'soporte'),
    ('soporte.clasificaciones.administrar', N'Administrar clasificaciones de incidencias', 'soporte'),
    ('prioridad.politicas.consultar', N'Consultar politicas de prioridad', 'prioridad'),
    ('prioridad.politicas.administrar', N'Administrar politicas de prioridad', 'prioridad');

INSERT INTO seg.permiso(codigo, nombre, descripcion, ambito_funcional, estado)
SELECT p.codigo, p.nombre, NULL, p.ambito_funcional, 'ACTIVO'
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
