/*
  Ejecutar manualmente en SSMS, conectado a Stevefx15z con una cuenta sysadmin local.
  No ejecutar contra producción. No copia datos de REZOLA_SOPORTE_TI_DEV.
*/
USE master;
GO

IF DB_ID(N'REZOLA_SOPORTE_TI_INTEGRATION_TEST') IS NOT NULL
BEGIN
    RAISERROR(N'REZOLA_SOPORTE_TI_INTEGRATION_TEST ya existe. Revise su contenido antes de cualquier acción.', 16, 1);
    RETURN;
END;
GO

CREATE DATABASE REZOLA_SOPORTE_TI_INTEGRATION_TEST;
GO

ALTER DATABASE REZOLA_SOPORTE_TI_INTEGRATION_TEST SET COMPATIBILITY_LEVEL = 110;
ALTER DATABASE REZOLA_SOPORTE_TI_INTEGRATION_TEST SET RECOVERY SIMPLE;
GO

USE REZOLA_SOPORTE_TI_INTEGRATION_TEST;
GO

SELECT @@SERVERNAME AS server_name, DB_NAME() AS database_name,
       compatibility_level
FROM sys.databases WHERE name = DB_NAME();
GO

/*
  Cree o asigne después una cuenta técnica exclusiva con permisos mínimos de migración
  únicamente sobre esta base. No reutilice ni eleve la cuenta de DEV.
  Luego aplique database/bootstrap/000000_create_schema_migration.sql y las migrations
  mediante el runner oficial; no copie tablas ni datos desde DEV.
*/
