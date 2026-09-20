CREATE TABLE seg.rol_sistema
(
    rol_sistema_id INT IDENTITY(1,1) NOT NULL,
    codigo VARCHAR(100) NOT NULL,
    nombre NVARCHAR(150) NOT NULL,
    descripcion NVARCHAR(1000) NULL,
    estado VARCHAR(10) NOT NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_rol_sistema PRIMARY KEY (rol_sistema_id),
    CONSTRAINT uq_rol_sistema_codigo UNIQUE (codigo),
    CONSTRAINT ck_rol_sistema_estado CHECK (estado IN ('ACTIVO', 'INACTIVO'))
);
GO

CREATE TABLE seg.permiso
(
    permiso_id INT IDENTITY(1,1) NOT NULL,
    codigo VARCHAR(150) NOT NULL,
    nombre NVARCHAR(150) NOT NULL,
    descripcion NVARCHAR(1000) NULL,
    ambito_funcional VARCHAR(80) NULL,
    estado VARCHAR(10) NOT NULL,
    CONSTRAINT pk_permiso PRIMARY KEY (permiso_id),
    CONSTRAINT uq_permiso_codigo UNIQUE (codigo),
    CONSTRAINT ck_permiso_estado CHECK (estado IN ('ACTIVO', 'INACTIVO')),
    CONSTRAINT ck_permiso_codigo_formato CHECK
    (
        codigo = LOWER(codigo)
        AND codigo NOT LIKE '%[^a-z0-9.]%'
        AND codigo LIKE '%.%'
        AND codigo NOT LIKE '.%'
        AND codigo NOT LIKE '%.'
        AND codigo NOT LIKE '%..%'
    )
);
