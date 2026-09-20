CREATE TABLE org.asignacion_funcion_institucional
(
    asignacion_funcion_institucional_id INT IDENTITY(1,1) NOT NULL,
    persona_id INT NOT NULL,
    funcion_institucional_id INT NOT NULL,
    modalidad VARCHAR(15) NOT NULL,
    vigente_desde DATETIME2(0) NOT NULL,
    vigente_hasta DATETIME2(0) NULL,
    observaciones NVARCHAR(1000) NULL,
    CONSTRAINT pk_asignacion_funcion_institucional
        PRIMARY KEY (asignacion_funcion_institucional_id),
    CONSTRAINT fk_asignacion_funcion_institucional_persona FOREIGN KEY (persona_id)
        REFERENCES org.persona(persona_id),
    CONSTRAINT fk_asignacion_funcion_institucional_funcion FOREIGN KEY (funcion_institucional_id)
        REFERENCES org.funcion_institucional(funcion_institucional_id),
    CONSTRAINT ck_asignacion_funcion_institucional_modalidad CHECK
        (modalidad IN ('TITULAR', 'ENCARGADO', 'SUPLENTE')),
    CONSTRAINT ck_asignacion_funcion_institucional_vigencia CHECK
        (vigente_hasta IS NULL OR vigente_hasta > vigente_desde)
);
GO

CREATE INDEX ix_asignacion_funcion_institucional_persona_vigente_desde
    ON org.asignacion_funcion_institucional(persona_id, vigente_desde);
GO

CREATE INDEX ix_asignacion_funcion_institucional_funcion_vigente_desde
    ON org.asignacion_funcion_institucional(funcion_institucional_id, vigente_desde);
