CREATE TABLE inv.unidad_medida
(
    unidad_medida_id INT IDENTITY(1,1) NOT NULL,
    codigo VARCHAR(30) NOT NULL,
    nombre NVARCHAR(100) NOT NULL,
    simbolo NVARCHAR(30) NOT NULL,
    descripcion NVARCHAR(1000) NULL,
    estado VARCHAR(10) NOT NULL
        CONSTRAINT df_unidad_medida_estado DEFAULT ('ACTIVO'),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_unidad_medida PRIMARY KEY (unidad_medida_id),
    CONSTRAINT uq_unidad_medida_codigo UNIQUE (codigo),
    CONSTRAINT ck_unidad_medida_codigo_no_vacio CHECK
        (LEN(LTRIM(RTRIM(codigo))) > 0),
    CONSTRAINT ck_unidad_medida_nombre_no_vacio CHECK
        (LEN(LTRIM(RTRIM(nombre))) > 0),
    CONSTRAINT ck_unidad_medida_simbolo_no_vacio CHECK
        (LEN(LTRIM(RTRIM(simbolo))) > 0),
    CONSTRAINT ck_unidad_medida_estado CHECK (estado IN ('ACTIVO', 'INACTIVO'))
);
GO

CREATE INDEX ix_unidad_medida_nombre
    ON inv.unidad_medida(nombre);
