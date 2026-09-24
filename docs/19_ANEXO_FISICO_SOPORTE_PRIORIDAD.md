# Anexo físico — Soporte y prioridad v1.0

Estado: especificación física aprobada para Fase 4.
Motor objetivo: Microsoft SQL Server 2012.

## 1. Convenciones

- Schemas: sop para solicitudes, incidencias e historiales; cfg para política de prioridad.
- PK ordinarias: INT IDENTITY(1,1). Instantes: DATETIME2(0) en UTC.
- FKs sin ON DELETE CASCADE ni ON UPDATE CASCADE.
- ROWVERSION solo en Solicitud, Clasificación, Incidencia, Política y Regla.
- Historiales de estado y prioridad: append-only, sin ROWVERSION, UPDATE ni DELETE funcional.
- Sin triggers de negocio, SQL_VARIANT, ni columnas persistidas de estado, prioridad o criticidad efectiva actuales.

## 2. Solicitud de soporte

### 2.1 sop.solicitud_soporte

| Columna | Tipo SQL | Nulo | Default o regla |
|---|---|---:|---|
| solicitud_soporte_id | INT IDENTITY(1,1) | No | PK |
| referencias_externas | NVARCHAR(1000) | Sí | texto original no estructurado |
| fecha_recepcion | DATETIME2(0) | No | DEFAULT SYSUTCDATETIME() |
| asunto | NVARCHAR(300) | No | no vacío después de trim |
| descripcion | NVARCHAR(4000) | No | no vacío después de trim |
| unidad_solicitante_id | INT | No | FK a org.unidad_organizacional |
| persona_solicitante_id | INT | Sí | FK a org.persona |
| remitente_snapshot | NVARCHAR(300) | Sí | texto original del remitente |
| observaciones | NVARCHAR(1000) | Sí | |
| row_version | ROWVERSION | No | sin default |

Constraints e índices: pk_solicitud_soporte; fk_solicitud_soporte_unidad_solicitante a org.unidad_organizacional(unidad_organizacional_id); fk_solicitud_soporte_persona_solicitante a org.persona(persona_id); df_solicitud_soporte_fecha_recepcion; ck_solicitud_soporte_asunto_no_vacio; ck_solicitud_soporte_descripcion_no_vacia; ix_solicitud_soporte_fecha_recepcion(fecha_recepcion DESC); ix_solicitud_soporte_unidad_fecha(unidad_solicitante_id, fecha_recepcion DESC).

referencias_externas conserva literalmente una o más referencias recibidas, sin inventar integración externa ni tabla hija. remitente_snapshot conserva el texto recibido, aunque no se identifique Persona.

SolicitudSoporte no tiene estado, prioridad ni responsable actual. RegistrarSolicitudSoporte crea atómicamente Solicitud, primera Incidencia, CambioEstado secuencia 1 REGISTRADA y Determinación CALCULADA. Una Solicitud persistida termina con al menos una Incidencia; se pueden agregar más después. No existe bandeja de solicitudes sin Incidencias ni DELETE funcional.

La futura creación HTTP requiere soporte.solicitudes.crear Y soporte.incidencias.crear. No requiere soporte.incidencias.ajustar-prioridad ni soporte.incidencias.atender: la determinación inicial es efecto automático del dominio. Crear una Incidencia adicional sobre una Solicitud existente requiere solo soporte.incidencias.crear.

La corrección usa ROWVERSION. Cambiar unidad_solicitante_id recalcula dentro de la misma transacción las prioridades de Incidencias no terminales; los otros campos no recalculan por sí mismos.

## 3. Clasificación e Incidencia

### 3.1 sop.clasificacion_incidencia

| Columna | Tipo SQL | Nulo | Default o regla |
|---|---|---:|---|
| clasificacion_incidencia_id | INT IDENTITY(1,1) | No | PK |
| codigo | VARCHAR(50) | No | no vacío, UNIQUE |
| nombre | NVARCHAR(200) | No | no vacío |
| descripcion | NVARCHAR(1000) | Sí | |
| estado | VARCHAR(10) | No | DEFAULT ACTIVO; ACTIVO o INACTIVO |
| row_version | ROWVERSION | No | sin default |

