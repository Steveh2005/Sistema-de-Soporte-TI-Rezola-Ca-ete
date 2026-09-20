CREATE TABLE seg.sesion_usuario
(
    sesion_usuario_id BIGINT IDENTITY(1,1) NOT NULL,
    cuenta_usuario_id INT NOT NULL,
    token_hash BINARY(32) NOT NULL,
    fecha_creacion DATETIME2(0) NOT NULL,
    ultima_actividad DATETIME2(0) NOT NULL,
    expiracion_absoluta DATETIME2(0) NOT NULL,
    fecha_revocacion DATETIME2(0) NULL,
    motivo_revocacion NVARCHAR(250) NULL,
    user_agent NVARCHAR(1000) NULL,
    CONSTRAINT pk_sesion_usuario PRIMARY KEY (sesion_usuario_id),
    CONSTRAINT uq_sesion_usuario_token_hash UNIQUE (token_hash),
    CONSTRAINT fk_sesion_usuario_cuenta FOREIGN KEY (cuenta_usuario_id)
        REFERENCES seg.cuenta_usuario(cuenta_usuario_id),
    CONSTRAINT ck_sesion_usuario_expiracion CHECK
        (expiracion_absoluta > fecha_creacion),
    CONSTRAINT ck_sesion_usuario_actividad CHECK
        (ultima_actividad >= fecha_creacion),
    CONSTRAINT ck_sesion_usuario_revocacion CHECK
        (fecha_revocacion IS NULL OR fecha_revocacion >= fecha_creacion)
);
GO

CREATE INDEX ix_sesion_usuario_cuenta_activa
    ON seg.sesion_usuario(cuenta_usuario_id, expiracion_absoluta, ultima_actividad)
    WHERE fecha_revocacion IS NULL;
