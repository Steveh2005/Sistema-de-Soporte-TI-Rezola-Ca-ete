# Arquitectura Técnica v1.0

**Estado:** APROBADA Y CONGELADA

## Estilo

Monolito modular.

```text
React + TypeScript + Vite
          ↓ HTTPS / REST
IIS / reverse proxy
          ↓
NestJS + TypeScript
          ↓
Repositorios
          ↓
SQL Server 2012
```

## Módulos

- organización
- seguridad
- inventario
- soporte
- atención técnica
- stock
- actas de entrega
- documentos
- software
- red
- prioridad
- auditoría
- reportes

Módulos técnicos: database, auth, document storage, signature, health/config.

## Capas backend

```text
presentation
    ↓
application
    ↓
domain
    ↑
infrastructure
```

- presentation: HTTP, DTO, responses.
- application: casos de uso, orquestación, transacciones.
- domain: reglas, enums, value objects, errores.
- infrastructure: SQL, TypeORM/mssql, files, PDF, firma externa.

## Persistencia

Preferencia: TypeORM + `mssql`.

Fallback aprobado: `mssql` parametrizado detrás de los mismos repositorios.

El spike contra SQL Server 2012 decide versiones/combinación exactas. El modelo físico es la fuente de verdad; el ORM no diseña la BD.

UTC se configura explícitamente cuando el driver lo requiera.

## Transacciones

Los casos de uso críticos comparten una transacción entre repositorios. No se mantiene una transacción SQL abierta mientras el usuario interactúa con Firma Perú.

Isolation general: `READ COMMITTED`; operaciones críticas aplican locking/isolation explícito.

## API

- REST `/api/v1`.
- rutas en español, plural, kebab-case.
- JSON camelCase.
- OpenAPI oficial.
- transiciones críticas mediante subrecursos.
- `ROWVERSION` viaja como `version` opaca.
- PDF por streaming.

## Seguridad

- sesiones server-side;
- cookie HttpOnly/Secure/SameSite=Lax;
- token aleatorio, solo hash en BD;
- autenticación local scrypt;
- `AuthenticationProvider` extensible;
- autorización por Permisos;
- autoridad de Firma separada;
- CSRF;
- sin bypass de Administrador para Firma.

## Documentos

- PDF fuera de SQL Server;
- filesystem privado gestionado por NestJS;
- referencias relativas;
- artefactos permanentes write-once;
- SHA-256;
- HTML/CSS → Chromium/PDF;
- PDF base se congela al entrar a firma;
- cada Firma genera un nuevo artefacto;
- PDF firmado nunca se modifica.

## Frontend

- React Router;
- TanStack Query;
- TanStack Table;
- React Hook Form + Zod;
- MUI Core;
- sin Redux preventivo;
- desktop-first responsive;
- filtros/paginación relevantes en URL.

## Despliegue

```text
Usuarios
  ↓ HTTPS
IIS / Windows Server 2019
  ├─ React estático
  └─ /api/v1 → NestJS localhost
                  ↓
              SQL Server 2012
                  +
              DocumentStorage
```

NestJS corre como Windows Service bajo identidad dedicada. Runtime DB no tiene DDL; migrations usan proceso separado.

## Repositorio

Monorepo npm workspaces:

- `apps/backend`
- `apps/frontend`
- `database`
- `docs`
- `scripts`
- `infrastructure`

TypeScript `strict: true`.

## Riesgos

- SQL Server 2012 está fuera de soporte; exige aislamiento, mínimo privilegio, backup y spike real de compatibilidad.
- BD + DocumentStorage forman conjuntamente el estado persistente.
- Stock/licencias/IP/firma requieren concurrencia real.

## Pendientes externos

- versiones exactas del stack;
- Windows Auth vs SQL Auth;
- TLS SQL Server 2012;
- protocolo Firma Perú;
- RPO/RTO institucional.
