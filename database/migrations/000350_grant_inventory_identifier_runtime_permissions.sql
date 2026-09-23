IF DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') IS NULL
BEGIN
    RAISERROR('No existe el principal runtime requerido para Identificadores de Inventario.', 16, 1);
END;
GO

GRANT SELECT ON OBJECT::inv.tipo_identificador_bien TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT, UPDATE ON OBJECT::inv.identificador_bien TO [rezola_soporte_ti_dev_runtime];
