CREATE TABLE org.asignacion_organizacional_persona
(
    asignacion_organizacional_persona_id INT IDENTITY(1,1) NOT NULL,
    persona_id INT NOT NULL,
    unidad_organizacional_id INT NOT NULL,
    cargo_referencia NVARCHAR(150) NULL,
    vigente_desde DATETIME2(0) NOT NULL,
    vigente_hasta DATETIME2(0) NULL,
    observaciones NVARCHAR(1000) NULL,
    CONSTRAINT pk_asignacion_organizacional_persona
        PRIMARY KEY (asignacion_organizacional_persona_id),
    CONSTRAINT fk_asignacion_organizacional_persona_persona FOREIGN KEY (persona_id)
        REFERENCES org.persona(persona_id),
    CONSTRAINT fk_asignacion_organizacional_persona_unidad FOREIGN KEY (unidad_organizacional_id)
        REFERENCES org.unidad_organizacional(unidad_organizacional_id),
    CONSTRAINT ck_asignacion_organizacional_persona_vigencia CHECK
        (vigente_hasta IS NULL OR vigente_hasta > vigente_desde)
);
GO

CREATE UNIQUE INDEX ux_asignacion_organizacional_persona_abierta
    ON org.asignacion_organizacional_persona(persona_id)
    WHERE vigente_hasta IS NULL;
GO

CREATE INDEX ix_asignacion_organizacional_persona_persona_vigente_desde
    ON org.asignacion_organizacional_persona(persona_id, vigente_desde);
GO

CREATE INDEX ix_asignacion_organizacional_persona_unidad_vigente_desde
    ON org.asignacion_organizacional_persona(unidad_organizacional_id, vigente_desde);
