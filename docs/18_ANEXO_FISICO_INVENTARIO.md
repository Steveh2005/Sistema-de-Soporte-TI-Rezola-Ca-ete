# Anexo Físico v1.0.3 — Inventario

**Estado:** APROBADO  
**Alcance:** precisión física del bloque Inventario del Modelo Físico SQL Server v1.0. SQL Server 2012 continúa siendo el motor objetivo.

Este anexo completa las trece entidades aprobadas; no añade entidades, relaciones lógicas ni módulos funcionales. En su alcance, prevalece sobre el resumen de `04_MODELO_FISICO_SQLSERVER.md`.

## 1. Convenciones

- Todas las PK son `INT IDENTITY(1,1)`.
- Texto humano: `NVARCHAR`; códigos: `VARCHAR`.
- Los instantes son UTC y se almacenan como `DATETIME2(0)`; las fechas civiles usan `DATE`.
- Los catálogos de Inventario usan `ACTIVO` o `INACTIVO`, sin DELETE funcional. Los inactivos conservan referencias históricas y no se seleccionan en nuevas altas.
- No hay `ON DELETE CASCADE`, `SQL_VARIANT`, soft-delete, triggers de dominio, `usa_periodo_anual`, `anio`, `es_principal`, ni Persona como custodia física de un movimiento.
- Las migrations futuras serán SQL explícito y `synchronize: false` permanece obligatorio.

Referencias cruzadas existentes:

- `org.persona(persona_id)`;
- `org.unidad_organizacional(unidad_organizacional_id)`;
- `org.ubicacion_fisica(ubicacion_fisica_id)`.

## 2. Catálogos y configuración

### 2.1 `inv.tipo_elemento_tecnologico`

| Columna | SQL | Nulo | Default / restricción |
|---|---|---:|---|
| `tipo_elemento_tecnologico_id` | `INT IDENTITY(1,1)` | No | PK `pk_tipo_elemento_tecnologico` |
| `codigo` | `VARCHAR(50)` | No | `UNIQUE`, no vacío |
| `nombre` | `NVARCHAR(150)` | No | no vacío |
| `descripcion` | `NVARCHAR(1000)` | Sí | — |
| `estado` | `VARCHAR(10)` | No | `DEFAULT 'ACTIVO'`; `CHECK ('ACTIVO','INACTIVO')` |
| `row_version` | `ROWVERSION` | No | concurrencia |

Índices: `uq_tipo_elemento_tecnologico_codigo (codigo)` e `ix_tipo_elemento_tecnologico_nombre (nombre)`. Sin DELETE; Tipo inactivo no es seleccionable en nuevas altas.

### 2.2 `inv.marca`

| Columna | SQL | Nulo | Default / restricción |
|---|---|---:|---|
| `marca_id` | `INT IDENTITY(1,1)` | No | PK `pk_marca` |
| `nombre` | `NVARCHAR(150)` | No | `UNIQUE`, no vacío |
| `descripcion` | `NVARCHAR(1000)` | Sí | — |
| `estado` | `VARCHAR(10)` | No | `DEFAULT 'ACTIVO'`; `CHECK ('ACTIVO','INACTIVO')` |
| `row_version` | `ROWVERSION` | No | concurrencia |

Índice: `uq_marca_nombre (nombre)`. Sin DELETE; Marca inactiva no es seleccionable en nuevas altas.

### 2.3 `inv.modelo_tecnologico`

| Columna | SQL | Nulo | Default / restricción |
|---|---|---:|---|
| `modelo_tecnologico_id` | `INT IDENTITY(1,1)` | No | PK `pk_modelo_tecnologico` |
| `tipo_elemento_tecnologico_id` | `INT` | No | FK `fk_modelo_tecnologico_tipo` |
| `marca_id` | `INT` | No | FK `fk_modelo_tecnologico_marca` |
| `denominacion` | `NVARCHAR(200)` | No | no vacía |
| `estado` | `VARCHAR(10)` | No | `DEFAULT 'ACTIVO'`; `CHECK ('ACTIVO','INACTIVO')` |
| `row_version` | `ROWVERSION` | No | concurrencia |