Constraints e índices: pk_clasificacion_incidencia; uq_clasificacion_incidencia_codigo; df_clasificacion_incidencia_estado; ck_clasificacion_incidencia_codigo_no_vacio; ck_clasificacion_incidencia_nombre_no_vacio; ck_clasificacion_incidencia_estado; ix_clasificacion_incidencia_nombre(nombre).

No hay DELETE funcional. Una clasificación INACTIVA se conserva para historia, pero la aplicación impide seleccionarla para nuevas Incidencias.

### 3.2 sop.incidencia

| Columna | Tipo SQL | Nulo | Default o regla |
|---|---|---:|---|
| incidencia_id | INT IDENTITY(1,1) | No | PK |
| codigo | VARCHAR(50) | No | no vacío, UNIQUE |
| solicitud_soporte_id | INT | No | FK a Solicitud |
| clasificacion_incidencia_id | INT | No | FK a Clasificación |
| bien_tecnologico_id | INT | Sí | FK a inv.bien_tecnologico |
| referencia_original_bien | NVARCHAR(500) | Sí | snapshot inmutable |
| problema | NVARCHAR(4000) | No | no vacío |
| impacto | VARCHAR(10) | No | BAJO, MEDIO o ALTO |
| severidad | VARCHAR(10) | No | BAJA, MEDIA o ALTA |
| observaciones | NVARCHAR(1000) | Sí | |
| row_version | ROWVERSION | No | sin default |

Constraints e índices: pk_incidencia; uq_incidencia_codigo; fk_incidencia_solicitud_soporte a sop.solicitud_soporte(solicitud_soporte_id); fk_incidencia_clasificacion a sop.clasificacion_incidencia(clasificacion_incidencia_id); fk_incidencia_bien_tecnologico a inv.bien_tecnologico(bien_tecnologico_id); ck_incidencia_codigo_no_vacio; ck_incidencia_problema_no_vacio; ck_incidencia_impacto; ck_incidencia_severidad; ix_incidencia_solicitud(solicitud_soporte_id); ix_incidencia_clasificacion(clasificacion_incidencia_id); ix_incidencia_bien(bien_tecnologico_id) WHERE bien_tecnologico_id IS NOT NULL.

Incidencia no almacena estado, prioridad ni criticidad actual. El código será VARCHAR no vacío y UNIQUE; su generación se decide antes del backend.

referencia_original_bien no cambia después de crear Incidencia. Solo IdentificarBienIncidencia modifica bien_tecnologico_id: puede asociar, corregir o desasociar con ROWVERSION mientras el estado derivado no sea CERRADA ni ANULADA. No genera historia de estado ni prioridad.

## 4. Historial de estado

### 4.1 sop.cambio_estado_incidencia

| Columna | Tipo SQL | Nulo | Default o regla |
|---|---|---:|---|
| cambio_estado_incidencia_id | INT IDENTITY(1,1) | No | PK |
| incidencia_id | INT | No | FK a Incidencia |
| secuencia | INT | No | CHECK secuencia >= 1 |
| estado_anterior | VARCHAR(20) | Sí | dominio de estados |
| estado_nuevo | VARCHAR(20) | No | dominio de estados |
| fecha | DATETIME2(0) | No | DEFAULT SYSUTCDATETIME() |
| motivo | NVARCHAR(1000) | Sí | obligatorio para ANULADA |
| observaciones | NVARCHAR(1000) | Sí | |

Constraints e índices: pk_cambio_estado_incidencia; fk_cambio_estado_incidencia_incidencia a sop.incidencia(incidencia_id); uq_cambio_estado_incidencia_incidencia_secuencia(incidencia_id, secuencia); df_cambio_estado_incidencia_fecha; ck_cambio_estado_incidencia_estados; ck_cambio_estado_incidencia_primero; ck_cambio_estado_incidencia_motivo_anulacion.

