CREATE TABLE inv.identificador_bien
(
    identificador_bien_id INT IDENTITY(1,1) NOT NULL,
    bien_tecnologico_id INT NOT NULL,
    tipo_identificador_bien_id INT NOT NULL,
    valor VARCHAR(200) NOT NULL,
    vigente_desde DATETIME2(0) NOT NULL,
    vigente_hasta DATETIME2(0) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_identificador_bien PRIMARY KEY (identificador_bien_id),
    CONSTRAINT fk_identificador_bien_bien FOREIGN KEY (bien_tecnologico_id)
        REFERENCES inv.bien_tecnologico(bien_tecnologico_id),
    CONSTRAINT fk_identificador_bien_tipo FOREIGN KEY (tipo_identificador_bien_id)
        REFERENCES inv.tipo_identificador_bien(tipo_identificador_bien_id),
    CONSTRAINT ck_identificador_bien_valor_no_vacio CHECK
        (LEN(LTRIM(RTRIM(valor))) > 0),
    CONSTRAINT ck_identificador_bien_vigencia CHECK
        (vigente_hasta IS NULL OR vigente_hasta > vigente_desde)
);
GO

CREATE UNIQUE INDEX ux_identificador_bien_abierto
    ON inv.identificador_bien(bien_tecnologico_id, tipo_identificador_bien_id)
    WHERE vigente_hasta IS NULL;
GO

CREATE INDEX ix_identificador_bien_tipo_valor
    ON inv.identificador_bien(tipo_identificador_bien_id, valor);
GO

CREATE INDEX ix_identificador_bien_bien_tipo_desde
    ON inv.identificador_bien(bien_tecnologico_id, tipo_identificador_bien_id, vigente_desde);
