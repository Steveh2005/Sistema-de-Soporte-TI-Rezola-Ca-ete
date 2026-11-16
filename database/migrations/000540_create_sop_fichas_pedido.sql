CREATE TABLE sop.ficha_pedido
(
    ficha_pedido_id INT IDENTITY(1,1) NOT NULL,
    numero_documento NVARCHAR(100) NOT NULL,
    numero_expediente NVARCHAR(100) NOT NULL,
    fecha_emision DATE NOT NULL,
    fecha_aprobacion_fisica DATE NOT NULL,
    fecha_registro DATETIME2(0) NOT NULL CONSTRAINT df_ficha_pedido_fecha_registro DEFAULT SYSUTCDATETIME(),
    unidad_solicitante_id INT NOT NULL,
    persona_solicitante_id INT NULL,
    cuenta_registradora_id INT NOT NULL,
    incidencia_id INT NULL,
    estado VARCHAR(15) NOT NULL CONSTRAINT df_ficha_pedido_estado DEFAULT 'PENDIENTE',
    observaciones NVARCHAR(1000) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_ficha_pedido PRIMARY KEY (ficha_pedido_id),
    CONSTRAINT uq_ficha_pedido_documento_expediente UNIQUE (numero_documento, numero_expediente),
    CONSTRAINT fk_ficha_pedido_unidad FOREIGN KEY (unidad_solicitante_id) REFERENCES org.unidad_organizacional(unidad_organizacional_id),
    CONSTRAINT fk_ficha_pedido_persona FOREIGN KEY (persona_solicitante_id) REFERENCES org.persona(persona_id),
    CONSTRAINT fk_ficha_pedido_cuenta FOREIGN KEY (cuenta_registradora_id) REFERENCES seg.cuenta_usuario(cuenta_usuario_id),
    CONSTRAINT fk_ficha_pedido_incidencia FOREIGN KEY (incidencia_id) REFERENCES sop.incidencia(incidencia_id),
    CONSTRAINT ck_ficha_pedido_estado CHECK (estado IN ('PENDIENTE','EN_PROCESO','ATENDIDO')),
    CONSTRAINT ck_ficha_pedido_fechas CHECK (fecha_aprobacion_fisica >= fecha_emision),
    CONSTRAINT ck_ficha_pedido_documento_no_vacio CHECK (LEN(LTRIM(RTRIM(numero_documento))) > 0),
    CONSTRAINT ck_ficha_pedido_expediente_no_vacio CHECK (LEN(LTRIM(RTRIM(numero_expediente))) > 0)
);
GO
CREATE INDEX ix_ficha_pedido_unidad_fecha ON sop.ficha_pedido(unidad_solicitante_id, fecha_registro DESC);
GO
CREATE TABLE sop.archivo_ficha_pedido
(
    archivo_ficha_pedido_id BIGINT IDENTITY(1,1) NOT NULL,
    ficha_pedido_id INT NOT NULL,
    clave_almacenamiento VARCHAR(500) NOT NULL,
    nombre_original NVARCHAR(255) NOT NULL,
    tipo_mime VARCHAR(50) NOT NULL,
    tamano_bytes BIGINT NOT NULL,
    hash_sha256 VARBINARY(32) NOT NULL,
    fecha_registro DATETIME2(0) NOT NULL CONSTRAINT df_archivo_fp_fecha DEFAULT SYSUTCDATETIME(),
    cuenta_registradora_id INT NOT NULL,
    vigente BIT NOT NULL CONSTRAINT df_archivo_fp_vigente DEFAULT 1,
    fecha_reemplazo DATETIME2(0) NULL,
    reemplazado_por_archivo_id BIGINT NULL,
    CONSTRAINT pk_archivo_ficha_pedido PRIMARY KEY (archivo_ficha_pedido_id),
    CONSTRAINT uq_archivo_ficha_pedido_clave UNIQUE (clave_almacenamiento),
    CONSTRAINT fk_archivo_fp_ficha FOREIGN KEY (ficha_pedido_id) REFERENCES sop.ficha_pedido(ficha_pedido_id),
    CONSTRAINT fk_archivo_fp_cuenta FOREIGN KEY (cuenta_registradora_id) REFERENCES seg.cuenta_usuario(cuenta_usuario_id),
    CONSTRAINT fk_archivo_fp_reemplazo FOREIGN KEY (reemplazado_por_archivo_id) REFERENCES sop.archivo_ficha_pedido(archivo_ficha_pedido_id),
    CONSTRAINT ck_archivo_fp_tipo CHECK (tipo_mime IN ('application/pdf','image/jpeg','image/png')),
    CONSTRAINT ck_archivo_fp_tamano CHECK (tamano_bytes > 0),
    CONSTRAINT ck_archivo_fp_reemplazo CHECK ((vigente=1 AND fecha_reemplazo IS NULL AND reemplazado_por_archivo_id IS NULL) OR (vigente=0 AND fecha_reemplazo IS NOT NULL))
);
GO
CREATE UNIQUE INDEX ux_archivo_fp_principal_vigente ON sop.archivo_ficha_pedido(ficha_pedido_id) WHERE vigente=1;
GO