ck_cambio_estado_incidencia_estados restringe los estados no nulos a REGISTRADA, EN_ATENCION, EN_ESPERA, RESUELTA, CERRADA y ANULADA. ck_cambio_estado_incidencia_primero exige para secuencia 1: estado_anterior NULL y estado_nuevo REGISTRADA; para secuencia mayor: estado_anterior no nulo. ck_cambio_estado_incidencia_motivo_anulacion exige LEN(LTRIM(RTRIM(motivo))) mayor que cero cuando estado_nuevo es ANULADA.

Es append-only, sin ROWVERSION, UPDATE ni DELETE funcional. El estado actual es estado_nuevo de la mayor secuencia.

Transiciones v1:

    REGISTRADA   -> EN_ATENCION | ANULADA
    EN_ATENCION  -> EN_ESPERA | RESUELTA | ANULADA
    EN_ESPERA    -> EN_ATENCION | ANULADA
    RESUELTA     -> EN_ATENCION | CERRADA
    CERRADA      -> terminal
    ANULADA      -> terminal

La aplicación valida transición, continuidad y que estado_anterior sea el último estado_nuevo; SQL protege dominio, primera fila y unicidad. No hay reapertura desde CERRADA; RESUELTA a EN_ATENCION cubre la reapertura previa al cierre definitivo.

El futuro comando POST /api/v1/incidencias/:incidenciaId/cambios-estado recibe solo estadoNuevo, motivo, observaciones y secuenciaEstadoEsperada. Bajo lock de la cadena, la última secuencia debe coincidir con secuenciaEstadoEsperada; si no, responde HTTP 409 con SOPORTE_ESTADO_CONFLICTO. El servidor deriva estado_anterior, secuencia siguiente y fecha. La creación interna inicial no recibe secuenciaEstadoEsperada.

## 5. Historial de prioridad

### 5.1 sop.determinacion_prioridad_incidencia

| Columna | Tipo SQL | Nulo | Default o regla |
|---|---|---:|---|
| determinacion_prioridad_incidencia_id | INT IDENTITY(1,1) | No | PK |
| incidencia_id | INT | No | FK a Incidencia |
| secuencia | INT | No | CHECK secuencia >= 1 |
| tipo | VARCHAR(15) | No | CALCULADA o AJUSTE_MANUAL |
| criticidad_snapshot | VARCHAR(10) | No | NORMAL, ALTA o CRITICA |
| impacto_snapshot | VARCHAR(10) | No | BAJO, MEDIO o ALTO |
| severidad_snapshot | VARCHAR(10) | No | BAJA, MEDIA o ALTA |
| prioridad_snapshot | VARCHAR(10) | No | BAJA, MEDIA, ALTA o CRITICA |
| regla_politica_prioridad_id | INT | Sí | FK a Regla |
| motivo_ajuste | NVARCHAR(1000) | Sí | obligatorio para ajuste manual |
| fecha | DATETIME2(0) | No | DEFAULT SYSUTCDATETIME() |

Constraints e índices: pk_determinacion_prioridad_incidencia; fk_determinacion_prioridad_incidencia_incidencia a sop.incidencia(incidencia_id); fk_determinacion_prioridad_incidencia_regla a cfg.regla_politica_prioridad(regla_politica_prioridad_id); uq_determinacion_prioridad_incidencia_incidencia_secuencia(incidencia_id, secuencia); df_determinacion_prioridad_incidencia_fecha; checks explícitos para tipo, criticidad, impacto, severidad y prioridad; ck_determinacion_prioridad_incidencia_tipo.

ck_determinacion_prioridad_incidencia_tipo exige: CALCULADA con Regla no nula y motivo nulo; AJUSTE_MANUAL con Regla nula y motivo no vacío.

Es append-only, sin ROWVERSION, UPDATE ni DELETE funcional. La prioridad actual es la fila con mayor secuencia.

Para CALCULADA, la aplicación bloquea y valida Regla aplicable, criticidad efectiva, impacto y severidad de Incidencia, y que prioridad_snapshot coincida con prioridad_resultante. Para AJUSTE_MANUAL guarda snapshots vigentes, prioridad elegida y motivo; exige el permiso técnico de ajuste manual, sin inferir autoridad institucional.

