# Aprobación v1.1 — Integración Atención Técnica y Stock

**Aprobado por el usuario:** 2026-11-05.

- El saldo se deriva por Componente y Ubicación.
- Solo una Unidad en estado `NORMAL` puede consumirse por Mantenimiento.
- Los movimientos son append-only; las reversiones autorizadas se registran como compensaciones.
- Cada uso registrado genera un solo movimiento `CONSUMO` al confirmar el Mantenimiento, dentro de la misma transacción.
- Se materializan permisos separados para saldos, movimientos, unidades, consumos, atención y confirmaciones. Se asignan inicialmente solo al rol Administrador.
- Una Atención confirmada no se anula en v1.

La confirmación de una Evaluación no ocasiona baja patrimonial. La de Mantenimiento rechaza saldo insuficiente y no registra un descuento parcial.
