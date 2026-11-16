/* M10 / v1.1 approved for development: FS drafts and provisional PDFs only. */
ALTER TABLE sop.ficha_pedido ADD requiere_ficha_soporte BIT NULL;
GO

CREATE TABLE sop.ficha_soporte_tecnico(
 ficha_soporte_tecnico_id INT IDENTITY(1,1) NOT NULL,
 ficha_pedido_id INT NOT NULL,
 bien_tecnologico_id INT NULL,
 componente_accesorio_id INT NULL,
 identificacion_manual NVARCHAR(300) NULL,
 caracteristicas_manual NVARCHAR(2000) NULL,
 fecha_intervencion DATE NOT NULL,
 problema_reportado NVARCHAR(4000) NULL,
 diagnostico NVARCHAR(4000) NULL,
 trabajo_realizado NVARCHAR(4000) NULL,
 solucion_resultado NVARCHAR(4000) NULL,
 observaciones NVARCHAR(1000) NULL,
 estado VARCHAR(15) NOT NULL CONSTRAINT df_fs_estado DEFAULT 'BORRADOR',
 cuenta_elaboradora_id INT NOT NULL,
 fecha_creacion DATETIME2(0) NOT NULL CONSTRAINT df_fs_fecha_creacion DEFAULT SYSUTCDATETIME(),
 fecha_actualizacion DATETIME2(0) NOT NULL CONSTRAINT df_fs_fecha_actualizacion DEFAULT SYSUTCDATETIME(),
 row_version ROWVERSION NOT NULL,
 CONSTRAINT pk_ficha_soporte_tecnico PRIMARY KEY(ficha_soporte_tecnico_id),
 CONSTRAINT fk_fs_fp FOREIGN KEY(ficha_pedido_id) REFERENCES sop.ficha_pedido(ficha_pedido_id),
 CONSTRAINT fk_fs_bien FOREIGN KEY(bien_tecnologico_id) REFERENCES inv.bien_tecnologico(bien_tecnologico_id),
 CONSTRAINT fk_fs_componente FOREIGN KEY(componente_accesorio_id) REFERENCES stock.componente_accesorio(componente_accesorio_id),
 CONSTRAINT fk_fs_cuenta FOREIGN KEY(cuenta_elaboradora_id) REFERENCES seg.cuenta_usuario(cuenta_usuario_id),
 CONSTRAINT ck_fs_estado CHECK(estado IN ('BORRADOR')),
 CONSTRAINT ck_fs_referencia CHECK((bien_tecnologico_id IS NOT NULL AND componente_accesorio_id IS NULL) OR (bien_tecnologico_id IS NULL AND componente_accesorio_id IS NOT NULL) OR (bien_tecnologico_id IS NULL AND componente_accesorio_id IS NULL AND LEN(LTRIM(RTRIM(ISNULL(identificacion_manual,N''))))>0))
);
GO
CREATE INDEX ix_fs_ficha_pedido ON sop.ficha_soporte_tecnico(ficha_pedido_id,fecha_creacion DESC);
GO
CREATE TABLE sop.version_ficha_soporte_tecnico(
 version_ficha_soporte_tecnico_id BIGINT IDENTITY(1,1) NOT NULL,
 ficha_soporte_tecnico_id INT NOT NULL,
 numero_version INT NOT NULL,
 contenido_snapshot NVARCHAR(MAX) NOT NULL,
 clave_almacenamiento VARCHAR(500) NOT NULL,
 hash_sha256 VARBINARY(32) NOT NULL,
 fecha_generacion DATETIME2(0) NOT NULL CONSTRAINT df_version_fs_fecha DEFAULT SYSUTCDATETIME(),
 cuenta_generadora_id INT NOT NULL,
 CONSTRAINT pk_version_fs PRIMARY KEY(version_ficha_soporte_tecnico_id),
 CONSTRAINT uq_version_fs_numero UNIQUE(ficha_soporte_tecnico_id,numero_version),
 CONSTRAINT uq_version_fs_clave UNIQUE(clave_almacenamiento),
 CONSTRAINT fk_version_fs_ficha FOREIGN KEY(ficha_soporte_tecnico_id) REFERENCES sop.ficha_soporte_tecnico(ficha_soporte_tecnico_id),
 CONSTRAINT fk_version_fs_cuenta FOREIGN KEY(cuenta_generadora_id) REFERENCES seg.cuenta_usuario(cuenta_usuario_id),
 CONSTRAINT ck_version_fs_numero CHECK(numero_version>0)
);
GO
DECLARE @rol INT=(SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo='administrador');
IF @rol IS NULL RAISERROR('No existe rol administrador.',16,1);
DECLARE @p TABLE(codigo VARCHAR(150),nombre NVARCHAR(150));
INSERT @p VALUES('soporte.fichas.pedido.definir.requisito.fs',N'Definir requisito de Ficha de Soporte'),('soporte.fichas.soporte.consultar',N'Consultar Fichas de Soporte'),('soporte.fichas.soporte.crear',N'Crear Fichas de Soporte'),('soporte.fichas.soporte.actualizar',N'Actualizar Fichas de Soporte'),('soporte.fichas.soporte.generar.pdf',N'Generar PDF provisional de Ficha de Soporte');
INSERT seg.permiso(codigo,nombre,descripcion,ambito_funcional,estado) SELECT codigo,nombre,NULL,'soporte','ACTIVO' FROM @p x WHERE NOT EXISTS(SELECT 1 FROM seg.permiso p WHERE p.codigo=x.codigo);
INSERT seg.rol_permiso(rol_sistema_id,permiso_id) SELECT @rol,p.permiso_id FROM seg.permiso p JOIN @p x ON x.codigo=p.codigo WHERE NOT EXISTS(SELECT 1 FROM seg.rol_permiso r WHERE r.rol_sistema_id=@rol AND r.permiso_id=p.permiso_id);
IF DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') IS NULL RAISERROR('No existe el principal runtime.',16,1);
GRANT SELECT,INSERT,UPDATE ON OBJECT::sop.ficha_pedido TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT,INSERT,UPDATE ON OBJECT::sop.ficha_soporte_tecnico TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT,INSERT ON OBJECT::sop.version_ficha_soporte_tecnico TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT ON OBJECT::inv.bien_tecnologico TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT ON OBJECT::stock.componente_accesorio TO [rezola_soporte_ti_dev_runtime];
GO
