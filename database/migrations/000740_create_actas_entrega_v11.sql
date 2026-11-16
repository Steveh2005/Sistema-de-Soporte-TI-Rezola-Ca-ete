IF SCHEMA_ID(N'acta') IS NULL EXEC(N'CREATE SCHEMA acta');
GO
CREATE TABLE acta.acta_entrega(
 acta_entrega_id INT IDENTITY(1,1) NOT NULL, fecha_entrega DATETIME2(0) NOT NULL,
 cuenta_entregadora_id INT NOT NULL, receptor_persona_id INT NULL, unidad_destino_id INT NOT NULL, ubicacion_destino_id INT NOT NULL,
 estado VARCHAR(15) NOT NULL CONSTRAINT df_acta_estado DEFAULT('BORRADOR'), observaciones NVARCHAR(1000) NULL,row_version ROWVERSION NOT NULL,
 CONSTRAINT pk_acta_entrega PRIMARY KEY(acta_entrega_id), CONSTRAINT fk_acta_entrega_cuenta FOREIGN KEY(cuenta_entregadora_id) REFERENCES seg.cuenta_usuario(cuenta_usuario_id),
 CONSTRAINT fk_acta_entrega_receptor FOREIGN KEY(receptor_persona_id) REFERENCES org.persona(persona_id), CONSTRAINT fk_acta_entrega_unidad FOREIGN KEY(unidad_destino_id) REFERENCES org.unidad_organizacional(unidad_organizacional_id), CONSTRAINT fk_acta_entrega_ubicacion FOREIGN KEY(ubicacion_destino_id) REFERENCES org.ubicacion_fisica(ubicacion_fisica_id),
 CONSTRAINT ck_acta_estado CHECK(estado IN('BORRADOR','PREPARADA','FORMALIZADA')));
GO
CREATE TABLE acta.detalle_acta_entrega(
 detalle_acta_entrega_id INT IDENTITY(1,1) NOT NULL,acta_entrega_id INT NOT NULL,secuencia INT NOT NULL,observaciones NVARCHAR(1000) NULL,row_version ROWVERSION NOT NULL,
 CONSTRAINT pk_detalle_acta PRIMARY KEY(detalle_acta_entrega_id),CONSTRAINT fk_detalle_acta FOREIGN KEY(acta_entrega_id) REFERENCES acta.acta_entrega(acta_entrega_id),CONSTRAINT uq_detalle_acta_secuencia UNIQUE(acta_entrega_id,secuencia));
GO
CREATE TABLE acta.detalle_acta_bien(
 detalle_acta_entrega_id INT NOT NULL,bien_tecnologico_id INT NOT NULL,condicion_snapshot VARCHAR(15) NOT NULL,
 CONSTRAINT pk_detalle_acta_bien PRIMARY KEY(detalle_acta_entrega_id),CONSTRAINT fk_detalle_acta_bien_detalle FOREIGN KEY(detalle_acta_entrega_id) REFERENCES acta.detalle_acta_entrega(detalle_acta_entrega_id),CONSTRAINT fk_detalle_acta_bien FOREIGN KEY(bien_tecnologico_id) REFERENCES inv.bien_tecnologico(bien_tecnologico_id));
GO
DECLARE @rol INT=(SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo='administrador'); IF @rol IS NULL RAISERROR('No existe rol administrador.',16,1);
DECLARE @p TABLE(codigo VARCHAR(150),nombre NVARCHAR(150)); INSERT @p VALUES('actas.entrega.consultar',N'Consultar Actas de Entrega'),('actas.entrega.crear',N'Crear Actas de Entrega'),('actas.entrega.preparar',N'Preparar Actas para firma');
INSERT seg.permiso(codigo,nombre,descripcion,ambito_funcional,estado) SELECT codigo,nombre,NULL,'actas','ACTIVO' FROM @p x WHERE NOT EXISTS(SELECT 1 FROM seg.permiso p WHERE p.codigo=x.codigo);
INSERT seg.rol_permiso(rol_sistema_id,permiso_id) SELECT @rol,p.permiso_id FROM seg.permiso p JOIN @p x ON x.codigo=p.codigo WHERE NOT EXISTS(SELECT 1 FROM seg.rol_permiso r WHERE r.rol_sistema_id=@rol AND r.permiso_id=p.permiso_id);
IF DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') IS NULL RAISERROR('No existe principal runtime.',16,1);
GRANT SELECT,INSERT,UPDATE ON OBJECT::acta.acta_entrega TO [rezola_soporte_ti_dev_runtime]; GRANT SELECT,INSERT ON OBJECT::acta.detalle_acta_entrega TO [rezola_soporte_ti_dev_runtime]; GRANT SELECT,INSERT ON OBJECT::acta.detalle_acta_bien TO [rezola_soporte_ti_dev_runtime];
GO
