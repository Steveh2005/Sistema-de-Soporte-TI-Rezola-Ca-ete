CREATE TABLE sop.atencion_ficha_pedido(
 atencion_ficha_pedido_id INT IDENTITY(1,1) NOT NULL,
 ficha_pedido_id INT NOT NULL, cuenta_iniciadora_id INT NOT NULL,
 fecha_inicio DATETIME2(0) NOT NULL CONSTRAINT df_atencion_fp_inicio DEFAULT SYSUTCDATETIME(),
 fecha_confirmacion DATETIME2(0) NULL, cuenta_confirmadora_id INT NULL,
 row_version ROWVERSION NOT NULL,
 CONSTRAINT pk_atencion_ficha_pedido PRIMARY KEY(atencion_ficha_pedido_id),
 CONSTRAINT uq_atencion_ficha_pedido UNIQUE(ficha_pedido_id),
 CONSTRAINT fk_atencion_fp_ficha FOREIGN KEY(ficha_pedido_id) REFERENCES sop.ficha_pedido(ficha_pedido_id),
 CONSTRAINT fk_atencion_fp_inicio FOREIGN KEY(cuenta_iniciadora_id) REFERENCES seg.cuenta_usuario(cuenta_usuario_id),
 CONSTRAINT fk_atencion_fp_confirma FOREIGN KEY(cuenta_confirmadora_id) REFERENCES seg.cuenta_usuario(cuenta_usuario_id),
 CONSTRAINT ck_atencion_fp_confirmacion CHECK ((fecha_confirmacion IS NULL AND cuenta_confirmadora_id IS NULL) OR (fecha_confirmacion IS NOT NULL AND cuenta_confirmadora_id IS NOT NULL))
);
GO
CREATE TABLE sop.intervencion_ficha_pedido(
 intervencion_ficha_pedido_id BIGINT IDENTITY(1,1) NOT NULL, atencion_ficha_pedido_id INT NOT NULL,
 secuencia INT NOT NULL, cuenta_tecnico_id INT NOT NULL, fecha DATETIME2(0) NOT NULL CONSTRAINT df_intervencion_fp_fecha DEFAULT SYSUTCDATETIME(),
 diagnostico NVARCHAR(4000) NULL, acciones_realizadas NVARCHAR(4000) NOT NULL, solucion_aplicada NVARCHAR(4000) NULL, observaciones NVARCHAR(1000) NULL,
 CONSTRAINT pk_intervencion_ficha_pedido PRIMARY KEY(intervencion_ficha_pedido_id),
 CONSTRAINT uq_intervencion_fp_secuencia UNIQUE(atencion_ficha_pedido_id,secuencia),
 CONSTRAINT fk_intervencion_fp_atencion FOREIGN KEY(atencion_ficha_pedido_id) REFERENCES sop.atencion_ficha_pedido(atencion_ficha_pedido_id),
 CONSTRAINT fk_intervencion_fp_tecnico FOREIGN KEY(cuenta_tecnico_id) REFERENCES seg.cuenta_usuario(cuenta_usuario_id),
 CONSTRAINT ck_intervencion_fp_acciones CHECK(LEN(LTRIM(RTRIM(acciones_realizadas)))>0)
);
GO
CREATE TABLE sop.participante_atencion_ficha_pedido(
 atencion_ficha_pedido_id INT NOT NULL, cuenta_usuario_id INT NOT NULL, fecha_incorporacion DATETIME2(0) NOT NULL CONSTRAINT df_participante_fp_fecha DEFAULT SYSUTCDATETIME(),
 CONSTRAINT pk_participante_atencion_fp PRIMARY KEY(atencion_ficha_pedido_id,cuenta_usuario_id),
 CONSTRAINT fk_participante_fp_atencion FOREIGN KEY(atencion_ficha_pedido_id) REFERENCES sop.atencion_ficha_pedido(atencion_ficha_pedido_id),
 CONSTRAINT fk_participante_fp_cuenta FOREIGN KEY(cuenta_usuario_id) REFERENCES seg.cuenta_usuario(cuenta_usuario_id)
);
GO
