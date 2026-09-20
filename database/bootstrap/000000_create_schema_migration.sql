SET NOCOUNT ON;
SET XACT_ABORT ON;

IF OBJECT_ID(N'dbo.schema_migration', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.schema_migration
    (
        migration_id VARCHAR(200) NOT NULL,
        checksum_sha256 BINARY(32) NOT NULL,
        aplicada_en_utc DATETIME2(3) NOT NULL,
        CONSTRAINT pk_schema_migration PRIMARY KEY (migration_id)
    );
END;
