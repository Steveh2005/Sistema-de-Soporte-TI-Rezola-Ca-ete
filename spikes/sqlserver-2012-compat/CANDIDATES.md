# Versiones candidatas — PEN-ARQ-001

**Fecha de evaluación:** 2026-09-20

Estas combinaciones son perfiles de prueba, no versiones aprobadas para producción. Las versiones definitivas solo pueden fijarse después de ejecutar la matriz completa sobre SQL Server 2012 real.

## Perfil A — línea actual

| Componente | Candidato |
|---|---:|
| Node.js | 24.19.0 |
| NestJS | 12.0.3 |
| `@nestjs/typeorm` | 12.0.1 |
| TypeORM | 1.1.1 |
| `mssql` | 12.7.2 |

Objetivo: comprobar primero la línea mantenida actual. Node 24 es LTS y la versión local 24.19.0 supera el mínimo de Node 24.15 exigido por los schematics de NestJS 12. `@nestjs/typeorm` 12 declara compatibilidad con Nest 12 y TypeORM 1.x.

Riesgo principal: es la combinación con más cambios recientes, incluyendo ESM en NestJS 12 y TypeORM 1.x. La compatibilidad declarada del protocolo TDS no sustituye una prueba contra SQL Server 2012.

## Perfil B — línea conservadora de compatibilidad

| Componente | Candidato |
|---|---:|
| Node.js | 22.22.3 |
| NestJS | 11.2.5 |
| `@nestjs/typeorm` | 11.0.0 |
| TypeORM | 0.3.31 |
| `mssql` | 11.0.1 |

Objetivo: disponer de una comparación con una línea NestJS/TypeORM anterior y con `mssql` 11, que usa una generación anterior de `tedious` que `mssql` 12.

Riesgo principal: TypeORM 0.3.x está marcado como línea legacy. Además, 0.3.31 mantiene una dependencia transitiva con un aviso de seguridad abierto; por ello puede servir como control de compatibilidad, pero no puede aprobarse para producción sin resolver el gate de seguridad mediante una versión oficial corregida.

## Perfil C — aislamiento del driver

| Componente | Candidato |
|---|---:|
| Node.js | 22.22.3 |
| NestJS | 11.2.5 |
| `@nestjs/typeorm` | 11.0.0 |
| TypeORM | 0.3.31 |
| `mssql` | 12.7.2 |

Objetivo: mantener NestJS y TypeORM constantes y cambiar únicamente la línea de `mssql`/`tedious`. Se ejecutará solo si los perfiles A y B no permiten atribuir con claridad un resultado al driver.

## Orden de prueba

1. Perfil A sobre SQL Server moderno para desarrollar y estabilizar el harness.
2. Perfil B sobre el mismo servidor para comparar comportamiento.
3. Perfil C únicamente para aislar una diferencia del driver.
4. Repetir los perfiles viables, sin cambiar las expectativas, sobre SQL Server 2012 real.
5. Ejecutar revisión de dependencias y licencias antes de proponer cualquier pin definitivo.

## Fuentes primarias consultadas

- Node.js, ciclo de releases: <https://nodejs.org/en/about/previous-releases>
- NestJS, requisitos y migración a v12: <https://docs.nestjs.com/migration-guide>
- NestJS releases: <https://github.com/nestjs/nest/releases>
- Integración oficial NestJS/TypeORM: <https://github.com/nestjs/typeorm>
- TypeORM releases: <https://github.com/typeorm/typeorm/releases>
- TypeORM para SQL Server: <https://typeorm.io/docs/drivers/microsoft-sqlserver/>
- `mssql` y cambios de drivers: <https://github.com/tediousjs/node-mssql>
- `tedious`, versiones TDS soportadas: <https://github.com/tediousjs/tedious>

