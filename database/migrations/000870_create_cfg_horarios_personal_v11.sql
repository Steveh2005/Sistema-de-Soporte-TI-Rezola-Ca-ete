CREATE TABLE cfg.horario_mensual
(
    horario_mensual_id INT IDENTITY(1,1) NOT NULL,
    anio SMALLINT NOT NULL,
    mes TINYINT NOT NULL,
    nombre NVARCHAR(120) NOT NULL,
    creado_en DATETIME2(0) NOT NULL CONSTRAINT df_horario_mensual_creado_en DEFAULT SYSUTCDATETIME(),
    CONSTRAINT pk_horario_mensual PRIMARY KEY (horario_mensual_id),
    CONSTRAINT uq_horario_mensual_anio_mes UNIQUE (anio, mes),
    CONSTRAINT ck_horario_mensual_anio CHECK (anio BETWEEN 2000 AND 2100),
    CONSTRAINT ck_horario_mensual_mes CHECK (mes BETWEEN 1 AND 12)
);
GO

CREATE TABLE cfg.horario_mensual_persona
(
    horario_mensual_persona_id INT IDENTITY(1,1) NOT NULL,
    horario_mensual_id INT NOT NULL,
    persona_id INT NOT NULL,
    regimen VARCHAR(10) NOT NULL,
    unidad_organizacional_id INT NULL,
    creado_en DATETIME2(0) NOT NULL CONSTRAINT df_horario_mensual_persona_creado_en DEFAULT SYSUTCDATETIME(),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_horario_mensual_persona PRIMARY KEY (horario_mensual_persona_id),
    CONSTRAINT fk_horario_mensual_persona_horario FOREIGN KEY (horario_mensual_id) REFERENCES cfg.horario_mensual(horario_mensual_id),
    CONSTRAINT fk_horario_mensual_persona_persona FOREIGN KEY (persona_id) REFERENCES org.persona(persona_id),
    CONSTRAINT fk_horario_mensual_persona_unidad FOREIGN KEY (unidad_organizacional_id) REFERENCES org.unidad_organizacional(unidad_organizacional_id),
    CONSTRAINT uq_horario_mensual_persona UNIQUE (horario_mensual_id, persona_id),
    CONSTRAINT ck_horario_mensual_persona_regimen CHECK (regimen IN ('NOMBRADO', 'CAS', 'LOCADOR'))
);
GO

CREATE INDEX ix_horario_mensual_persona_unidad ON cfg.horario_mensual_persona(unidad_organizacional_id, horario_mensual_id);
GO

CREATE TABLE cfg.horario_turno_persona
(
    horario_turno_persona_id INT IDENTITY(1,1) NOT NULL,
    horario_mensual_persona_id INT NOT NULL,
    fecha DATE NOT NULL,
    codigo_turno VARCHAR(5) NOT NULL,
    hora_inicio TIME(0) NULL,
    hora_fin TIME(0) NULL,
    actualizado_en DATETIME2(0) NOT NULL CONSTRAINT df_horario_turno_actualizado_en DEFAULT SYSUTCDATETIME(),
    actualizado_por_cuenta_id INT NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_horario_turno_persona PRIMARY KEY (horario_turno_persona_id),
    CONSTRAINT fk_horario_turno_persona_persona FOREIGN KEY (horario_mensual_persona_id) REFERENCES cfg.horario_mensual_persona(horario_mensual_persona_id),
    CONSTRAINT fk_horario_turno_persona_cuenta FOREIGN KEY (actualizado_por_cuenta_id) REFERENCES seg.cuenta_usuario(cuenta_usuario_id),
    CONSTRAINT uq_horario_turno_persona_fecha UNIQUE (horario_mensual_persona_id, fecha),
    CONSTRAINT ck_horario_turno_persona_codigo CHECK (codigo_turno IN ('HN', 'M', 'T', 'MT', 'N', 'VAC')),
    CONSTRAINT ck_horario_turno_persona_horas CHECK ((codigo_turno = 'VAC' AND hora_inicio IS NULL AND hora_fin IS NULL) OR (codigo_turno <> 'VAC' AND hora_inicio IS NOT NULL AND hora_fin IS NOT NULL))
);
GO

CREATE INDEX ix_horario_turno_persona_fecha ON cfg.horario_turno_persona(fecha);
GO
