ALTER TABLE inv.tipo_identificador_bien DROP CONSTRAINT ck_tipo_identificador_bien_alcance_unicidad;
ALTER TABLE inv.tipo_identificador_bien ADD CONSTRAINT ck_tipo_identificador_bien_alcance_unicidad
    CHECK (alcance_unicidad IN ('NINGUNA', 'GLOBAL', 'ANUAL'));
GO

IF NOT EXISTS (SELECT 1 FROM inv.tipo_identificador_bien WHERE codigo = 'INVENTARIO')
BEGIN
    INSERT inv.tipo_identificador_bien(codigo, nombre, alcance_unicidad, estado)
    VALUES ('INVENTARIO', N'Código de inventario', 'ANUAL', 'ACTIVO');
END;
GO
