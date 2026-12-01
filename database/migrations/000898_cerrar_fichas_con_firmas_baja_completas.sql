/*
  Reconciliación de desarrollo: antes del cierre automático, algunas Fichas de Pedido
  completaron ambas firmas de su Ficha de Baja y permanecieron EN_PROCESO.
  No crea estados ni modifica documentos/firmas; solo corrige la proyección de cierre.
*/
SET XACT_ABORT ON;
BEGIN TRANSACTION;

UPDATE fp
SET estado = 'ATENDIDO'
FROM sop.ficha_pedido fp
WHERE fp.estado = 'EN_PROCESO'
  AND EXISTS (
    SELECT 1
    FROM sop.ficha_baja fb
    WHERE fb.ficha_pedido_id = fp.ficha_pedido_id
  )
  AND NOT EXISTS (
    SELECT 1
    FROM sop.ficha_baja fb
    WHERE fb.ficha_pedido_id = fp.ficha_pedido_id
      AND (
        NOT EXISTS (SELECT 1 FROM sop.firma_ficha_baja fe WHERE fe.ficha_baja_id = fb.ficha_baja_id AND fe.paso = 'ESPECIALISTA')
        OR NOT EXISTS (SELECT 1 FROM sop.firma_ficha_baja fj WHERE fj.ficha_baja_id = fb.ficha_baja_id AND fj.paso = 'JEFE_UEI')
      )
  );

COMMIT TRANSACTION;
GO
