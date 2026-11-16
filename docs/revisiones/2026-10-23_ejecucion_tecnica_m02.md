# M02 — ejecución técnica autorizada

Fecha: 2026-10-23. Entorno verificado: `development`, base `REZOLA_SOPORTE_TI_DEV`.

## Cambio aplicado

Se aplicó la migración aditiva `000630_seed_roles_funcionales_m02.sql`. Inserta de forma idempotente los cinco roles aprobados: `jefe.uei`, `ingeniero.tecnico`, `practicante`, `firmante.area.usuaria` y `jefe.control.patrimonial`.

La migración no altera `administrador`, no crea cuentas, no asigna roles a cuentas existentes y no crea relaciones en `seg.rol_permiso`.

| Rol | Estado | Permisos efectivos |
|---|---|---:|
| `jefe.uei` | ACTIVO | 0 |
| `ingeniero.tecnico` | ACTIVO | 0 |
| `practicante` | ACTIVO | 0 |
| `firmante.area.usuaria` | ACTIVO | 0 |
| `jefe.control.patrimonial` | ACTIVO | 0 |

El endpoint administrativo de roles expone el conteo de permisos efectivos, permitiendo que el cliente identifique roles sin autorización efectiva.

## Evidencia ejecutada

- `db:migrate:status`: sin migraciones pendientes.
- Consulta SQL directa: cinco roles activos y cero relaciones `rol_permiso` para cada uno.
- Typecheck y build de backend: aprobados.
- Typecheck y build de frontend: aprobados.
- OpenAPI aislado: aprobado.

La suite completa de backend obtuvo 91 pruebas aprobadas y 149 omitidas, pero falló por un timeout de 10 segundos en el hook OpenAPI mientras Vitest iniciaba 41 workers. El control OpenAPI aislado pasó. El timeout de la ejecución paralela debe corregirse antes de usar la suite completa como evidencia de cierre.

## Bloqueos reales

Las pruebas SQL que crean o desactivan cuentas, la del último administrador, concurrencia y navegador autenticado no se ejecutaron. `REZOLA_SOPORTE_TI_DEV` es compartida y `M02_SQL_ISOLATED=true` no acredita aislamiento por sí sola. Se necesita una base independiente, sin cuentas institucionales, con configuración explícita de prueba y fixtures `M02_IT_*`.

Los cinco roles permanecen sin permisos hasta aprobar una matriz de asignaciones y, cuando corresponda, controles verificables de ámbito, supervisión y autoridad institucional vigente.
