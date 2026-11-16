/* v1.1 aprobado 2026-11-05: consumo atómico de Stock al confirmar Mantenimiento. */
ALTER TABLE stock.movimiento_componente ADD atencion_tecnica_id INT NULL;
GO
ALTER TABLE stock.movimiento_componente ADD CONSTRAINT fk_stock_movimiento_atencion
  FOREIGN KEY(atencion_tecnica_id) REFERENCES tec.atencion_tecnica(atencion_tecnica_id);
GO
CREATE TABLE tec.uso_componente_mantenimiento(
  uso_componente_mantenimiento_id INT IDENTITY(1,1) NOT NULL,
  atencion_tecnica_id INT NOT NULL,
  componente_accesorio_id INT NOT NULL,
  unidad_componente_id INT NULL,
  cantidad DECIMAL(18,4) NOT NULL,
  ubicacion_origen_id INT NOT NULL,
  movimiento_componente_id INT NULL,
  observaciones NVARCHAR(1000) NULL,
  row_version ROWVERSION NOT NULL,
  CONSTRAINT pk_uso_componente_mantenimiento PRIMARY KEY(uso_componente_mantenimiento_id),
  CONSTRAINT fk_uso_atencion FOREIGN KEY(atencion_tecnica_id) REFERENCES tec.atencion_tecnica(atencion_tecnica_id),
  CONSTRAINT fk_uso_componente FOREIGN KEY(componente_accesorio_id) REFERENCES stock.componente_accesorio(componente_accesorio_id),
  CONSTRAINT fk_uso_unidad FOREIGN KEY(unidad_componente_id) REFERENCES stock.unidad_componente(unidad_componente_id),
  CONSTRAINT fk_uso_ubicacion FOREIGN KEY(ubicacion_origen_id) REFERENCES org.ubicacion_fisica(ubicacion_fisica_id),
  CONSTRAINT fk_uso_movimiento FOREIGN KEY(movimiento_componente_id) REFERENCES stock.movimiento_componente(movimiento_componente_id),
  CONSTRAINT uq_uso_movimiento UNIQUE(movimiento_componente_id),
  CONSTRAINT ck_uso_cantidad CHECK(cantidad>0)
);
GO
CREATE INDEX ix_uso_atencion ON tec.uso_componente_mantenimiento(atencion_tecnica_id);
GO
INSERT seg.permiso(codigo,nombre,ambito_funcional,estado)
SELECT x.codigo,x.nombre,'stock','ACTIVO' FROM (VALUES
 ('stock.saldos.consultar',N'Consultar saldos de Stock'),
 ('stock.movimientos.consultar',N'Consultar movimientos de Stock'),
 ('stock.movimientos.registrar',N'Registrar movimientos de Stock'),
 ('stock.unidades.registrar',N'Registrar unidades de Stock'),
 ('stock.consumos.registrar',N'Registrar consumos de mantenimiento'),
 ('mantenimiento.confirmar',N'Confirmar mantenimiento'),
 ('evaluaciones.tecnicas.confirmar',N'Confirmar evaluación técnica'),
 ('soporte.incidencias.atender',N'Atender incidencias técnicas'),
 ('atenciones.tecnicas.consultar',N'Consultar atenciones técnicas')
) x(codigo,nombre) WHERE NOT EXISTS(SELECT 1 FROM seg.permiso p WHERE p.codigo=x.codigo);
GO
DECLARE @rol INT=(SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo='administrador');
INSERT seg.rol_permiso(rol_sistema_id,permiso_id)
SELECT @rol,p.permiso_id FROM seg.permiso p WHERE p.codigo IN('stock.saldos.consultar','stock.movimientos.consultar','stock.movimientos.registrar','stock.unidades.registrar','stock.consumos.registrar','mantenimiento.confirmar','evaluaciones.tecnicas.confirmar','soporte.incidencias.atender','atenciones.tecnicas.consultar')
AND NOT EXISTS(SELECT 1 FROM seg.rol_permiso rp WHERE rp.rol_sistema_id=@rol AND rp.permiso_id=p.permiso_id);
GO
GRANT SELECT, INSERT, UPDATE ON OBJECT::tec.uso_componente_mantenimiento TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT ON OBJECT::stock.movimiento_componente TO [rezola_soporte_ti_dev_runtime];
GO
