# CODEX.md — Reglas de Desarrollo REZOLA_SOPORTE_TI

## Contexto

`REZOLA_SOPORTE_TI` es el nombre técnico de la carpeta/repositorio. No es el nombre funcional del sistema.

El producto es el **Sistema Web de Gestión de Soporte e Inventario Tecnológico** del Hospital Regional de Cañete – Rezola, Unidad de Estadística e Informática.

Modelo Lógico v1.0, Modelo Físico v1.0 y Arquitectura Técnica v1.0 están congelados.

## Orden de lectura antes de cambiar código

1. leer `AGENTS.md`;
2. leer `CODEX.md`;
3. leer `docs/00_README_PROYECTO.md`;
4. leer el documento del módulo afectado;
5. revisar `docs/04_MODELO_FISICO_SQLSERVER.md`;
6. revisar `docs/05_REGLAS_INTEGRIDAD_BD.md`;
7. revisar `docs/08_API_CONTRACTS.md` si afecta API;
8. revisar tests existentes.

## Reglas que NO debes romper

### Datos

- NO crear tablas/columnas “por si acaso”.
- NO agregar estados no aprobados.
- NO usar `synchronize: true`.
- NO editar una migration aplicada.
- NO introducir soft-delete universal.
- NO borrar historia funcional.
- NO persistir un estado actual si ya está definido como proyección.
- NO eliminar snapshots documentales históricos por “normalización”.

### Backend

- Controllers delgados.
- Reglas de negocio en casos de uso/dominio.
- Operaciones críticas usan transacciones.
- NO GenericRepository universal.
- NO lógica principal de negocio en triggers.
- NO secretos en tablas del dominio.
- NO confiar en React para seguridad.

### Frontend

- Server state con TanStack Query.
- Formularios con React Hook Form + Zod.
- NO Redux preventivo.
- NO optimistic UI para firma, stock, licencias, red, formalización o confirmaciones técnicas.
- NO construir URLs físicas de archivos.
- NO editar estados críticos con PATCH genérico.

### Seguridad

- autenticación != permiso != autoridad institucional.
- Administrador NO puede firmar como otra Persona.
- Firma exige Designación y autoridad vigente.
- cookie de sesión HttpOnly.
- no JWT en localStorage.
- no credenciales por defecto.
- nunca loguear passwords, tokens, PIN DNIe o claves privadas.

### Documentos

- Version en `EN_FIRMA` está congelada.
- cambio de contenido => nueva Version.
- PDF permanente es write-once.
- cada Firma genera un nuevo artefacto.
- nunca modificar PDF firmado.
- `SimulatedSignatureProvider` prohibido en production.

## Arquitectura

Monorepo:

```text
apps/backend
apps/frontend
database
docs
scripts
infrastructure
```

Backend modular:

```text
presentation
application
domain
infrastructure
```

Módulos por capacidad, no por tabla.

Conceptos del dominio en español. Sufijos técnicos como `UseCase`, `Repository`, `Controller`, `Dto`, `OrmEntity` pueden estar en inglés.

## Persistencia

SQL Server 2012 es target v1.

Preferencia: TypeORM + mssql. Si el spike muestra incompatibilidad, usar `mssql` parametrizado detrás de los mismos repositorios.

SQL explícito en `database/migrations/*.sql` es fuente canónica.

Instantes UTC; `DATE` civil no se convierte a UTC.

## API

- `/api/v1`
- rutas en español, plural, kebab-case.
- JSON camelCase.
- DTOs estrictos.
- OpenAPI oficial.
- rowversion → `version` opaca.
- errores con códigos estables.

Comandos críticos explícitos: `/confirmacion`, `/cierre`, `/anulacion`, `/inicio-firma`, `/firmas`.

## Concurrencia

No hacer `SELECT disponible` y luego `INSERT` fuera de transacción para stock, licencias o IP. Revalidar y consumir en la misma transacción.

Secuencias de historial también se asignan transaccionalmente.

## Idempotencia

No existe `Idempotency-Key` HTTP genérico en v1. Cada caso crítico reconoce efectos previos por estado, UNIQUE, referencias y transacción. Firma externa sí tiene key persistida.

## Tests

Una feature con regla crítica debe incluir pruebas. Persistencia crítica se prueba contra SQL Server real, no SQLite.

Priorizar concurrencia, rowversion, índices filtrados, FKs compuestas, formalización, firma, último cupo, última unidad de stock e IP ocupada.

## Cambios de modelo/arquitectura

Si una tarea requiere cambiar una decisión congelada:

1. NO cambiarla silenciosamente.
2. documentar el conflicto.
3. proponer v1.1.
4. esperar aprobación antes de modificar la fuente de verdad.

## Pendientes que NO debes inventar

- protocolo real Firma Perú;
- Windows Auth vs SQL Auth;
- TLS concreto de SQL Server;
- versiones exactas antes del spike;
- RPO/RTO.

No inventar endpoints, credenciales, certificados o protocolos para resolverlos.
