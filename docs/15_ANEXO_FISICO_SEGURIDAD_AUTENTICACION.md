# Anexo Físico v1.0.1 — Seguridad y Autenticación

**Estado:** APROBADO — COMPLEMENTO FÍSICO v1.0.1

Este anexo completa tipos, longitudes, restricciones y políticas de implementación necesarias para
el DDL de seguridad y autenticación. No cambia entidades ni relaciones del Modelo Lógico v1.0 ni
del Modelo Físico v1.0, que permanecen aprobados y congelados.

## 1. Estructura física

### `org.persona`

| Columna | Tipo | Restricción |
|---|---|---|
| `persona_id` | `INT IDENTITY(1,1)` | PK |
| `nombres` | `NVARCHAR(100)` | NOT NULL |
| `apellidos` | `NVARCHAR(150)` | NOT NULL |
| `observaciones` | `NVARCHAR(1000)` | NULL |
| `estado` | `VARCHAR(10)` | NOT NULL |
| `row_version` | `ROWVERSION` | NOT NULL |

- `estado`: `ACTIVO` o `INACTIVO`.
- `nombres` y `apellidos` no pueden ser cadenas vacías después de aplicar trim.

### `seg.cuenta_usuario`

| Columna | Tipo | Restricción |
|---|---|---|
| `cuenta_usuario_id` | `INT IDENTITY(1,1)` | PK |
| `persona_id` | `INT` | NOT NULL |
| `nombre_usuario` | `VARCHAR(100)` | NOT NULL |
| `estado` | `VARCHAR(15)` | NOT NULL |
| `estado_desde` | `DATETIME2(0)` | NOT NULL |
| `motivo_estado` | `NVARCHAR(500)` | NULL |
| `fecha_creacion` | `DATETIME2(0)` | NOT NULL |
| `row_version` | `ROWVERSION` | NOT NULL |

- `persona_id` es UNIQUE y FK a `org.persona`, sin cascade.
- `nombre_usuario` es UNIQUE con collation explícita `Latin1_General_100_CI_AS`.
- La aplicación normaliza el nombre de usuario con trim + lowercase antes de persistir o buscar.
- La contraseña nunca se normaliza ni recibe trim.
- `estado`: `ACTIVA`, `BLOQUEADA` o `DESACTIVADA`.

### `seg.rol_sistema`

| Columna | Tipo | Restricción |
|---|---|---|
| `rol_sistema_id` | `INT IDENTITY(1,1)` | PK |
| `codigo` | `VARCHAR(100)` | NOT NULL, UNIQUE |
| `nombre` | `NVARCHAR(150)` | NOT NULL |
| `descripcion` | `NVARCHAR(1000)` | NULL |
| `estado` | `VARCHAR(10)` | NOT NULL |
| `row_version` | `ROWVERSION` | NOT NULL |

- `estado`: `ACTIVO` o `INACTIVO`.

### `seg.permiso`

| Columna | Tipo | Restricción |
|---|---|---|
| `permiso_id` | `INT IDENTITY(1,1)` | PK |
| `codigo` | `VARCHAR(150)` | NOT NULL, UNIQUE |
| `nombre` | `NVARCHAR(150)` | NOT NULL |
| `descripcion` | `NVARCHAR(1000)` | NULL |
| `ambito_funcional` | `VARCHAR(80)` | NULL |
| `estado` | `VARCHAR(10)` | NOT NULL |

- `estado`: `ACTIVO` o `INACTIVO`.
- Los códigos siguen `lowercase.dot.notation`.

### `seg.rol_permiso`

| Columna | Tipo | Restricción |
|---|---|---|
| `rol_sistema_id` | `INT` | NOT NULL |
| `permiso_id` | `INT` | NOT NULL |

- PK compuesta `(rol_sistema_id, permiso_id)`.
- FKs sin cascade destructivo.

### `seg.asignacion_rol_cuenta`

| Columna | Tipo | Restricción |
|---|---|---|
| `asignacion_rol_cuenta_id` | `INT IDENTITY(1,1)` | PK |
| `cuenta_usuario_id` | `INT` | NOT NULL |
| `rol_sistema_id` | `INT` | NOT NULL |
| `vigente_desde` | `DATETIME2(0)` | NOT NULL |
| `vigente_hasta` | `DATETIME2(0)` | NULL |
| `motivo` | `NVARCHAR(500)` | NULL |

CHECK temporal:

```sql
vigente_hasta IS NULL OR vigente_hasta > vigente_desde
```

Índice UNIQUE filtrado:

```text
(cuenta_usuario_id, rol_sistema_id) WHERE vigente_hasta IS NULL
```

