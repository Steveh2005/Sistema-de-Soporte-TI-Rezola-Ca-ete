# Auditoría técnica integral REZOLA

Fecha: 2026-10-24. Alcance: revisión estática y ejecuciones no destructivas contra el repositorio local y `REZOLA_SOPORTE_TI_INTEGRATION_TEST`. No se modificó código funcional, migraciones, DEV ni producción durante esta auditoría.

## A. Resumen ejecutivo

Estado general: el typecheck de backend y frontend, los builds que finalizaron y OpenAPI finalizaron correctamente. La conexión runtime y migrador fue verificada exclusivamente contra TEST; hay 65 migraciones y cero pendientes. No se confirmó un defecto funcional crítico o alto durante esta intervención.

Hallazgos: P0 0; P1 0; P2 0; P3 2. Hay un bloqueo de ejecución: las suites completas Vitest de frontend y backend no finalizaron antes del límite de la sesión y dejaron procesos hijos, que fueron detenidos por PID identificado. Esto es un bloqueo de evidencia, no un fallo funcional confirmado.

El detalle de Incidencia fue revisado: `mapDetalle` entrega `unidadSolicitante` al nivel documentado, y existe prueba de integración de regresión. No se reproduce el defecto histórico `data.unidadSolicitante.nombre` con el E2E previamente ejecutado.

## B. Pruebas ejecutadas

| Comando / verificación | Entorno | Resultado | Evidencia |
|---|---|---|---|
| `npm run typecheck` | Local | Aprobado | Backend y frontend terminaron con código 0. |
| `npm run build --workspace=@rezola/backend` | Local | Aprobado | Terminó antes de la validación E2E M04. |
| `npm run build --workspace=@rezola/frontend` | Local | Aprobado con advertencia | Build completado; Vite informa chunk principal mayor de 500 kB. |
| `npm run openapi:check` | Local | Aprobado, 5 casos | `test/openapi.test.ts`: 1 archivo, 5 casos. |
| `support-priority-read-model.integration.test.ts` con opt-in | TEST | Aprobado, 4 casos | Verifica read models de Solicitud e Incidencia, incluido `unidadSolicitante`. |
| Estado de migraciones | TEST | Aprobado | 65 aplicadas, 0 pendientes. |
| Verificación runtime/migrador | TEST | Aprobado | Servidor `Stevefx15z`, base TEST; runtime 46 tablas visibles, migrador 52. Compatibilidad 110. |
| Suite frontend completa | Local | Interrumpida / no concluyente | Vitest no finalizó en la ventana de ejecución y dejó procesos hijos. |
| Suite backend completa | Local | Interrumpida / no concluyente | Misma condición; no se cuentan casos como aprobados. |

Nota: compatibilidad SQL 110 no equivale a certificación contra una instancia real de SQL Server 2012.

## C. Hallazgos

### AUD-001 — P3 — BLOQUEO DE ENTORNO

- Módulo: infraestructura de pruebas.
- Evidencia: `npm run test --workspace=@rezola/frontend` y el equivalente backend iniciaron Vitest pero no terminaron dentro de la ventana; quedaron procesos `npm/vitest` identificados y detenidos por PID.
- Impacto: no permite actualizar el total verificable de suites completas en esta sesión.
- Reproducción: ejecutar ambas suites completas bajo un límite de proceso corto.
- Causa probable: consumo/acumulación de recursos de Vitest/JSDOM o duración superior al límite de ejecución, no defecto funcional demostrado.
- Recomendación: ejecutar por archivo o grupo en un runner sin límite corto y conservar el reporte final de Vitest.

### AUD-002 — P3 — ADVERTENCIA DE RENDIMIENTO

- Módulo: frontend.
- Archivo: artefacto de build Vite.
- Evidencia: build finalizado con advertencia de chunk minificado superior a 500 kB (bundle principal ~584 kB sin comprimir).
- Impacto: posible carga inicial más lenta; no bloquea la apertura de la aplicación.
- Recomendación: revisar code splitting tras cerrar defectos funcionales; no modificar límites solo para ocultar la advertencia.

## D. Integración frontend/backend

