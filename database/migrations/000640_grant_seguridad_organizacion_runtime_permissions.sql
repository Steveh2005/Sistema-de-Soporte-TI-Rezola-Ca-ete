/*
  Permisos mínimos de la identidad runtime para autenticación, sesiones,
  administración de cuentas y auditoría. No concede roles institucionales
  ni permisos de servidor.
*/
IF DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') IS NULL
BEGIN
    RAISERROR('No existe el principal runtime requerido para Seguridad y Organización.', 16, 1);
END;
GO

GRANT SELECT ON OBJECT::org.persona TO [rezola_soporte_ti_dev_runtime];

GRANT SELECT ON OBJECT::seg.rol_sistema TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT ON OBJECT::seg.permiso TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT ON OBJECT::seg.rol_permiso TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT, UPDATE ON OBJECT::seg.cuenta_usuario TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT, UPDATE ON OBJECT::seg.asignacion_rol_cuenta TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT, UPDATE ON OBJECT::seg.credencial_local TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT, UPDATE ON OBJECT::seg.sesion_usuario TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT ON OBJECT::aud.registro_auditoria TO [rezola_soporte_ti_dev_runtime];
GO