FKs: Tipo → `inv.tipo_elemento_tecnologico(tipo_elemento_tecnologico_id)`; Marca → `inv.marca(marca_id)`.

Constraints: `uq_modelo_tecnologico_tipo_marca_denominacion UNIQUE (tipo_elemento_tecnologico_id, marca_id, denominacion)`; `uq_modelo_tecnologico_id_tipo_marca UNIQUE (modelo_tecnologico_id, tipo_elemento_tecnologico_id, marca_id)` como candidate key para la FK compuesta del Bien. Índice: `ix_modelo_tecnologico_marca_denominacion (marca_id, denominacion)`. Sin DELETE.

### 2.4 `inv.unidad_medida`

| Columna | SQL | Nulo | Default / restricción |
|---|---|---:|---|
| `unidad_medida_id` | `INT IDENTITY(1,1)` | No | PK `pk_unidad_medida` |
| `codigo` | `VARCHAR(30)` | No | `UNIQUE`, no vacío |
| `nombre` | `NVARCHAR(100)` | No | no vacío |
| `simbolo` | `NVARCHAR(30)` | No | no vacío |
| `descripcion` | `NVARCHAR(1000)` | Sí | — |
| `estado` | `VARCHAR(10)` | No | `DEFAULT 'ACTIVO'`; `CHECK ('ACTIVO','INACTIVO')` |
| `row_version` | `ROWVERSION` | No | concurrencia |

Índices: `uq_unidad_medida_codigo (codigo)` e `ix_unidad_medida_nombre (nombre)`. Sin DELETE.

### 2.5 `inv.caracteristica_tecnica`

| Columna | SQL | Nulo | Default / restricción |
|---|---|---:|---|
| `caracteristica_tecnica_id` | `INT IDENTITY(1,1)` | No | PK `pk_caracteristica_tecnica` |
| `codigo` | `VARCHAR(100)` | No | `UNIQUE`, no vacío |
| `nombre` | `NVARCHAR(150)` | No | no vacío |
| `descripcion` | `NVARCHAR(1000)` | Sí | — |
| `tipo_valor` | `VARCHAR(10)` | No | `CHECK ('TEXTO','ENTERO','DECIMAL','BOOLEANO','FECHA','OPCION')` |
| `unidad_medida_id` | `INT` | Sí | FK `fk_caracteristica_tecnica_unidad_medida` |
| `estado` | `VARCHAR(10)` | No | `DEFAULT 'ACTIVO'`; `CHECK ('ACTIVO','INACTIVO')` |
| `row_version` | `ROWVERSION` | No | concurrencia |

FK: Unidad de Medida → `inv.unidad_medida(unidad_medida_id)`. CHECK adicional: `unidad_medida_id IS NULL OR tipo_valor IN ('ENTERO','DECIMAL')`. Índices: `uq_caracteristica_tecnica_codigo (codigo)`, `ix_caracteristica_tecnica_nombre (nombre)`, `ix_caracteristica_tecnica_unidad_medida (unidad_medida_id) WHERE unidad_medida_id IS NOT NULL`. Sin DELETE.

### 2.6 `inv.tipo_elemento_caracteristica`

| Columna | SQL | Nulo | Default / restricción |
|---|---|---:|---|
| `tipo_elemento_tecnologico_id` | `INT` | No | PK compuesta; FK `fk_tipo_elemento_caracteristica_tipo` |
| `caracteristica_tecnica_id` | `INT` | No | PK compuesta; FK `fk_tipo_elemento_caracteristica_caracteristica` |
| `es_obligatoria` | `BIT` | No | `DEFAULT 0` |
| `participa_diferenciacion_componente` | `BIT` | No | `DEFAULT 0` |
| `orden` | `SMALLINT` | No | `DEFAULT 1`; `CHECK (orden >= 1)` |
| `estado` | `VARCHAR(10)` | No | `DEFAULT 'ACTIVO'`; `CHECK ('ACTIVO','INACTIVO')` |
| `row_version` | `ROWVERSION` | No | concurrencia |

PK: `pk_tipo_elemento_caracteristica (tipo_elemento_tecnologico_id, caracteristica_tecnica_id)`. FKs a `inv.tipo_elemento_tecnologico` y `inv.caracteristica_tecnica`. Índice: `ix_tipo_elemento_caracteristica_tipo_estado_orden (tipo_elemento_tecnologico_id, estado, orden)`. Sin DELETE.

