ALTER TABLE seg.credencial_local
    ADD fecha_expiracion_temporal DATETIME2(0) NULL;
GO

ALTER TABLE seg.credencial_local
    ADD CONSTRAINT ck_credencial_local_expiracion_temporal
    CHECK (fecha_expiracion_temporal IS NULL OR fecha_expiracion_temporal > fecha_cambio);
GO
