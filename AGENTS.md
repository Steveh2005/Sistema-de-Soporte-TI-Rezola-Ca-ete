# AGENTS.md — Instrucciones persistentes para Codex en REZOLA_SOPORTE_TI

## Proyecto

`REZOLA_SOPORTE_TI` es el nombre técnico de la carpeta/repositorio. No es el nombre funcional del sistema.

El producto es el **Sistema Web de Gestión de Soporte e Inventario Tecnológico** del Hospital Regional de Cañete – Rezola.

El Modelo Lógico v1.0, el Modelo Físico v1.0 y la Arquitectura Técnica v1.0 están **aprobados y congelados**. La implementación debe respetarlos; no rediseñarlos.

## Antes de modificar archivos

Lee, en este orden:

1. `CODEX.md`
2. `docs/00_README_PROYECTO.md`
3. el documento específico del módulo afectado
4. `docs/04_MODELO_FISICO_SQLSERVER.md` si toca datos
5. `docs/05_REGLAS_INTEGRIDAD_BD.md` si toca reglas, integridad o concurrencia
6. `docs/08_API_CONTRACTS.md` si toca API
7. los tests existentes relacionados

## Reglas no negociables

- No crear tablas, columnas, estados ni reglas “por si acaso”.
- No cambiar decisiones congeladas de forma silenciosa. Si una tarea las contradice, detener el cambio, explicar el conflicto y proponer revisión v1.1.
- SQL Server 2012 es el target de v1.
- `database/migrations/*.sql` es la fuente canónica de cambios de esquema.
- `synchronize: true` está prohibido.
- No editar una migration ya aplicada.
- No borrar historia funcional ni snapshots documentales.
- No introducir soft-delete universal.
- No duplicar como columna editable un estado definido como proyección.
- Controllers delgados; reglas en casos de uso/dominio.
- Operaciones críticas deben ser transaccionales e idempotentes por sus reglas específicas.
- No implementar seguridad real solo en React.
- No usar un GenericRepository universal.
- No colocar lógica principal de negocio en triggers.
- No almacenar secretos en Git, auditoría, snapshots o tablas de dominio.
- No modificar un PDF ya firmado.
- `SimulatedSignatureProvider` nunca puede operar en producción.

## Convenciones principales

- Monorepo: `apps/backend`, `apps/frontend`, `database`, `docs`, `scripts`, `infrastructure`.
- Backend: monolito modular; capas `presentation`, `application`, `domain`, `infrastructure`.
- Módulos por capacidad de negocio, no por tabla.
- Conceptos de dominio en español; sufijos técnicos como `UseCase`, `Repository`, `Controller`, `Dto`, `OrmEntity` pueden estar en inglés.
- API REST bajo `/api/v1`; rutas en español, plural y kebab-case; JSON en camelCase.
- Persistencia preferida: TypeORM + `mssql`; si el spike con SQL Server 2012 falla, usar `mssql` parametrizado detrás de los mismos repositorios.
- Frontend: React + TypeScript + Vite, TanStack Query, React Hook Form + Zod, MUI.
- TypeScript en modo `strict`.

## Pendientes que NO debes inventar

No resolver por cuenta propia:
- protocolo real de Firma Perú;
- Windows Auth vs SQL Auth;
- TLS/certificados concretos de SQL Server;
- versiones exactas del stack antes del spike;
- RPO/RTO institucional.

## Primer principio

Antes de escribir código, comprueba si la tarea está respaldada por la documentación. Si falta una decisión necesaria, informa el punto faltante en vez de inventarlo.