### 2.7 `inv.opcion_caracteristica`

| Columna | SQL | Nulo | Default / restricción |
|---|---|---:|---|
| `opcion_caracteristica_id` | `INT IDENTITY(1,1)` | No | PK `pk_opcion_caracteristica` |
| `caracteristica_tecnica_id` | `INT` | No | FK `fk_opcion_caracteristica_caracteristica` |
| `codigo` | `VARCHAR(100)` | No | no vacío |
| `nombre` | `NVARCHAR(150)` | No | no vacío |
| `estado` | `VARCHAR(10)` | No | `DEFAULT 'ACTIVO'`; `CHECK ('ACTIVO','INACTIVO')` |
| `row_version` | `ROWVERSION` | No | concurrencia |

Constraints: `uq_opcion_caracteristica_caracteristica_codigo UNIQUE (caracteristica_tecnica_id, codigo)` y `uq_opcion_caracteristica_id_caracteristica UNIQUE (opcion_caracteristica_id, caracteristica_tecnica_id)`. Índice: `ix_opcion_caracteristica_caracteristica_nombre (caracteristica_tecnica_id, nombre)`. No se agregan atributos adicionales; sin DELETE.

## 3. Bien y características tipadas

### 3.1 `inv.bien_tecnologico`

| Columna | SQL | Nulo | Default / restricción |
|---|---|---:|---|
| `bien_tecnologico_id` | `INT IDENTITY(1,1)` | No | PK `pk_bien_tecnologico` |
| `tipo_elemento_tecnologico_id` | `INT` | No | FK `fk_bien_tecnologico_tipo` |
| `marca_id` | `INT` | Sí | FK `fk_bien_tecnologico_marca` |
| `modelo_tecnologico_id` | `INT` | Sí | FK compuesta `fk_bien_tecnologico_modelo_tipo_marca` |
| `descripcion_institucional` | `NVARCHAR(500)` | No | no vacía |
| `color` | `NVARCHAR(100)` | Sí | — |
| `fecha_adquisicion` | `DATE` | Sí | — |
| `condicion` | `VARCHAR(15)` | No | `CHECK ('OPERATIVO','INOPERATIVO')` |
| `estado_tecnico` | `VARCHAR(20)` | No | `CHECK ('BUENO','REGULAR','MALO_POR_REPARAR','MALO_PARA_BAJA')` |
| `estado_patrimonial` | `VARCHAR(20)` | No | `CHECK ('ACTIVO','BAJA_RECOMENDADA')` |
| `estado_validacion` | `VARCHAR(25)` | No | `DEFAULT 'PENDIENTE_VALIDACION'`; `CHECK ('PENDIENTE_VALIDACION','VALIDADO','ANULADO')` |
| `observaciones` | `NVARCHAR(1000)` | Sí | — |
| `row_version` | `ROWVERSION` | No | concurrencia |

FKs: Tipo → `inv.tipo_elemento_tecnologico(tipo_elemento_tecnologico_id)`; Marca → `inv.marca(marca_id)`; `(modelo_tecnologico_id, tipo_elemento_tecnologico_id, marca_id)` → `inv.modelo_tecnologico(modelo_tecnologico_id, tipo_elemento_tecnologico_id, marca_id)`.

CHECK: `modelo_tecnologico_id IS NULL OR marca_id IS NOT NULL`; checks de descripción no vacía y de los cuatro conjuntos cerrados mostrados. Índices: `ix_bien_tecnologico_tipo (tipo_elemento_tecnologico_id)`, `ix_bien_tecnologico_marca (marca_id) WHERE marca_id IS NOT NULL`, `ix_bien_tecnologico_modelo (modelo_tecnologico_id) WHERE modelo_tecnologico_id IS NOT NULL`, `ix_bien_tecnologico_estado_validacion (estado_validacion)`.

Tipo + Marca + Modelo es redundancia controlada: Tipo y Marca se conservan para consulta, y la FK compuesta impide incoherencia con el Modelo. No son fuentes independientes de verdad. No existe columna `serie`: series y demás identificadores se registran exclusivamente en las tablas de Identificación.

