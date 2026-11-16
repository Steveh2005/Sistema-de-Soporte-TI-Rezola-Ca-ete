IF DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') IS NULL RAISERROR('No existe el principal runtime requerido para Atención Técnica.',16,1);
GO
GRANT SELECT, INSERT, UPDATE ON OBJECT::tec.atencion_tecnica TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT, UPDATE ON OBJECT::tec.mantenimiento TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT, UPDATE ON OBJECT::tec.evaluacion_tecnica TO [rezola_soporte_ti_dev_runtime];
GO
