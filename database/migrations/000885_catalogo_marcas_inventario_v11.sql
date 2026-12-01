/*
  Catálogo institucional de marcas para bienes tecnológicos.
  La marca de prueba se inactiva para conservar referencias históricas.
*/
SET XACT_ABORT ON;

BEGIN TRANSACTION;

DECLARE @marcas TABLE (
    nombre NVARCHAR(150) NOT NULL
);

INSERT INTO @marcas (nombre)
VALUES
    (N'CISCO'),
    (N'EPSON'),
    (N'HP'),
    (N'XEROX'),
    (N'LOGITECH'),
    (N'LG'),
    (N'MEDICAL HEALTH'),
    (N'MICROSOFT'),
    (N'CDP'),
    (N'TEROS'),
    (N'FURZA'),
    (N'POWER LITE'),
    (N'ADVANCE'),
    (N'MICRONICS'),
    (N'NOC'),
    (N'HALUX'),
    (N'PRESARIO CQ43'),
    (N'COMPAQ'),
    (N'OMEGA'),
    (N'SAMSUNG'),
    (N'AVR OUTLETS');

UPDATE inv.marca
SET estado = 'INACTIVO'
WHERE nombre = N'Rezola Demo';

UPDATE marca
SET estado = 'ACTIVO'
FROM inv.marca AS marca
INNER JOIN @marcas AS catalogo
    ON UPPER(marca.nombre) = UPPER(catalogo.nombre);

INSERT INTO inv.marca (nombre, estado)
SELECT catalogo.nombre, 'ACTIVO'
FROM @marcas AS catalogo
WHERE NOT EXISTS (
    SELECT 1
    FROM inv.marca AS marca
    WHERE UPPER(marca.nombre) = UPPER(catalogo.nombre)
);

COMMIT TRANSACTION;
GO
