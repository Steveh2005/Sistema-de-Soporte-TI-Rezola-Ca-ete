CREATE TABLE inv.modelo_tecnologico
(
    modelo_tecnologico_id INT IDENTITY(1,1) NOT NULL,
    tipo_elemento_tecnologico_id INT NOT NULL,
    marca_id INT NOT NULL,
    denominacion NVARCHAR(200) NOT NULL,
    estado VARCHAR(10) NOT NULL
        CONSTRAINT df_modelo_tecnologico_estado DEFAULT ('ACTIVO'),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_modelo_tecnologico PRIMARY KEY (modelo_tecnologico_id),
    CONSTRAINT uq_modelo_tecnologico_tipo_marca_denominacion UNIQUE
        (tipo_elemento_tecnologico_id, marca_id, denominacion),
    CONSTRAINT uq_modelo_tecnologico_id_tipo_marca UNIQUE
        (modelo_tecnologico_id, tipo_elemento_tecnologico_id, marca_id),
    CONSTRAINT fk_modelo_tecnologico_tipo FOREIGN KEY (tipo_elemento_tecnologico_id)
        REFERENCES inv.tipo_elemento_tecnologico(tipo_elemento_tecnologico_id),
    CONSTRAINT fk_modelo_tecnologico_marca FOREIGN KEY (marca_id)
        REFERENCES inv.marca(marca_id),
    CONSTRAINT ck_modelo_tecnologico_denominacion_no_vacia CHECK
        (LEN(LTRIM(RTRIM(denominacion))) > 0),
    CONSTRAINT ck_modelo_tecnologico_estado CHECK (estado IN ('ACTIVO', 'INACTIVO'))
);
GO

CREATE INDEX ix_modelo_tecnologico_marca_denominacion
    ON inv.modelo_tecnologico(marca_id, denominacion);
