# Resultado inicial local — Perfil A

**Fecha:** 2026-09-20  
**Alcance:** Fase 0B, entorno local con SQL Server moderno detectado.  
**Estado de PEN-ARQ-001:** `PENDIENTE_SQL2012`.

## Versiones efectivas

| Componente | Versión |
|---|---:|
| Node.js | 24.19.0 |
| npm | 11.17.0 |
| NestJS common/core | 12.0.3 |
| `@nestjs/typeorm` | 12.0.1 |
| TypeORM | 1.1.1 |
| `mssql` | 12.7.2 |
| `tedious` transitivo | 20.0.0 |
| `@tediousjs/connection-string` transitivo | 1.1.0 |
| TypeScript | 5.9.3 |
| oxlint | 1.83.0 |

## Validaciones

| Validación | Resultado | Evidencia resumida |
|---|---|---|
| Instalación exacta del perfil A | PASS | 121 paquetes del árbol del workspace después de agregar tipos; lockfile raíz generado. |
| `npm audit --audit-level=low` | PASS | 0 vulnerabilidades. |
| Lint | PASS | `oxlint src test`, sin hallazgos. |
| Typecheck | PASS | TypeScript strict y `exactOptionalPropertyTypes`, sin errores. |
| Build | PASS | Compilación ESM NodeNext completada. |
| Tests offline | PASS | 9 pruebas aprobadas, 0 fallidas. |
| Integración `mssql` | SKIPPED | `SPIKE_SQL_INTEGRATION` desactivado y no existen credenciales SQL autorizadas. |
| Integración TypeORM | SKIPPED | `SPIKE_SQL_INTEGRATION` desactivado y no existen credenciales SQL autorizadas. |
| Migrations/fixtures | SKIPPED | DDL permanece bloqueado por defecto; no se configuró una base desechable autorizada. |
| Conexión integrada local | FAIL | `El nombre principal no es correcto. No se puede generar contexto SSPI.` |
| SQL Server 2012 real | SKIPPED | No hay una instancia major 11 disponible. |

## Pruebas offline aprobadas

- valores seguros de configuración y ausencia de credenciales inventadas;
- validación conjunta de usuario/password;
- redacción de password en salida pública;
- bloqueo de DDL en bases del sistema;
- arranque y cierre del contexto NestJS sin base de datos;
- separación de batches `GO`;
- presencia estática de los constructos SQL requeridos;
- comprobación de `synchronize: false` y ausencia de `synchronize: true`.

## Incompatibilidad detectada y resuelta

La primera ejecución cargó `ConnectionPool` como export nombrado ESM. Node.js 24 informó que `mssql` no ofrece ese export nombrado porque el paquete se distribuye como CommonJS. El adaptador fue corregido para consumir el export por defecto de `mssql`. Después del ajuste, lint, typecheck, build y tests offline pasaron.

Este ajuste solo resuelve interoperabilidad de módulos. No demuestra compatibilidad con SQL Server 2012.

## Conexión local

El probe seguro del harness no abrió una conexión porque faltan `SPIKE_SQL_DATABASE`, `SPIKE_SQL_USER` y `SPIKE_SQL_PASSWORD`. Posteriormente se intentó una consulta de solo lectura a `tcp:127.0.0.1,1433`, base `master`, mediante autenticación integrada y sin cambiar SQL Server, Windows, TLS o credenciales. El proveedor devolvió:

```text
El nombre principal no es correcto. No se puede generar contexto SSPI.
```

No se propone todavía ningún cambio del sistema. Para continuar se necesita una base desechable y un método de autenticación autorizado para el spike.

## Fase 0D — integración SQL local desechable

**Fecha:** 2026-09-20

**Base temporal:** `REZOLA_SPIKE_SQL2012_COMPAT_DISPOSABLE`

**Login temporal:** `rezola_spike_sql2012_compat_login`

**Resultado:** `PASS_LOCAL_TLS_TRUST`; no cierra `PEN-ARQ-001`.

### Gates y aprovisionamiento

- hashes documentales antes de ejecutar: 17/17;
- `SQLCMDINI`: no definido;
- `IsIntegratedSecurityOnly`: `0`;
- password fuerte generado exclusivamente en memoria y retirado al finalizar;
- aprovisionamiento: PASS;
- roles `sysadmin`, `securityadmin`, `serveradmin` y `db_owner`: todos `0`;
- permisos efectivos `CREATE SCHEMA` y `CREATE TABLE`: ambos `1`;
- base, login y usuario efectivos: coincidieron con los nombres autorizados.

### TLS y adaptadores

Con `encrypt=true` y `trustServerCertificate=false`, `mssql` y TypeORM rechazaron el certificado autofirmado local. Sin cambiar SQL Server ni instalar certificados, se repitió exclusivamente contra `localhost` con `trustServerCertificate=true`:

- `mssql` 12.7.2 / `tedious` 20.0.0: PASS_LOCAL;
- TypeORM 1.1.1 con `synchronize: false`: PASS_LOCAL;
- clasificación TLS: `PASS_LOCAL_TLS_TRUST`.

`.env.example` conserva `SPIKE_SQL_TRUST_SERVER_CERTIFICATE=false`.

### Suite SQL

La suite ejecutó 11 pruebas y obtuvo 11 PASS, 0 FAIL, 0 SKIPPED:

- conexión `mssql`;
- conexión TypeORM;
- base efectiva y mínimos privilegios;
- migrations SQL explícitas;
- `IDENTITY`, `DATE`, `DATETIME2(0)`, `DATETIME2(3)`, `BINARY(16)`, `NVARCHAR(MAX)` y `ROWVERSION`;
- FK compuesta, CHECK e índice UNIQUE filtrado;
- reejecución de migrations sin duplicados;
- rollback transaccional;
- consumo concurrente del último recurso;
- secuencias concurrentes;
- rechazo de escritura con `ROWVERSION` obsoleto;
- equivalencia de lectura TypeORM frente a `mssql` directo.

### Cleanup

Los pools fueron cerrados antes del cleanup. El script autorizado eliminó la base y el login. La verificación final confirmó ambos ausentes y las variables de proceso con secretos fueron retiradas.

El primer intento del orquestador también ejecutó el cleanup correctamente, pero su verificador trató `DBNull` como existencia. Una consulta independiente confirmó que no había residuos. Se corrigió únicamente esa verificación antes de repetir el ciclo completo.
