/* Revision v1.1: inventario operativo simple de red, independiente del Bien tecnologico. */
CREATE TABLE red.registro_inventario_simple
(
    registro_inventario_simple_id INT IDENTITY(1,1) NOT NULL,
    direccion_ip VARCHAR(45) NOT NULL,
    mac_normalizada BINARY(6) NOT NULL,
    unidad_organizacional_id INT NOT NULL,
    ubicacion_fisica_id INT NOT NULL,
    persona_id INT NOT NULL,
    fecha_registro DATETIME2(0) NOT NULL CONSTRAINT df_red_registro_inventario_simple_fecha DEFAULT (SYSUTCDATETIME()),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_red_registro_inventario_simple PRIMARY KEY (registro_inventario_simple_id),
    CONSTRAINT uq_red_registro_inventario_simple_ip UNIQUE (direccion_ip),
    CONSTRAINT fk_red_registro_inventario_simple_unidad FOREIGN KEY (unidad_organizacional_id) REFERENCES org.unidad_organizacional(unidad_organizacional_id),
    CONSTRAINT fk_red_registro_inventario_simple_ubicacion FOREIGN KEY (ubicacion_fisica_id) REFERENCES org.ubicacion_fisica(ubicacion_fisica_id),
    CONSTRAINT fk_red_registro_inventario_simple_persona FOREIGN KEY (persona_id) REFERENCES org.persona(persona_id)
);
GO
CREATE INDEX ix_red_registro_inventario_simple_unidad ON red.registro_inventario_simple(unidad_organizacional_id);
CREATE INDEX ix_red_registro_inventario_simple_ubicacion ON red.registro_inventario_simple(ubicacion_fisica_id);
CREATE INDEX ix_red_registro_inventario_simple_persona ON red.registro_inventario_simple(persona_id);
GO
GRANT SELECT, INSERT ON OBJECT::red.registro_inventario_simple TO [rezola_soporte_ti_dev_runtime];
GO
