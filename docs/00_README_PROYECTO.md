# Sistema Web de Gestión de Soporte e Inventario Tecnológico — Documentación Maestra v1.0

**Nombre del sistema:** Sistema Web de Gestión de Soporte e Inventario Tecnológico
**Nombre técnico del proyecto/repositorio:** `REZOLA_SOPORTE_TI`
**Institución:** Hospital Regional de Cañete – Rezola
**Unidad:** Unidad de Estadística e Informática
**Estado:** Diseño v1.0 aprobado y congelado

## Propósito

Este paquete es la fuente de verdad para el desarrollo del sistema. Modelo Lógico v1.0, Modelo Físico de dominio v1.0 y Arquitectura Técnica v1.0 están congelados. Cualquier cambio estructural debe registrarse como una revisión explícita (v1.1 o posterior); no se permiten cambios silenciosos durante implementación.

## Alcance v1

- Soporte e incidencias.
- Mantenimiento preventivo y correctivo.
- Evaluaciones técnicas para recomendación de baja.
- Inventario de bienes tecnológicos.
- Componentes, accesorios y stock.
- Actas de entrega.
- Asignaciones y movimientos.
- Software, licencias e instalaciones.
- Red, VLAN, subredes, IP e interfaces.
- Documentos, versiones, flujo y firma.
- Reportes, datos maestros, seguridad y auditoría.

Fuera de alcance o diferido: importación Excel, baja patrimonial oficial completa, préstamos formales entre áreas no confirmados, notificaciones email/WhatsApp/SMS, registros clínicos/pacientes, adjuntos genéricos y leases DHCP.

## Stack aprobado

- Frontend: React + TypeScript + Vite.
- Backend: NestJS + TypeScript.
- API: REST `/api/v1`.
- Arquitectura: monolito modular.
- BD: Microsoft SQL Server 2012.
- Servidor: Windows Server 2019.
- Persistencia preferida: TypeORM + `mssql`; fallback aprobado: `mssql` parametrizado detrás de repositorios.
- Frontend: React Router, TanStack Query, TanStack Table, React Hook Form, Zod, MUI.
- PDF: HTML/CSS + Chromium/Playwright server-side.
- Firma: `SignatureProvider`, con proveedor simulado en desarrollo y adaptador Firma Perú posterior.
- Despliegue: IIS + React estático + reverse proxy a NestJS como Windows Service.
- Repositorio: monorepo npm workspaces.

## Estado

- Modelo Lógico v1.0: **APROBADO Y CONGELADO**.
- Modelo Físico de dominio v1.0: **APROBADO Y CONGELADO**.
- Arquitectura Técnica v1.0: **APROBADA Y CONGELADA**.

El modelo físico de dominio contiene **70 tablas**. La infraestructura técnica añade actualmente `seg.credencial_local`, `seg.sesion_usuario` y `doc.operacion_firma_externa`.

## Documentos

1. `00_README_PROYECTO.md` — índice y contexto.
2. `01_ALCANCE_Y_REGLAS_NEGOCIO.md` — alcance y reglas transversales.
3. `02_MODELO_LOGICO.md` — bloques y relaciones lógicas.
4. `03_DICCIONARIO_LOGICO.md` — 70 entidades.
5. `04_MODELO_FISICO_SQLSERVER.md` — diseño físico SQL Server 2012.
6. `05_REGLAS_INTEGRIDAD_BD.md` — constraints, concurrencia y matriz BD/NestJS.
7. `06_ARQUITECTURA.md` — arquitectura global.
8. `07_MODULOS_BACKEND.md` — módulos, capas y casos de uso.
9. `08_API_CONTRACTS.md` — REST/OpenAPI.
10. `09_FRONTEND_Y_NAVEGACION.md` — React, rutas y UX.
11. `10_SEGURIDAD_ROLES_PERMISOS.md` — autenticación, autorización y firma.
12. `11_DOCUMENTOS_Y_FIRMA.md` — PDF, storage y firma.
13. `12_AUDITORIA.md` — auditoría funcional/técnica.
14. `13_CONVENCIONES_CODIGO.md` — repositorio, Git, migrations y CI.
15. `14_PLAN_IMPLEMENTACION.md` — fases y gates.
16. `CODEX.md` — reglas para agentes de desarrollo.

## Principios no negociables

- Una fuente de verdad por concepto actual.
- Snapshots históricos legítimos se conservan.
- No borrar historia para simplificar.
- No inventar tablas/columnas/estados sin requisito.
- SQL Server protege estructura; NestJS dominio/transacciones; React UX.
- Operaciones críticas explícitas, transaccionales e idempotentes.
- `synchronize: true` prohibido en producción.
- No almacenar secretos en Git, auditoría o snapshots.
- Firma simulada prohibida en producción.
- PDF firmado no se modifica.

## Pendientes externos/técnicos

- `PEN-ARQ-001`: pin Node/Nest/TypeORM/mssql tras spike SQL Server 2012.
- `PEN-ARQ-002`: pin Playwright/Chromium.
- `PEN-ARQ-003`: pin stack frontend.
- `PEN-ARQ-004`: Windows Auth vs SQL Auth.
- `PEN-ARQ-005`: TLS/certificado contra SQL Server 2012.
- `PEN-INT-001`: protocolo real Firma Perú.
- `PEN-OPS-001`: RPO/RTO/retención backups.
