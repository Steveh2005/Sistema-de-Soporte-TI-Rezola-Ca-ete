# M03 — cierre técnico provisional

Correspondencia: M03 equivale provisionalmente a la Fase 3, Inventario base.

## Pruebas y aislamiento

Las suites de Inventario existentes cubren Bienes, catálogos, identificadores, asignaciones, movimientos, permisos, CSRF, `ROWVERSION`, auditoría, integridad y concurrencia. Actualmente sus fixtures están diseñadas para `REZOLA_SOPORTE_TI_DEV`; no se ejecutaron porque esa base es compartida.

El verificador `scripts/m03-isolated-sql-check.mjs` solo acepta `REZOLA_SOPORTE_TI_M03_TEST`, requiere variables separadas y `M03_SQL_ISOLATION_APPROVED=true`, y rechaza una base que tenga cuentas o personas ajenas a fixtures `M03_IT_*`. Un administrador SQL debe crear esa base no productiva, aplicar migrations y proporcionar una cuenta técnica exclusiva. No se crearon bases ni se usaron datos institucionales.

La configuración Playwright existente requiere `E2E_TEST_USERNAME` y `E2E_TEST_PASSWORD`; no había cuenta E2E funcional autorizada. Además, los cinco roles funcionales nuevos no tienen permisos efectivos, por lo cual no se puede crear una cuenta E2E no administrativa con el alcance de Inventario sin una aprobación de asignación de permisos.

## Catálogos

El modelo autoriza los catálogos y su vigencia, pero las migrations de permisos solo cubren Bienes, Identificadores, Asignaciones y Movimientos. No existen permisos aprobados para administrar Tipos, Marcas, Modelos o Características, ni endpoints de escritura correspondientes. Permanecen pendientes de aprobación los permisos mínimos separados de consulta, creación y actualización por catálogo; no se materializaron rutas, tablas ni permisos.

## Estado

**NÚCLEO FUNCIONAL IMPLEMENTADO, VALIDACIÓN INTEGRAL PENDIENTE.** Los bloqueos restantes son aislamiento SQL real, actualización de fixtures para que apunten exclusivamente a esa base, cuenta E2E autorizada y decisión institucional sobre administración de catálogos.
