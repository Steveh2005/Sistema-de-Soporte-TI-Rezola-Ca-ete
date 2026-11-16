IF SCHEMA_ID(N'stock') IS NULL EXEC(N'CREATE SCHEMA stock');
GO

CREATE TABLE stock.componente_accesorio
(
    componente_accesorio_id INT IDENTITY(1,1) NOT NULL,
    tipo_elemento_tecnologico_id INT NOT NULL,
    marca_id INT NULL,
    modelo_tecnologico_id INT NULL,
    denominacion NVARCHAR(200) NOT NULL,
    modalidad VARCHAR(15) NOT NULL,
    estado VARCHAR(10) NOT NULL
        CONSTRAINT df_componente_accesorio_estado DEFAULT ('ACTIVO'),
    observaciones NVARCHAR(1000) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_componente_accesorio PRIMARY KEY (componente_accesorio_id),
    CONSTRAINT fk_componente_accesorio_tipo FOREIGN KEY (tipo_elemento_tecnologico_id)
        REFERENCES inv.tipo_elemento_tecnologico(tipo_elemento_tecnologico_id),
    CONSTRAINT fk_componente_accesorio_marca FOREIGN KEY (marca_id)
        REFERENCES inv.marca(marca_id),
    CONSTRAINT fk_componente_accesorio_modelo_tipo_marca FOREIGN KEY
        (modelo_tecnologico_id, tipo_elemento_tecnologico_id, marca_id)
        REFERENCES inv.modelo_tecnologico
        (modelo_tecnologico_id, tipo_elemento_tecnologico_id, marca_id),
    CONSTRAINT ck_componente_accesorio_denominacion_no_vacia CHECK
        (LEN(LTRIM(RTRIM(denominacion))) > 0),
    CONSTRAINT ck_componente_accesorio_modalidad CHECK
        (modalidad IN ('INDIVIDUAL', 'POR_CANTIDAD')),
    CONSTRAINT ck_componente_accesorio_estado CHECK
        (estado IN ('ACTIVO', 'INACTIVO')),
    CONSTRAINT ck_componente_accesorio_modelo_requiere_marca CHECK
        (modelo_tecnologico_id IS NULL OR marca_id IS NOT NULL)
);
GO

CREATE INDEX ix_componente_accesorio_tipo_estado_denominacion
    ON stock.componente_accesorio(tipo_elemento_tecnologico_id, estado, denominacion);
GO
