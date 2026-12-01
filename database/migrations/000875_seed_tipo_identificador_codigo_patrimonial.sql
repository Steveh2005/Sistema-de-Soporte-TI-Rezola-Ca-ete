IF NOT EXISTS (SELECT 1 FROM inv.tipo_identificador_bien WHERE codigo = 'CODIGO_PATRIMONIAL')
BEGIN
    INSERT inv.tipo_identificador_bien(codigo, nombre, alcance_unicidad, estado)
    VALUES ('CODIGO_PATRIMONIAL', N'Código patrimonial', 'GLOBAL', 'ACTIVO');
END;
GO
