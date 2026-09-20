# Anexo Físico v1.0.2 — Organización

**Estado:** APROBADO

**Alcance:** precisión física del bloque Organización del Modelo Físico SQL Server v1.0.

Este anexo no añade entidades ni relaciones al Modelo Lógico v1.0. Completa tipos, longitudes, estados, reglas temporales e índices para las entidades ya aprobadas. SQL Server 2012 continúa siendo el motor objetivo.

## 1. Interpretaciones de v1

### 1.1 Asignación organizacional

En v1 existe como máximo una asignación organizacional vigente por Persona en total.

No existen `es_principal` ni asignaciones secundarias. La palabra “principal” debe interpretarse como la única asignación organizacional vigente soportada en v1. Múltiples asignaciones simultáneas requerirán una revisión futura del modelo.

### 1.2 Alias de Unidad

Los alias son nombres alternativos acumulados. Se pueden registrar, consultar y usar en búsquedas, pero no se eliminan mediante una operación ordinaria.

No tienen fechas, estado ni `rowversion`, y no representan cuándo un nombre estuvo vigente.

### 1.3 Funciones institucionales

`FuncionInstitucional` es independiente de `RolSistema`.

- Una Persona puede tener más de una FunciónInstitucional vigente.
- Distintas Personas pueden tener simultáneamente la misma función.
- No existe unicidad global por función o modalidad.
- Para la misma combinación Persona + Función no se permiten intervalos solapados.
- `modalidad` no cambia estas reglas.
- `AsignacionFuncionInstitucional` no tiene alcance por Unidad.

Si una autoridad debe distinguirse de otra, debe existir una `FuncionInstitucional` suficientemente específica. No se añade `unidad_organizacional_id` a la asignación.

## 2. Especificación física

### 2.1 `org.unidad_organizacional`

| Columna | Tipo | Nulabilidad |
|---|---|---|
| `unidad_organizacional_id` | `INT IDENTITY(1,1)` | PK, NOT NULL |
| `unidad_padre_id` | `INT` | NULL |
| `nombre_oficial` | `NVARCHAR(200)` | NOT NULL |
| `tipo_unidad` | `VARCHAR(30)` | NULL |
| `criticidad_configurada` | `VARCHAR(10)` | NULL |
| `estado` | `VARCHAR(10)` | NOT NULL |
| `observaciones` | `NVARCHAR(1000)` | NULL |
| `row_version` | `ROWVERSION` | NOT NULL |

Restricciones:

- PK en `unidad_organizacional_id`.
- FK `unidad_padre_id` → `org.unidad_organizacional.unidad_organizacional_id`, sin cascade.
- `nombre_oficial` no puede quedar vacío después de trim.
- Una Unidad no puede ser su propio padre.
- `criticidad_configurada` admite `NULL`, `NORMAL`, `ALTA` o `CRITICA`; `NULL` significa que hereda criticidad.
- `estado` admite `ACTIVA` o `INACTIVA`.
- `tipo_unidad` queda abierto en v1 y no tiene CHECK. Cuando se informe, la aplicación aplica trim y lo normaliza a mayúsculas.

Reglas de aplicación:

- NestJS impide ciclos indirectos.
- No existe DELETE.
- La inactivación se bloquea si existen unidades hijas `ACTIVA` o asignaciones organizacionales vigentes.
- La reactivación está permitida si no rompe reglas.

### 2.2 `org.alias_unidad_organizacional`

| Columna | Tipo | Nulabilidad |
|---|---|---|
| `alias_unidad_organizacional_id` | `INT IDENTITY(1,1)` | PK, NOT NULL |
| `unidad_organizacional_id` | `INT` | NOT NULL |
| `alias` | `NVARCHAR(200)` | NOT NULL |

Restricciones:

- FK a `org.unidad_organizacional.unidad_organizacional_id`, sin cascade.
- UNIQUE (`unidad_organizacional_id`, `alias`).
- `alias` no puede quedar vacío después de trim.

No tiene estado, fechas ni `rowversion`.

### 2.3 `org.ubicacion_fisica`

| Columna | Tipo | Nulabilidad |
|---|---|---|
| `ubicacion_fisica_id` | `INT IDENTITY(1,1)` | PK, NOT NULL |
| `ubicacion_padre_id` | `INT` | NULL |
| `nombre` | `NVARCHAR(200)` | NOT NULL |
| `tipo_ubicacion` | `VARCHAR(20)` | NOT NULL |
| `estado` | `VARCHAR(10)` | NOT NULL |
| `observaciones` | `NVARCHAR(1000)` | NULL |
| `row_version` | `ROWVERSION` | NOT NULL |

Restricciones:

