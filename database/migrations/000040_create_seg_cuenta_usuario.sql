CREATE TABLE seg.cuenta_usuario
(
    cuenta_usuario_id INT IDENTITY(1,1) NOT NULL,
    persona_id INT NOT NULL,
    nombre_usuario VARCHAR(100) COLLATE Latin1_General_100_CI_AS NOT NULL,
    estado VARCHAR(15) NOT NULL,
    estado_desde DATETIME2(0) NOT NULL,
    motivo_estado NVARCHAR(500) NULL,
    fecha_creacion DATETIME2(0) NOT NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_cuenta_usuario PRIMARY KEY (cuenta_usuario_id),
    CONSTRAINT uq_cuenta_usuario_persona UNIQUE (persona_id),
    CONSTRAINT uq_cuenta_usuario_nombre UNIQUE (nombre_usuario),
    CONSTRAINT fk_cuenta_usuario_persona FOREIGN KEY (persona_id)
        REFERENCES org.persona(persona_id),
    CONSTRAINT ck_cuenta_usuario_estado CHECK
        (estado IN ('ACTIVA', 'BLOQUEADA', 'DESACTIVADA')),
    CONSTRAINT ck_cuenta_usuario_nombre_normalizado CHECK
        (nombre_usuario = LOWER(LTRIM(RTRIM(nombre_usuario))) AND LEN(nombre_usuario) > 0)
);
