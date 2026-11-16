/* M13 v1.1: un Acta de Entrega puede contener Bienes y Componentes/Accesorios. */
CREATE TABLE acta.detalle_acta_componente(
 detalle_acta_entrega_id INT NOT NULL,
 componente_accesorio_id INT NOT NULL,
 unidad_componente_id INT NULL,
 cantidad DECIMAL(18,4) NOT NULL,
 estado_entrega VARCHAR(10) NOT NULL,
 CONSTRAINT pk_detalle_acta_componente PRIMARY KEY(detalle_acta_entrega_id),
 CONSTRAINT fk_detalle_acta_componente_detalle FOREIGN KEY(detalle_acta_entrega_id) REFERENCES acta.detalle_acta_entrega(detalle_acta_entrega_id),
 CONSTRAINT fk_detalle_acta_componente_componente FOREIGN KEY(componente_accesorio_id) REFERENCES stock.componente_accesorio(componente_accesorio_id),
 CONSTRAINT fk_detalle_acta_componente_unidad FOREIGN KEY(unidad_componente_id) REFERENCES stock.unidad_componente(unidad_componente_id),
 CONSTRAINT ck_detalle_acta_componente_cantidad CHECK(cantidad>0),
 CONSTRAINT ck_detalle_acta_componente_estado CHECK(estado_entrega IN('NORMAL','REGULAR','DE_BAJA')),
 CONSTRAINT ck_detalle_acta_componente_unidad_cantidad CHECK(unidad_componente_id IS NULL OR cantidad=1)
);
GO
GRANT SELECT,INSERT ON OBJECT::acta.detalle_acta_componente TO [rezola_soporte_ti_dev_runtime];
GO
