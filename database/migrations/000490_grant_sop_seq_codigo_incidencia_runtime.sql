IF DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') IS NULL
BEGIN
    RAISERROR('No existe el principal runtime requerido para el código de Incidencia.', 16, 1);
END;
GO

GRANT UPDATE ON OBJECT::sop.seq_codigo_incidencia TO [rezola_soporte_ti_dev_runtime];
