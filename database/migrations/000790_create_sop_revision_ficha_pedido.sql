CREATE TABLE sop.revision_ficha_pedido
(
    revision_ficha_pedido_id BIGINT IDENTITY(1,1) NOT NULL,
    ficha_pedido_id INT NOT NULL,
    decision VARCHAR(10) NOT NULL,
    cuenta_revisora_id INT NOT NULL,
    fecha_decision DATETIME2(0) NOT NULL CONSTRAINT df_revision_fp_fecha DEFAULT SYSUTCDATETIME(),
    observaciones NVARCHAR(1000) NULL,
    vigente BIT NOT NULL CONSTRAINT df_revision_fp_vigente DEFAULT 1,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_revision_ficha_pedido PRIMARY KEY (revision_ficha_pedido_id),
    CONSTRAINT fk_revision_fp_ficha FOREIGN KEY (ficha_pedido_id) REFERENCES sop.ficha_pedido(ficha_pedido_id),
    CONSTRAINT fk_revision_fp_cuenta FOREIGN KEY (cuenta_revisora_id) REFERENCES seg.cuenta_usuario(cuenta_usuario_id),
    CONSTRAINT ck_revision_fp_decision CHECK (decision IN ('APROBADA','RECHAZADA'))
);
GO
CREATE INDEX ix_revision_fp_ficha_fecha
    ON sop.revision_ficha_pedido(ficha_pedido_id, fecha_decision DESC);
GO
CREATE UNIQUE INDEX ux_revision_fp_vigente
    ON sop.revision_ficha_pedido(ficha_pedido_id)
    WHERE vigente = 1;
GO
