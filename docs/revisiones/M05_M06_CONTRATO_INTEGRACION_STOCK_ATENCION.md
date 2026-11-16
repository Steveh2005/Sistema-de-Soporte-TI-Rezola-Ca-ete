# M05–M06 — Contrato de integración Stock y Atención Técnica

Fecha: 2026-10-24. Estado: **propuesta técnica; sin migraciones ni cambios SQL**.

## Alcance aprobado

El modelo congelado aprueba `stock.componente_accesorio`, `stock.unidad_componente`, `stock.movimiento_componente`, `stock.configuracion_stock_minimo` y `stock.reserva_componente_acta`; el módulo Stock cubre componentes, unidades, movimientos, reservas y mínimos. Los tipos de movimiento aprobados son `ENTRADA`, `ENTREGA`, `SALIDA`, `CONSUMO`, `DEVOLUCION`, `TRASLADO`, `AJUSTE` y `CAMBIO_ESTADO`. Las cantidades son positivas; el sentido lo define tipo y origen/destino. Stock actual deriva de movimientos y stock libre es stock usable menos reservas activas.

También está aprobado que `tec.uso_componente_mantenimiento` conserve mantenimiento, componente, unidad opcional, cantidad positiva, ubicación/estado fuente, movimiento generado opcional único, observaciones y `ROWVERSION`; y que confirmar Mantenimiento genere consumo y actualice técnicamente el Bien en **una misma transacción**.

Actualmente solo está materializada `stock.componente_accesorio`, junto a sus permisos de catálogo. No existen aún Unidad, Movimiento, Reserva ni Mínimo; no se debe simular saldo mediante una columna agregada.

## Integración mínima propuesta

1. El técnico registra usos de componente dentro del Mantenimiento en elaboración. Cada uso es intención de consumo, sin descontar stock.
2. La confirmación bloquea Mantenimiento, sus usos, las Unidades/Movimientos de Stock fuente y reservas activas relevantes.
3. Recalcula stock usable y libre dentro de esa misma transacción; rechaza con `422 STOCK_INSUFICIENTE` si no alcanza.
4. Inserta exactamente un `stock.movimiento_componente` de tipo `CONSUMO` por uso confirmado y persiste su id en `tec.uso_componente_mantenimiento.movimiento_componente_id`, protegido por `UNIQUE`.
5. Actualiza el efecto técnico autorizado del Bien y confirma Mantenimiento. Un reintento encuentra el mantenimiento confirmado o el vínculo único y responde `409`, sin segundo descuento.

No se propone FIFO ni reserva para mantenimiento: la única reserva aprobada es `stock.reserva_componente_acta`. La reserva preventiva de insumos para Atención Técnica **requiere aprobación institucional**.

## Contrato físico condicionado

| Tabla aprobada | Mínimo para consumo | Integridad |
|---|---|---|
| `stock.unidad_componente` | PK, FK Componente, código/serie opcionales, `ROWVERSION` | candidate key Unidad+Componente; serie no única global |
| `stock.movimiento_componente` | PK, Componente, Unidad opcional, cantidad positiva, tipo, origen/destino, fecha efectiva/registro, vínculo Mantenimiento, estado | append-only; `EFECTIVO/ANULADO`; FK a uso/Mantenimiento debe impedir doble consumo |
| `tec.uso_componente_mantenimiento` | FK a Componente/Unidad y `movimiento_componente_id` opcional UNIQUE | cantidad > 0; una vez confirmado, inmutable |
| `stock.configuracion_stock_minimo` | Componente+Ubicación, mínimo >=0 | UNIQUE compuesto |

Columnas exactas de origen/destino, estados de unidad y las FKs circulares entre Movimiento/Uso deben aprobarse en el anexo físico de M06. SQL Server 2012 puede aplicar PK/FK/CHECK/índices filtrados; la disponibilidad derivada y el orden de locks corresponden al caso de uso transaccional NestJS.

## HTTP propuesto

| Operación | Ruta | Permiso | Estado |
|---|---|---|---|
| Consultar componente/saldo derivado | `GET /componentes-accesorios`, `GET /stock/saldos` | `stock.componentes.consultar` + permiso de saldo **pendiente** | Propuesto |
| Registrar movimiento administrativo | `POST /movimientos-componentes` | permiso específico **pendiente** | Propuesto |
| Registrar uso en borrador | `POST/PATCH /atenciones-tecnicas/:id/usos-componentes` | `soporte.incidencias.atender` | Propuesto |
| Confirmar mantenimiento | `POST /mantenimientos/:id/confirmacion` | `mantenimiento.confirmar` | Ruta aprobada; permiso no materializado |

Los comandos requieren sesión, CSRF y `ROWVERSION`; la confirmación además revalida bajo locks. Errores mínimos propuestos: `STOCK_INSUFICIENTE` (422), `MANTENIMIENTO_YA_CONFIRMADO` (409), `CONCURRENCIA_REGISTRO_MODIFICADO` (409), `USO_COMPONENTE_INVALIDO` (422). Auditoría semántica: registrar uso, consumo confirmado y confirmación técnica; no guardar secretos.

## Autorización y riesgos

`soporte.incidencias.atender` está reservado para Fase 5, pero no se materializó. `mantenimiento.confirmar` sigue pendiente de aprobación, materialización y asignación de rol. Confirmar mantenimiento altera inventario y Bien: no debe quedar habilitado por un permiso de consulta o de edición de borrador.

Riesgos a resolver: saldo derivado inconsistente si se consulta fuera de lock; doble descuento por reintento; consumo de unidad individual incompatible; movimiento sin trazabilidad de Uso; y adelantar reservas no aprobadas.

## Pruebas de aceptación

- Saldo suficiente: una sola confirmación inserta un consumo por uso y actualiza el Bien.
- Saldo insuficiente: rollback completo, sin movimiento ni confirmación.
- Dos confirmaciones simultáneas: solo una tiene éxito.
- Reintento posterior: no crea segundo movimiento.
- Uso de cantidad no positiva, Componente inactivo o Unidad incompatible: rechazo.
- Sin `mantenimiento.confirmar`, sin CSRF o con versión obsoleta: denegación/conflicto.
- Historial de movimiento y auditoría muestran origen Mantenimiento.
- Ejecutar únicamente en una base SQL aislada, SQL Server 2012.

## Secuencia segura

1. Aprobar anexo físico M06 con Unidad, Movimiento, saldo derivado y permisos.
2. Implementar esa estructura mínima y sus pruebas SQL aisladas.
3. Aprobar el anexo físico M05 y materializar permisos de Atención/Confirmación.
4. Implementar borradores de Atención Técnica, que pueden desarrollarse sin consumo.
5. Integrar la confirmación transaccional M05–M06 y concurrencia.
6. Ejecutar integración SQL y E2E con cuentas sintéticas autorizadas.

No hay migraciones, permisos ni cambios de producción autorizados por este documento.
