:on error exit

USE [master];
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

IF DB_ID(N'REZOLA_SPIKE_SQL2012_COMPAT_DISPOSABLE') IS NOT NULL
BEGIN
    ALTER DATABASE [REZOLA_SPIKE_SQL2012_COMPAT_DISPOSABLE]
        SET SINGLE_USER
        WITH ROLLBACK IMMEDIATE;

    DROP DATABASE [REZOLA_SPIKE_SQL2012_COMPAT_DISPOSABLE];
END;
GO
IF SUSER_ID(N'rezola_spike_sql2012_compat_login') IS NOT NULL
BEGIN
    DROP LOGIN [rezola_spike_sql2012_compat_login];
END;
GO

IF DB_ID(N'REZOLA_SPIKE_SQL2012_COMPAT_DISPOSABLE') IS NOT NULL
BEGIN
    RAISERROR(
        'FAIL: la base desechable continúa existiendo después del cleanup.',
        16,
        1
    );
    RETURN;
END;
GO

IF SUSER_ID(N'rezola_spike_sql2012_compat_login') IS NOT NULL
BEGIN
    RAISERROR(
        'FAIL: el login temporal continúa existiendo después del cleanup.',
        16,
        1
    );
    RETURN;
END;
GO