- FK `ubicacion_padre_id` → `org.ubicacion_fisica.ubicacion_fisica_id`, sin cascade.
- Una Ubicación no puede ser su propio padre.
- `tipo_ubicacion` admite `SEDE`, `EDIFICIO`, `PABELLON`, `PISO` o `AMBIENTE`.
- `estado` admite `ACTIVA` o `INACTIVA`.

Reglas de aplicación:

- NestJS impide ciclos indirectos.
- No se imponen combinaciones padre-hijo por tipo.
- No existe DELETE.
- La inactivación se bloquea si existen ubicaciones hijas `ACTIVA`.
- Dependencias futuras de Inventario también podrán bloquear la inactivación cuando corresponda.

### 2.4 `org.asignacion_organizacional_persona`

| Columna | Tipo | Nulabilidad |
|---|---|---|
| `asignacion_organizacional_persona_id` | `INT IDENTITY(1,1)` | PK, NOT NULL |
| `persona_id` | `INT` | NOT NULL |
| `unidad_organizacional_id` | `INT` | NOT NULL |
| `cargo_referencia` | `NVARCHAR(150)` | NULL |
| `vigente_desde` | `DATETIME2(0)` | NOT NULL |
| `vigente_hasta` | `DATETIME2(0)` | NULL |
| `observaciones` | `NVARCHAR(1000)` | NULL |

Restricciones:

- FK `persona_id` → `org.persona.persona_id`, sin cascade.
- FK `unidad_organizacional_id` → `org.unidad_organizacional.unidad_organizacional_id`, sin cascade.
- CHECK `vigente_hasta IS NULL OR vigente_hasta > vigente_desde`.
- Índice UNIQUE filtrado (`persona_id`) WHERE `vigente_hasta IS NULL`.

Reglas de aplicación y transacción:

- No se permiten intervalos solapados para la misma Persona, incluidos intervalos cerrados o futuros.
- Se permiten asignaciones futuras si no solapan.
- Reasignar cierra la asignación anterior y crea la nueva dentro de la misma transacción.
- Una fecha desconocida no se sustituye silenciosamente por la hora actual.
- No tiene `rowversion`.
- La finalización usa un UPDATE condicionado a `vigente_hasta IS NULL` y valida las filas afectadas.
- La validación de solapamiento se ejecuta con locking adecuado dentro de la transacción.

La reasignación se expone mediante `ReasignarPersonaAUnidadUseCase`; el frontend no encadena dos mutaciones independientes.

### 2.5 `org.funcion_institucional`

| Columna | Tipo | Nulabilidad |
|---|---|---|
| `funcion_institucional_id` | `INT IDENTITY(1,1)` | PK, NOT NULL |
| `codigo` | `VARCHAR(100)` | NOT NULL |
| `nombre` | `NVARCHAR(150)` | NOT NULL |
| `descripcion` | `NVARCHAR(1000)` | NULL |
| `estado` | `VARCHAR(10)` | NOT NULL |
| `row_version` | `ROWVERSION` | NOT NULL |

Restricciones:

- UNIQUE (`codigo`).
- `estado` admite `ACTIVA` o `INACTIVA`.
- Convención de código: mayúsculas, números y `_`.

Reglas de aplicación:

- No existe DELETE.
- La inactivación se bloquea si existen asignaciones vigentes de esa función.
- No se confunde con permisos ni roles.
- No se crean valores institucionales mediante seed en esta fase.

### 2.6 `org.asignacion_funcion_institucional`

| Columna | Tipo | Nulabilidad |
|---|---|---|
| `asignacion_funcion_institucional_id` | `INT IDENTITY(1,1)` | PK, NOT NULL |
| `persona_id` | `INT` | NOT NULL |
| `funcion_institucional_id` | `INT` | NOT NULL |
| `modalidad` | `VARCHAR(15)` | NOT NULL |
| `vigente_desde` | `DATETIME2(0)` | NOT NULL |
| `vigente_hasta` | `DATETIME2(0)` | NULL |
| `observaciones` | `NVARCHAR(1000)` | NULL |

Restricciones:

- FK `persona_id` → `org.persona.persona_id`, sin cascade.
- FK `funcion_institucional_id` → `org.funcion_institucional.funcion_institucional_id`, sin cascade.
- `modalidad` admite `TITULAR`, `ENCARGADO` o `SUPLENTE`.
- CHECK `vigente_hasta IS NULL OR vigente_hasta > vigente_desde`.

Reglas de aplicación y transacción:

- Para la misma combinación Persona + Función no se permiten intervalos solapados.
- No se impone unicidad global por función o modalidad.
- No tiene `rowversion`.
- La finalización usa un UPDATE condicionado a que la fila siga abierta y valida las filas afectadas.
- La validación de solapamiento se ejecuta con locking adecuado dentro de la transacción.

## 3. Temporalidad común

Todas las asignaciones usan intervalos `[vigente_desde, vigente_hasta)` y UTC.

