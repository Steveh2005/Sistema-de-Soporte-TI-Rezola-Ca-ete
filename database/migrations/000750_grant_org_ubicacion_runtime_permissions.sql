IF DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') IS NULL
    RAISERROR('No existe principal runtime.', 16, 1);
GO

GRANT SELECT ON OBJECT::org.ubicacion_fisica TO [rezola_soporte_ti_dev_runtime];
GO