### 3.2 `inv.valor_caracteristica_bien`

| Columna | SQL | Nulo | Default / restricción |
|---|---|---:|---|
| `valor_caracteristica_bien_id` | `INT IDENTITY(1,1)` | No | PK `pk_valor_caracteristica_bien` |
| `bien_tecnologico_id` | `INT` | No | FK `fk_valor_caracteristica_bien_bien` |
| `caracteristica_tecnica_id` | `INT` | No | FK `fk_valor_caracteristica_bien_caracteristica` |
| `valor_texto` | `NVARCHAR(2000)` | Sí | — |
| `valor_entero` | `BIGINT` | Sí | — |
| `valor_decimal` | `DECIMAL(18,4)` | Sí | — |
| `valor_booleano` | `BIT` | Sí | — |
| `valor_fecha` | `DATE` | Sí | — |
| `opcion_caracteristica_id` | `INT` | Sí | FK compuesta `fk_valor_caracteristica_bien_opcion_caracteristica` |
| `row_version` | `ROWVERSION` | No | concurrencia |

FKs: Bien → `inv.bien_tecnologico(bien_tecnologico_id)`; Característica → `inv.caracteristica_tecnica(caracteristica_tecnica_id)`; `(opcion_caracteristica_id, caracteristica_tecnica_id)` → `inv.opcion_caracteristica(opcion_caracteristica_id, caracteristica_tecnica_id)`.

Constraints: `uq_valor_caracteristica_bien_bien_caracteristica UNIQUE (bien_tecnologico_id, caracteristica_tecnica_id)`; `ck_valor_caracteristica_bien_exacto_un_valor`, que exige exactamente uno de los seis valores no nulo. Índice: `ix_valor_caracteristica_bien_caracteristica (caracteristica_tecnica_id)`.

La aplicación valida aplicabilidad al Tipo, el campo compatible con `tipo_valor`, pertenencia y actividad de la Opción, y todas las características obligatorias antes de validar el Bien. Cambiar Tipo valida los valores existentes. No se usa `SQL_VARIANT`.

## 4. Identificación

### 4.1 `inv.tipo_identificador_bien`

| Columna | SQL | Nulo | Default / restricción |
|---|---|---:|---|
| `tipo_identificador_bien_id` | `INT IDENTITY(1,1)` | No | PK `pk_tipo_identificador_bien` |
| `codigo` | `VARCHAR(50)` | No | `UNIQUE`, no vacío |
| `nombre` | `NVARCHAR(150)` | No | no vacío |
| `alcance_unicidad` | `VARCHAR(10)` | No | `DEFAULT 'NINGUNA'`; `CHECK ('NINGUNA','GLOBAL')` |
| `estado` | `VARCHAR(10)` | No | `DEFAULT 'ACTIVO'`; `CHECK ('ACTIVO','INACTIVO')` |
| `row_version` | `ROWVERSION` | No | concurrencia |

Índices: `uq_tipo_identificador_bien_codigo (codigo)` e `ix_tipo_identificador_bien_estado (estado)`. `SERIE` se configura como un código de este catálogo cuando corresponda. Sin DELETE.

### 4.2 `inv.identificador_bien`

| Columna | SQL | Nulo | Default / restricción |
|---|---|---:|---|
| `identificador_bien_id` | `INT IDENTITY(1,1)` | No | PK `pk_identificador_bien` |
| `bien_tecnologico_id` | `INT` | No | FK `fk_identificador_bien_bien` |
| `tipo_identificador_bien_id` | `INT` | No | FK `fk_identificador_bien_tipo` |
| `valor` | `VARCHAR(200)` | No | no vacío |
| `vigente_desde` | `DATETIME2(0)` | No | — |
| `vigente_hasta` | `DATETIME2(0)` | Sí | `CHECK (vigente_hasta IS NULL OR vigente_hasta > vigente_desde)` |
| `row_version` | `ROWVERSION` | No | concurrencia |

FKs: Bien → `inv.bien_tecnologico(bien_tecnologico_id)`; Tipo → `inv.tipo_identificador_bien(tipo_identificador_bien_id)`.