El futuro comando POST /api/v1/incidencias/:incidenciaId/ajustes-prioridad recibe solo prioridadAjustada, motivo y secuenciaPrioridadEsperada. Bajo lock, la última secuencia debe coincidir con secuenciaPrioridadEsperada; de lo contrario responde HTTP 409 con SOPORTE_PRIORIDAD_CONFLICTO. El servidor deriva secuencia, fecha y snapshots. Las determinaciones CALCULADA automáticas no reciben secuencia esperada desde HTTP.

Se crea CALCULADA al crear Incidencia y cuando cambia impacto, severidad o la Unidad de Solicitud. Si cambia la Unidad, se recalculan en la misma transacción todas las Incidencias no terminales. CERRADA y ANULADA no reciben nuevas determinaciones. Un cambio posterior de input crea una nueva CALCULADA aunque exista ajuste manual anterior.

Un PATCH de Incidencia que cambie impacto o severidad usa row_version: bloquea y valida Incidencia, verifica ROWVERSION, actualiza el input, bloquea la cadena de Determinaciones, resuelve Política/Regla actual, inserta CALCULADA y confirma. No existe permiso separado para el recálculo.

Sin una Política ACTIVA única, crear o recalcular rechaza con PRIORIDAD_POLITICA_ACTIVA_REQUERIDA.

## 6. Política y reglas de prioridad

### 6.1 cfg.politica_prioridad_incidencia

| Columna | Tipo SQL | Nulo | Default o regla |
|---|---|---:|---|
| politica_prioridad_incidencia_id | INT IDENTITY(1,1) | No | PK |
| codigo_version | VARCHAR(50) | No | no vacío, UNIQUE |
| nombre | NVARCHAR(200) | No | no vacío |
| descripcion | NVARCHAR(1000) | Sí | |
| estado | VARCHAR(10) | No | DEFAULT BORRADOR |
| vigente_desde | DATETIME2(0) | Sí | según estado |
| vigente_hasta | DATETIME2(0) | Sí | según estado |
| observaciones | NVARCHAR(1000) | Sí | |
| row_version | ROWVERSION | No | sin default |

Constraints e índices: pk_politica_prioridad_incidencia; uq_politica_prioridad_incidencia_codigo_version; df_politica_prioridad_incidencia_estado; checks de código y nombre no vacíos; ck_politica_prioridad_incidencia_estado; ck_politica_prioridad_incidencia_vigencia; ux_politica_prioridad_incidencia_activa_abierta UNIQUE filtrado sobre estado WHERE estado = ACTIVA AND vigente_hasta IS NULL.

ck_politica_prioridad_incidencia_vigencia exige: BORRADOR con ambas vigencias nulas; ACTIVA con desde no nulo y hasta nulo; INACTIVA con ambas no nulas y vigente_hasta mayor que vigente_desde.

BORRADOR es editable y no se inactiva en v1. ACTIVA e INACTIVA son inmutables; modificar matriz exige Política BORRADOR nueva. La activación no recibe fecha efectiva del cliente: usa el instante UTC actual del servidor normalizado a DATETIME2(0). En la misma transacción, cierra la ACTIVA anterior con vigente_hasta igual a ahora y activa el Borrador con vigente_desde igual a ahora. No permite activación futura, retroactiva ni backdating. Exige exactamente 27 Reglas. SQL impide más de una ACTIVA abierta; la aplicación protege no solapamiento histórico y transición de vigencia.

### 6.2 cfg.regla_politica_prioridad

| Columna | Tipo SQL | Nulo | Default o regla |
|---|---|---:|---|
| regla_politica_prioridad_id | INT IDENTITY(1,1) | No | PK |
| politica_prioridad_incidencia_id | INT | No | FK a Política |
| criticidad | VARCHAR(10) | No | NORMAL, ALTA o CRITICA |
| impacto | VARCHAR(10) | No | BAJO, MEDIO o ALTO |
| severidad | VARCHAR(10) | No | BAJA, MEDIA o ALTA |
| prioridad_resultante | VARCHAR(10) | No | BAJA, MEDIA, ALTA o CRITICA |
| row_version | ROWVERSION | No | sin default |

