/*
   Ficha de Baja: la recomendación patrimonial solo tiene efecto después de
   las dos firmas obligatorias y secuenciales: Especialista -> Jefe UEI.
   No introduce un estado patrimonial nuevo: el efecto final sigue siendo
   BAJA_RECOMENDADA, definido por el modelo aprobado.
*/
SET XACT_ABORT ON;
BEGIN TRANSACTION;

CREATE TABLE sop.firma_ficha_baja(
  firma_ficha_baja_id BIGINT IDENTITY(1,1) NOT NULL,
  ficha_baja_id INT NOT NULL,
  paso VARCHAR(20) NOT NULL,
  cuenta_firmante_id INT NOT NULL,
  firma_data_url NVARCHAR(MAX) NOT NULL,
  posicion_x DECIMAL(5,2) NOT NULL,
  posicion_y DECIMAL(5,2) NOT NULL,
  version_ficha_baja_id BIGINT NOT NULL,
  fecha_firma DATETIME2(0) NOT NULL CONSTRAINT df_firma_fb_fecha DEFAULT SYSUTCDATETIME(),
  CONSTRAINT pk_firma_ficha_baja PRIMARY KEY(firma_ficha_baja_id),
  CONSTRAINT uq_firma_fb_paso UNIQUE(ficha_baja_id,paso),
  CONSTRAINT fk_firma_fb_ficha FOREIGN KEY(ficha_baja_id) REFERENCES sop.ficha_baja(ficha_baja_id),
  CONSTRAINT fk_firma_fb_cuenta FOREIGN KEY(cuenta_firmante_id) REFERENCES seg.cuenta_usuario(cuenta_usuario_id),
  CONSTRAINT fk_firma_fb_version FOREIGN KEY(version_ficha_baja_id) REFERENCES sop.version_ficha_baja(version_ficha_baja_id),
  CONSTRAINT ck_firma_fb_paso CHECK(paso IN ('ESPECIALISTA','JEFE_UEI')),
  CONSTRAINT ck_firma_fb_x CHECK(posicion_x BETWEEN 0 AND 100),
  CONSTRAINT ck_firma_fb_y CHECK(posicion_y BETWEEN 0 AND 100)
);
CREATE INDEX ix_firma_fb_ficha ON sop.firma_ficha_baja(ficha_baja_id,fecha_firma);

DECLARE @permisos TABLE(codigo VARCHAR(150), nombre NVARCHAR(150));
INSERT @permisos VALUES
 ('soporte.fichas.baja.firmar.especialista',N'Firmar Ficha de Baja como Especialista'),
 ('soporte.fichas.baja.firmar.jefe.uei',N'Firmar Ficha de Baja como Jefe de la UEI');
INSERT seg.permiso(codigo,nombre,descripcion,ambito_funcional,estado)
SELECT codigo,nombre,N'Paso secuencial del flujo de Ficha de Baja.','soporte','ACTIVO'
FROM @permisos origen
WHERE NOT EXISTS(SELECT 1 FROM seg.permiso actual WHERE actual.codigo=origen.codigo);

DECLARE @especialista INT=(SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo='ingeniero.tecnico');
DECLARE @jefeUei INT=(SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo='jefe.uei');
INSERT seg.rol_permiso(rol_sistema_id,permiso_id)
SELECT @especialista,p.permiso_id FROM seg.permiso p
WHERE p.codigo='soporte.fichas.baja.firmar.especialista' AND @especialista IS NOT NULL
  AND NOT EXISTS(SELECT 1 FROM seg.rol_permiso rp WHERE rp.rol_sistema_id=@especialista AND rp.permiso_id=p.permiso_id);
INSERT seg.rol_permiso(rol_sistema_id,permiso_id)
SELECT @jefeUei,p.permiso_id FROM seg.permiso p
WHERE p.codigo='soporte.fichas.baja.firmar.jefe.uei' AND @jefeUei IS NOT NULL
  AND NOT EXISTS(SELECT 1 FROM seg.rol_permiso rp WHERE rp.rol_sistema_id=@jefeUei AND rp.permiso_id=p.permiso_id);

GRANT SELECT,INSERT ON OBJECT::sop.firma_ficha_baja TO [rezola_soporte_ti_dev_runtime];
COMMIT TRANSACTION;
GO
