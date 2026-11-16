/* El registro manual de un modelo conserva el catálogo normalizado:
   crea o reutiliza inv.modelo_tecnologico para el Tipo y Marca elegidos. */
IF DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') IS NULL
    RAISERROR('No existe el principal runtime requerido.', 16, 1);
GO
GRANT INSERT ON OBJECT::inv.modelo_tecnologico TO [rezola_soporte_ti_dev_runtime];
GO
