/* M02: roles institucionales aprobados. No asigna permisos ni cuentas. */
DECLARE @roles TABLE
(
    codigo VARCHAR(100) NOT NULL,
    nombre NVARCHAR(150) NOT NULL,
    descripcion NVARCHAR(1000) NOT NULL
);

INSERT INTO @roles(codigo, nombre, descripcion)
VALUES
    ('jefe.uei', N'Jefe UEI', N'Supervisión técnica de la Unidad de Estadística e Informática; no sustituye función institucional ni autoridad de firma.'),
    ('ingeniero.tecnico', N'Ingeniero/Técnico', N'Operación técnica interna sujeta a permisos explícitos.'),
    ('practicante', N'Practicante', N'Perfil de preparación y consulta; las mutaciones requieren controles de supervisión aprobados.'),
    ('firmante.area.usuaria', N'Firmante / Área usuaria', N'Perfil sin permisos globales hasta aprobar controles de ámbito y participación.'),
    ('jefe.control.patrimonial', N'Jefe de Control Patrimonial', N'Perfil sujeto a controles de expediente, evaluación o trámite habilitante.');

INSERT INTO seg.rol_sistema(codigo, nombre, descripcion, estado)
SELECT source.codigo, source.nombre, source.descripcion, 'ACTIVO'
FROM @roles source
WHERE NOT EXISTS
(
    SELECT 1 FROM seg.rol_sistema current_role WHERE current_role.codigo = source.codigo
);
GO
