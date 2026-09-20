CREATE TABLE org.ubicacion_fisica
(
    ubicacion_fisica_id INT IDENTITY(1,1) NOT NULL,
    ubicacion_padre_id INT NULL,
    nombre NVARCHAR(200) NOT NULL,
    tipo_ubicacion VARCHAR(20) NOT NULL,
    estado VARCHAR(10) NOT NULL,
    observaciones NVARCHAR(1000) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_ubicacion_fisica PRIMARY KEY (ubicacion_fisica_id),
    CONSTRAINT fk_ubicacion_fisica_padre FOREIGN KEY (ubicacion_padre_id)
        REFERENCES org.ubicacion_fisica(ubicacion_fisica_id),
    CONSTRAINT ck_ubicacion_fisica_no_auto_padre CHECK
        (ubicacion_padre_id IS NULL OR ubicacion_padre_id <> ubicacion_fisica_id),
    CONSTRAINT ck_ubicacion_fisica_tipo CHECK
        (tipo_ubicacion IN ('SEDE', 'EDIFICIO', 'PABELLON', 'PISO', 'AMBIENTE')),
    CONSTRAINT ck_ubicacion_fisica_estado CHECK (estado IN ('ACTIVA', 'INACTIVA'))
);
GO

CREATE INDEX ix_ubicacion_fisica_padre
    ON org.ubicacion_fisica(ubicacion_padre_id);
GO

CREATE INDEX ix_ubicacion_fisica_nombre
    ON org.ubicacion_fisica(nombre);
