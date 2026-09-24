CREATE TABLE sop.cambio_estado_incidencia
(
    cambio_estado_incidencia_id INT IDENTITY(1,1) NOT NULL,
    incidencia_id INT NOT NULL,
    secuencia INT NOT NULL,
    estado_anterior VARCHAR(20) NULL,
    estado_nuevo VARCHAR(20) NOT NULL,
    fecha DATETIME2(0) NOT NULL CONSTRAINT df_cambio_estado_incidencia_fecha DEFAULT SYSUTCDATETIME(),
    motivo NVARCHAR(1000) NULL,
    observaciones NVARCHAR(1000) NULL,
    CONSTRAINT pk_cambio_estado_incidencia PRIMARY KEY (cambio_estado_incidencia_id),
    CONSTRAINT fk_cambio_estado_incidencia_incidencia FOREIGN KEY (incidencia_id)
        REFERENCES sop.incidencia(incidencia_id),
    CONSTRAINT uq_cambio_estado_incidencia_incidencia_secuencia UNIQUE (incidencia_id, secuencia),
    CONSTRAINT ck_cambio_estado_incidencia_secuencia CHECK (secuencia >= 1),
    CONSTRAINT ck_cambio_estado_incidencia_estados CHECK
    (
        (estado_anterior IS NULL OR estado_anterior IN ('REGISTRADA', 'EN_ATENCION', 'EN_ESPERA', 'RESUELTA', 'CERRADA', 'ANULADA'))
        AND estado_nuevo IN ('REGISTRADA', 'EN_ATENCION', 'EN_ESPERA', 'RESUELTA', 'CERRADA', 'ANULADA')
    ),
    CONSTRAINT ck_cambio_estado_incidencia_primero CHECK
    (
        (secuencia = 1 AND estado_anterior IS NULL AND estado_nuevo = 'REGISTRADA')
        OR (secuencia > 1 AND estado_anterior IS NOT NULL)
    ),
    CONSTRAINT ck_cambio_estado_incidencia_motivo_anulacion CHECK
    (
        estado_nuevo <> 'ANULADA' OR (motivo IS NOT NULL AND LEN(LTRIM(RTRIM(motivo))) > 0)
    )
);
