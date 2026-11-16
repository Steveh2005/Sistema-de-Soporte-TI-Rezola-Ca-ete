IF DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') IS NULL RAISERROR('No existe principal runtime.',16,1);
GO
GRANT SELECT,INSERT,UPDATE ON OBJECT::stock.unidad_componente TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT,INSERT ON OBJECT::stock.movimiento_componente TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT,INSERT,UPDATE ON OBJECT::stock.configuracion_stock_minimo TO [rezola_soporte_ti_dev_runtime];
GO
