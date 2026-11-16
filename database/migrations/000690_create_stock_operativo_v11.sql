/* M06 v1.1: stock derivado de movimientos, sin columna saldo. */
CREATE TABLE stock.unidad_componente
(
 unidad_componente_id INT IDENTITY(1,1) NOT NULL,
 componente_accesorio_id INT NOT NULL,
 codigo NVARCHAR(100) NULL,
 serie NVARCHAR(150) NULL,
 estado VARCHAR(10) NOT NULL CONSTRAINT df_stock_unidad_estado DEFAULT ('NORMAL'),
 observaciones NVARCHAR(1000) NULL,
 row_version ROWVERSION NOT NULL,
 CONSTRAINT pk_stock_unidad_componente PRIMARY KEY(unidad_componente_id),
 CONSTRAINT fk_stock_unidad_componente FOREIGN KEY(componente_accesorio_id) REFERENCES stock.componente_accesorio(componente_accesorio_id),
 CONSTRAINT ck_stock_unidad_estado CHECK(estado IN ('NORMAL','REGULAR','DE_BAJA'))
);
GO
CREATE UNIQUE INDEX ux_stock_unidad_codigo_componente ON stock.unidad_componente(componente_accesorio_id,codigo) WHERE codigo IS NOT NULL;
GO
CREATE TABLE stock.movimiento_componente
(
 movimiento_componente_id INT IDENTITY(1,1) NOT NULL,
 componente_accesorio_id INT NOT NULL,
 unidad_componente_id INT NULL,
 tipo VARCHAR(15) NOT NULL,
 cantidad DECIMAL(18,4) NOT NULL,
 ubicacion_origen_id INT NULL,
 ubicacion_destino_id INT NULL,
 fecha_efectiva DATETIME2(0) NOT NULL,
 fecha_registro DATETIME2(0) NOT NULL CONSTRAINT df_stock_movimiento_registro DEFAULT(SYSUTCDATETIME()),
 procedencia NVARCHAR(500) NULL,
 motivo NVARCHAR(1000) NULL,
 observaciones NVARCHAR(1000) NULL,
 estado VARCHAR(10) NOT NULL CONSTRAINT df_stock_movimiento_estado DEFAULT('EFECTIVO'),
 movimiento_compensado_id INT NULL,
 row_version ROWVERSION NOT NULL,
 CONSTRAINT pk_stock_movimiento_componente PRIMARY KEY(movimiento_componente_id),
 CONSTRAINT fk_stock_movimiento_componente FOREIGN KEY(componente_accesorio_id) REFERENCES stock.componente_accesorio(componente_accesorio_id),
 CONSTRAINT fk_stock_movimiento_unidad FOREIGN KEY(unidad_componente_id) REFERENCES stock.unidad_componente(unidad_componente_id),
 CONSTRAINT fk_stock_movimiento_origen FOREIGN KEY(ubicacion_origen_id) REFERENCES org.ubicacion_fisica(ubicacion_fisica_id),
 CONSTRAINT fk_stock_movimiento_destino FOREIGN KEY(ubicacion_destino_id) REFERENCES org.ubicacion_fisica(ubicacion_fisica_id),
 CONSTRAINT fk_stock_movimiento_compensado FOREIGN KEY(movimiento_compensado_id) REFERENCES stock.movimiento_componente(movimiento_componente_id),
 CONSTRAINT ck_stock_movimiento_tipo CHECK(tipo IN('ENTRADA','ENTREGA','SALIDA','CONSUMO','DEVOLUCION','TRASLADO','AJUSTE','CAMBIO_ESTADO')),
 CONSTRAINT ck_stock_movimiento_cantidad CHECK(cantidad>0),
 CONSTRAINT ck_stock_movimiento_estado CHECK(estado IN('EFECTIVO','ANULADO')),
 CONSTRAINT ck_stock_movimiento_ubicaciones CHECK((tipo IN('ENTRADA','DEVOLUCION') AND ubicacion_origen_id IS NULL AND ubicacion_destino_id IS NOT NULL) OR (tipo IN('SALIDA','ENTREGA','CONSUMO') AND ubicacion_origen_id IS NOT NULL AND ubicacion_destino_id IS NULL) OR (tipo='TRASLADO' AND ubicacion_origen_id IS NOT NULL AND ubicacion_destino_id IS NOT NULL AND ubicacion_origen_id<>ubicacion_destino_id) OR (tipo='AJUSTE' AND ((ubicacion_origen_id IS NULL AND ubicacion_destino_id IS NOT NULL) OR (ubicacion_origen_id IS NOT NULL AND ubicacion_destino_id IS NULL)) ) OR (tipo='CAMBIO_ESTADO' AND ubicacion_origen_id IS NULL AND ubicacion_destino_id IS NULL))
);
GO
CREATE INDEX ix_stock_movimiento_origen ON stock.movimiento_componente(componente_accesorio_id,ubicacion_origen_id,estado) WHERE ubicacion_origen_id IS NOT NULL;
CREATE INDEX ix_stock_movimiento_destino ON stock.movimiento_componente(componente_accesorio_id,ubicacion_destino_id,estado) WHERE ubicacion_destino_id IS NOT NULL;
GO
CREATE TABLE stock.configuracion_stock_minimo
(
 configuracion_stock_minimo_id INT IDENTITY(1,1) NOT NULL,
 componente_accesorio_id INT NOT NULL,
 ubicacion_fisica_id INT NOT NULL,
 cantidad_minima DECIMAL(18,4) NOT NULL,
 row_version ROWVERSION NOT NULL,
 CONSTRAINT pk_stock_configuracion_minimo PRIMARY KEY(configuracion_stock_minimo_id),
 CONSTRAINT uq_stock_configuracion_minimo UNIQUE(componente_accesorio_id,ubicacion_fisica_id),
 CONSTRAINT fk_stock_minimo_componente FOREIGN KEY(componente_accesorio_id) REFERENCES stock.componente_accesorio(componente_accesorio_id),
 CONSTRAINT fk_stock_minimo_ubicacion FOREIGN KEY(ubicacion_fisica_id) REFERENCES org.ubicacion_fisica(ubicacion_fisica_id),
 CONSTRAINT ck_stock_minimo_cantidad CHECK(cantidad_minima>=0)
);
GO
