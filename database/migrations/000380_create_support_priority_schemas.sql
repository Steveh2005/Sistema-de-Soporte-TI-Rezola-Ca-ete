IF NOT EXISTS (SELECT 1 FROM sys.schemas WHERE name = 'sop')
BEGIN
    EXEC(N'CREATE SCHEMA sop');
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.schemas WHERE name = 'cfg')
BEGIN
    EXEC(N'CREATE SCHEMA cfg');
END;
