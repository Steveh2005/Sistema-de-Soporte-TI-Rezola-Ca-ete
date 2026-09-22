CREATE TABLE inv.marca
(
    marca_id INT IDENTITY(1,1) NOT NULL,
    nombre NVARCHAR(150) NOT NULL,
    descripcion NVARCHAR(1000) NULL,
    estado VARCHAR(10) NOT NULL
        CONSTRAINT df_marca_estado DEFAULT ('ACTIVO'),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_marca PRIMARY KEY (marca_id),
    CONSTRAINT uq_marca_nombre UNIQUE (nombre),
    CONSTRAINT ck_marca_nombre_no_vacio CHECK
        (LEN(LTRIM(RTRIM(nombre))) > 0),
    CONSTRAINT ck_marca_estado CHECK (estado IN ('ACTIVO', 'INACTIVO'))
);
