/* Revisión v1.1: datos institucionales de Persona.
   La columna apellidos se conserva temporalmente como compatibilidad de lectura;
   el frontend v1.1 editará apellido_paterno y apellido_materno. */
ALTER TABLE org.persona ADD
    apellido_paterno NVARCHAR(100) NULL,
    apellido_materno NVARCHAR(100) NULL,
    dni VARCHAR(20) NULL,
    fecha_nacimiento DATE NULL,
    correo_electronico NVARCHAR(254) NULL,
    numero_telefonico NVARCHAR(30) NULL,
    regimen_laboral VARCHAR(10) NULL;
GO

UPDATE org.persona
SET apellido_paterno = CASE
        WHEN CHARINDEX(N' ', LTRIM(RTRIM(apellidos))) > 0
            THEN LEFT(LTRIM(RTRIM(apellidos)), CHARINDEX(N' ', LTRIM(RTRIM(apellidos))) - 1)
        ELSE LTRIM(RTRIM(apellidos))
    END,
    apellido_materno = CASE
        WHEN CHARINDEX(N' ', LTRIM(RTRIM(apellidos))) > 0
            THEN LTRIM(SUBSTRING(LTRIM(RTRIM(apellidos)), CHARINDEX(N' ', LTRIM(RTRIM(apellidos))) + 1, 100))
        ELSE NULL
    END
WHERE apellido_paterno IS NULL;
GO

ALTER TABLE org.persona ADD
    CONSTRAINT ck_persona_regimen_laboral
    CHECK (regimen_laboral IS NULL OR regimen_laboral IN ('NOMBRADO', 'CAS', 'LOCADOR'));
GO

CREATE UNIQUE INDEX uq_persona_dni_activo
    ON org.persona(dni)
    WHERE dni IS NOT NULL;
