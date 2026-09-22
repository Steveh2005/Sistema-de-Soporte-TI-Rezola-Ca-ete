CREATE TABLE inv.opcion_caracteristica
(
    opcion_caracteristica_id INT IDENTITY(1,1) NOT NULL,
    caracteristica_tecnica_id INT NOT NULL,
    codigo VARCHAR(100) NOT NULL,
    nombre NVARCHAR(150) NOT NULL,
    estado VARCHAR(10) NOT NULL
        CONSTRAINT df_opcion_caracteristica_estado DEFAULT ('ACTIVO'),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_opcion_caracteristica PRIMARY KEY (opcion_caracteristica_id),
    CONSTRAINT uq_opcion_caracteristica_caracteristica_codigo UNIQUE
        (caracteristica_tecnica_id, codigo),
    CONSTRAINT uq_opcion_caracteristica_id_caracteristica UNIQUE
        (opcion_caracteristica_id, caracteristica_tecnica_id),
    CONSTRAINT fk_opcion_caracteristica_caracteristica FOREIGN KEY (caracteristica_tecnica_id)
        REFERENCES inv.caracteristica_tecnica(caracteristica_tecnica_id),
    CONSTRAINT ck_opcion_caracteristica_codigo_no_vacio CHECK
        (LEN(LTRIM(RTRIM(codigo))) > 0),
    CONSTRAINT ck_opcion_caracteristica_nombre_no_vacio CHECK
        (LEN(LTRIM(RTRIM(nombre))) > 0),
    CONSTRAINT ck_opcion_caracteristica_estado CHECK (estado IN ('ACTIVO', 'INACTIVO'))
);
