:on error exit

USE [master];
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

IF CAST(SERVERPROPERTY('IsIntegratedSecurityOnly') AS INT) <> 0
BEGIN
    RAISERROR(
        'STOP: SQL Authentication no está habilitada. No se realizará ningún cambio.',
        16,
        1
    );
    RETURN;
END;
GO

IF N'$(SPIKE_LOGIN_PASSWORD)' = N''
   OR N'$(SPIKE_LOGIN_PASSWORD)' = N'$' + N'(SPIKE_LOGIN_PASSWORD)'
BEGIN
    RAISERROR(
        'STOP: SPIKE_LOGIN_PASSWORD no está disponible en el entorno del proceso.',
        16,
        1
    );
    RETURN;
END;
GO

IF SUSER_ID(N'rezola_spike_sql2012_compat_login') IS NOT NULL
BEGIN
    RAISERROR(
        'STOP: ya existe el login rezola_spike_sql2012_compat_login.',
        16,
        1
    );
    RETURN;
END;
GO

IF DB_ID(N'REZOLA_SPIKE_SQL2012_COMPAT_DISPOSABLE') IS NOT NULL
BEGIN
    RAISERROR(
        'STOP: ya existe la base REZOLA_SPIKE_SQL2012_COMPAT_DISPOSABLE.',
        16,
        1
    );
    RETURN;
END;
GO

CREATE LOGIN [rezola_spike_sql2012_compat_login]
WITH
    PASSWORD = N'$(SPIKE_LOGIN_PASSWORD)',
    CHECK_POLICY = ON,
    CHECK_EXPIRATION = OFF,
    DEFAULT_DATABASE = [master];
GO

CREATE DATABASE [REZOLA_SPIKE_SQL2012_COMPAT_DISPOSABLE];
GO

ALTER LOGIN [rezola_spike_sql2012_compat_login]
WITH DEFAULT_DATABASE = [REZOLA_SPIKE_SQL2012_COMPAT_DISPOSABLE];
GO

USE [REZOLA_SPIKE_SQL2012_COMPAT_DISPOSABLE];
GO

CREATE USER [rezola_spike_sql2012_compat_user]
FOR LOGIN [rezola_spike_sql2012_compat_login]
WITH DEFAULT_SCHEMA = [dbo];
GO

GRANT CONNECT TO [rezola_spike_sql2012_compat_user];
GRANT CREATE SCHEMA TO [rezola_spike_sql2012_compat_user];
GRANT CREATE TABLE TO [rezola_spike_sql2012_compat_user];
GO