### `seg.credencial_local`

| Columna | Tipo | Restricción |
|---|---|---|
| `cuenta_usuario_id` | `INT` | PK/FK |
| `hash_scrypt` | `VARCHAR(255)` | NOT NULL |
| `debe_cambiar_password` | `BIT` | NOT NULL |
| `fecha_cambio` | `DATETIME2(0)` | NOT NULL |
| `fallos_consecutivos` | `INT` | NOT NULL |
| `ultimo_fallo` | `DATETIME2(0)` | NULL |
| `bloqueado_hasta` | `DATETIME2(0)` | NULL |
| `row_version` | `ROWVERSION` | NOT NULL |

- CHECK `fallos_consecutivos >= 0`.
- El salt forma parte del hash scrypt versionado; no se almacena separado.

### `seg.sesion_usuario`

| Columna | Tipo | Restricción |
|---|---|---|
| `sesion_usuario_id` | `BIGINT IDENTITY(1,1)` | PK |
| `cuenta_usuario_id` | `INT` | NOT NULL |
| `token_hash` | `BINARY(32)` | NOT NULL, UNIQUE |
| `fecha_creacion` | `DATETIME2(0)` | NOT NULL |
| `ultima_actividad` | `DATETIME2(0)` | NOT NULL |
| `expiracion_absoluta` | `DATETIME2(0)` | NOT NULL |
| `fecha_revocacion` | `DATETIME2(0)` | NULL |
| `motivo_revocacion` | `NVARCHAR(250)` | NULL |
| `user_agent` | `NVARCHAR(1000)` | NULL |

CHECKs:

- `expiracion_absoluta > fecha_creacion`;
- `ultima_actividad >= fecha_creacion`;
- `fecha_revocacion IS NULL OR fecha_revocacion >= fecha_creacion`.

Se crea un índice útil para sesiones activas por Cuenta sin persistir “sesión activa” como estado
independiente.

### `aud.registro_auditoria`

| Columna | Tipo | Restricción |
|---|---|---|
| `registro_auditoria_id` | `BIGINT IDENTITY(1,1)` | PK |
| `fecha_evento` | `DATETIME2(3)` | NOT NULL |
| `tipo_actor` | `VARCHAR(20)` | NOT NULL |
| `cuenta_usuario_id` | `INT` | NULL |
| `categoria` | `VARCHAR(80)` | NOT NULL |
| `accion` | `VARCHAR(100)` | NOT NULL |
| `tipo_objeto` | `VARCHAR(100)` | NOT NULL |
| `clave_objeto` | `NVARCHAR(200)` | NULL |
| `resultado` | `VARCHAR(10)` | NOT NULL |
| `detalle` | `NVARCHAR(2000)` | NULL |
| `valores_anteriores` | `NVARCHAR(MAX)` | NULL |
| `valores_nuevos` | `NVARCHAR(MAX)` | NULL |
| `contexto_tecnico` | `NVARCHAR(MAX)` | NULL |
| `operacion_id` | `UNIQUEIDENTIFIER` | NULL |

- `tipo_actor`: `CUENTA_USUARIO` o `SISTEMA`.
- `resultado`: `EXITO`, `RECHAZADO` o `ERROR`.
- `valores_anteriores`, `valores_nuevos` y `contexto_tecnico` contienen texto serializado; no se
  usan funciones JSON inexistentes en SQL Server 2012.
- Índices: `fecha_evento`; `(cuenta_usuario_id, fecha_evento)`;
  `(tipo_objeto, clave_objeto, fecha_evento)`; `operacion_id`; `(categoria, fecha_evento)`.
- El runtime tiene INSERT para auditoría, nunca UPDATE ni DELETE.

### `dbo.schema_migration`

| Columna | Tipo | Restricción |
|---|---|---|
| `migration_id` | `VARCHAR(200)` | PK |
| `checksum_sha256` | `BINARY(32)` | NOT NULL |
| `aplicada_en_utc` | `DATETIME2(3)` | NOT NULL |

## 2. Seed mínimo aprobado

Rol:

- `codigo`: `administrador`;
- `nombre`: `Administrador`;
- `estado`: `ACTIVO`.

Permiso:

- `codigo`: `seguridad.usuarios.administrar`;
- `nombre`: `Administrar usuarios`;
- `ambito_funcional`: `seguridad`;
- `estado`: `ACTIVO`.

Se crea la relación Administrador → `seguridad.usuarios.administrar`. El resto del catálogo se
incorpora mediante migrations/seeds posteriores.

## 3. Política de autenticación

### Lockout

