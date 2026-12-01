/* Reafirma el acceso operativo del Administrador sin conceder firmas delegadas. */
SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @administrador INT = (
  SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'administrador' AND estado = 'ACTIVO'
);
IF @administrador IS NULL
  THROW 51000, 'No existe el rol Administrador activo.', 1;

INSERT seg.rol_permiso(rol_sistema_id, permiso_id)
SELECT @administrador, permiso.permiso_id
FROM seg.permiso permiso
WHERE permiso.codigo IN (
  'actas.entrega.consultar',
  'actas.entrega.crear',
  'actas.entrega.preparar',
  'soporte.fichas.pedido.consultar',
  'soporte.fichas.pedido.crear',
  'soporte.fichas.pedido.actualizar',
  'soporte.fichas.pedido.atender',
  'soporte.fichas.pedido.definir.requisito.fs',
  'soporte.fichas.soporte.consultar',
  'soporte.fichas.soporte.crear',
  'soporte.fichas.soporte.actualizar',
  'soporte.fichas.soporte.generar.pdf'
)
AND NOT EXISTS (
  SELECT 1 FROM seg.rol_permiso existente
  WHERE existente.rol_sistema_id = @administrador
    AND existente.permiso_id = permiso.permiso_id
);

COMMIT TRANSACTION;
GO
