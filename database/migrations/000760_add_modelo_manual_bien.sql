IF COL_LENGTH('inv.bien_tecnologico','modelo_manual') IS NULL
BEGIN
  ALTER TABLE inv.bien_tecnologico ADD modelo_manual NVARCHAR(200) NULL;
END;
GO
