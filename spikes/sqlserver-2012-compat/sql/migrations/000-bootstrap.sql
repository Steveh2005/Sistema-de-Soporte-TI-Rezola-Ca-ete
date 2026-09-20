IF SCHEMA_ID('spike_compat') IS NULL
BEGIN
    EXEC('CREATE SCHEMA spike_compat');
END;
GO

IF OBJECT_ID('spike_compat.migration_history', 'U') IS NULL
BEGIN
    CREATE TABLE spike_compat.migration_history
    (
        migration_name NVARCHAR(200) NOT NULL,
        sha256 NVARCHAR(64) NOT NULL,
        applied_at_utc DATETIME2(0) NOT NULL
            CONSTRAINT df_spike_compat_migration_applied_at DEFAULT SYSUTCDATETIME(),
        CONSTRAINT pk_spike_compat_migration_history PRIMARY KEY (migration_name)
    );
END;
GO

