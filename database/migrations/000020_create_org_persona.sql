CREATE TABLE org.persona
(
    persona_id INT IDENTITY(1,1) NOT NULL,
    nombres NVARCHAR(100) NOT NULL,
    apellidos NVARCHAR(150) NOT NULL,
    observaciones NVARCHAR(1000) NULL,
    estado VARCHAR(10) NOT NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_persona PRIMARY KEY (persona_id),
    CONSTRAINT ck_persona_nombres_no_vacios CHECK (LEN(LTRIM(RTRIM(nombres))) > 0),
    CONSTRAINT ck_persona_apellidos_no_vacios CHECK (LEN(LTRIM(RTRIM(apellidos))) > 0),
    CONSTRAINT ck_persona_estado CHECK (estado IN ('ACTIVO', 'INACTIVO'))
);
