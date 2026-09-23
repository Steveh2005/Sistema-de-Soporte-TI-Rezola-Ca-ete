IF DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') IS NULL
BEGIN
    RAISERROR('No existe el principal runtime requerido para Asignaciones y Movimientos de Inventario.', 16, 1);
END;
GO

GRANT SELECT, INSERT, UPDATE ON OBJECT::inv.asignacion_bien TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT ON OBJECT::inv.movimiento_bien TO [rezola_soporte_ti_dev_runtime];
