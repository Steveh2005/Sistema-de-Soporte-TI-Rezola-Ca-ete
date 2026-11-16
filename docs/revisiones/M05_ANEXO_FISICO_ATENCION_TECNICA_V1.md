# M05 — Anexo físico propuesto: Atención Técnica v1

Fecha: 2026-10-24. Estado: **PROPUESTA PARA APROBACIÓN**. M05 equivale provisionalmente a la Fase 5 de `docs/14_PLAN_IMPLEMENTACION.md`. Este documento no es una migración ni modifica SQL Server.

## 1. Alcance y fuentes

**APROBADO:** `tec.atencion_tecnica`, `tec.mantenimiento`, `tec.evaluacion_tecnica`, `tec.causa_evaluacion_tecnica`, `tec.evaluacion_tecnica_causa` y `tec.uso_componente_mantenimiento`; PK compartida para subtipos; Bien obligatorio; Incidencia opcional y coherente con Bien; preventivo sin Incidencia permitido; correctivo y Evaluación con Incidencia obligatoria; Evaluación con una o más causas y `OTROS` con descripción; confirmaciones transaccionales y sin baja patrimonial automática.

**REQUIERE APROBACIÓN:** el detalle de columnas, estados de Anulación, motivo de anulación, catálogo de condición/estado técnico del Bien, y las reglas de consumo porque los movimientos/unidades Stock de Fase 6 no están materializados.

## 2. Diseño físico propuesto

Los nombres, tipos y constraints siguientes son un borrador de DDL SQL Server 2012. La migración futura debe mantener `synchronize: false`, usar FKs sin cascade y no editar migraciones aplicadas.

### `tec.atencion_tecnica`

| Columna propuesta | SQL | Regla |
|---|---|---|
| `atencion_tecnica_id` | `INT IDENTITY` | PK |
| `bien_tecnologico_id` | `INT NOT NULL` | FK `inv.bien_tecnologico` |
| `incidencia_id` | `INT NULL` | FK `sop.incidencia`; coherencia de Bien en aplicación |
| `secuencia_incidencia` | `INT NULL` | propuesta: orden de atención por Incidencia, UNIQUE filtrado con Incidencia |
| `asignacion_bien_id` | `INT NULL` | FK `inv.asignacion_bien`, snapshot contextual |
| `unidad_organizacional_id` | `INT NULL` | FK `org.unidad_organizacional`, fallback contextual |
| `justificacion_contexto` | `NVARCHAR(1000) NULL` | obligatorio cuando no haya Asignación vigente o no coincida el contexto **(propuesto)** |
| `ubicacion_intervencion_id` | `INT NULL` | FK `org.ubicacion_fisica` |
| `elaborado_por_persona_id` | `INT NOT NULL` | FK `org.persona` |
| `confirmado_por_persona_id` | `INT NULL` | FK `org.persona`, derivada de sesión |
| `estado` | `VARCHAR(20) NOT NULL` | `EN_ELABORACION`, `CONFIRMADA`, `ANULADA` |
| `fecha_creacion`, `fecha_confirmacion`, `fecha_anulacion` | `DATETIME2(0)` | UTC; las dos últimas condicionales |
| `motivo_anulacion` | `NVARCHAR(1000) NULL` | propuesta: requerido en ANULADA |
| `row_version` | `ROWVERSION` | concurrencia |

Índices propuestos: `(bien_tecnologico_id, fecha_creacion DESC)`, `(incidencia_id, secuencia_incidencia)`, filtrado por `estado='EN_ELABORACION'` si se aprueba una sola atención abierta por Bien/Incidente. Esta última unicidad **requiere aprobación**.

### Subtipos con PK compartida

`tec.mantenimiento(atencion_tecnica_id INT PK/FK, tipo VARCHAR(12) CHECK PREVENTIVO/CORRECTIVO, diagnostico NVARCHAR(4000), trabajo_realizado NVARCHAR(4000), resultado_tecnico NVARCHAR(4000), recomendacion NVARCHAR(1000) NULL, observaciones NVARCHAR(1000) NULL, row_version ROWVERSION)`.

`tec.evaluacion_tecnica(atencion_tecnica_id INT PK/FK, resultado_tecnico NVARCHAR(4000), fundamentacion NVARCHAR(4000), recomendacion VARCHAR(15) CHECK DAR_DE_BAJA/RECUPERAR/REASIGNAR, observaciones NVARCHAR(1000) NULL, row_version ROWVERSION)`.

**Propuesto:** checks de texto no vacío en diagnóstico/trabajo/resultado/fundamentación. La aplicación valida que un `atencion_tecnica_id` pertenezca exactamente a un subtipo; SQL Server no puede expresar el XOR entre dos tablas sin mecanismo adicional. La estrategia de protección (procedimiento transaccional de aplicación y constraint auxiliar) **requiere aprobación**.

### Causas y uso de componentes

`tec.causa_evaluacion_tecnica(causa_evaluacion_tecnica_id INT IDENTITY PK, codigo VARCHAR(50) UNIQUE NOT NULL, nombre NVARCHAR(200) NOT NULL, descripcion NVARCHAR(1000) NULL, requiere_descripcion BIT NOT NULL DEFAULT 0, estado VARCHAR(10) NOT NULL DEFAULT 'ACTIVO', row_version ROWVERSION; CHECK estado ACTIVO/INACTIVO y textos no vacíos)`.

`tec.evaluacion_tecnica_causa(atencion_tecnica_id INT NOT NULL FK, causa_evaluacion_tecnica_id INT NOT NULL FK, descripcion_complementaria NVARCHAR(1000) NULL, PK(atencion_tecnica_id, causa_evaluacion_tecnica_id))`. La regla de una o más causas y descripción para `requiere_descripcion=1` se valida en transacción al confirmar.

