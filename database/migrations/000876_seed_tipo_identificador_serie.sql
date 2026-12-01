IF NOT EXISTS (SELECT 1 FROM inv.tipo_identificador_bien WHERE codigo = 'SERIE')
BEGIN
    INSERT inv.tipo_identificador_bien(codigo, nombre, alcance_unicidad, estado)
    VALUES ('SERIE', N'Número de serie', 'GLOBAL', 'ACTIVO');
END;