- Cinco fallos consecutivos producen bloqueo temporal de 15 minutos.
- Al vencer el bloqueo comienza una nueva ventana de intentos.
- Un login correcto limpia contador, último fallo y bloqueo temporal.
- `CuentaUsuario.BLOQUEADA` es un bloqueo administrativo distinto de `bloqueado_hasta`.

### Sesión

- Inactividad máxima: 30 minutos.
- Duración absoluta: 12 horas.
- Touch de `ultima_actividad`: como máximo una escritura cada 5 minutos.
- Roles y permisos se resuelven en cada request autenticado.

Cookie de sesión:

- nombre `rezola_session`;
- `HttpOnly=true`;
- `SameSite=Lax`;
- `Secure=true` en production;
- `Path=/`;
- `Domain` omitido.

El token usa 32 bytes CSPRNG, Base64URL en el navegador y SHA-256 `BINARY(32)` en SQL Server.

## 4. scrypt baseline v1

- `N=32768`;
- `r=8`;
- `p=1`;
- salt de 16 bytes;
- derived key de 32 bytes;
- `maxmem >= 64 MiB`.

Formato:

```text
$scrypt$v=1$N=32768$r=8$p=1$dk=32$<salt-base64url>$<hash-base64url>
```

La contraseña admite 12–128 caracteres y se trata como entrada opaca, sin trim ni transformación.
Se ejecuta y registra benchmark sin reducir silenciosamente los parámetros.

## 5. CSRF

Se usa double-submit.

Endpoints:

- `GET /api/v1/auth/csrf`;
- `POST /api/v1/auth/login`;
- `POST /api/v1/auth/logout`;
- `GET /api/v1/auth/me`.

Cookie CSRF:

- nombre `rezola_csrf`;
- `HttpOnly=false`;
- `SameSite=Lax`;
- `Secure=true` en production;
- `Path=/`.

El header es `X-CSRF-Token`. El token es aleatorio de al menos 32 bytes. Login y logout exigen
cookie y header coincidentes. El token rota después de login correcto y logout. `/auth/me` y
`/auth/csrf` no requieren token CSRF. No se almacena en localStorage/sessionStorage.

## 6. Login, autorización y auditoría

- Un login incorrecto usa mensaje genérico sin revelar existencia, bloqueo o password incorrecto.
- Username inexistente ejecuta verificación scrypt ficticia.
- `/auth/me` devuelve Persona, Cuenta, roles vigentes, permisos efectivos y
  `debeCambiarPassword`.
- Administrador nunca obtiene bypass de autoridad de firma.
- Eventos: `LOGIN_EXITOSO`, `LOGIN_RECHAZADO`, `LOGOUT`, `CREAR_CUENTA`, `ASIGNAR_ROL`.
- Username inexistente puede permanecer solo en logging técnico.

## 7. Bootstrap Administrador

CLI:

```text
npm run admin:bootstrap --workspace=@rezola/backend
```

- No acepta password por argumento.
- Permite Persona nueva o reutilización por `persona_id` exacto.
- Cuenta, Credencial, AsignaciónRol y Auditoría se crean transaccionalmente.
- Segunda ejecución idéntica devuelve `ALREADY_BOOTSTRAPPED` sin cambiar password.
- Estado parcial o conflictivo produce error y rollback.
- No crea FunciónInstitucional ni autoridad de firma.

## 8. Migrations y operación

Orden canónico:

1. `000010_create_required_schemas.sql`
2. `000020_create_org_persona.sql`
3. `000030_create_seg_roles_permissions.sql`
4. `000040_create_seg_cuenta_usuario.sql`
5. `000050_create_seg_rol_permiso.sql`
6. `000060_create_seg_asignacion_rol_cuenta.sql`
7. `000070_create_seg_credencial_local.sql`
8. `000080_create_seg_sesion_usuario.sql`
9. `000090_create_aud_registro_auditoria.sql`
10. `000100_seed_seguridad_minima.sql`

- Dialecto SQL Server 2012 obligatorio.
- SQL explícito en `database/migrations/*.sql` es la fuente canónica.
- `synchronize: false` y ninguna auto-migration.
- El runner usa `sp_getapplock`, checksum SHA-256 y `dbo.schema_migration`.
- El runner nunca se ejecuta al iniciar NestJS.
- Base local: `REZOLA_SOPORTE_TI_DEV`.
- Identidad de migrations separada de runtime.
- SQL Authentication local solo es mecanismo de desarrollo y no resuelve Windows Auth vs SQL Auth.
- No usar `sa`; ninguna credencial entra en Git.
- Antes de crear base o logins se verifican colisiones sin cambiar Mixed Mode, TLS, firewall, SPN
  ni servicios.
