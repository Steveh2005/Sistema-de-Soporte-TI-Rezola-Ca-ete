# Informe técnico de entrega

**Sistema:** Sistema Web de Gestión de Soporte e Inventario Tecnológico  
**Institución destinataria:** Hospital Regional de Cañete – Rezola  
**Fecha de corte:** 01 de diciembre de 2026 (America/Lima)  
**Repositorio técnico:** `rezola-soporte-ti`  
**Estado del documento:** Informe de implementación y entrega técnica. No sustituye la aceptación funcional, la certificación de seguridad ni la puesta en producción institucional.

## 1. Propósito y alcance

El sistema centraliza la gestión del soporte informático, el inventario tecnológico, documentos administrativos relacionados y el seguimiento de incidencias del Hospital Regional de Cañete – Rezola.

La solución implementa una aplicación web con perfiles, permisos, trazabilidad y documentos PDF. El producto cubre principalmente:

- registro y atención de solicitudes e incidencias de soporte;
- priorización de incidencias, incluyendo atención prioritaria de emergencias;
- inventario de bienes tecnológicos, identificadores, asignaciones y movimientos físicos;
- fichas de pedido, soporte técnico y baja;
- flujo de aprobación documental y firma simulada exclusivamente para desarrollo;
- actas de entrega de bienes/accesorios;
- usuarios, roles, permisos, sesiones y auditoría;
- horarios de personal y visualización operativa en el dashboard;
- panel general con indicadores, gráficos, actividad reciente y turnos del día;
- catálogos de organización, ubicaciones físicas y funciones institucionales.

No gestiona historias clínicas, pacientes ni información asistencial.

## 2. Arquitectura implementada

La arquitectura aprobada es un **monolito modular**. Cada módulo concentra su presentación HTTP, casos de uso, dominio e infraestructura, evitando que los controladores contengan reglas críticas o SQL de negocio.

```text
Usuarios institucionales
        │ HTTPS
        ▼
IIS / reverse proxy (Windows Server 2019)
 ├─ Frontend estático React/Vite
 └─ /api/v1 → Backend NestJS local
                      │
                      ▼
                SQL Server 2012
                      +
           almacenamiento privado de PDFs
```

### Componentes

| Capa | Tecnología principal | Responsabilidad |
|---|---|---|
| Frontend | React 19, TypeScript, Vite, MUI | Interfaz responsive, navegación, formularios y vistas operativas. |
| Estado cliente | TanStack Query, React Hook Form, Zod | Consultas, invalidación de caché, formularios y validación de forma. |
| Backend | NestJS 12, TypeScript estricto | API REST, autorización, casos de uso, validaciones y orquestación. |
| Persistencia | SQL Server 2012, TypeORM/mssql parametrizado | Datos relacionales, constraints, `ROWVERSION` y transacciones. |
| Documentos | HTML/CSS + Playwright/Chromium + filesystem privado | Generación PDF, hash SHA-256 y artefactos versionados. |
| Seguridad | Sesiones server-side, scrypt, CSRF, permisos | Autenticación, autorización y auditoría. |

### Estructura de repositorio

```text
apps/backend       API NestJS y módulos de negocio
apps/frontend      Aplicación React/Vite
database           Migrations SQL Server y scripts de BD
docs               arquitectura, contratos y decisiones
scripts            utilitarios de desarrollo y pruebas
infrastructure     artefactos de despliegue
output             informes y artefactos generados
```

## 3. Módulos funcionales

| Módulo | Capacidades entregadas | Estado de entrega |
|---|---|---|
| Panel general | KPIs, gráficos Chart.js, filtros de período, actividad reciente, incidencias prioritarias y turno actual. | Implementado; requiere validación visual con datos institucionales. |
| Soporte técnico | Solicitudes, incidencias, prioridades, toma de atención, cierre simple y flujo documental. | Implementado funcionalmente; validar flujo E2E. |
| Incidencias | Registro de tickets por usuarios, estados, impacto, severidad, prioridad y seguimiento. | Implementado. Emergencias se priorizan antes que casos ordinarios. |
| Inventario | Bienes tecnológicos, identificadores, asignaciones, historial y movimientos físicos. | Implementado; pendiente prueba de concurrencia aislada. |
| Fichas de pedido | Registro, PDF, lectura asistida por IA de Gemini, revisión y vinculación documental. | Implementado; lectura IA requiere credencial/configuración externa válida. |
| Ficha de soporte | Elaboración, PDF provisional y vínculo con la Ficha de Pedido. | Implementado funcionalmente. |
| Ficha de baja | Elaboración, causal, recomendación, PDF, doble firma simulada y actualización a `BAJA_RECOMENDADA` tras ambas firmas. | Implementado en desarrollo. No equivale a baja patrimonial oficial. |
| Aprobación de fichas | Bandeja de Administrador/Jefe UEI; Especialista con bandeja restringida a su firma. | Implementado. |
| Actas de entrega | Borradores de actas, receptor, equipos y validaciones de elegibilidad. | Implementado; requiere pruebas de flujo y configuración final. |
| Horarios | Rol mensual, turnos, consulta de personal de turno de hoy bajo hora Perú. | Implementado. |
| Administración | Usuarios, cuentas, roles, activación/desactivación, contraseñas temporales y sesiones. | Implementado; revisar matriz final de roles del hospital. |
| Reportes | Dashboard operativo y lectura institucional. | Implementado de forma operativa; validar indicadores con datos reales. |