Índices: `ux_identificador_bien_abierto UNIQUE (bien_tecnologico_id, tipo_identificador_bien_id) WHERE vigente_hasta IS NULL`; `ix_identificador_bien_tipo_valor (tipo_identificador_bien_id, valor)`; `ix_identificador_bien_bien_tipo_desde (bien_tecnologico_id, tipo_identificador_bien_id, vigente_desde)`.

Los intervalos son `[vigente_desde, vigente_hasta)`; `vigente_hasta NULL` identifica una fila abierta. Un Bien tiene como máximo un identificador abierto por Tipo y puede tener múltiples filas históricas. La aplicación permite adyacencia y huecos temporales, pero prohíbe solapamientos, inserciones en medio del historial y fechas efectivas futuras. Las filas históricas cerradas son inmutables; no hay DELETE funcional.

Primera apertura: cuando no existe historial, inserta una fila abierta con `vigente_desde <=` instante actual y `vigente_hasta NULL`. Puede usar una fecha pasada para regularización inicial. Si existe historial pero no una fila abierta, la nueva apertura exige `vigente_desde >=` último `vigente_hasta` y `vigente_desde <=` instante actual.

Cierre sin reemplazo: requiere fila abierta, su `row_version` vigente y `fecha_cierre > vigente_desde` y `fecha_cierre <=` instante actual. Solo actualiza `vigente_hasta`; no modifica valor, Tipo, Bien ni `vigente_desde`.

Reemplazo: en una sola transacción cierra la fila abierta con `vigente_hasta = fecha_efectiva` e inserta una nueva fila abierta con el nuevo valor y `vigente_desde = fecha_efectiva`. Exige `fecha_efectiva > vigente_desde` anterior y `fecha_efectiva <=` instante actual. No se realiza `UPDATE identificador_bien SET valor = ...`.

Para `GLOBAL`, el valor es único históricamente dentro de ese Tipo respecto de otro Bien: no puede haberse utilizado nunca en otro Bien aunque aquella vigencia haya terminado. Un valor GLOBAL histórico puede volver a usarse posteriormente en el mismo Bien. La aplicación normaliza el valor y, en la misma transacción de escritura, consulta `(tipo_identificador_bien_id, valor)` con `UPDLOCK, HOLDLOCK` usando `ix_identificador_bien_tipo_valor`; no filtra por `vigente_hasta` y rechaza únicamente una fila con `bien_tecnologico_id <>` Bien objetivo. No hay `UNIQUE` físico global.

La normalización v1 retira whitespace de inicio y fin y rechaza el resultado vacío; preserva espacios internos, mayúsculas/minúsculas, acentos y demás caracteres. No convierte a uppercase ni colapsa espacios internos. La comparación SQL usa la collation efectiva de columna/base; el entorno DEV actual usa `Modern_Spanish_CI_AS` (case-insensitive y accent-sensitive), sin convertirlo en una regla institucional.

Un TipoIdentificadorBien `INACTIVO` puede consultarse en historia y permite cerrar un identificador vigente existente, pero no puede utilizarse para una nueva apertura ni para el nuevo valor de un reemplazo. La inactivación no invalida historia existente.

Para cierre y reemplazo, el `UPDATE` de la fila abierta usa `WHERE identificador_bien_id = ? AND row_version = ?`; cero filas actualizadas es conflicto HTTP `409`, con el patrón Base64URL de ROWVERSION de Inventario. Una apertura nueva no tiene rowVersion previo.

La aplicación usa una única transacción. Para la cadena Bien+Tipo consulta `inv.identificador_bien WITH (UPDLOCK, HOLDLOCK)` por `bien_tecnologico_id` y `tipo_identificador_bien_id`, apoyada en `ix_identificador_bien_bien_tipo_desde`, y valida bajo ese lock fila abierta, último intervalo, solapamiento y fecha. Para GLOBAL consulta `inv.identificador_bien WITH (UPDLOCK, HOLDLOCK)` por Tipo+valor; HOLDLOCK se mantiene hasta commit. No se usan triggers, `sp_getapplock` ni UNIQUE global.

## 5. Responsabilidad formal e historia física

### 5.1 `inv.asignacion_bien`

