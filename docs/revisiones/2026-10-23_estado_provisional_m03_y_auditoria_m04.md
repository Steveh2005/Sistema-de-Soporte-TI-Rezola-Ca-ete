# Estado provisional M03 y auditoría inicial M04

## M03 — correspondencia provisional con Fase 3, Inventario base

**Estado: NÚCLEO FUNCIONAL IMPLEMENTADO, VALIDACIÓN INTEGRAL PENDIENTE.**

El núcleo de Bienes, identificadores, asignaciones, movimientos, características tipadas, concurrencia, permisos, CSRF y auditoría está implementado sobre las migrations `000180` a `000370`. No se declara listo para producción.

Pendientes obligatorios: pruebas SQL de integración en base aislada, E2E autenticado y CRUD administrativo de catálogos. Este último requiere aprobación de permisos y contratos; los catálogos hoy se exponen para consulta en formularios, sin mutaciones administrativas aprobadas.

## M04 — correspondencia provisional con Fase 4, Soporte y prioridad

El nombre contractual disponible es **Fase 4 — Soporte y prioridad**. Incluye Solicitudes, Incidencias, cambios de estado, clasificaciones, política de prioridad de 27 reglas, cálculo y ajuste manual.

Las migrations `000380` a `000490` materializan schemas, solicitudes, incidencias, historial append-only, políticas, reglas, determinaciones, permisos y secuencia de código. Existen módulos backend `soporte` y `prioridad`, y frontend `soporte` con listados, detalle, formularios de solicitud/incidencia, selección de Bien y Unidad, y controles por permiso.

Los endpoints existentes cubren consulta y alta de solicitudes/incidencias, edición de impacto/severidad y Bien, cambios de estado, ajuste de prioridad, clasificación y administración de políticas/reglas. No se identificó una brecha funcional inequívoca que pueda implementarse sin una auditoría más detallada de los criterios de aceptación y sin alterar contratos ya existentes.

La validación integral de M04 requiere igualmente integración SQL aislada, concurrencia y E2E autenticado.