## 4. Flujo documental y de bajas

### Incidencia y atención

1. El usuario registra una solicitud/incidencia.
2. El sistema calcula prioridad usando impacto y severidad; las incidencias críticas/emergencias se ordenan primero.
3. Personal de Informática toma la incidencia y la atiende.
4. Una atención simple se puede cerrar con diagnóstico, acciones y solución.
5. Si corresponde, se genera una Ficha de Pedido y después la Ficha de Soporte o la Ficha de Baja requerida.

### Ficha de baja

1. Se crea una Ficha de Pedido vinculada al caso.
2. Se define que el pedido requiere Ficha de Baja.
3. El Especialista elabora la Ficha de Baja: bien, diagnóstico, recomendación y causal(es).
4. La Ficha de Baja se visualiza en el módulo documental y en Aprobación de Fichas.
5. El Especialista y el Jefe de la UEI firman en cualquier orden; deben ser cuentas diferentes.
6. Cada firma genera una nueva versión PDF; no se modifica un PDF ya firmado.
7. Con ambas firmas, la Ficha de Pedido pasa a `ATENDIDO`.
8. Si la recomendación es `DAR_DE_BAJA` y el objeto es un bien inventariado activo, su estado pasa a `BAJA_RECOMENDADA`.

`BAJA_RECOMENDADA` no es baja patrimonial definitiva. La formalización patrimonial oficial continúa sujeta a los procedimientos y aprobaciones institucionales correspondientes.

### Permisos del flujo de baja

| Perfil | Acciones permitidas |
|---|---|
| Especialista | Consulta las fichas pendientes de su firma y firma únicamente como Especialista. No aprueba, rechaza ni modifica fichas desde la bandeja de aprobación. |
| Jefe de la UEI | Aprueba fichas y firma como Jefe de la UEI cuando corresponda. |
| Administrador | Puede revisar/aprobar la gestión documental global según permisos asignados; no firma en nombre de otra persona. |

## 5. Seguridad y control de acceso

### Controles implementados

- Sesión mediante cookie `HttpOnly`, `Secure` y `SameSite=Lax` para el despliegue HTTPS.
- Contraseñas locales con `scrypt`, sal aleatoria y hash versionado.
- Protección CSRF para operaciones que modifican datos.
- Autorización en backend mediante permisos, no solo ocultamiento de botones en React.
- Roles y permisos vigentes resueltos por cuenta de usuario.
- Validación de DTOs en API y TypeScript en modo estricto.
- Concurrencia mediante `ROWVERSION` en registros editables.
- Auditoría semántica para acciones relevantes de seguridad, documentos y soporte.
- No se almacenan tokens, cookies, contraseñas, PIN DNIe ni claves privadas en la base de datos funcional.

### Firma simulada

La firma simulada está limitada a desarrollo/pruebas. Cada PDF generado bajo este modo debe incluir la leyenda **“FIRMA SIMULADA — SIN VALIDEZ LEGAL”**. No se ha integrado Firma Perú real; antes de producción debe mantenerse deshabilitada la simulación y completarse la integración institucional.

## 6. Base de datos y migraciones

- Motor objetivo: **Microsoft SQL Server 2012**.
- El esquema se administra exclusivamente con migrations SQL versionadas en `database/migrations`.
- `synchronize: true` está prohibido.
- Las migraciones ya aplicadas no se editan; los cambios son aditivos.
- La consulta de estado ejecutada el 01/12/2026 informa **0 migrations pendientes** en la base de desarrollo configurada.
- La migration `000898_cerrar_fichas_con_firmas_baja_completas.sql` reconcilia fichas antiguas que ya tenían ambas firmas y todavía figuraban `EN_PROCESO`.

La base de datos y el almacenamiento privado de documentos conforman conjuntamente el estado persistente. Deben respaldarse y restaurarse coordinadamente.

## 7. Documentos, PDFs y auditoría

- Los PDFs se generan del lado servidor mediante HTML/CSS y Chromium/Playwright.
- Los archivos se almacenan fuera de SQL Server; la base guarda referencias relativas, hash y metadatos.
- Los archivos permanentes son write-once: no se reescribe un PDF firmado.
- Cada firma crea una versión posterior que conserva las firmas acumuladas.
- El módulo de visualización prioriza la última versión firmada, evitando presentar un borrador posterior sin firmas como versión final.
- La auditoría registra el actor, la acción, el recurso y el resultado; no almacena secretos ni bytes de documentos.

## 8. Tamaño del sistema medido

Medición local realizada el 01/12/2026:

| Elemento | Tamaño aproximado |
|---|---:|
| Repositorio completo de trabajo | 832.94 MB |
| Dependencias de desarrollo (`node_modules`) | 435.15 MB |
| Frontend compilado (`apps/frontend/dist`) | 14.67 MB |
| Backend compilado (`apps/backend/dist`) | 1.70 MB |
| Artefactos compilados frontend + backend | 16.37 MB |

El tamaño de producción real será mayor al añadir Node.js, dependencias de runtime, logs, PDFs, respaldos y la base de datos SQL Server. No se debe desplegar `node_modules` de desarrollo ni carpetas temporales de prueba.

## 9. Validaciones ejecutadas durante esta entrega

| Validación | Resultado |
|---|---|
| Estado de migrations | Correcto: 0 pendientes. |
| TypeScript backend | Aprobado. |
| TypeScript frontend | Aprobado. |
| Build frontend Vite | Aprobado. |
| Flujo de doble firma en base local | Verificado para Pedido `4343436`: estado `ATENDIDO`, una firma de Especialista y una de Jefe UEI. |
| Compilación de PDF firmado | Verificada mediante la generación de versiones de Ficha de Baja. |

La evidencia anterior no equivale a una certificación integral de producción. Pruebas E2E completas, carga, seguridad dinámica, restauración de respaldos y validación con usuarios finales deben ejecutarse antes de la entrega definitiva a producción.

## 10. Pendientes y riesgos para el hospital

### Obligatorios antes de producción

1. **Firma Perú:** definir protocolo, certificados, credenciales técnicas, ambiente de pruebas, callback/polling y validación legal.
2. **Seguridad de infraestructura:** configurar HTTPS real en IIS, certificados, firewall, identidad del Windows Service y permisos mínimos de carpetas.
3. **Base de datos:** validar compatibilidad real con SQL Server 2012, configurar respaldos, restauración probada, monitoreo y cuentas separadas para migraciones/runtime.
4. **Continuidad:** aprobar RPO/RTO, responsable de respaldos, retención de PDFs/logs y procedimiento de recuperación.
5. **Usuarios y roles:** validar la matriz institucional de permisos, personas, cargos, funciones vigentes y cuentas activas.
6. **Pruebas:** ejecutar E2E autenticado, pruebas de permisos, concurrencia de inventario, carga básica, escaneo de vulnerabilidades y UAT con la UEI.
7. **Documentos:** validar con el hospital las plantillas PDF, logotipos, nomenclatura, responsables y el proceso formal de baja patrimonial.

### Riesgos conocidos

- SQL Server 2012 se encuentra fuera de soporte; requiere controles compensatorios y un plan de modernización.
- El flujo actual de firma es simulada; no tiene validez legal y no debe habilitarse en producción.
- Mantenimiento y stock operativo requieren decisiones institucionales adicionales de DDL, estados, consumos y autoridad; no deben activarse como procesos formales hasta contar con aprobación.
- El árbol de trabajo local contiene múltiples cambios no confirmados en Git. Antes de entregar, se debe revisar, probar, versionar y etiquetar un commit de liberación reproducible.

## 11. Recomendación de despliegue

1. Crear un ambiente de **staging** separado de desarrollo y producción.
2. Ejecutar migrations con una cuenta exclusiva de migración; la cuenta runtime no debe tener permisos DDL.
3. Publicar frontend compilado en IIS y backend como Windows Service bajo identidad de servicio dedicada.
4. Usar un directorio privado para PDFs fuera de la carpeta pública del sitio.
5. Configurar reverse proxy IIS para `/api/v1`, HTTPS y límites de carga de documentos.
6. Configurar backups coordinados de SQL Server y DocumentStorage; realizar una restauración de prueba.
7. Ejecutar UAT institucional con Administrador, Jefe UEI, Especialista y usuario solicitante.
8. Registrar versión de liberación, fecha, responsable técnico, hash/commit y resultados de pruebas.

## 12. Criterio de aceptación recomendado

El hospital debe considerar la entrega lista para producción solo cuando se cumplan todos estos puntos:

- [ ] Roles, usuarios y funciones institucionales fueron validados.
- [ ] Se ejecutaron pruebas UAT documentadas y firmadas por los responsables funcionales.
- [ ] Se comprobó backup y restauración de BD + PDFs.
- [ ] HTTPS, cuentas de servicio y permisos de carpetas están configurados.
- [ ] Se deshabilitó la firma simulada en producción.
- [ ] Se definió o integró Firma Perú según el procedimiento institucional.
- [ ] El paquete de código está versionado, etiquetado y libre de archivos de desarrollo/prueba no autorizados.
- [ ] Se aprobó el protocolo de soporte post-implementación y responsables de operación.

## 13. Conclusión

El sistema dispone de una base funcional y técnica sólida para la gestión interna de soporte e inventario tecnológico. La arquitectura modular, las migrations SQL, las sesiones seguras, los permisos de backend, la auditoría y la generación versionada de documentos constituyen una base adecuada para la operación institucional.

La entrega debe realizarse como **candidata a producción condicionada**: las capacidades operativas implementadas requieren validación institucional, configuración segura de infraestructura, pruebas integrales y la definición de Firma Perú antes de que el hospital la use para documentos con validez legal.
