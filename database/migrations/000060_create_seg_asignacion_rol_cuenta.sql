CREATE TABLE seg.asignacion_rol_cuenta
(
    asignacion_rol_cuenta_id INT IDENTITY(1,1) NOT NULL,
    cuenta_usuario_id INT NOT NULL,
    rol_sistema_id INT NOT NULL,
    vigente_desde DATETIME2(0) NOT NULL,
    vigente_hasta DATETIME2(0) NULL,
    motivo NVARCHAR(500) NULL,
    CONSTRAINT pk_asignacion_rol_cuenta PRIMARY KEY (asignacion_rol_cuenta_id),
    CONSTRAINT fk_asignacion_rol_cuenta_cuenta FOREIGN KEY (cuenta_usuario_id)
        REFERENCES seg.cuenta_usuario(cuenta_usuario_id),
    CONSTRAINT fk_asignacion_rol_cuenta_rol FOREIGN KEY (rol_sistema_id)
        REFERENCES seg.rol_sistema(rol_sistema_id),
    CONSTRAINT ck_asignacion_rol_cuenta_vigencia CHECK
        (vigente_hasta IS NULL OR vigente_hasta > vigente_desde)
);
GO

CREATE UNIQUE INDEX ux_asignacion_rol_cuenta_abierta
    ON seg.asignacion_rol_cuenta(cuenta_usuario_id, rol_sistema_id)
    WHERE vigente_hasta IS NULL;
