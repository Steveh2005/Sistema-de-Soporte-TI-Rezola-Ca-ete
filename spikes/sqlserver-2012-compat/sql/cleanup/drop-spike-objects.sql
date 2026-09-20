IF OBJECT_ID('spike_compat.technical_record', 'U') IS NOT NULL
    DROP TABLE spike_compat.technical_record;

IF OBJECT_ID('spike_compat.technical_resource', 'U') IS NOT NULL
    DROP TABLE spike_compat.technical_resource;

IF OBJECT_ID('spike_compat.technical_parent', 'U') IS NOT NULL
    DROP TABLE spike_compat.technical_parent;

IF OBJECT_ID('spike_compat.migration_history', 'U') IS NOT NULL
    DROP TABLE spike_compat.migration_history;

IF SCHEMA_ID('spike_compat') IS NOT NULL
    EXEC('DROP SCHEMA spike_compat');

