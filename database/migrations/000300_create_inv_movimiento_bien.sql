CREATE TABLE inv.movimiento_bien
(
    movimiento_bien_id INT IDENTITY(1,1) NOT NULL,
    bien_tecnologico_id INT NOT NULL,
    secuencia INT NOT NULL,
    tipo_movimiento VARCHAR(35) NOT NULL,
    fecha_efectiva DATETIME2(0) NOT NULL,
    fecha_registro DATETIME2(0) NOT NULL
        CONSTRAINT df_movimiento_bien_fecha_registro DEFAULT (SYSUTCDATETIME()),
    unidad_origen_id INT NULL,
    ubicacion_origen_id INT NULL,
    unidad_destino_id INT NOT NULL,
    ubicacion_destino_id INT NOT NULL,
    motivo NVARCHAR(1000) NULL,
    observaciones NVARCHAR(1000) NULL,
    CONSTRAINT pk_movimiento_bien PRIMARY KEY (movimiento_bien_id),
    CONSTRAINT fk_movimiento_bien_bien FOREIGN KEY (bien_tecnologico_id)
        REFERENCES inv.bien_tecnologico(bien_tecnologico_id),
    CONSTRAINT fk_movimiento_bien_unidad_origen FOREIGN KEY (unidad_origen_id)
        REFERENCES org.unidad_organizacional(unidad_organizacional_id),
    CONSTRAINT fk_movimiento_bien_ubicacion_origen FOREIGN KEY (ubicacion_origen_id)
        REFERENCES org.ubicacion_fisica(ubicacion_fisica_id),
    CONSTRAINT fk_movimiento_bien_unidad_destino FOREIGN KEY (unidad_destino_id)
        REFERENCES org.unidad_organizacional(unidad_organizacional_id),
    CONSTRAINT fk_movimiento_bien_ubicacion_destino FOREIGN KEY (ubicacion_destino_id)
        REFERENCES org.ubicacion_fisica(ubicacion_fisica_id),
    CONSTRAINT uq_movimiento_bien_secuencia UNIQUE (bien_tecnologico_id, secuencia),
    CONSTRAINT ck_movimiento_bien_secuencia CHECK (secuencia >= 1),
    CONSTRAINT ck_movimiento_bien_tipo CHECK
        (tipo_movimiento IN (
            'ENTREGA', 'REASIGNACION', 'TRASLADO_TEMPORAL_SOPORTE',
            'RETORNO_AREA', 'RETORNO_DEFINITIVO_SOPORTE', 'CAMBIO_AMBIENTE',
            'REGULARIZACION_INICIAL'
        )),
    CONSTRAINT ck_movimiento_bien_inicio CHECK
        ((secuencia = 1 AND tipo_movimiento = 'REGULARIZACION_INICIAL')
         OR (secuencia > 1 AND tipo_movimiento <> 'REGULARIZACION_INICIAL')),
    CONSTRAINT ck_movimiento_bien_origen CHECK
        ((tipo_movimiento = 'REGULARIZACION_INICIAL'
          AND unidad_origen_id IS NULL AND ubicacion_origen_id IS NULL)
         OR (tipo_movimiento <> 'REGULARIZACION_INICIAL'
          AND unidad_origen_id IS NOT NULL AND ubicacion_origen_id IS NOT NULL))
);
GO

CREATE INDEX ix_movimiento_bien_bien_secuencia_desc
    ON inv.movimiento_bien(bien_tecnologico_id, secuencia DESC);
GO

CREATE INDEX ix_movimiento_bien_bien_fecha_efectiva
    ON inv.movimiento_bien(bien_tecnologico_id, fecha_efectiva, secuencia);
