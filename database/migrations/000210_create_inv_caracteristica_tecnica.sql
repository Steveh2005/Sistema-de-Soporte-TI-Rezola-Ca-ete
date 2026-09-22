CREATE TABLE inv.caracteristica_tecnica
(
    caracteristica_tecnica_id INT IDENTITY(1,1) NOT NULL,
    codigo VARCHAR(100) NOT NULL,
    nombre NVARCHAR(150) NOT NULL,
    descripcion NVARCHAR(1000) NULL,
    tipo_valor VARCHAR(10) NOT NULL,
    unidad_medida_id INT NULL,
    estado VARCHAR(10) NOT NULL
        CONSTRAINT df_caracteristica_tecnica_estado DEFAULT ('ACTIVO'),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_caracteristica_tecnica PRIMARY KEY (caracteristica_tecnica_id),
    CONSTRAINT uq_caracteristica_tecnica_codigo UNIQUE (codigo),
    CONSTRAINT fk_caracteristica_tecnica_unidad_medida FOREIGN KEY (unidad_medida_id)
        REFERENCES inv.unidad_medida(unidad_medida_id),
    CONSTRAINT ck_caracteristica_tecnica_codigo_no_vacio CHECK
        (LEN(LTRIM(RTRIM(codigo))) > 0),
    CONSTRAINT ck_caracteristica_tecnica_nombre_no_vacio CHECK
        (LEN(LTRIM(RTRIM(nombre))) > 0),
    CONSTRAINT ck_caracteristica_tecnica_tipo_valor CHECK
        (tipo_valor IN ('TEXTO', 'ENTERO', 'DECIMAL', 'BOOLEANO', 'FECHA', 'OPCION')),
    CONSTRAINT ck_caracteristica_tecnica_unidad_medida CHECK
        (unidad_medida_id IS NULL OR tipo_valor IN ('ENTERO', 'DECIMAL')),
    CONSTRAINT ck_caracteristica_tecnica_estado CHECK (estado IN ('ACTIVO', 'INACTIVO'))
);
GO

CREATE INDEX ix_caracteristica_tecnica_nombre
    ON inv.caracteristica_tecnica(nombre);
GO

CREATE INDEX ix_caracteristica_tecnica_unidad_medida
    ON inv.caracteristica_tecnica(unidad_medida_id)
    WHERE unidad_medida_id IS NOT NULL;
