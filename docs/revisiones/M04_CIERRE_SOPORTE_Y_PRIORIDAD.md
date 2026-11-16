# M04 — Soporte y Prioridad: estado técnico

Fecha: 2026-10-24. Estado: **M04 — NÚCLEO FUNCIONAL IMPLEMENTADO, VALIDACIÓN INTEGRAL PENDIENTE.**

## Implementado y comprobado

- Solicitudes de soporte, primera incidencia atómica, consultas y actualización de Unidad.
- Incidencias: consulta, modificación de impacto/severidad e identificación de Bien con `ROWVERSION`.
- Transiciones explícitas y cadena append-only de estados.
- Prioridad calculada, ajuste manual con motivo obligatorio y cadena append-only de determinaciones.
- Detalle navegable de Incidencia en `/soporte/incidencias/:incidenciaId`: muestra la Solicitud, estado, prioridad vigente, origen calculado/manual y los historiales devueltos por el servidor.
- La edición visual envía la versión o la secuencia requerida por cada comando y muestra el conflicto de concurrencia de forma comprensible.
- Las acciones se ocultan sin el permiso correspondiente; la autorización y CSRF siguen siendo exigidos por NestJS.
- Administración visual de Políticas: consulta, creación y edición de BORRADOR, creación y edición de Reglas, contador de completitud y activación de BORRADOR con 27 Reglas.

## Evidencia ejecutada

| Verificación | Resultado |
|---|---|
| Typecheck backend | Aprobado |
| Build backend | Aprobado |
| Typecheck frontend | Aprobado |
| Build frontend | Aprobado |
| Unitarias M04 (`support-priority*.unit`) | 35 aprobadas en 3 archivos |
| API frontend de soporte | 2 aprobadas |
| OpenAPI | 5 aprobadas |
| Integración SQL / concurrencia real | No ejecutada: no existe una base M04 aislada autorizada |
| E2E autenticado | No ejecutado: no existe cuenta E2E autorizada con permisos M04 |

## Diferencia a corregir antes del cierre

`GET /api/v1/incidencias/:id` ya documenta `historialEstado` e `historialPrioridad` mediante DTOs explícitos. La regeneración del cliente OpenAPI queda pendiente de ejecutarse contra el backend de desarrollo cuando esté disponible.

Las pruebas de interfaz específicas para creación de borrador, edición de regla, contador 27/27, duplicidad, permiso y activación todavía no se implementaron. Las reglas de dominio correspondientes sí están cubiertas por las 35 pruebas unitarias backend; falta cubrir la interacción React de forma aislada.

## Prerrequisitos para validación integral

1. Provisionar una base SQL Server aislada, con migraciones oficiales y sin datos institucionales.
2. Ejecutar pruebas de integración y concurrencia contra esa única base, con fixtures sintéticas identificables.
3. Disponer de una cuenta E2E con permisos M04 expresamente aprobados.
4. Completar y probar la pantalla de administración de políticas antes de declarar M04 cerrado.
