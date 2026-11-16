/* Materializa la entidad ValorCaracteristicaComponente del modelo físico v1.0. */
CREATE TABLE stock.valor_caracteristica_componente(
 valor_caracteristica_componente_id INT IDENTITY(1,1) NOT NULL,
 componente_accesorio_id INT NOT NULL,
 caracteristica_tecnica_id INT NOT NULL,
 valor_texto NVARCHAR(2000) NULL,
 valor_entero BIGINT NULL,
 valor_decimal DECIMAL(18,4) NULL,
 valor_booleano BIT NULL,
 valor_fecha DATE NULL,
 opcion_caracteristica_id INT NULL,
 row_version ROWVERSION NOT NULL,
 CONSTRAINT pk_valor_caracteristica_componente PRIMARY KEY(valor_caracteristica_componente_id),
 CONSTRAINT uq_valor_caracteristica_componente UNIQUE(componente_accesorio_id,caracteristica_tecnica_id),
 CONSTRAINT fk_valor_caracteristica_componente_componente FOREIGN KEY(componente_accesorio_id) REFERENCES stock.componente_accesorio(componente_accesorio_id),
 CONSTRAINT fk_valor_caracteristica_componente_caracteristica FOREIGN KEY(caracteristica_tecnica_id) REFERENCES inv.caracteristica_tecnica(caracteristica_tecnica_id),
 CONSTRAINT fk_valor_caracteristica_componente_opcion FOREIGN KEY(opcion_caracteristica_id,caracteristica_tecnica_id) REFERENCES inv.opcion_caracteristica(opcion_caracteristica_id,caracteristica_tecnica_id),
 CONSTRAINT ck_valor_caracteristica_componente_exacto_un_valor CHECK((CASE WHEN valor_texto IS NULL THEN 0 ELSE 1 END)+(CASE WHEN valor_entero IS NULL THEN 0 ELSE 1 END)+(CASE WHEN valor_decimal IS NULL THEN 0 ELSE 1 END)+(CASE WHEN valor_booleano IS NULL THEN 0 ELSE 1 END)+(CASE WHEN valor_fecha IS NULL THEN 0 ELSE 1 END)+(CASE WHEN opcion_caracteristica_id IS NULL THEN 0 ELSE 1 END)=1)
);
GO
CREATE INDEX ix_valor_caracteristica_componente_caracteristica ON stock.valor_caracteristica_componente(caracteristica_tecnica_id);
GO
GRANT SELECT,INSERT,UPDATE ON OBJECT::stock.valor_caracteristica_componente TO [rezola_soporte_ti_dev_runtime];
GO
