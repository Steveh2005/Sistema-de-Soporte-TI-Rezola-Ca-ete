# Entorno SQL local de integración

Verificado por consulta de solo lectura el 2026-10-24:

- Servidor y host cliente: `Stevefx15z`; la instancia configurada corresponde al mismo equipo.
- Base de desarrollo conectada: `REZOLA_SOPORTE_TI_DEV`.
- `REZOLA_SOPORTE_TI_INTEGRATION_TEST` no existe.
- La cuenta de migraciones no es sysadmin y no tiene `CREATE ANY DATABASE`.

## Creación manual autorizable

Ejecutar [create_rezola_integration_test.sql](../../database/scripts/create_rezola_integration_test.sql) en SSMS con una cuenta administrativa local. El script aborta si el nombre ya existe, crea una base vacía, la deja en compatibilidad SQL Server 2012 (`110`) y no copia datos de DEV.

Después crear una cuenta técnica exclusiva limitada a la nueva base, guardar sus credenciales solamente en `.env.integration-test.local` usando `.env.integration-test.example` como plantilla y ejecutar el bootstrap/migrador oficial. Nunca poner esas credenciales en Git.

## Guardas de pruebas

M02 y M03 mantienen guardas cerradas: aceptan exclusivamente `REZOLA_SOPORTE_TI_M02_TEST` y `REZOLA_SOPORTE_TI_M03_TEST`. No deben relajarse a un patrón `*TEST`.

Para usar la base consolidada propuesta, cada suite debe adoptar una lista cerrada y explícita que incluya únicamente `REZOLA_SOPORTE_TI_INTEGRATION_TEST`, comprobar `REZOLA_SQL_TEST_APPROVED=true`, verificar `DB_NAME()` y rechazar cuentas/personas ajenas a fixtures. Esa adaptación aún no se aplica para no alterar guardas existentes sin ejecutar sus pruebas.

## Ejecución posterior

1. Aplicar las 63 migraciones mediante `database/scripts/migrate/run.mjs` con `MIGRATION_SQL_DATABASE=REZOLA_SOPORTE_TI_INTEGRATION_TEST`.
2. Ejecutar el verificador de aislamiento nuevo antes de cualquier suite que escriba.
3. Ejecutar M02/M03 solo después de adaptar sus guardas mediante la lista explícita; M04/M05/M06 cuando sus migraciones y permisos estén aprobados.
4. Usar exclusivamente fixtures sintéticas con prefijos de módulo; nunca copiar datos desde DEV.

## Actualización de activación — 2026-10-24

El operador confirmó en SSMS que `REZOLA_SOPORTE_TI_INTEGRATION_TEST` existe, está `ONLINE`, tiene compatibilidad `110` y no contiene tablas de usuario. La conexión probada con la credencial configurada actualmente para DEV fue rechazada por SQL Server para la base TEST; por tanto no se reutilizó esa identidad ni se realizaron migraciones.

Se preparó [provision_rezola_integration_test_logins.sql](../../database/scripts/provision_rezola_integration_test_logins.sql). Un administrador local debe ejecutarlo una vez, sustituyendo sus marcadores de contraseña localmente. El script crea dos logins separados: un migrador con `db_owner` únicamente dentro de TEST, necesario para crear el esquema vacío y sus GRANTs; y un runtime sin roles directos, representado por el principal que las migraciones oficiales ya esperan. No modifica `REZOLA_SOPORTE_TI_DEV`.

Después, crear `.env.integration-test.local` desde `.env.integration-test.example`, con `SQL_*` para runtime y `MIGRATION_SQL_*` para migrador. El archivo está excluido por `.gitignore`. Ejecutar primero:

```powershell
node --env-file=.env.integration-test.local database/scripts/migrate/run.mjs --status
node --env-file=.env.integration-test.local database/scripts/migrate/run.mjs
```

Solo después de que el runner informe `MIGRATIONS_OK` se ejecutan las suites SQL con los flags explícitos. Las guardas M02/M03 aceptan una lista cerrada que incluye `REZOLA_SOPORTE_TI_INTEGRATION_TEST`; M02 además exige que runtime y migración apunten al mismo destino aislado aprobado.
