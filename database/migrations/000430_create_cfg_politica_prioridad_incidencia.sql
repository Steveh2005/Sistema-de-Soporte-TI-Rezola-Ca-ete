CREATE TABLE cfg.politica_prioridad_incidencia
(
    politica_prioridad_incidencia_id INT IDENTITY(1,1) NOT NULL,
    codigo_version VARCHAR(50) NOT NULL,
    nombre NVARCHAR(200) NOT NULL,
    descripcion NVARCHAR(1000) NULL,
    estado VARCHAR(10) NOT NULL CONSTRAINT df_politica_prioridad_incidencia_estado DEFAULT 'BORRADOR',
    vigente_desde DATETIME2(0) NULL,
    vigente_hasta DATETIME2(0) NULL,
    observaciones NVARCHAR(1000) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_politica_prioridad_incidencia PRIMARY KEY (politica_prioridad_incidencia_id),
    CONSTRAINT uq_politica_prioridad_incidencia_codigo_version UNIQUE (codigo_version),
    CONSTRAINT ck_politica_prioridad_incidencia_codigo_no_vacio CHECK (LEN(LTRIM(RTRIM(codigo_version))) > 0),
    CONSTRAINT ck_politica_prioridad_incidencia_nombre_no_vacio CHECK (LEN(LTRIM(RTRIM(nombre))) > 0),
    CONSTRAINT ck_politica_prioridad_incidencia_estado CHECK (estado IN ('BORRADOR', 'ACTIVA', 'INACTIVA')),
    CONSTRAINT ck_politica_prioridad_incidencia_vigencia CHECK
    (
        (estado = 'BORRADOR' AND vigente_desde IS NULL AND vigente_hasta IS NULL)
        OR (estado = 'ACTIVA' AND vigente_desde IS NOT NULL AND vigente_hasta IS NULL)
        OR (estado = 'INACTIVA' AND vigente_desde IS NOT NULL AND vigente_hasta IS NOT NULL AND vigente_hasta > vigente_desde)
    )
);
GO

CREATE UNIQUE INDEX ux_politica_prioridad_incidencia_activa_abierta
    ON cfg.politica_prioridad_incidencia(estado)
    WHERE estado = 'ACTIVA' AND vigente_hasta IS NULL;
