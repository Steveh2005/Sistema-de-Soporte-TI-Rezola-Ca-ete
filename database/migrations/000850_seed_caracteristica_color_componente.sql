/* COLOR es una caracteristica tecnica ya contemplada por el modelo v1.0.
   Se usa para componentes/accesorios sin duplicar una columna de color. */
IF NOT EXISTS (SELECT 1 FROM inv.caracteristica_tecnica WHERE codigo = 'COLOR')
BEGIN
    INSERT inv.caracteristica_tecnica(codigo, nombre, descripcion, tipo_valor, estado)
    VALUES ('COLOR', N'Color', N'Color predominante del componente o accesorio.', 'TEXTO', 'ACTIVO');
END;
GO
