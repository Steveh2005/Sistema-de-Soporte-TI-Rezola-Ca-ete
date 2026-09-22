CREATE TABLE inv.tipo_identificador_bien
(
    tipo_identificador_bien_id INT IDENTITY(1,1) NOT NULL,
    codigo VARCHAR(50) NOT NULL,
    nombre NVARCHAR(150) NOT NULL,
    alcance_unicidad VARCHAR(10) NOT NULL
        CONSTRAINT df_tipo_identificador_bien_alcance_unicidad DEFAULT ('NINGUNA'),
    estado VARCHAR(10) NOT NULL
        CONSTRAINT df_tipo_identificador_bien_estado DEFAULT ('ACTIVO'),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_tipo_identificador_bien PRIMARY KEY (tipo_identificador_bien_id),
    CONSTRAINT uq_tipo_identificador_bien_codigo UNIQUE (codigo),
    CONSTRAINT ck_tipo_identificador_bien_codigo_no_vacio CHECK
        (LEN(LTRIM(RTRIM(codigo))) > 0),
    CONSTRAINT ck_tipo_identificador_bien_nombre_no_vacio CHECK
        (LEN(LTRIM(RTRIM(nombre))) > 0),
    CONSTRAINT ck_tipo_identificador_bien_alcance_unicidad CHECK
        (alcance_unicidad IN ('NINGUNA', 'GLOBAL')),
    CONSTRAINT ck_tipo_identificador_bien_estado CHECK (estado IN ('ACTIVO', 'INACTIVO'))
);
GO

CREATE INDEX ix_tipo_identificador_bien_estado
    ON inv.tipo_identificador_bien(estado);