Constraints e índices: pk_regla_politica_prioridad; fk_regla_politica_prioridad_politica a cfg.politica_prioridad_incidencia(politica_prioridad_incidencia_id); uq_regla_politica_prioridad_dimension(politica_prioridad_incidencia_id, criticidad, impacto, severidad); checks explícitos para criticidad, impacto, severidad y prioridad_resultante.

La completitud es exactamente 3 por 3 por 3: 27 combinaciones únicas. No hay fórmula hardcoded ni seed de matriz institucional. Las reglas solo son editables mientras la Política sea BORRADOR; la aplicación lo impide en ACTIVA o INACTIVA.

## 7. Criticidad efectiva y locks

La criticidad efectiva se deriva en aplicación: desde unidad_solicitante_id, usar la primera criticidad_configurada no nula al recorrer unidad_padre_id; si se alcanza raíz sin valor, usar NORMAL. No se persiste en Unidad ni Incidencia. La detección de ciclos organizacionales existente se mantiene; cada Determinación conserva el snapshot usado.

Orden único de locks para operaciones de Fase 4 que afectan Incidencia y/o prioridad:

1. sop.solicitud_soporte si la operación la crea o modifica.
2. sop.incidencia, en orden ascendente de incidencia_id cuando son varias.
3. Cadena sop.cambio_estado_incidencia de cada Incidencia.
4. Cadena sop.determinacion_prioridad_incidencia de cada Incidencia.
5. Política ACTIVA y Regla aplicable en cfg.

Los locks se toman dentro de una transacción con las primitivas SQL usadas por la infraestructura existente. Cambio de Estado bloquea Incidencia/cadena, deriva secuencia y escribe una fila. Determinación bloquea Incidencia/cadena, valida Política/Regla y escribe una fila. Activar Política serializa el conjunto de Políticas, verifica 27 Reglas, cierra la activa y activa el Borrador. No se usa MAX + 1 fuera de lock ni triggers de negocio.

Cuando PATCH Solicitud cambia unidad_solicitante_id, el orden es Solicitud, Incidencias por incidencia_id ascendente, cadenas de Determinaciones correspondientes y Política/Reglas. No toca Incidencias CERRADA ni ANULADA y confirma todos los recálculos en una sola transacción.

## 8. Permisos funcionales

- soporte.solicitudes.consultar, soporte.solicitudes.crear, soporte.solicitudes.actualizar.
- soporte.incidencias.consultar, soporte.incidencias.crear, soporte.incidencias.actualizar, soporte.incidencias.cambiar-estado, soporte.incidencias.ajustar-prioridad.
- soporte.clasificaciones.administrar.
- prioridad.politicas.consultar, prioridad.politicas.administrar.

No existe soporte.incidencias.determinar-prioridad: el cálculo normal es efecto automático del dominio. soporte.incidencias.atender no se reinterpreta y queda reservado para Atención Técnica de Fase 5.

## 9. Reglas de aplicación

- Solicitud, primera Incidencia, primer CambioEstado REGISTRADA y Determinación CALCULADA son una sola transacción.
- Clasificación debe estar ACTIVA para nuevas Incidencias.
- La aplicación protege transiciones, continuidad de cadenas y terminalidad.
- La aplicación protege no solapamiento histórico de Políticas, 27 Reglas, mutabilidad por estado y activación con fecha no futura.
- La aplicación valida criticidad efectiva, Regla correspondiente, snapshots y Política ACTIVA requerida.
- La aplicación recalcula solo Incidencias no terminales cuando cambian los inputs definidos.
- El comando exclusivo IdentificarBienIncidencia asocia, corrige o desasocia Bien con ROWVERSION.

## 10. Pendiente explícito

PEN-SOP-CODIGO-INCIDENCIA: la estrategia de generación del código visible está pendiente. No bloquea 4B ni el DDL: codigo permanece VARCHAR(50) NOT NULL UNIQUE. Sí bloquea cerrar el contrato de alta backend/HTTP. No se definen correlativos anuales, SQL SEQUENCE, MAX más uno, GUID visible ni prefijos institucionales.
