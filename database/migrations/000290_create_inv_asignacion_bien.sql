CREATE TABLE inv.asignacion_bien
(
    asignacion_bien_id INT IDENTITY(1,1) NOT NULL,
    bien_tecnologico_id INT NOT NULL,
    modalidad VARCHAR(25) NOT NULL,
    unidad_organizacional_id INT NOT NULL,
    persona_id INT NULL,
    vigente_desde DATETIME2(0) NOT NULL,
    vigente_hasta DATETIME2(0) NULL,
    observaciones NVARCHAR(1000) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_asignacion_bien PRIMARY KEY (asignacion_bien_id),
    CONSTRAINT fk_asignacion_bien_bien FOREIGN KEY (bien_tecnologico_id)
        REFERENCES inv.bien_tecnologico(bien_tecnologico_id),
    CONSTRAINT fk_asignacion_bien_unidad_organizacional FOREIGN KEY (unidad_organizacional_id)
        REFERENCES org.unidad_organizacional(unidad_organizacional_id),
    CONSTRAINT fk_asignacion_bien_persona FOREIGN KEY (persona_id)
        REFERENCES org.persona(persona_id),
    CONSTRAINT ck_asignacion_bien_modalidad CHECK
        (modalidad IN ('INDIVIDUAL', 'UNIDAD_ORGANIZACIONAL')),
    CONSTRAINT ck_asignacion_bien_persona_modalidad CHECK
        ((modalidad = 'INDIVIDUAL' AND persona_id IS NOT NULL)
         OR (modalidad = 'UNIDAD_ORGANIZACIONAL' AND persona_id IS NULL)),
    CONSTRAINT ck_asignacion_bien_vigencia CHECK
        (vigente_hasta IS NULL OR vigente_hasta > vigente_desde)
);
GO

CREATE UNIQUE INDEX ux_asignacion_bien_abierta
    ON inv.asignacion_bien(bien_tecnologico_id)
    WHERE vigente_hasta IS NULL;
GO

CREATE INDEX ix_asignacion_bien_bien_desde
    ON inv.asignacion_bien(bien_tecnologico_id, vigente_desde);
GO

CREATE INDEX ix_asignacion_bien_unidad_desde
    ON inv.asignacion_bien(unidad_organizacional_id, vigente_desde);
GO

CREATE INDEX ix_asignacion_bien_persona_desde
    ON inv.asignacion_bien(persona_id, vigente_desde)
    WHERE persona_id IS NOT NULL;
