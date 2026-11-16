# Pruebas de integración — estado y ejecución segura

Fecha de corte: 2026-10-27. Las filas indican ejecución real, no intención.

| Área | Prueba | Ejecutada | Resultado | Evidencia / bloqueo |
|---|---|---:|---|---|
| Contratos API | OpenAPI | Sí | APROBADA | `npm run openapi:check`; ejecución dirigida: 5/5 pruebas |
| Compilación | Typecheck backend y frontend | Sí | APROBADA | `npm run typecheck` |
| Compilación | Build backend y frontend | Sí | APROBADA | `npm run build` |
| Backend | Suite unitaria completa | No certificada | BLOQUEADA OPERATIVAMENTE | se inició, pero la salida completa no finalizó de forma verificable en esta sesión; requiere reejecución con reporter compatible y registro del resumen |
| Frontend | Suite unitaria completa | No | PENDIENTE | requiere ejecución y resumen verificable |
| M01–M04/M07 | Integración SQL, transacciones, ROWVERSION y concurrencia | No | BLOQUEADA POR ENTORNO | no existe base aislada autorizada |
| M05/M06 | Reglas unitarias focalizadas | Sí | APROBADAS | `atencion-tecnica.unit.test.ts` y `stock-operativo.unit.test.ts`: 4/4; cubren Incidencia coherente en M05 y consumo M06 con saldo bloqueado/insuficiente. |
| M05 | Integración SQL de Atención Técnica | Sí | APROBADA | 2026-10-27: `atencion-tecnica-sql.integration.test.ts` contra SQL Server TEST validó el rechazo de Incidencia de otro Bien sin persistencia y el conflicto de `rowversion` en mantenimiento. |
| M06 | Integración SQL de consumo/Stock | Sí | APROBADA | 2026-10-27: `stock-concurrency-sql.integration.test.ts` comprobó en SQL Server que `UPDLOCK,HOLDLOCK` serializa el último saldo; el segundo consumo observa saldo cero después del primero. |
| E2E | Flujos autenticados M03, M04, M08–M11 y M13 | Sí | APROBADA | 2026-10-28: ejecución completa Playwright previa 6/6; suite M13 ampliada 3/3 valida redirección de Reportes, PDF provisional de Acta (`%PDF-`) y creación/listado de borrador en `REZOLA_SOPORTE_TI_INTEGRATION_TEST`. |

## Base aislada obligatoria

Solo se permite escribir en `REZOLA_SOPORTE_TI_INTEGRATION_TEST` después de crearla vacía mediante el script [create_rezola_integration_test.sql](../../database/scripts/create_rezola_integration_test.sql), provisionar identidades con [provision_rezola_integration_test_logins.sql](../../database/scripts/provision_rezola_integration_test_logins.sql), configurar `.env.integration-test.local` fuera de Git y validar `REZOLA_SQL_TEST_APPROVED=true`.

Las guardas M02 y M03 existentes aceptan únicamente sus nombres cerrados (`REZOLA_SOPORTE_TI_M02_TEST` y `REZOLA_SOPORTE_TI_M03_TEST`). Antes de reutilizar la base consolidada, cada suite debe adoptar una lista explícita que incluya solo el destino verificado; no se aceptará un patrón general como `*TEST`.

## Secuencia posterior

1. Verificar nombre de servidor/base y que las fixtures tengan prefijo `Mxx_IT_` antes de cada suite.
2. Ejecutar pruebas SQL, concurrencia y E2E sin usar DEV ni datos institucionales.
