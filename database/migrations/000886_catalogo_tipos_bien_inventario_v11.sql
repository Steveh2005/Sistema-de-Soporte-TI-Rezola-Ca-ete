/* Catálogo institucional de tipos de bien tecnológico. */
SET XACT_ABORT ON;

BEGIN TRANSACTION;

DECLARE @tipos TABLE (
    codigo NVARCHAR(50) NOT NULL,
    nombre NVARCHAR(150) NOT NULL
);

INSERT INTO @tipos (codigo, nombre)
VALUES
    (N'MONITOR', N'MONITOR'),
    (N'TECLADO', N'TECLADO'),
    (N'PC', N'PC'),
    (N'MOUSE', N'MOUSE'),
    (N'IMPRESORA', N'IMPRESORA'),
    (N'TICKETERA', N'TICKETERA'),
    (N'TELEFONO', N'TELÉFONO'),
    (N'RELOJ', N'RELOJ'),
    (N'ESTABILIZADOR', N'ESTABILIZADOR'),
    (N'LECTOR_DNI_ELECTRONICO', N'LECTOR DE DNI ELECTRONICO'),
    (N'LAPTOP', N'LAPTOP'),
    (N'PROYECTOR', N'PROYECTOR'),
    (N'COMPAQ', N'COMPAQ');

UPDATE tipo
SET estado = CASE
    WHEN EXISTS (
        SELECT 1 FROM @tipos catalogo
        WHERE UPPER(catalogo.codigo) = UPPER(tipo.codigo)
           OR UPPER(catalogo.nombre) = UPPER(tipo.nombre)
    ) THEN 'ACTIVO'
    ELSE 'INACTIVO'
END
FROM inv.tipo_elemento_tecnologico AS tipo;

INSERT INTO inv.tipo_elemento_tecnologico (codigo, nombre, estado)
SELECT catalogo.codigo, catalogo.nombre, 'ACTIVO'
FROM @tipos AS catalogo
WHERE NOT EXISTS (
    SELECT 1
    FROM inv.tipo_elemento_tecnologico AS tipo
    WHERE UPPER(tipo.codigo) = UPPER(catalogo.codigo)
       OR UPPER(tipo.nombre) = UPPER(catalogo.nombre)
);

COMMIT TRANSACTION;
GO