| Columna | SQL | Nulo | Default / restricción |
|---|---|---:|---|
| `asignacion_bien_id` | `INT IDENTITY(1,1)` | No | PK `pk_asignacion_bien` |
| `bien_tecnologico_id` | `INT` | No | FK `fk_asignacion_bien_bien` |
| `modalidad` | `VARCHAR(25)` | No | `CHECK ('INDIVIDUAL','UNIDAD_ORGANIZACIONAL')` |
| `unidad_organizacional_id` | `INT` | No | FK `fk_asignacion_bien_unidad_organizacional` |
| `persona_id` | `INT` | Sí | FK `fk_asignacion_bien_persona` |
| `vigente_desde` | `DATETIME2(0)` | No | — |
| `vigente_hasta` | `DATETIME2(0)` | Sí | `CHECK (vigente_hasta IS NULL OR vigente_hasta > vigente_desde)` |
| `observaciones` | `NVARCHAR(1000)` | Sí | — |
| `row_version` | `ROWVERSION` | No | concurrencia |

FKs: Bien → `inv.bien_tecnologico(bien_tecnologico_id)`; Unidad → `org.unidad_organizacional(unidad_organizacional_id)`; Persona → `org.persona(persona_id)`.

CHECK: `(modalidad = 'INDIVIDUAL' AND persona_id IS NOT NULL) OR (modalidad = 'UNIDAD_ORGANIZACIONAL' AND persona_id IS NULL)`. Índices: `ux_asignacion_bien_abierta UNIQUE (bien_tecnologico_id) WHERE vigente_hasta IS NULL`; `ix_asignacion_bien_bien_desde (bien_tecnologico_id, vigente_desde)`; `ix_asignacion_bien_unidad_desde (unidad_organizacional_id, vigente_desde)`; `ix_asignacion_bien_persona_desde (persona_id, vigente_desde) WHERE persona_id IS NOT NULL`.

AsignacionBien es la única fuente de responsabilidad formal. Usa intervalos `[vigente_desde, vigente_hasta)`: sin solapamientos para el Bien, con adyacencia y huecos permitidos. Las filas históricas cerradas son inmutables: no hay DELETE ni PATCH genérico de historia, ni se puede insertar una fila dentro de un intervalo histórico cerrado. `vigente_desde` y `vigente_hasta`, cuando corresponda, no pueden ser futuros y se validan contra el instante actual.

La primera asignación inserta una fila abierta. Si no hay una fila abierta, una reapertura inserta una nueva fila con `vigente_desde >=` el último `vigente_hasta`. El cierre solo modifica `vigente_hasta`, requiere `vigente_hasta > vigente_desde`, el `row_version` vigente y una fecha no futura. La reasignación formal cierra la fila abierta e inserta otra con la misma fecha efectiva dentro de una sola transacción.

Para `INDIVIDUAL`, en `vigente_desde` la aplicación verifica `org.asignacion_organizacional_persona` con `desde <= instante AND (hasta IS NULL OR instante < hasta)` para la misma Persona y Unidad. No se exige continuidad de esa pertenencia después del instante efectivo.

La aplicación bloquea la cadena del Bien en `inv.asignacion_bien` con `UPDLOCK, HOLDLOCK`, apoyada en `ix_asignacion_bien_bien_desde`, antes de validar o escribir. El cierre y la reasignación usan `WHERE asignacion_bien_id = ? AND row_version = ?`; cero filas actualizadas es conflicto HTTP `409`. La creación no tiene rowVersion previo.

### 5.2 `inv.movimiento_bien`

Toda operación que registre un movimiento distinto de `REGULARIZACION_INICIAL` requiere que la historia física del Bien ya haya sido inicializada. Por tanto, `ENTREGA`, `REASIGNACION`, `CAMBIO_AMBIENTE`, `TRASLADO_TEMPORAL_SOPORTE`, `RETORNO_AREA` y `RETORNO_DEFINITIVO_SOPORTE` nunca son el primer MovimientoBien. AsignacionBien puede existir independientemente de MovimientoBien.

