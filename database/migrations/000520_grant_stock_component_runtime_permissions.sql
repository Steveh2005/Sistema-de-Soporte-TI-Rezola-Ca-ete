IF DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') IS NULL
BEGIN
    RAISERROR('No existe el principal runtime requerido para Stock.', 16, 1);
END;
GO

GRANT SELECT, INSERT, UPDATE ON OBJECT::stock.componente_accesorio
    TO [rezola_soporte_ti_dev_runtime];
GO
