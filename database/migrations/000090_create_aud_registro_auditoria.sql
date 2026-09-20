CREATE TABLE aud.registro_auditoria
(
    registro_auditoria_id BIGINT IDENTITY(1,1) NOT NULL,
    fecha_evento DATETIME2(3) NOT NULL,
    tipo_actor VARCHAR(20) NOT NULL,
    cuenta_usuario_id INT NULL,
    categoria VARCHAR(80) NOT NULL,
    accion VARCHAR(100) NOT NULL,
    tipo_objeto VARCHAR(100) NOT NULL,
    clave_objeto NVARCHAR(200) NULL,
    resultado VARCHAR(10) NOT NULL,
    detalle NVARCHAR(2000) NULL,
    valores_anteriores NVARCHAR(MAX) NULL,
    valores_nuevos NVARCHAR(MAX) NULL,
    contexto_tecnico NVARCHAR(MAX) NULL,
    operacion_id UNIQUEIDENTIFIER NULL,
    CONSTRAINT pk_registro_auditoria PRIMARY KEY (registro_auditoria_id),
    CONSTRAINT fk_registro_auditoria_cuenta FOREIGN KEY (cuenta_usuario_id)
        REFERENCES seg.cuenta_usuario(cuenta_usuario_id),
    CONSTRAINT ck_registro_auditoria_actor CHECK
        (tipo_actor IN ('CUENTA_USUARIO', 'SISTEMA')),
    CONSTRAINT ck_registro_auditoria_actor_cuenta CHECK
        ((tipo_actor = 'CUENTA_USUARIO' AND cuenta_usuario_id IS NOT NULL)
         OR (tipo_actor = 'SISTEMA' AND cuenta_usuario_id IS NULL)),
    CONSTRAINT ck_registro_auditoria_resultado CHECK
        (resultado IN ('EXITO', 'RECHAZADO', 'ERROR'))
);
GO

CREATE INDEX ix_registro_auditoria_fecha
    ON aud.registro_auditoria(fecha_evento);
CREATE INDEX ix_registro_auditoria_cuenta_fecha
    ON aud.registro_auditoria(cuenta_usuario_id, fecha_evento);
CREATE INDEX ix_registro_auditoria_objeto_fecha
    ON aud.registro_auditoria(tipo_objeto, clave_objeto, fecha_evento);
CREATE INDEX ix_registro_auditoria_operacion
    ON aud.registro_auditoria(operacion_id);
CREATE INDEX ix_registro_auditoria_categoria_fecha
    ON aud.registro_auditoria(categoria, fecha_evento);
