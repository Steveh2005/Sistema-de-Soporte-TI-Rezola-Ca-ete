/*
  Lectura mínima requerida por los casos de uso de Soporte para obtener
  la criticidad configurada de la unidad solicitante. No concede permisos
  institucionales ni capacidades de administración.
*/
IF DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') IS NULL
BEGIN
    RAISERROR('No existe el principal runtime requerido para la consulta de unidad organizacional.', 16, 1);
END;
GO

GRANT SELECT ON OBJECT::org.unidad_organizacional TO [rezola_soporte_ti_dev_runtime];
GO
