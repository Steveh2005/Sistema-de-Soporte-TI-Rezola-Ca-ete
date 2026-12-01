/* Limpieza explícita de Fichas de Baja para reiniciar las pruebas. */
SET XACT_ABORT ON;

BEGIN TRANSACTION;

DELETE FROM sop.version_ficha_baja;
DELETE FROM sop.ficha_baja_causal;
DELETE FROM sop.ficha_baja;

COMMIT TRANSACTION;
GO
