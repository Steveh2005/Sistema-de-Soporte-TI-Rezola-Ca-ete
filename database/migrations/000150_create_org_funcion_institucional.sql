CREATE TABLE org.funcion_institucional
(
    funcion_institucional_id INT IDENTITY(1,1) NOT NULL,
    codigo VARCHAR(100) NOT NULL,
    nombre NVARCHAR(150) NOT NULL,
    descripcion NVARCHAR(1000) NULL,
    estado VARCHAR(10) NOT NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_funcion_institucional PRIMARY KEY (funcion_institucional_id),
    CONSTRAINT uq_funcion_institucional_codigo UNIQUE (codigo),
    CONSTRAINT ck_funcion_institucional_estado CHECK (estado IN ('ACTIVA', 'INACTIVA'))
);
GO

CREATE INDEX ix_funcion_institucional_nombre
    ON org.funcion_institucional(nombre);
