CREATE TABLE sop.clasificacion_incidencia
(
    clasificacion_incidencia_id INT IDENTITY(1,1) NOT NULL,
    codigo VARCHAR(50) NOT NULL,
    nombre NVARCHAR(200) NOT NULL,
    descripcion NVARCHAR(1000) NULL,
    estado VARCHAR(10) NOT NULL CONSTRAINT df_clasificacion_incidencia_estado DEFAULT 'ACTIVO',
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_clasificacion_incidencia PRIMARY KEY (clasificacion_incidencia_id),
    CONSTRAINT uq_clasificacion_incidencia_codigo UNIQUE (codigo),
    CONSTRAINT ck_clasificacion_incidencia_codigo_no_vacio CHECK (LEN(LTRIM(RTRIM(codigo))) > 0),
    CONSTRAINT ck_clasificacion_incidencia_nombre_no_vacio CHECK (LEN(LTRIM(RTRIM(nombre))) > 0),
    CONSTRAINT ck_clasificacion_incidencia_estado CHECK (estado IN ('ACTIVO', 'INACTIVO'))
);
GO

CREATE INDEX ix_clasificacion_incidencia_nombre
    ON sop.clasificacion_incidencia(nombre);
