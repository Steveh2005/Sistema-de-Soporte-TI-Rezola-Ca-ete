CREATE TABLE inv.valor_caracteristica_bien
(
    valor_caracteristica_bien_id INT IDENTITY(1,1) NOT NULL,
    bien_tecnologico_id INT NOT NULL,
    caracteristica_tecnica_id INT NOT NULL,
    valor_texto NVARCHAR(2000) NULL,
    valor_entero BIGINT NULL,
    valor_decimal DECIMAL(18,4) NULL,
    valor_booleano BIT NULL,
    valor_fecha DATE NULL,
    opcion_caracteristica_id INT NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_valor_caracteristica_bien PRIMARY KEY (valor_caracteristica_bien_id),
    CONSTRAINT uq_valor_caracteristica_bien_bien_caracteristica UNIQUE
        (bien_tecnologico_id, caracteristica_tecnica_id),
    CONSTRAINT fk_valor_caracteristica_bien_bien FOREIGN KEY (bien_tecnologico_id)
        REFERENCES inv.bien_tecnologico(bien_tecnologico_id),
    CONSTRAINT fk_valor_caracteristica_bien_caracteristica FOREIGN KEY (caracteristica_tecnica_id)
        REFERENCES inv.caracteristica_tecnica(caracteristica_tecnica_id),
    CONSTRAINT fk_valor_caracteristica_bien_opcion_caracteristica FOREIGN KEY
        (opcion_caracteristica_id, caracteristica_tecnica_id)
        REFERENCES inv.opcion_caracteristica(opcion_caracteristica_id, caracteristica_tecnica_id),
    CONSTRAINT ck_valor_caracteristica_bien_exacto_un_valor CHECK
    (
        (CASE WHEN valor_texto IS NULL THEN 0 ELSE 1 END) +
        (CASE WHEN valor_entero IS NULL THEN 0 ELSE 1 END) +
        (CASE WHEN valor_decimal IS NULL THEN 0 ELSE 1 END) +
        (CASE WHEN valor_booleano IS NULL THEN 0 ELSE 1 END) +
        (CASE WHEN valor_fecha IS NULL THEN 0 ELSE 1 END) +
        (CASE WHEN opcion_caracteristica_id IS NULL THEN 0 ELSE 1 END) = 1
    )
);
GO

CREATE INDEX ix_valor_caracteristica_bien_caracteristica
    ON inv.valor_caracteristica_bien(caracteristica_tecnica_id);