- Incidencia: el DTO declara `unidadSolicitante`; el mapper actual en `apps/backend/src/modules/soporte/application/incidencia.service.ts` la entrega tanto en resumen como detalle. La integración SQL focalizada aprobó.
- Solicitud → Incidencia, Bien → Incidencia, Prioridad e historiales tienen evidencia parcial mediante la prueba SQL de read model y E2E previos; no se reejecutó el conjunto integral durante esta auditoría.
- Red/IP y Fichas UEI: no se detectó incompatibilidad nueva por revisión estática; falta reejecución E2E completa en esta auditoría.

## E. Seguridad

- Confirmado: `.env.integration-test.local` está ignorado por `.gitignore` (`*.local`).
- Confirmado: controladores revisados aplican sesión, permisos y CSRF en mutaciones de Inventario, Soporte, Prioridad, Red/IP y Fichas.
- Confirmado: backend se enlaza a `127.0.0.1` en el arranque local revisado.
- Riesgo a revisar antes de producción: el endpoint administrativo de creación/restablecimiento expone una contraseña temporal al administrador autorizado. Es consistente con el flujo de entrega temporal, pero requiere verificación manual de transporte HTTPS, política de no persistencia en cliente y auditoría de acceso. No se clasificó como vulnerabilidad confirmada.
- No se detectaron secretos versionados en el patrón estático aplicado; el análisis no sustituye secret scanning especializado ni revisión de historial Git.

## F. Cobertura

- Confirmado ahora: compilación, OpenAPI, migraciones TEST, conexión de ambas cuentas técnicas y read model M04.
- Evidencia previa no recontada: pruebas unitarias históricas, SQL M02–M04 y E2E existentes.
- Pendiente: ejecución final por archivo de todas las suites frontend/backend; E2E completo de todos los módulos; pruebas manuales autenticadas; auditoría de rendimiento y seguridad dinámica.

## G. Bloqueos contractuales

M05 y M06 no son bugs: permanecen pendientes las decisiones de DDL, movimientos, saldo por ubicación, permisos separados, confirmación y autoridad institucional, descritas en `M05_M06_MATRIZ_UNICA_APROBACIONES_PENDIENTES.md`. No se deben crear migraciones ni habilitar consumos/confirmaciones hasta contar con aprobación formal.

## H. Plan de corrección / continuación

1. Ejecutar Vitest por archivo, registrando resultados sin duplicar casos.
2. Reejecutar Playwright existente contra TEST y documentar cada spec.
3. Investigar el ciclo de vida de workers si las suites siguen dejando procesos.
4. Atender la advertencia de bundle solo como mejora de rendimiento.
5. Mantener M05/M06 bloqueados hasta aprobar la matriz institucional.

## I. Resumen para ChatGPT

Auditoría de solo lectura realizada el 2026-10-24 sobre REZOLA. No se modificaron DEV, producción, migraciones ni código funcional. Typecheck backend/frontend, build backend, build frontend y OpenAPI terminaron correctamente; OpenAPI aprobó 5 casos. El build frontend emitió una advertencia no bloqueante por bundle principal mayor de 500 kB. TEST fue verificado exclusivamente en Stevefx15z: 65 migraciones aplicadas, 0 pendientes, runtime y migrador apuntan a `REZOLA_SOPORTE_TI_INTEGRATION_TEST`. La compatibilidad 110 no certifica SQL Server 2012 real.

No hay P0, P1 ni P2 confirmados. Hay dos P3: (1) suites completas Vitest frontend/backend no finalizaron dentro de la ventana y dejaron procesos hijos, por lo cual los totales actuales no deben declararse aprobados; la recomendación es ejecutar por archivo en un runner sin límite corto. (2) advertencia de bundle frontend >500 kB, mejora de rendimiento no bloqueante. Se confirmó que la corrección previa de M04 está presente: el detalle de Incidencia expone `unidadSolicitante` al nivel esperado y la prueba SQL focalizada aprobó 4 casos. No se detectaron secretos versionados en la búsqueda estática aplicada; `.env.integration-test.local` está ignorado. Mutaciones revisadas usan sesión, permiso y CSRF. El endpoint autorizado de credenciales temporales devuelve la contraseña temporal al administrador: requiere revisión de entrega HTTPS/no persistencia antes de producción, pero no se clasificó como vulnerabilidad confirmada.

Falta ejecutar de forma verificable las suites completas por archivo, E2E integral y pruebas manuales autenticadas. M05/M06 continúan como bloqueos contractuales, no bugs: no hay autorización para DDL final, movimientos de Stock, saldo por ubicación, permisos, consumos ni confirmaciones.
