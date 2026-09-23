IF DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') IS NULL
BEGIN
    RAISERROR('No existe el principal runtime requerido para Inventario.', 16, 1);
END;
GO

GRANT SELECT ON OBJECT::inv.tipo_elemento_tecnologico TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT ON OBJECT::inv.marca TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT ON OBJECT::inv.modelo_tecnologico TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT ON OBJECT::inv.unidad_medida TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT ON OBJECT::inv.caracteristica_tecnica TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT ON OBJECT::inv.tipo_elemento_caracteristica TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT ON OBJECT::inv.opcion_caracteristica TO [rezola_soporte_ti_dev_runtime];

GRANT SELECT, INSERT, UPDATE ON OBJECT::inv.bien_tecnologico TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT, UPDATE ON OBJECT::inv.valor_caracteristica_bien TO [rezola_soporte_ti_dev_runtime];
