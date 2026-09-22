CREATE TABLE inv.bien_tecnologico
(
    bien_tecnologico_id INT IDENTITY(1,1) NOT NULL,
    tipo_elemento_tecnologico_id INT NOT NULL,
    marca_id INT NULL,
    modelo_tecnologico_id INT NULL,
    descripcion_institucional NVARCHAR(500) NOT NULL,
    color NVARCHAR(100) NULL,
    fecha_adquisicion DATE NULL,
    condicion VARCHAR(15) NOT NULL,
    estado_tecnico VARCHAR(20) NOT NULL,
    estado_patrimonial VARCHAR(20) NOT NULL,
    estado_validacion VARCHAR(25) NOT NULL
        CONSTRAINT df_bien_tecnologico_estado_validacion DEFAULT ('PENDIENTE_VALIDACION'),
    observaciones NVARCHAR(1000) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_bien_tecnologico PRIMARY KEY (bien_tecnologico_id),
    CONSTRAINT fk_bien_tecnologico_tipo FOREIGN KEY (tipo_elemento_tecnologico_id)
        REFERENCES inv.tipo_elemento_tecnologico(tipo_elemento_tecnologico_id),
    CONSTRAINT fk_bien_tecnologico_marca FOREIGN KEY (marca_id)
        REFERENCES inv.marca(marca_id),
    CONSTRAINT fk_bien_tecnologico_modelo_tipo_marca FOREIGN KEY
        (modelo_tecnologico_id, tipo_elemento_tecnologico_id, marca_id)
        REFERENCES inv.modelo_tecnologico
        (modelo_tecnologico_id, tipo_elemento_tecnologico_id, marca_id),
    CONSTRAINT ck_bien_tecnologico_modelo_requiere_marca CHECK
        (modelo_tecnologico_id IS NULL OR marca_id IS NOT NULL),
    CONSTRAINT ck_bien_tecnologico_descripcion_no_vacia CHECK
        (LEN(LTRIM(RTRIM(descripcion_institucional))) > 0),
    CONSTRAINT ck_bien_tecnologico_condicion CHECK
        (condicion IN ('OPERATIVO', 'INOPERATIVO')),
    CONSTRAINT ck_bien_tecnologico_estado_tecnico CHECK
        (estado_tecnico IN ('BUENO', 'REGULAR', 'MALO_POR_REPARAR', 'MALO_PARA_BAJA')),
    CONSTRAINT ck_bien_tecnologico_estado_patrimonial CHECK
        (estado_patrimonial IN ('ACTIVO', 'BAJA_RECOMENDADA')),
    CONSTRAINT ck_bien_tecnologico_estado_validacion CHECK
        (estado_validacion IN ('PENDIENTE_VALIDACION', 'VALIDADO', 'ANULADO'))
);
GO

CREATE INDEX ix_bien_tecnologico_tipo
    ON inv.bien_tecnologico(tipo_elemento_tecnologico_id);
GO

CREATE INDEX ix_bien_tecnologico_marca
    ON inv.bien_tecnologico(marca_id)
    WHERE marca_id IS NOT NULL;
GO

CREATE INDEX ix_bien_tecnologico_modelo
    ON inv.bien_tecnologico(modelo_tecnologico_id)
    WHERE modelo_tecnologico_id IS NOT NULL;
GO

CREATE INDEX ix_bien_tecnologico_estado_validacion
    ON inv.bien_tecnologico(estado_validacion);
