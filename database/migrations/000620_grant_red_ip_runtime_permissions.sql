IF DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') IS NULL RAISERROR('No existe el principal runtime requerido para Red/IP.',16,1);
GO
GRANT SELECT,INSERT,UPDATE ON OBJECT::red.vlan TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT,INSERT,UPDATE ON OBJECT::red.subred_ip TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT,INSERT,UPDATE ON OBJECT::red.pool_direccion_ip TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT,INSERT,UPDATE ON OBJECT::red.direccion_ip TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT,INSERT,UPDATE ON OBJECT::red.interfaz_red_bien TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT,INSERT,UPDATE ON OBJECT::red.asignacion_red TO [rezola_soporte_ti_dev_runtime];
