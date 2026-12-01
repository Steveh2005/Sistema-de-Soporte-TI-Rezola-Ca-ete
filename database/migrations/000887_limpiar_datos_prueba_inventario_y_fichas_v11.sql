/*
  Limpieza solicitada para iniciar pruebas con un caso real.
  Conserva catálogos, personas, cuentas, permisos, horarios y organización.
  No elimina auditoría ni estructura.
*/
SET XACT_ABORT ON;

BEGIN TRANSACTION;

/* Actas de entrega y sus detalles. */
DELETE FROM acta.detalle_acta_componente;
DELETE FROM acta.detalle_acta_bien;
DELETE FROM acta.detalle_acta_entrega;
DELETE FROM acta.acta_entrega;

/* Fichas y todas sus dependencias documentales/operativas. */
DELETE FROM sop.version_ficha_baja;
DELETE FROM sop.ficha_baja_causal;
DELETE FROM sop.ficha_baja;
DELETE FROM sop.version_ficha_soporte_tecnico;
DELETE FROM sop.ficha_soporte_tecnico;
DELETE FROM sop.revision_ficha_pedido;
DELETE FROM sop.participante_atencion_ficha_pedido;
DELETE FROM sop.intervencion_ficha_pedido;
DELETE FROM sop.atencion_ficha_pedido;
DELETE FROM sop.archivo_ficha_pedido;
DELETE FROM sop.ficha_pedido;

/* Bienes, componentes y trazabilidad de inventario de prueba. */
DELETE FROM tec.evaluacion_tecnica;
DELETE FROM tec.mantenimiento;
DELETE FROM tec.uso_componente_mantenimiento;
DELETE FROM tec.atencion_tecnica;
DELETE FROM sop.determinacion_prioridad_incidencia;
DELETE FROM sop.cambio_estado_incidencia;
DELETE FROM sop.incidencia;
DELETE FROM sop.solicitud_soporte;
DELETE FROM sw.instalacion_software;
DELETE FROM sw.asignacion_licencia;
DELETE FROM tec.evaluacion_tecnica;
DELETE FROM tec.mantenimiento;
DELETE FROM tec.uso_componente_mantenimiento;
DELETE FROM tec.atencion_tecnica;
DELETE FROM red.interfaz_red_bien;
DELETE FROM inv.valor_caracteristica_bien;
DELETE FROM inv.identificador_bien;
DELETE FROM inv.movimiento_bien;
DELETE FROM inv.asignacion_bien;
DELETE FROM inv.bien_tecnologico;
DELETE FROM stock.valor_caracteristica_componente;
DELETE FROM stock.unidad_componente;
DELETE FROM stock.componente_accesorio;

COMMIT TRANSACTION;
GO
