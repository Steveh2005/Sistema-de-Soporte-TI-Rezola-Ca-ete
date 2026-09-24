IF DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') IS NULL
BEGIN
    RAISERROR('No existe el principal runtime requerido para Soporte y Prioridad.', 16, 1);
END;
GO

GRANT SELECT, INSERT, UPDATE ON OBJECT::sop.solicitud_soporte TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT, UPDATE ON OBJECT::sop.clasificacion_incidencia TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT, UPDATE ON OBJECT::sop.incidencia TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT ON OBJECT::sop.cambio_estado_incidencia TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT ON OBJECT::sop.determinacion_prioridad_incidencia TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT, UPDATE ON OBJECT::cfg.politica_prioridad_incidencia TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT, UPDATE ON OBJECT::cfg.regla_politica_prioridad TO [rezola_soporte_ti_dev_runtime];