`ENTREGA` es una operación combinada solo cuando no existe asignación formal abierta, la historia física ya está inicializada, se crea responsabilidad formal y se registra un nuevo destino físico. La nueva `AsignacionBien.unidad_organizacional_id` es igual a `MovimientoBien.unidad_destino_id`, representando una única entrega a esa Unidad destino. Debe existir cambio físico real respecto del último movimiento: `unidad_destino_id <>` Unidad actual u `ubicacion_destino_id <>` Ubicación actual. Usa la misma `fecha_efectiva` para `AsignacionBien.vigente_desde` y `MovimientoBien.fecha_efectiva`; no sustituye a `REGULARIZACION_INICIAL`.

`REASIGNACION` requiere asignación formal abierta e historia física inicializada, y cambia responsabilidad formal y situación física. La nueva `AsignacionBien.unidad_organizacional_id` es igual a `MovimientoBien.unidad_destino_id`. La responsabilidad cambia cuando difiere cualquiera de `modalidad`, `unidad_organizacional_id` o `persona_id`, considerando `persona_id = NULL` para modalidad `UNIDAD_ORGANIZACIONAL`; la situación física cambia cuando `unidad_destino_id <>` Unidad actual u `ubicacion_destino_id <>` Ubicación actual. En una sola transacción usa una misma `fecha_efectiva` para cerrar la asignación anterior, abrir la nueva y registrar el movimiento `REASIGNACION`. Si cambia solo la responsabilidad formal, no registra MovimientoBien.

`CAMBIO_AMBIENTE` requiere historia física previa, conserva la Unidad física (`unidad_origen_id = unidad_destino_id`), exige un cambio real de ubicación (`ubicacion_origen_id <> ubicacion_destino_id`) y no cambia AsignacionBien.

| Columna | SQL | Nulo | Default / restricción |
|---|---|---:|---|
| `movimiento_bien_id` | `INT IDENTITY(1,1)` | No | PK `pk_movimiento_bien` |
| `bien_tecnologico_id` | `INT` | No | FK `fk_movimiento_bien_bien` |
| `secuencia` | `INT` | No | `CHECK (secuencia >= 1)` |
| `tipo_movimiento` | `VARCHAR(35)` | No | conjunto cerrado |
| `fecha_efectiva` | `DATETIME2(0)` | No | — |
| `fecha_registro` | `DATETIME2(0)` | No | `DEFAULT SYSUTCDATETIME()` |
| `unidad_origen_id` | `INT` | Sí | FK `fk_movimiento_bien_unidad_origen` |
| `ubicacion_origen_id` | `INT` | Sí | FK `fk_movimiento_bien_ubicacion_origen` |
| `unidad_destino_id` | `INT` | No | FK `fk_movimiento_bien_unidad_destino` |
| `ubicacion_destino_id` | `INT` | No | FK `fk_movimiento_bien_ubicacion_destino` |
| `motivo` | `NVARCHAR(1000)` | Sí | — |
| `observaciones` | `NVARCHAR(1000)` | Sí | — |

FKs: Bien → `inv.bien_tecnologico(bien_tecnologico_id)`; Unidad origen/destino → `org.unidad_organizacional(unidad_organizacional_id)`; Ubicación origen/destino → `org.ubicacion_fisica(ubicacion_fisica_id)`.

Constraints:

- `uq_movimiento_bien_secuencia UNIQUE (bien_tecnologico_id, secuencia)`.
- `ck_movimiento_bien_tipo CHECK (tipo_movimiento IN ('ENTREGA','REASIGNACION','TRASLADO_TEMPORAL_SOPORTE','RETORNO_AREA','RETORNO_DEFINITIVO_SOPORTE','CAMBIO_AMBIENTE','REGULARIZACION_INICIAL'))`.
- `ck_movimiento_bien_inicio CHECK ((secuencia = 1 AND tipo_movimiento = 'REGULARIZACION_INICIAL') OR (secuencia > 1 AND tipo_movimiento <> 'REGULARIZACION_INICIAL'))`.
- `ck_movimiento_bien_origen CHECK ((tipo_movimiento = 'REGULARIZACION_INICIAL' AND unidad_origen_id IS NULL AND ubicacion_origen_id IS NULL) OR (tipo_movimiento <> 'REGULARIZACION_INICIAL' AND unidad_origen_id IS NOT NULL AND ubicacion_origen_id IS NOT NULL))`.

