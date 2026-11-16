/*
  Ejecutar manualmente en SSMS como administrador local de SQL Server.
  Destino exclusivo: REZOLA_SOPORTE_TI_INTEGRATION_TEST.
  No ejecutar contra REZOLA_SOPORTE_TI_DEV ni producción.

  Reemplace los dos marcadores de contraseña por secretos distintos y robustos
  antes de ejecutar. No guarde este archivo con contraseñas reales.
*/
USE master;
GO

IF DB_ID(N'REZOLA_SOPORTE_TI_INTEGRATION_TEST') IS NULL
BEGIN
    RAISERROR(N'No existe REZOLA_SOPORTE_TI_INTEGRATION_TEST.', 16, 1);
    RETURN;
END;
GO

IF SUSER_ID(N'rezola_soporte_ti_integration_migrator') IS NULL
BEGIN
    CREATE LOGIN [rezola_soporte_ti_integration_migrator]
        WITH PASSWORD =N'__REEMPLAZAR_CON_SECRETO_MIGRATOR__',
             CHECK_POLICY = ON,
             CHECK_EXPIRATION = ON;
END;
GO

IF SUSER_ID(N'rezola_soporte_ti_integration_runtime') IS NULL
BEGIN
    CREATE LOGIN [rezola_soporte_ti_integration_runtime]
        WITH PASSWORD = N'__REEMPLAZAR_CON_SECRETO_RUNTIME__',
             CHECK_POLICY = ON,
             CHECK_EXPIRATION = ON;
END;
GO

USE REZOLA_SOPORTE_TI_INTEGRATION_TEST;
GO

IF USER_ID(N'rezola_soporte_ti_integration_migrator') IS NULL
    CREATE USER [rezola_soporte_ti_integration_migrator]
        FOR LOGIN [rezola_soporte_ti_integration_migrator];
GO

/*
  El runner debe crear esquemas, objetos y GRANTs en una base vacía. db_owner
  se limita estrictamente a esta base aislada; no se concede en master ni DEV.
*/
IF NOT EXISTS
(
    SELECT 1
    FROM sys.database_role_members drm
    INNER JOIN sys.database_principals r ON r.principal_id = drm.role_principal_id
    INNER JOIN sys.database_principals m ON m.principal_id = drm.member_principal_id
    WHERE r.name = N'db_owner' AND m.name = N'rezola_soporte_ti_integration_migrator'
)
    ALTER ROLE [db_owner] ADD MEMBER [rezola_soporte_ti_integration_migrator];
GO

/* Las migrations oficiales usan este principal histórico como destinatario de GRANT. */
IF USER_ID(N'rezola_soporte_ti_dev_runtime') IS NULL
    CREATE USER [rezola_soporte_ti_dev_runtime]
        FOR LOGIN [rezola_soporte_ti_integration_runtime];
GO

SELECT
    @@SERVERNAME AS server_name,
    DB_NAME() AS database_name,
    USER_NAME() AS executing_user,
    DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_integration_migrator') AS migrator_user_id,
    DATABASE_PRINCIPAL_ID(N'rezola_soporte_ti_dev_runtime') AS runtime_user_id;
GO
