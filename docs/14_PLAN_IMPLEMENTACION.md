# Plan de Implementación v1.0

## Fase 0 — Spike técnico obligatorio

Probar verticalmente:

```text
React
↓ IIS
/api
↓ reverse proxy
NestJS Windows Service
↓
TypeORM/mssql o mssql
↓
SQL Server 2012
```

Pruebas mínimas:

- conexión;
- INT IDENTITY;
- DATE/DATETIME2;
- ROWVERSION;
- BINARY(16);
- NVARCHAR(MAX);
- FKs compuestas;
- CHECK;
- filtered indexes;
- transacciones;
- locks;
- paginación;
- migrations;
- cookie HttpOnly;
- CSRF;
- PDF simple;
- filesystem privado;
- health checks;
- reinicio de servicio;
- TLS contra SQL Server.

Gate: si TypeORM no es suficientemente compatible, usar `mssql` directo detrás de los mismos repositorios.

## Fase 1 — Scaffold

Crear monorepo, backend, frontend, lint/format/typecheck, configuración, logging, health, OpenAPI, CI, migrations SQL, DocumentStorage y Auth base.

## Fase 2 — Organización y seguridad

Personas, Unidades, Ubicaciones, Funciones, Cuentas, Roles, Permisos, autenticación local, sesiones, guards y bootstrap admin.

## Fase 3 — Inventario base

Tipos/Marca/Modelo/Características, Bienes, Identificadores, Asignaciones, Movimientos y Validación.

## Fase 4 — Soporte y prioridad

Solicitudes, Incidencias, historial de estados, Política 27 reglas, cálculo y ajuste manual.

Secuencia: 4A especificación física; 4B schemas, migrations, permisos y grants; 4C Clasificaciones y Política/Reglas de Prioridad; 4D Incidencia, CambioEstado y cálculo/determinaciones; 4E SolicitudSoporte y alta atómica de primera Incidencia; 4F edición, IdentificarBien y ajuste manual; 4G HTTP, OpenAPI, concurrencia y regresión global.

## Fase 5 — Atención técnica

AtencionTecnica, Mantenimiento, Evaluación, Causas y confirmaciones.

## Fase 6 — Stock

Componentes, unidades, movimientos, stock mínimo, consumo y pruebas de concurrencia.

## Fase 7 — Actas

Acta, detalles, reservas, preparación para firma y formalización idempotente.

## Fase 8 — Documentos y firma simulada

Documento/Version, snapshots, PDF, storage, flujo, designación, bandeja, `SimulatedSignatureProvider` y efectos de última firma.

## Fase 9 — Software/licencias

Productos, Versiones, Licencias, Asignaciones, Instalaciones, cumplimiento y pruebas del último cupo.

## Fase 10 — Red/IP

VLAN, Subredes, Pools, Direcciones, Interfaces, Asignaciones y pruebas de ocupación concurrente.

## Fase 11 — Reportes y Dashboard

Modelos de lectura desde el dominio; sin tablas de contador como fuente de verdad.

## Fase 12 — Hardening

E2E, restore de backups, seguridad, auditoría, errores, rendimiento, permisos y despliegue.

## Fase 13 — Firma Perú

Cuando el hospital entregue la especificación:

- implementar `FirmaPeruSignatureProvider`;
- probar en ambiente no productivo;
- validar callbacks/polling;
- asegurar secretos;
- mantener firma simulada prohibida en producción.

## Pendientes institucionales antes de producción

- Auth SQL o Windows.
- TLS con SQL Server 2012.
- RPO/RTO y política de backups.
- certificado HTTPS.
- cuenta de servicio.
- storage path.
- protocolo Firma Perú.