Índices: `ix_movimiento_bien_bien_secuencia_desc (bien_tecnologico_id, secuencia DESC)` e `ix_movimiento_bien_bien_fecha_efectiva (bien_tecnologico_id, fecha_efectiva, secuencia)`.

Un Bien puede existir sin movimientos. Al comenzar su historial físico, el primer Movimiento es `REGULARIZACION_INICIAL`, con secuencia 1, origen nulo y destino completo. La regularización establece solamente la historia física inicial; no crea por sí misma una asignación formal. Los posteriores tienen secuencia mayor que 1, otro tipo, origen completo y destino completo.

MovimientoBien es append-only; no tiene `ROWVERSION`, estado, anulación ni datos de anulación. No se permite `UPDATE` ni DELETE. No lleva Persona: la responsabilidad formal corresponde a AsignacionBien.

La aplicación bloquea primero la cadena física en `inv.movimiento_bien` con `UPDLOCK, HOLDLOCK`, apoyada en `ix_movimiento_bien_bien_secuencia_desc`. Bajo ese lock genera exclusivamente la siguiente secuencia continua y monotónica `1..n`; no usa `MAX + 1` fuera del lock ni permite inserciones retroactivas o intermedias. `fecha_efectiva` no puede ser futura, debe ser mayor o igual a la anterior y se admite igualdad; la secuencia resuelve el orden. El origen debe coincidir con el destino del movimiento anterior. El estado físico actual deriva exclusivamente del destino del Movimiento con mayor secuencia.

Asignación y movimiento son historias independientes: la responsabilidad formal puede cambiar sin movimiento si la ubicación física no cambia, y un movimiento no modifica por sí mismo la responsabilidad formal cuando su tipo así lo determina. Para una operación combinada, el orden de locks es: 1) MovimientoBien, 2) AsignacionBien, 3) validación/bloqueo organizacional si aplica, y 4) escrituras.

`ENTREGA`, cuando no existe asignación formal abierta y cambia el estado físico hacia el destino de la entrega, crea la asignación y registra el movimiento en una sola transacción; requiere `inventario.asignaciones.crear` e `inventario.movimientos.registrar`. `REASIGNACION`, cuando cambia la responsabilidad y mueve físicamente el Bien, cierra la asignación abierta, abre la nueva con la misma fecha efectiva y registra el movimiento en la misma transacción; requiere `inventario.asignaciones.actualizar` e `inventario.movimientos.registrar`. Si cambia solo la responsabilidad formal, no registra movimiento.

`CAMBIO_AMBIENTE` modifica la `ubicacion_fisica_id` física, conserva la Unidad física y no cambia AsignacionBien; exige un cambio real de ubicación. Los códigos `TRASLADO_TEMPORAL_SOPORTE`, `RETORNO_AREA` y `RETORNO_DEFINITIVO_SOPORTE` permanecen en el conjunto cerrado, pero su contrato operativo institucional está pendiente: no se exponen aún en backend. `TRASLADO_TEMPORAL_SOPORTE` no cambia por sí solo la responsabilidad formal.

## 6. Reglas de aplicación no expresables por completo en SQL Server

- La aplicación impide seleccionar catálogos inactivos para nuevas altas, preservando historia.
- Antes de pasar un Bien a `VALIDADO`, verifica todas las características obligatorias activas aplicables; al cambiar Tipo valida los valores existentes.
- La unicidad histórica GLOBAL de Identificador se serializa mediante `UPDLOCK, HOLDLOCK` y `ix_identificador_bien_tipo_valor`.
- Los solapamientos de AsignacionBien y la pertenencia Persona–Unidad en la fecha efectiva se validan transaccionalmente.
- La continuidad, fecha y encadenamiento origen/destino de MovimientoBien se validan transaccionalmente; los CHECK solo cubren una fila.

No se añaden reglas por `BAJA_RECOMENDADA` o `VALIDADO`; se definirán posteriormente por caso de uso.

## 7. Implementación futura

Este anexo autoriza preparar migrations SQL explícitas para estas trece tablas, sin editar migrations ya aplicadas y sin generación de schema por TypeORM.
