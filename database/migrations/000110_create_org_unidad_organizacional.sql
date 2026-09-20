CREATE TABLE org.unidad_organizacional
(
    unidad_organizacional_id INT IDENTITY(1,1) NOT NULL,
    unidad_padre_id INT NULL,
    nombre_oficial NVARCHAR(200) NOT NULL,
    tipo_unidad VARCHAR(30) NULL,
    criticidad_configurada VARCHAR(10) NULL,
    estado VARCHAR(10) NOT NULL,
    observaciones NVARCHAR(1000) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_unidad_organizacional PRIMARY KEY (unidad_organizacional_id),
    CONSTRAINT fk_unidad_organizacional_padre FOREIGN KEY (unidad_padre_id)
        REFERENCES org.unidad_organizacional(unidad_organizacional_id),
    CONSTRAINT ck_unidad_organizacional_nombre_no_vacio CHECK
        (LEN(LTRIM(RTRIM(nombre_oficial))) > 0),
    CONSTRAINT ck_unidad_organizacional_no_auto_padre CHECK
        (unidad_padre_id IS NULL OR unidad_padre_id <> unidad_organizacional_id),
    CONSTRAINT ck_unidad_organizacional_criticidad CHECK
        (criticidad_configurada IS NULL OR criticidad_configurada IN ('NORMAL', 'ALTA', 'CRITICA')),
    CONSTRAINT ck_unidad_organizacional_estado CHECK (estado IN ('ACTIVA', 'INACTIVA'))
);
GO

CREATE INDEX ix_unidad_organizacional_padre
    ON org.unidad_organizacional(unidad_padre_id);
GO

CREATE INDEX ix_unidad_organizacional_nombre_oficial
    ON org.unidad_organizacional(nombre_oficial);