`tec.uso_componente_mantenimiento(uso_componente_mantenimiento_id INT IDENTITY PK, atencion_tecnica_id INT NOT NULL FK, componente_accesorio_id INT NOT NULL FK stock.componente_accesorio, unidad_componente_id INT NULL, cantidad DECIMAL(18,4) NOT NULL CHECK cantidad>0, ubicacion_origen_id INT NULL, estado_origen VARCHAR(10) NULL, movimiento_componente_id INT NULL UNIQUE, observaciones NVARCHAR(1000) NULL, row_version ROWVERSION)`. Las FKs a unidad/movimiento son **condicionadas a Fase 6**, porque hoy no existen esas tablas.

## 3. Estados y operaciones

| Estado | Operaciones aprobadas | Propuesta pendiente |
|---|---|---|
| `EN_ELABORACION` | editar, registrar subtipo, causas y usos | anular con motivo |
| `CONFIRMADA` | solo consulta; efectos técnicos ya realizados | terminalidad explícita |
| `ANULADA` | solo consulta | motivo obligatorio y prohibición de anular confirmada |

Transiciones aprobadas: elaboración → confirmada. Las transiciones a anulación, su reversión y su efecto sobre consumos **requieren aprobación**. Toda mutación usa `row_version`; confirmación bloquea el agregado y rechaza repetición con `409`.

## 4. Contexto, efectos y Stock

La aplicación verifica que Incidencia y Bien coincidan. Obtiene la Asignación vigente de `inv.asignacion_bien`; si no existe, usa Unidad/Ubicación contextual. El requisito exacto de justificación es propuesto y debe aprobarse.

**APROBADO:** confirmar mantenimiento consume componentes y actualiza técnicamente el Bien en una transacción; confirmar evaluación actualiza técnicamente el Bien; baja patrimonial solo después del flujo documental y firmas.

**BLOQUEO:** Fase 6 solo contiene `stock.componente_accesorio`; no existen `stock.unidad_componente`, `stock.movimiento_componente`, reservas ni saldo materializado. No es posible definir descuento, stock insuficiente, idempotencia de movimiento o FK `movimiento_componente_id` sin adelantar decisiones de Fase 6. La migración M05 debe crear el registro de uso, pero la confirmación con consumo queda condicionada a la implementación aprobada de Stock.

## 5. API propuesta

| Operación | Método/ruta | Permiso | Estado |
|---|---|---|---|
| Listar/Detalle | `GET /atenciones-tecnicas`, `GET /atenciones-tecnicas/:id` | `soporte.incidencias.atender` | PROPUESTO |
| Crear/editar borrador | `POST/PATCH /atenciones-tecnicas/:id` | `soporte.incidencias.atender` | PROPUESTO |
| Mantenimiento | `PUT /atenciones-tecnicas/:id/mantenimiento` | igual | PROPUESTO |
| Evaluación | `PUT /atenciones-tecnicas/:id/evaluacion-tecnica` | igual | PROPUESTO |
| Causas | `PUT /atenciones-tecnicas/:id/evaluacion-tecnica/causas` | igual | PROPUESTO |
| Usos | `POST/PATCH /atenciones-tecnicas/:id/usos-componentes` | igual | PROPUESTO, depende Stock |
| Confirmar | `POST /mantenimientos/:id/confirmacion`, `POST /evaluaciones-tecnicas/:id/confirmacion` | `mantenimiento.confirmar` para mantenimiento; permiso de evaluación **pendiente** | Parcialmente APROBADO |
| Anular/historial | rutas y permiso por definir | — | REQUIERE APROBACIÓN |

Todos los comandos llevan CSRF y `version`; respuestas 409 para versión/confirmación repetida y 422 para reglas del dominio. Auditoría: alta, edición, confirmación, anulación y efectos, sin secretos.

## 6. Permisos

`soporte.incidencias.atender` está documentado y reservado para Fase 5, pero no se ha materializado ni asignado. `mantenimiento.confirmar` aparece como permiso propuesto y tampoco se materializó. No se crean ni asignan por este documento. Falta decidir el permiso de confirmación de Evaluación y el ámbito de consulta.

## 7. Matriz de aceptación

| Caso | Resultado esperado |
|---|---|
| Preventivo sin Incidencia | permitido |
| Correctivo sin Incidencia | 422 |
| Evaluación sin Incidencia o sin causa | 422 al confirmar |
| `OTROS` sin descripción | 422 |
| Cantidad de uso <= 0 | 422/constraint |
| Stock insuficiente | pendiente Fase 6 |
| Confirmación repetida/concurrente | un único efecto; segundo 409 |
| Versión obsoleta | 409 |
| Sin permiso/CSRF | 403 |
| Evaluación DAR_DE_BAJA confirmada | solo actualización técnica; sin baja patrimonial |
| SQL Server 2012 | DDL sin features posteriores; prueba en base aislada |

## 8. Decisiones institucionales requeridas

1. Aprobar el DDL propuesto o aportar el anexo físico oficial.
2. Aprobar nulabilidad, justificación contextual, unicidades filtradas y política de anulación.
3. Aprobar mecanismo SQL para garantizar exactamente un subtipo por Atención.
4. Materializar permisos y asignación de roles, incluido permiso de confirmación de Evaluación.
5. Resolver primero el contrato de movimientos Stock para consumo y compensación.
6. Definir contrato de auditoría/historial y los DTOs HTTP definitivos.

Hasta esas decisiones, este anexo no autoriza migraciones, endpoints, roles ni cambios de base de datos.
