CREATE TABLE sop.determinacion_prioridad_incidencia
(
    determinacion_prioridad_incidencia_id INT IDENTITY(1,1) NOT NULL,
    incidencia_id INT NOT NULL,
    secuencia INT NOT NULL,
    tipo VARCHAR(15) NOT NULL,
    criticidad_snapshot VARCHAR(10) NOT NULL,
    impacto_snapshot VARCHAR(10) NOT NULL,
    severidad_snapshot VARCHAR(10) NOT NULL,
    prioridad_snapshot VARCHAR(10) NOT NULL,
    regla_politica_prioridad_id INT NULL,
    motivo_ajuste NVARCHAR(1000) NULL,
    fecha DATETIME2(0) NOT NULL CONSTRAINT df_determinacion_prioridad_incidencia_fecha DEFAULT SYSUTCDATETIME(),
    CONSTRAINT pk_determinacion_prioridad_incidencia PRIMARY KEY (determinacion_prioridad_incidencia_id),
    CONSTRAINT fk_determinacion_prioridad_incidencia_incidencia FOREIGN KEY (incidencia_id)
        REFERENCES sop.incidencia(incidencia_id),
    CONSTRAINT fk_determinacion_prioridad_incidencia_regla FOREIGN KEY (regla_politica_prioridad_id)
        REFERENCES cfg.regla_politica_prioridad(regla_politica_prioridad_id),
    CONSTRAINT uq_determinacion_prioridad_incidencia_incidencia_secuencia UNIQUE (incidencia_id, secuencia),
    CONSTRAINT ck_determinacion_prioridad_incidencia_secuencia CHECK (secuencia >= 1),
    CONSTRAINT ck_determinacion_prioridad_incidencia_criticidad CHECK (criticidad_snapshot IN ('NORMAL', 'ALTA', 'CRITICA')),
    CONSTRAINT ck_determinacion_prioridad_incidencia_impacto CHECK (impacto_snapshot IN ('BAJO', 'MEDIO', 'ALTO')),
    CONSTRAINT ck_determinacion_prioridad_incidencia_severidad CHECK (severidad_snapshot IN ('BAJA', 'MEDIA', 'ALTA')),
    CONSTRAINT ck_determinacion_prioridad_incidencia_prioridad CHECK (prioridad_snapshot IN ('BAJA', 'MEDIA', 'ALTA', 'CRITICA')),
    CONSTRAINT ck_determinacion_prioridad_incidencia_tipo CHECK
    (
        (tipo = 'CALCULADA' AND regla_politica_prioridad_id IS NOT NULL AND motivo_ajuste IS NULL)
        OR (tipo = 'AJUSTE_MANUAL' AND regla_politica_prioridad_id IS NULL AND motivo_ajuste IS NOT NULL AND LEN(LTRIM(RTRIM(motivo_ajuste))) > 0)
    )
);
