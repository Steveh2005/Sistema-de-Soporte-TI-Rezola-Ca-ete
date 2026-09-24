CREATE TABLE cfg.regla_politica_prioridad
(
    regla_politica_prioridad_id INT IDENTITY(1,1) NOT NULL,
    politica_prioridad_incidencia_id INT NOT NULL,
    criticidad VARCHAR(10) NOT NULL,
    impacto VARCHAR(10) NOT NULL,
    severidad VARCHAR(10) NOT NULL,
    prioridad_resultante VARCHAR(10) NOT NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_regla_politica_prioridad PRIMARY KEY (regla_politica_prioridad_id),
    CONSTRAINT fk_regla_politica_prioridad_politica FOREIGN KEY (politica_prioridad_incidencia_id)
        REFERENCES cfg.politica_prioridad_incidencia(politica_prioridad_incidencia_id),
    CONSTRAINT uq_regla_politica_prioridad_dimension UNIQUE
    (
        politica_prioridad_incidencia_id,
        criticidad,
        impacto,
        severidad
    ),
    CONSTRAINT ck_regla_politica_prioridad_criticidad CHECK (criticidad IN ('NORMAL', 'ALTA', 'CRITICA')),
    CONSTRAINT ck_regla_politica_prioridad_impacto CHECK (impacto IN ('BAJO', 'MEDIO', 'ALTO')),
    CONSTRAINT ck_regla_politica_prioridad_severidad CHECK (severidad IN ('BAJA', 'MEDIA', 'ALTA')),
    CONSTRAINT ck_regla_politica_prioridad_prioridad_resultante CHECK (prioridad_resultante IN ('BAJA', 'MEDIA', 'ALTA', 'CRITICA'))
);
