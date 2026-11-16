/* v1.1: campos de evaluación y causales del formato institucional de Ficha de Baja. */
ALTER TABLE sop.ficha_baja ADD recomendacion VARCHAR(15) NULL;
GO
ALTER TABLE sop.ficha_baja ADD CONSTRAINT ck_ficha_baja_recomendacion
  CHECK (recomendacion IS NULL OR recomendacion IN ('DAR_DE_BAJA','RECUPERAR','REASIGNAR'));
GO
CREATE TABLE sop.ficha_baja_causal(
  ficha_baja_id INT NOT NULL,
  codigo VARCHAR(30) NOT NULL,
  detalle_otros NVARCHAR(1000) NULL,
  CONSTRAINT pk_ficha_baja_causal PRIMARY KEY(ficha_baja_id,codigo),
  CONSTRAINT fk_ficha_baja_causal_ficha FOREIGN KEY(ficha_baja_id)
    REFERENCES sop.ficha_baja(ficha_baja_id),
  CONSTRAINT ck_ficha_baja_causal_codigo CHECK (codigo IN (
    'EXCEDENCIA','OBSOLESCENCIA_TECNICA','REPARACION_ONEROSA','SINIESTRO_DESTRUCCION',
    'REPOSICION','CHATARRA','RAEE','OTROS')),
  CONSTRAINT ck_ficha_baja_causal_otros CHECK (
    (codigo='OTROS' AND LEN(LTRIM(RTRIM(ISNULL(detalle_otros,N''))))>0)
    OR (codigo<>'OTROS' AND detalle_otros IS NULL))
);
GO
CREATE INDEX ix_ficha_baja_causal_codigo ON sop.ficha_baja_causal(codigo);
GO
GRANT SELECT, INSERT, UPDATE, DELETE ON OBJECT::sop.ficha_baja_causal TO [rezola_soporte_ti_dev_runtime];
GO
