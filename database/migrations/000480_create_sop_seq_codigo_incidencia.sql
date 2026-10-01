DECLARE @siguiente BIGINT;

SELECT @siguiente = ISNULL(MAX(TRY_CONVERT(BIGINT, SUBSTRING(codigo, 5, 10))), 0) + 1
FROM sop.incidencia
WHERE DATALENGTH(codigo) = 14
  AND codigo COLLATE Latin1_General_100_BIN2 LIKE 'INC-[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]';

DECLARE @sql NVARCHAR(4000) =
  N'CREATE SEQUENCE sop.seq_codigo_incidencia AS BIGINT START WITH ' +
  CONVERT(NVARCHAR(20), @siguiente) +
  N' INCREMENT BY 1 NO CYCLE;';

EXEC sp_executesql @sql;