Una asignación está vigente en `@instante` cuando:

```sql
vigente_desde <= @instante
AND (vigente_hasta IS NULL OR @instante < vigente_hasta)
```

No se permite hacer un SELECT libre seguido de INSERT fuera de una transacción para validar solapamientos.

## 4. Índices ordinarios aprobados

Solo se crean los siguientes índices no únicos:

- `unidad_organizacional(unidad_padre_id)`
- `unidad_organizacional(nombre_oficial)`
- `alias_unidad_organizacional(alias)`
- `ubicacion_fisica(ubicacion_padre_id)`
- `ubicacion_fisica(nombre)`
- `asignacion_organizacional_persona(persona_id, vigente_desde)`
- `asignacion_organizacional_persona(unidad_organizacional_id, vigente_desde)`
- `funcion_institucional(nombre)`
- `asignacion_funcion_institucional(persona_id, vigente_desde)`
- `asignacion_funcion_institucional(funcion_institucional_id, vigente_desde)`

No se crean índices adicionales sin evidencia de consulta.

## 5. Operaciones aprobadas

### UnidadOrganizacional

- crear;
- consultar, listar y buscar;
- consultar árbol;
- actualizar datos editables;
- cambiar padre;
- activar e inactivar;
- registrar alias.

Sin DELETE.

### UbicacionFisica

- crear;
- consultar y listar;
- consultar árbol;
- actualizar;
- cambiar padre;
- activar e inactivar.

Sin DELETE.

### AsignacionOrganizacionalPersona

- asignar;
- reasignar;
- finalizar;
- consultar actual e historial;
- consultar Personas por Unidad en una fecha.

Sin PATCH genérico y sin DELETE.

### FuncionInstitucional

- crear;
- consultar y listar;
- actualizar;
- activar e inactivar.

Sin DELETE.

### AsignacionFuncionInstitucional

- asignar y finalizar;
- consultar historial por Persona;
- consultar funciones vigentes por Persona;
- consultar Personas con una función en una fecha.

Sin PATCH genérico y sin DELETE.

## 6. Navegación

Organización pertenece a Datos Maestros:

```text
Datos Maestros
└── Organización
    ├── Unidades organizacionales
    ├── Ubicaciones físicas
    ├── Asignaciones de personas
    └── Funciones institucionales
```

Administración queda reservada para usuarios, roles, permisos, configuración técnica y auditoría.

## 7. Permisos mínimos

- `organizacion.consultar`
- `organizacion.estructura.administrar`
- `organizacion.personas.asignar`
- `organizacion.funciones.asignar`

Se asociarán idempotentemente al rol `administrador`. No se crean otros permisos en esta fase.

Poseer `organizacion.funciones.asignar` no concede autoridad institucional ni capacidad de firma.

## 8. Auditoría semántica mínima

Se reutiliza `aud.registro_auditoria` y no se registra información sensible.

### Unidades

- `CREAR_UNIDAD_ORGANIZACIONAL`
- `ACTUALIZAR_UNIDAD_ORGANIZACIONAL`
- `CAMBIAR_PADRE_UNIDAD`
- `ACTIVAR_UNIDAD`
- `INACTIVAR_UNIDAD`
- `REGISTRAR_ALIAS_UNIDAD`

### Ubicaciones

- `CREAR_UBICACION_FISICA`
- `ACTUALIZAR_UBICACION_FISICA`
- `CAMBIAR_PADRE_UBICACION`
- `ACTIVAR_UBICACION`
- `INACTIVAR_UBICACION`

### Asignación organizacional

- `ASIGNAR_PERSONA_UNIDAD`
- `REASIGNAR_PERSONA_UNIDAD`
- `FINALIZAR_ASIGNACION_ORGANIZACIONAL`

### Funciones institucionales

- `CREAR_FUNCION_INSTITUCIONAL`
- `ACTUALIZAR_FUNCION_INSTITUCIONAL`
- `ACTIVAR_FUNCION_INSTITUCIONAL`
- `INACTIVAR_FUNCION_INSTITUCIONAL`
- `ASIGNAR_FUNCION_INSTITUCIONAL`
- `FINALIZAR_FUNCION_INSTITUCIONAL`

## 9. Migrations autorizadas

Después del commit de este anexo podrán implementarse, sin editar migrations anteriores:

1. `000110_create_org_unidad_organizacional.sql`
2. `000120_create_org_alias_unidad_organizacional.sql`
3. `000130_create_org_ubicacion_fisica.sql`
4. `000140_create_org_asignacion_organizacional_persona.sql`
5. `000150_create_org_funcion_institucional.sql`
6. `000160_create_org_asignacion_funcion_institucional.sql`
7. `000170_seed_permisos_organizacion.sql`

Las migrations son SQL explícitas, compatibles con SQL Server 2012 y ejecutadas con `synchronize: false`.
