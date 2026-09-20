CREATE TABLE seg.credencial_local
(
    cuenta_usuario_id INT NOT NULL,
    hash_scrypt VARCHAR(255) NOT NULL,
    debe_cambiar_password BIT NOT NULL,
    fecha_cambio DATETIME2(0) NOT NULL,
    fallos_consecutivos INT NOT NULL,
    ultimo_fallo DATETIME2(0) NULL,
    bloqueado_hasta DATETIME2(0) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_credencial_local PRIMARY KEY (cuenta_usuario_id),
    CONSTRAINT fk_credencial_local_cuenta FOREIGN KEY (cuenta_usuario_id)
        REFERENCES seg.cuenta_usuario(cuenta_usuario_id),
    CONSTRAINT ck_credencial_local_fallos CHECK (fallos_consecutivos >= 0)
);
