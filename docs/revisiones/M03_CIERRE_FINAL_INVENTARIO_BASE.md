# M03 — cierre final de Inventario Base

## Alcance contractual

M03 corresponde de forma provisional a la Fase 3 — Inventario base. El alcance verificado comprende Bienes tecnológicos, catálogos consultables, características tipadas, identificadores, asignaciones, movimientos, historial, permisos, CSRF y concurrencia.

## Funcionalidades implementadas

Las migrations `000180` a `000370` y los módulos backend/frontend de Inventario implementan alta, listado, búsqueda, detalle y edición de Bienes; configuración de características; identificadores con apertura, cierre y reemplazo; asignaciones con cierre y reasignación; y movimientos con regularización, entrega, reasignación y cambio de ambiente. Las operaciones críticas están protegidas por permisos, CSRF, transacciones y `ROWVERSION` cuando corresponde.

## Pruebas y aislamiento

No se usó una base SQL para escrituras en esta revisión. La configuración disponible corresponde a la base compartida `REZOLA_SOPORTE_TI_DEV`, que está expresamente excluida para pruebas destructivas. No se proporcionó una instancia no productiva ni credenciales independientes para `REZOLA_SOPORTE_TI_M03_TEST`, por lo que no fue posible crear ni verificar una base aislada sin asumir autorización.

Se creó `scripts/m03-isolated-sql-check.mjs`. Exige la base exacta `REZOLA_SOPORTE_TI_M03_TEST`, variables de conexión exclusivas, confirmación opt-in y ausencia de personas/cuentas ajenas a fixtures `M03_IT_*`.

Las cuatro suites SQL existentes de Inventario se ejecutaron sin activar sus opt-ins: **4 archivos y 30 pruebas omitidas**, sin mutar datos. Sus guardas actuales exigen la base compartida y deben adaptarse únicamente después de provisionar el destino aislado real.

Typecheck de backend y frontend aprobados. OpenAPI aprobado: **5/5**. No se ejecutaron builds completos, integración SQL, concurrencia SQL ni E2E autenticado en esta revisión.

## E2E

Playwright usa `E2E_TEST_USERNAME` y `E2E_TEST_PASSWORD`, pero no hay una cuenta sintética autorizada con permisos efectivos de Inventario. Los roles funcionales creados para M02 tienen cero permisos por decisión institucional. No se usó Administrador ni se concedieron permisos para eludir ese control.

## Administración de catálogos

Tipos, Marcas, Modelos y Características tienen estructura y vigencia en SQL, pero no permisos institucionales aprobados ni endpoints de escritura. No se implementó CRUD administrativo. La aprobación requerida debe definir permisos separados por catálogo, operaciones de alta/edición/inactivación, auditoría y restricciones sobre referencias históricas.

## Estado final

**IMPLEMENTADO, VALIDACIÓN BLOQUEADA.** Faltan una base aislada real, adaptación de fixtures a ese destino, cuenta E2E autorizada y decisión institucional sobre CRUD administrativo de catálogos.
