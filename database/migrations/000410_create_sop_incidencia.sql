CREATE TABLE sop.incidencia
(
    incidencia_id INT IDENTITY(1,1) NOT NULL,
    codigo VARCHAR(50) NOT NULL,
    solicitud_soporte_id INT NOT NULL,
    clasificacion_incidencia_id INT NOT NULL,
    bien_tecnologico_id INT NULL,
    referencia_original_bien NVARCHAR(500) NULL,
    problema NVARCHAR(4000) NOT NULL,
    impacto VARCHAR(10) NOT NULL,
    severidad VARCHAR(10) NOT NULL,
    observaciones NVARCHAR(1000) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_incidencia PRIMARY KEY (incidencia_id),
    CONSTRAINT uq_incidencia_codigo UNIQUE (codigo),
    CONSTRAINT fk_incidencia_solicitud_soporte FOREIGN KEY (solicitud_soporte_id)
        REFERENCES sop.solicitud_soporte(solicitud_soporte_id),
    CONSTRAINT fk_incidencia_clasificacion FOREIGN KEY (clasificacion_incidencia_id)
        REFERENCES sop.clasificacion_incidencia(clasificacion_incidencia_id),
    CONSTRAINT fk_incidencia_bien_tecnologico FOREIGN KEY (bien_tecnologico_id)
        REFERENCES inv.bien_tecnologico(bien_tecnologico_id),
    CONSTRAINT ck_incidencia_codigo_no_vacio CHECK (LEN(LTRIM(RTRIM(codigo))) > 0),
    CONSTRAINT ck_incidencia_problema_no_vacio CHECK (LEN(LTRIM(RTRIM(problema))) > 0),
    CONSTRAINT ck_incidencia_impacto CHECK (impacto IN ('BAJO', 'MEDIO', 'ALTO')),
    CONSTRAINT ck_incidencia_severidad CHECK (severidad IN ('BAJA', 'MEDIA', 'ALTA'))
);
GO

CREATE INDEX ix_incidencia_solicitud ON sop.incidencia(solicitud_soporte_id);
GO
CREATE INDEX ix_incidencia_clasificacion ON sop.incidencia(clasificacion_incidencia_id);
GO
CREATE INDEX ix_incidencia_bien ON sop.incidencia(bien_tecnologico_id) WHERE bien_tecnologico_id IS NOT NULL;
