# M02 — base SQL aislada para integración

La suite de M02 no puede ejecutarse sobre `REZOLA_SOPORTE_TI_DEV` compartida. El destino autorizado para pruebas destructivas es una base separada llamada exactamente `REZOLA_SOPORTE_TI_M02_TEST`, en una instancia no productiva.

## Provisionamiento requerido

Un administrador SQL debe crear la base vacía, otorgar una cuenta técnica con permisos sobre esa base y aplicar las migraciones versionadas. No se incluyen credenciales ni se ejecuta `CREATE DATABASE` desde el repositorio.

Variables requeridas, fuera de Git: `M02_SQL_ISOLATED_SERVER`, `M02_SQL_ISOLATED_PORT`, `M02_SQL_ISOLATED_DATABASE`, `M02_SQL_ISOLATED_USER`, `M02_SQL_ISOLATED_PASSWORD`, `M02_SQL_ISOLATION_APPROVED=true`.

Después de cargar solamente fixtures `M02_IT_*`, ejecutar:

```powershell
node --env-file-if-exists=.env.m02-test scripts/m02-isolated-sql-check.mjs
```

El control rechaza cualquier nombre distinto de `REZOLA_SOPORTE_TI_M02_TEST` y rechaza bases que tengan cuentas o personas ajenas a fixtures M02. Solo entonces se deben exportar las variables `MIGRATION_SQL_*` hacia esa conexión y ejecutar las integraciones M02.
