# Estado verificable de módulos — 2026-10-24

Este registro describe el estado del árbol de trabajo local. No declara certificación para producción ni sustituye la aceptación institucional. El plan contractual disponible utiliza fases 0–13; no se encontró un plan maestro formal con códigos M00–M18.

| Referencia | Capacidad | Backend / frontend / datos | Estado real | Pendiente de cierre |
|---|---|---|---|---|
| Fase 2 / M01 | Organización y personas | Rutas, UI, auditoría y control de versión presentes | IMPLEMENTADO — VALIDACIÓN PENDIENTE | integración SQL aislada, E2E autenticado y revisión de permisos efectivos |
| Fase 2 / M02 | Usuarios, roles y autenticación | Gestión de cuentas, credenciales temporales, sesiones, CSRF y auditoría presentes | IMPLEMENTADO — VALIDACIÓN PENDIENTE | pruebas SQL aisladas; cinco roles funcionales están activos pero sin permisos por decisión institucional |
| Fase 3 / M03 | Inventario base | Bienes, identificadores, asignaciones, movimientos y consultas presentes | IMPLEMENTADO — VALIDACIÓN PENDIENTE | pruebas de persistencia/concurrencia aisladas; CRUD administrativo de catálogos sujeto a contrato/permisos |
| Fase 4 / M04 | Soporte y prioridad | Solicitudes, incidencias, políticas y motor de prioridad presentes; rutas de detalle y políticas incorporadas | IMPLEMENTADO — VALIDACIÓN PENDIENTE | pruebas UI específicas del editor, SQL aislado y E2E autenticado |
| Fase 5 / M05 | Atención técnica | Anexo físico y contrato M05–M06 documentados; no hay migración oficial M05 autorizada | BLOQUEADO POR APROBACIÓN | aprobar DDL, estados/anulación, permisos y contrato de consumo con Stock |
| Fase 6 / M06 | Stock operativo | Catálogo `stock.componente_accesorio` materializado; contrato de unidades/movimientos documentado | BLOQUEADO POR APROBACIÓN | aprobar matriz origen/destino, DDL, permisos y evidencia para compensaciones |
| Fase 8 | Fichas y documentos | Ficha de pedido, atención, fichas de soporte/baja y PDFs provisionales están presentes en el árbol | PARCIALMENTE IMPLEMENTADO | pruebas de flujo, revisión contractual de anexos y firma real |
| Fase 10 / M07 | Red/IP | VLAN, subredes, pools, IP, interfaces, asignaciones, historial y prevención de ocupación activa presentes | IMPLEMENTADO — VALIDACIÓN PENDIENTE | SQL aislado para concurrencia/IP activa, E2E y revisión de cobertura UI |
| Fase 11 | Reportes y dashboard | No hay evidencia suficiente de una implementación contractual completa en esta revisión | NO INICIADO / POR AUDITAR | localizar alcance y contrato de modelos de lectura |
| Fase 13 | Firma Perú | Arquitectura simulada/local prevista por el contrato; no existe configuración real acreditada | BLOQUEADO POR ENTORNO E INTEGRACIÓN | especificación, certificados, credenciales y ambiente no productivo de Firma Perú |

## Hechos del entorno local

- Instancia y host verificados por lectura: `Stevefx15z` / `STEVEFX15Z`.
- Base de desarrollo conectada: `REZOLA_SOPORTE_TI_DEV`; 63 migraciones reportadas, última `000630_seed_roles_funcionales_m02.sql`.
- La base aislada propuesta `REZOLA_SOPORTE_TI_INTEGRATION_TEST` no existe y la cuenta de migraciones no puede crearla.
- Ninguna prueba SQL destructiva ni E2E autenticado fue ejecutada sobre DEV.

## Validaciones realizadas en esta intervención

- `npm run typecheck`: aprobado para backend y frontend.
- `npm run build:backend` y `npm run build:frontend`: aprobados.
- `npm run openapi:check`: aprobado; 1 archivo, 5 pruebas aprobadas.
- Permanece una advertencia de Nest/OpenAPI: hay dos DTO con el nombre `FinalizarAsignacionDto`; no bloquea la generación actual, pero debe resolverse antes de una actualización mayor.

Las pruebas completas unitarias, SQL de integración y E2E no se declaran aprobadas en este documento.
