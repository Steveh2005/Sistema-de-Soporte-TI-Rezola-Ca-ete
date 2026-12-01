/*
   Roles para el circuito de Ficha de Baja:
   - ingeniero.tecnico conserva su código histórico, pero se presenta como Especialista.
   - jefe.uei se activa como segunda autoridad del circuito.
   No crea estados patrimoniales ni sustituye la firma institucional real.
*/
SET XACT_ABORT ON;
BEGIN TRANSACTION;

UPDATE seg.rol_sistema
SET nombre = N'Especialista',
    descripcion = N'Operación técnica y firma simulada de Fichas de Baja; requiere segunda firma del Jefe UEI.',
    estado = 'ACTIVO'
WHERE codigo = 'ingeniero.tecnico';

UPDATE seg.rol_sistema
SET nombre = N'Jefe de la UEI',
    descripcion = N'Revisión y segunda firma del circuito de Fichas de Baja de la Unidad de Estadística e Informática.',
    estado = 'ACTIVO'
WHERE codigo = 'jefe.uei';

DECLARE @especialista INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'ingeniero.tecnico');
DECLARE @informatico INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'informatico');
DECLARE @jefeUei INT = (SELECT rol_sistema_id FROM seg.rol_sistema WHERE codigo = 'jefe.uei');

/* El Especialista recibe exactamente los permisos actuales del Informático. */
INSERT seg.rol_permiso(rol_sistema_id, permiso_id)
SELECT @especialista, rp.permiso_id
FROM seg.rol_permiso rp
WHERE rp.rol_sistema_id = @informatico
  AND @especialista IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM seg.rol_permiso actual
    WHERE actual.rol_sistema_id = @especialista
      AND actual.permiso_id = rp.permiso_id
  );

/* Revisión y firma simulada de la Ficha de Baja para ambos participantes. */
INSERT seg.rol_permiso(rol_sistema_id, permiso_id)
SELECT perfiles.rol_sistema_id, p.permiso_id
FROM (SELECT @especialista AS rol_sistema_id UNION ALL SELECT @jefeUei) perfiles
JOIN seg.permiso p ON p.codigo IN (
  'soporte.fichas.pedido.revisar',
  'soporte.fichas.baja.consultar',
  'soporte.fichas.baja.generar.pdf'
)
WHERE perfiles.rol_sistema_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM seg.rol_permiso actual
    WHERE actual.rol_sistema_id = perfiles.rol_sistema_id
      AND actual.permiso_id = p.permiso_id
  );

COMMIT TRANSACTION;
GO
