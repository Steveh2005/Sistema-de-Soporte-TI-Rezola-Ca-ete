/*
  Actas de Entrega: dos participantes reales y separados.
  - ENTREGADOR: personal de Informática asignado al turno del día del Acta.
  - RECEPTOR: empleado responsable del bien, identificado por su propia cuenta.
  La segunda firma dispara la formalización; no se concede suplantación a
  Administrador ni a Jefe UEI.
*/
SET XACT_ABORT ON;
BEGIN TRANSACTION;

CREATE TABLE acta.firma_acta_entrega(
  firma_acta_entrega_id BIGINT IDENTITY(1,1) NOT NULL,
  acta_entrega_id INT NOT NULL,
  paso VARCHAR(15) NOT NULL,
  cuenta_firmante_id INT NOT NULL,
  firma_data_url NVARCHAR(MAX) NOT NULL,
  fecha_firma DATETIME2(0) NOT NULL CONSTRAINT df_firma_acta_entrega_fecha DEFAULT SYSUTCDATETIME(),
  CONSTRAINT pk_firma_acta_entrega PRIMARY KEY(firma_acta_entrega_id),
  CONSTRAINT uq_firma_acta_entrega_paso UNIQUE(acta_entrega_id,paso),
  CONSTRAINT fk_firma_acta_entrega_acta FOREIGN KEY(acta_entrega_id) REFERENCES acta.acta_entrega(acta_entrega_id),
  CONSTRAINT fk_firma_acta_entrega_cuenta FOREIGN KEY(cuenta_firmante_id) REFERENCES seg.cuenta_usuario(cuenta_usuario_id),
  CONSTRAINT ck_firma_acta_entrega_paso CHECK(paso IN('ENTREGADOR','RECEPTOR'))
);
CREATE INDEX ix_firma_acta_entrega_acta ON acta.firma_acta_entrega(acta_entrega_id,fecha_firma);

DECLARE @permisos TABLE(codigo VARCHAR(150),nombre NVARCHAR(150),descripcion NVARCHAR(1000));
INSERT @permisos VALUES
 ('actas.entrega.firmar.entregador',N'Firmar Acta de Entrega como entregador',N'Solo el personal de Informática registrado como entregador y programado en el turno del Acta.'),
 ('actas.entrega.firmar.receptor',N'Firmar Acta de Entrega como receptor',N'Solo el empleado receptor consignado en el Acta puede confirmar la recepción.');
INSERT seg.permiso(codigo,nombre,descripcion,ambito_funcional,estado)
SELECT codigo,nombre,descripcion,'actas','ACTIVO' FROM @permisos origen
WHERE NOT EXISTS(SELECT 1 FROM seg.permiso actual WHERE actual.codigo=origen.codigo);

DECLARE @entregador TABLE(rol_sistema_id INT);
INSERT @entregador
SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo IN('ingeniero.tecnico','informatico');
INSERT seg.rol_permiso(rol_sistema_id,permiso_id)
SELECT r.rol_sistema_id,p.permiso_id
FROM @entregador r JOIN seg.permiso p ON p.codigo='actas.entrega.firmar.entregador'
WHERE NOT EXISTS(SELECT 1 FROM seg.rol_permiso x WHERE x.rol_sistema_id=r.rol_sistema_id AND x.permiso_id=p.permiso_id);

DECLARE @receptor TABLE(rol_sistema_id INT);
INSERT @receptor
SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo IN('usuario','firmante.area.usuaria');
INSERT seg.rol_permiso(rol_sistema_id,permiso_id)
SELECT r.rol_sistema_id,p.permiso_id
FROM @receptor r JOIN seg.permiso p ON p.codigo='actas.entrega.firmar.receptor'
WHERE NOT EXISTS(SELECT 1 FROM seg.rol_permiso x WHERE x.rol_sistema_id=r.rol_sistema_id AND x.permiso_id=p.permiso_id);

GRANT SELECT,INSERT ON OBJECT::acta.firma_acta_entrega TO [rezola_soporte_ti_dev_runtime];
COMMIT TRANSACTION;
GO
