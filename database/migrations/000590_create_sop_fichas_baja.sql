/* M11 / v1.1 approved for development. No patrimonial effect is produced here. */
ALTER TABLE sop.ficha_pedido ADD requiere_ficha_baja BIT NULL;
GO
CREATE TABLE sop.ficha_baja(
 ficha_baja_id INT IDENTITY(1,1) NOT NULL, ficha_pedido_id INT NOT NULL,
 bien_tecnologico_id INT NULL, componente_accesorio_id INT NULL,
 identificacion_manual NVARCHAR(300) NULL, caracteristicas_manual NVARCHAR(2000) NULL,
 fecha_evaluacion DATE NOT NULL, diagnostico NVARCHAR(4000) NULL,
 justificacion_baja NVARCHAR(4000) NULL, observaciones NVARCHAR(1000) NULL,
 estado VARCHAR(15) NOT NULL CONSTRAINT df_fb_estado DEFAULT 'BORRADOR',
 cuenta_elaboradora_id INT NOT NULL, fecha_creacion DATETIME2(0) NOT NULL CONSTRAINT df_fb_fecha DEFAULT SYSUTCDATETIME(),
 fecha_actualizacion DATETIME2(0) NOT NULL CONSTRAINT df_fb_actualizacion DEFAULT SYSUTCDATETIME(), row_version ROWVERSION NOT NULL,
 CONSTRAINT pk_ficha_baja PRIMARY KEY(ficha_baja_id),
 CONSTRAINT fk_fb_fp FOREIGN KEY(ficha_pedido_id) REFERENCES sop.ficha_pedido(ficha_pedido_id),
 CONSTRAINT fk_fb_bien FOREIGN KEY(bien_tecnologico_id) REFERENCES inv.bien_tecnologico(bien_tecnologico_id),
 CONSTRAINT fk_fb_componente FOREIGN KEY(componente_accesorio_id) REFERENCES stock.componente_accesorio(componente_accesorio_id),
 CONSTRAINT fk_fb_cuenta FOREIGN KEY(cuenta_elaboradora_id) REFERENCES seg.cuenta_usuario(cuenta_usuario_id),
 CONSTRAINT ck_fb_estado CHECK(estado IN ('BORRADOR')),
 CONSTRAINT ck_fb_objeto CHECK((bien_tecnologico_id IS NOT NULL AND componente_accesorio_id IS NULL) OR (bien_tecnologico_id IS NULL AND componente_accesorio_id IS NOT NULL) OR (bien_tecnologico_id IS NULL AND componente_accesorio_id IS NULL AND LEN(LTRIM(RTRIM(ISNULL(identificacion_manual,N''))))>0))
);
GO
CREATE INDEX ix_fb_fp ON sop.ficha_baja(ficha_pedido_id,fecha_creacion DESC);
GO
CREATE TABLE sop.version_ficha_baja(
 version_ficha_baja_id BIGINT IDENTITY(1,1) NOT NULL,ficha_baja_id INT NOT NULL,numero_version INT NOT NULL,
 contenido_snapshot NVARCHAR(MAX) NOT NULL,clave_almacenamiento VARCHAR(500) NOT NULL,hash_sha256 VARBINARY(32) NOT NULL,
 fecha_generacion DATETIME2(0) NOT NULL CONSTRAINT df_vfb_fecha DEFAULT SYSUTCDATETIME(),cuenta_generadora_id INT NOT NULL,
 CONSTRAINT pk_version_fb PRIMARY KEY(version_ficha_baja_id),CONSTRAINT uq_version_fb UNIQUE(ficha_baja_id,numero_version),CONSTRAINT uq_version_fb_clave UNIQUE(clave_almacenamiento),
 CONSTRAINT fk_vfb_fb FOREIGN KEY(ficha_baja_id) REFERENCES sop.ficha_baja(ficha_baja_id),CONSTRAINT fk_vfb_cuenta FOREIGN KEY(cuenta_generadora_id) REFERENCES seg.cuenta_usuario(cuenta_usuario_id),CONSTRAINT ck_vfb_num CHECK(numero_version>0)
);
GO
DECLARE @rol INT=(SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo='administrador'); IF @rol IS NULL RAISERROR('No existe rol administrador.',16,1);
DECLARE @p TABLE(codigo VARCHAR(150),nombre NVARCHAR(150));
INSERT @p VALUES('soporte.fichas.pedido.definir.requisito.fb',N'Definir requisito de Ficha de Baja'),('soporte.fichas.baja.consultar',N'Consultar Fichas de Baja'),('soporte.fichas.baja.crear',N'Crear Fichas de Baja'),('soporte.fichas.baja.actualizar',N'Actualizar Fichas de Baja'),('soporte.fichas.baja.generar.pdf',N'Generar PDF provisional de Ficha de Baja');
INSERT seg.permiso(codigo,nombre,descripcion,ambito_funcional,estado) SELECT codigo,nombre,NULL,'soporte','ACTIVO' FROM @p x WHERE NOT EXISTS(SELECT 1 FROM seg.permiso p WHERE p.codigo=x.codigo);
INSERT seg.rol_permiso(rol_sistema_id,permiso_id) SELECT @rol,p.permiso_id FROM seg.permiso p JOIN @p x ON x.codigo=p.codigo WHERE NOT EXISTS(SELECT 1 FROM seg.rol_permiso r WHERE r.rol_sistema_id=@rol AND r.permiso_id=p.permiso_id);
IF DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') IS NULL RAISERROR('No existe principal runtime.',16,1);
GRANT SELECT,INSERT,UPDATE ON OBJECT::sop.ficha_pedido TO [rezola_soporte_ti_dev_runtime]; GRANT SELECT,INSERT,UPDATE ON OBJECT::sop.ficha_baja TO [rezola_soporte_ti_dev_runtime]; GRANT SELECT,INSERT ON OBJECT::sop.version_ficha_baja TO [rezola_soporte_ti_dev_runtime];
GO
