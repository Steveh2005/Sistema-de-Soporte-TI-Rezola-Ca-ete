/* M05 v1.1: decisión institucional registrada el 2026-10-26. */
IF SCHEMA_ID(N'tec') IS NULL EXEC(N'CREATE SCHEMA tec');
GO

CREATE TABLE tec.atencion_tecnica
(
    atencion_tecnica_id INT IDENTITY(1,1) NOT NULL,
    bien_tecnologico_id INT NOT NULL,
    incidencia_id INT NULL,
    elaborado_por_persona_id INT NOT NULL,
    confirmado_por_persona_id INT NULL,
    estado VARCHAR(20) NOT NULL CONSTRAINT df_tec_atencion_estado DEFAULT ('EN_ELABORACION'),
    fecha_creacion DATETIME2(0) NOT NULL CONSTRAINT df_tec_atencion_creacion DEFAULT (SYSUTCDATETIME()),
    fecha_confirmacion DATETIME2(0) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_tec_atencion_tecnica PRIMARY KEY (atencion_tecnica_id),
    CONSTRAINT fk_tec_atencion_bien FOREIGN KEY (bien_tecnologico_id) REFERENCES inv.bien_tecnologico(bien_tecnologico_id),
    CONSTRAINT fk_tec_atencion_incidencia FOREIGN KEY (incidencia_id) REFERENCES sop.incidencia(incidencia_id),
    CONSTRAINT fk_tec_atencion_elaborado FOREIGN KEY (elaborado_por_persona_id) REFERENCES org.persona(persona_id),
    CONSTRAINT fk_tec_atencion_confirmado FOREIGN KEY (confirmado_por_persona_id) REFERENCES org.persona(persona_id),
    CONSTRAINT ck_tec_atencion_estado CHECK (estado IN ('EN_ELABORACION','CONFIRMADA')),
    CONSTRAINT ck_tec_atencion_confirmacion CHECK ((estado='EN_ELABORACION' AND fecha_confirmacion IS NULL AND confirmado_por_persona_id IS NULL) OR (estado='CONFIRMADA' AND fecha_confirmacion IS NOT NULL AND confirmado_por_persona_id IS NOT NULL))
);
GO
CREATE UNIQUE INDEX ux_tec_atencion_incidencia_borrador ON tec.atencion_tecnica(incidencia_id) WHERE incidencia_id IS NOT NULL AND estado='EN_ELABORACION';
GO
CREATE TABLE tec.mantenimiento
(
    atencion_tecnica_id INT NOT NULL,
    tipo VARCHAR(12) NOT NULL,
    diagnostico NVARCHAR(4000) NOT NULL,
    trabajo_realizado NVARCHAR(4000) NOT NULL,
    resultado_tecnico NVARCHAR(4000) NOT NULL,
    recomendacion NVARCHAR(1000) NULL,
    observaciones NVARCHAR(1000) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_tec_mantenimiento PRIMARY KEY (atencion_tecnica_id),
    CONSTRAINT fk_tec_mantenimiento_atencion FOREIGN KEY (atencion_tecnica_id) REFERENCES tec.atencion_tecnica(atencion_tecnica_id),
    CONSTRAINT ck_tec_mantenimiento_tipo CHECK (tipo IN ('PREVENTIVO','CORRECTIVO')),
    CONSTRAINT ck_tec_mantenimiento_textos CHECK (LEN(LTRIM(RTRIM(diagnostico)))>0 AND LEN(LTRIM(RTRIM(trabajo_realizado)))>0 AND LEN(LTRIM(RTRIM(resultado_tecnico)))>0)
);
GO
CREATE TABLE tec.evaluacion_tecnica
(
    atencion_tecnica_id INT NOT NULL,
    resultado_tecnico NVARCHAR(4000) NOT NULL,
    fundamentacion NVARCHAR(4000) NOT NULL,
    recomendacion VARCHAR(15) NOT NULL,
    observaciones NVARCHAR(1000) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_tec_evaluacion_tecnica PRIMARY KEY (atencion_tecnica_id),
    CONSTRAINT fk_tec_evaluacion_atencion FOREIGN KEY (atencion_tecnica_id) REFERENCES tec.atencion_tecnica(atencion_tecnica_id),
    CONSTRAINT ck_tec_evaluacion_recomendacion CHECK (recomendacion IN ('DAR_DE_BAJA','RECUPERAR','REASIGNAR')),
    CONSTRAINT ck_tec_evaluacion_textos CHECK (LEN(LTRIM(RTRIM(resultado_tecnico)))>0 AND LEN(LTRIM(RTRIM(fundamentacion)))>0)
);
GO
