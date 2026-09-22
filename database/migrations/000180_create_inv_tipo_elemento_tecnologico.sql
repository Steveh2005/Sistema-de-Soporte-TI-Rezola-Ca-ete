IF SCHEMA_ID(N'inv') IS NULL EXEC(N'CREATE SCHEMA inv');
GO

CREATE TABLE inv.tipo_elemento_tecnologico
(
    tipo_elemento_tecnologico_id INT IDENTITY(1,1) NOT NULL,
    codigo VARCHAR(50) NOT NULL,
    nombre NVARCHAR(150) NOT NULL,
    descripcion NVARCHAR(1000) NULL,
    estado VARCHAR(10) NOT NULL
        CONSTRAINT df_tipo_elemento_tecnologico_estado DEFAULT ('ACTIVO'),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_tipo_elemento_tecnologico PRIMARY KEY (tipo_elemento_tecnologico_id),
    CONSTRAINT uq_tipo_elemento_tecnologico_codigo UNIQUE (codigo),
    CONSTRAINT ck_tipo_elemento_tecnologico_codigo_no_vacio CHECK
        (LEN(LTRIM(RTRIM(codigo))) > 0),
    CONSTRAINT ck_tipo_elemento_tecnologico_nombre_no_vacio CHECK
        (LEN(LTRIM(RTRIM(nombre))) > 0),
    CONSTRAINT ck_tipo_elemento_tecnologico_estado CHECK (estado IN ('ACTIVO', 'INACTIVO'))
);
GO

CREATE INDEX ix_tipo_elemento_tecnologico_nombre
    ON inv.tipo_elemento_tecnologico(nombre);
