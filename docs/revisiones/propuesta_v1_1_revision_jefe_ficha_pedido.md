# v1.1 — Revisión de Ficha de Pedido por jefe de unidad

Estado: aprobado por solicitud explícita del usuario para desarrollo y pruebas.

## Alcance

La revisión del jefe se modela como una decisión independiente de `sop.ficha_pedido`.
No se agregan estados nuevos a la Ficha de Pedido; se conservan `PENDIENTE`, `EN_PROCESO` y `ATENDIDO`.

## Decisión

Cada ficha podrá registrar una decisión vigente del jefe de la unidad:

- `APROBADA`;
- `RECHAZADA`.

La decisión debe conservar la cuenta revisora, fecha UTC, observación y referencia de la ficha.
Las decisiones anteriores no se eliminan; se conservan como historial auditable.

## Reglas iniciales

- Solo una decisión vigente por ficha.
- Registrar una nueva decisión invalida la vigente mediante historial, sin borrar registros.
- La aprobación o rechazo no altera automáticamente el estado operativo de la ficha.
- El backend valida que el revisor tenga autoridad para la unidad solicitante.
- La autoridad se acredita mediante una función institucional vigente de jefatura.
- También se admite una asignación explícita y vigente del jefe a la unidad solicitante.
- La cuenta administradora no obtiene aprobación automática por su rol; debe cumplir una de las dos reglas de autoridad anteriores.
- La operación debe ser transaccional, idempotente y protegida por `ROWVERSION` cuando corresponda.

## Pendiente de implementación

La siguiente fase debe agregar la migración SQL, repositorio, casos de uso, endpoints, permisos, interfaz del jefe y pruebas de concurrencia/auditoría.
