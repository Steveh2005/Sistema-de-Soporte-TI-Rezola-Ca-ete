CREATE TABLE sop.solicitud_soporte
(
    solicitud_soporte_id INT IDENTITY(1,1) NOT NULL,
    referencias_externas NVARCHAR(1000) NULL,
    fecha_recepcion DATETIME2(0) NOT NULL CONSTRAINT df_solicitud_soporte_fecha_recepcion DEFAULT SYSUTCDATETIME(),
    asunto NVARCHAR(300) NOT NULL,
    descripcion NVARCHAR(4000) NOT NULL,
    unidad_solicitante_id INT NOT NULL,
    persona_solicitante_id INT NULL,
    remitente_snapshot NVARCHAR(300) NULL,
    observaciones NVARCHAR(1000) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_solicitud_soporte PRIMARY KEY (solicitud_soporte_id),
    CONSTRAINT fk_solicitud_soporte_unidad_solicitante FOREIGN KEY (unidad_solicitante_id)
        REFERENCES org.unidad_organizacional(unidad_organizacional_id),
    CONSTRAINT fk_solicitud_soporte_persona_solicitante FOREIGN KEY (persona_solicitante_id)
        REFERENCES org.persona(persona_id),
    CONSTRAINT ck_solicitud_soporte_asunto_no_vacio CHECK (LEN(LTRIM(RTRIM(asunto))) > 0),
    CONSTRAINT ck_solicitud_soporte_descripcion_no_vacia CHECK (LEN(LTRIM(RTRIM(descripcion))) > 0)
);
GO

CREATE INDEX ix_solicitud_soporte_fecha_recepcion
    ON sop.solicitud_soporte(fecha_recepcion DESC);
GO

CREATE INDEX ix_solicitud_soporte_unidad_fecha
    ON sop.solicitud_soporte(unidad_solicitante_id, fecha_recepcion DESC);
