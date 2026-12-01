# Informe Técnico del Sistema Web de Gestión de Soporte e Inventario Tecnológico

**Hospital Regional de Cañete - Rezola**  
**Base de evidencia:** código fuente NestJS/React y `database/migrations` del repositorio.

## 1. Conclusión ejecutiva

El proyecto es un **monolito modular**: una sola aplicación backend NestJS, dividida por capacidades de negocio. Usa React + TypeScript en el frontend, una API REST bajo `/api/v1`, y SQL Server 2012 como motor de datos. El repositorio contiene **84 migraciones SQL**, desde `000010` hasta `000820`.

La persistencia combina TypeORM con SQL explícito y parametrizado. Las operaciones sensibles usan transacciones, `ROWVERSION`, restricciones SQL y bloqueos `UPDLOCK/HOLDLOCK`.

## 2. Arquitectura y estructura

La estructura principal del monorepo es:

```text
apps/frontend        React, Vite, TypeScript
apps/backend         NestJS, TypeScript
database/migrations  esquema y cambios SQL Server
docs                 modelo, reglas y contratos
scripts              automatización y datos de prueba
infrastructure       configuración de despliegue
```

El backend se organiza por módulo y por capa:

```text
apps/backend/src/modules/<modulo>/
  presentation/      Controllers, DTOs, Guards
  application/       Servicios y casos de uso
  domain/            Reglas, valores y errores
  infrastructure/    Repositorios, SQL, archivos, PDF
```

`apps/backend/src/app.module.ts` registra los módulos implementados: `SeguridadModule`, `OrganizacionModule`, `InventarioModule`, `SoporteModule`, `PrioridadModule`, `StockModule`, `FichasPedidoModule`, `RedModule`, `AtencionTecnicaModule`, `ReportesModule`, `ActasEntregaModule` y `SoftwareModule`.

Flujo de comunicación:

```text
React -> fetch HTTP -> /api/v1 NestJS Controller -> Service/Repository -> SQL Server 2012
```

El prefijo API se declara en `apps/backend/src/bootstrap.ts` con `app.setGlobalPrefix('api/v1', ...)`. En ese mismo archivo se registra `ValidationPipe` con `whitelist`, `forbidNonWhitelisted` y `transform`.

## 3. Base de datos implementada

Las migraciones son la fuente canónica. La base se separa por schemas: `org`, `seg`, `inv`, `sop`, `cfg`, `stock`, `red`, `tec`, `acta`, `sw` y `aud`.

| Área         | Tablas principales implementadas                                                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Seguridad    | `seg.cuenta_usuario`, `seg.rol_sistema`, `seg.permiso`, `seg.rol_permiso`, `seg.asignacion_rol_cuenta`, `seg.credencial_local`, `seg.sesion_usuario` |
| Organización | `org.persona`, `org.unidad_organizacional`, `org.ubicacion_fisica`, asignaciones y funciones institucionales                                         |
| Inventario   | `inv.bien_tecnologico`, `inv.marca`, `inv.modelo_tecnologico`, `inv.identificador_bien`, `inv.asignacion_bien`, `inv.movimiento_bien`                |
| Soporte      | `sop.solicitud_soporte`, `sop.incidencia`, `sop.cambio_estado_incidencia`, `sop.determinacion_prioridad_incidencia`                                  |
| Fichas       | `sop.ficha_pedido`, archivos, atención, intervenciones, fichas de soporte y fichas de baja                                                           |
| Operación    | tablas `stock`, `tec`, `red`, `acta` y `sw`                                                                                                          |

Las PK son principalmente `INT IDENTITY`, por ejemplo `persona_id` y `bien_tecnologico_id`. Hay PK compuestas como `seg.rol_permiso(rol_sistema_id, permiso_id)` y `sop.ficha_baja_causal(ficha_baja_id, codigo)`.

Las FK garantizan relaciones: por ejemplo, `seg.cuenta_usuario.persona_id` referencia `org.persona.persona_id`; `sop.incidencia.solicitud_soporte_id` referencia a la solicitud; y `sw.asignacion_licencia.bien_tecnologico_id` referencia al bien.

La integridad se implementa con `PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE`, `CHECK`, índices y `ROWVERSION`. Ejemplos reales:

```sql
CREATE UNIQUE INDEX ux_red_asignacion_red_direccion_activa
ON red.asignacion_red(direccion_ip_id)
WHERE direccion_ip_id IS NOT NULL AND vigente_hasta IS NULL;
```

La restricción anterior evita más de una asignación activa para una misma IP.

## 4. Consultas SQL

El servicio de infraestructura está en `apps/backend/src/infrastructure/database/database.service.ts`. Provee `query`, `repository` y `transaction`. El proyecto usa parámetros como `@0`, `@1` y arreglos de valores, evitando concatenar entrada de usuario al SQL.

| Operación | Ejemplos reales                                           | Uso                                                |
| --------- | --------------------------------------------------------- | -------------------------------------------------- |
| `SELECT`  | `fichas-pedido.repository.ts`, `incidencia.repository.ts` | listados, filtros, historial y detalle             |
| `INSERT`  | incidencias, fichas, movimientos, actas, licencias        | crear registros y trazabilidad                     |
| `UPDATE`  | atención técnica, fichas, cuentas, licencias              | actualización controlada y cambios de estado       |
| `DELETE`  | `fichas-baja.service.ts`                                  | reemplazo interno de causales de una ficha de baja |

Consulta paginada real de `apps/backend/src/modules/fichas-pedido/infrastructure/fichas-pedido.repository.ts`:

```sql
SELECT f.ficha_pedido_id fichaPedidoId,
       f.numero_documento numeroDocumento,
       COUNT(*) OVER() total
FROM sop.ficha_pedido f
INNER JOIN org.unidad_organizacional u
  ON u.unidad_organizacional_id=f.unidad_solicitante_id
WHERE (@0 IS NULL OR f.numero_documento LIKE '%' + @0 + '%')
ORDER BY f.fecha_registro DESC
OFFSET @3 ROWS FETCH NEXT @4 ROWS ONLY;
```

El `SELECT` lista fichas, relaciona cada ficha con su unidad y devuelve el total para paginación.

Inserción real de ficha:

```sql
INSERT sop.ficha_pedido(numero_documento,numero_expediente,...,estado,observaciones)
OUTPUT inserted.ficha_pedido_id fichaPedidoId, inserted.row_version rowVersion
VALUES(@0,@1,@2,@3,@4,@5,@6,@7,'PENDIENTE',@8);
```

`OUTPUT inserted` devuelve el identificador y la versión creados sin una consulta adicional.

Actualización real en `atencion-tecnica.service.ts`:

```sql
UPDATE tec.atencion_tecnica
SET estado='CONFIRMADA', confirmado_por_persona_id=@1,
    fecha_confirmacion=SYSUTCDATETIME()
WHERE atencion_tecnica_id=@0
  AND estado='EN_ELABORACION'
  AND row_version=@2;
SELECT @@ROWCOUNT changed;
```

## 5. JOIN utilizados

Se verificaron `INNER JOIN`, `LEFT JOIN` y `OUTER APPLY`. No se encontraron `RIGHT JOIN` ni `FULL JOIN` en `apps/backend/src` ni en `database/migrations`.

| Tipo          | Archivo                                                    | Relación                                        |
| ------------- | ---------------------------------------------------------- | ----------------------------------------------- |
| `INNER JOIN`  | `actas-entrega/application/actas-entrega.service.ts`       | Acta con unidad y ubicación destino             |
| `INNER JOIN`  | `fichas-pedido.repository.ts`                              | Ficha de pedido con unidad solicitante          |
| `LEFT JOIN`   | `atencion-tecnica/application/atencion-tecnica.service.ts` | Atención con mantenimiento o evaluación técnica |
| `LEFT JOIN`   | `software/application/software.service.ts`                 | Licencia con sus asignaciones activas           |
| `OUTER APPLY` | `actas-entrega/application/actas-entrega.service.ts`       | Identificador patrimonial vigente de cada bien  |

Ejemplo real para identificar subtipo de atención:

```sql
SELECT a.atencion_tecnica_id,
 CASE WHEN m.atencion_tecnica_id IS NOT NULL THEN 'MANTENIMIENTO'
      WHEN e.atencion_tecnica_id IS NOT NULL THEN 'EVALUACION' END subtipo
FROM tec.atencion_tecnica a
LEFT JOIN tec.mantenimiento m ON m.atencion_tecnica_id=a.atencion_tecnica_id
LEFT JOIN tec.evaluacion_tecnica e ON e.atencion_tecnica_id=a.atencion_tecnica_id
```

`LEFT JOIN` es necesario porque una atención puede ser mantenimiento o evaluación, no ambos necesariamente.

## 6. Procedimientos, funciones, vistas y triggers

No se encontró `CREATE PROCEDURE`, `CREATE PROC`, `CREATE FUNCTION`, `CREATE VIEW`, `CREATE TRIGGER`, `sp_getapplock` ni `sp_releaseapplock` en las migraciones o backend. Por lo tanto:

- No hay procedimientos almacenados propios implementados.
- No hay funciones SQL definidas por el proyecto.
- No hay vistas implementadas.
- No hay triggers implementados.
- No se usa `sp_getapplock`.

Sí se usan funciones integradas de SQL Server: `SYSUTCDATETIME()`, `ISNULL`, `COALESCE`, `MAX`, `COUNT`, `COUNT(*) OVER()`, `CASE`, `@@ROWCOUNT` y `OUTPUT inserted`. Por ejemplo, el saldo de stock usa `COALESCE(SUM(CASE ...),0)` en `atencion-tecnica.service.ts` y `stock-operativo.service.ts`.

## 7. Backend NestJS

Los controllers están en `presentation`. Ejemplos:

- `soporte/presentation/soporte.controller.ts`: solicitudes, incidencias y clasificaciones.
- `inventario/presentation/inventario.controller.ts`: bienes, identificadores, asignaciones y movimientos.
- `seguridad/presentation/autenticacion.controller.ts`: CSRF, login, logout, sesión y cambio de contraseña.
- `fichas-pedido/presentation/*.controller.ts`: fichas, revisión, atención, soporte y baja.
- `red/presentation/red.controller.ts`: VLAN, subredes, IP, interfaces y asignaciones.

Ejemplos de servicios/casos de uso: `IncidenciaService`, `SolicitudService`, `AutenticacionService`, `AtencionTecnicaService`, `StockOperativoService`, `SoftwareService` y `FichasPedidoService`.

Ejemplos de repositorios: `IncidenciaRepository`, `SolicitudRepository`, `BienRepository`, `IdentificadorBienRepository` y `SeguridadRepository`.

Los DTOs están en archivos `*.dtos.ts`. Se validan globalmente y los campos no declarados se rechazan.

No se identificó middleware propio registrado; la seguridad se concentra en guards, cookies y pipes.

## 8. API REST implementada

| Método   | Endpoints reales representativos                                                                                                                  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/v1/incidencias`, `/api/v1/bienes-tecnologicos`, `/api/v1/fichas-pedido`, `/api/v1/auth/me`, `/api/v1/reportes/dashboard`                    |
| `POST`   | `/api/v1/solicitudes-soporte`, `/api/v1/fichas-pedido`, `/api/v1/stock/movimientos`, `/api/v1/atenciones-tecnicas/:id/confirmacion-mantenimiento` |
| `PATCH`  | `/api/v1/incidencias/:id/impacto-severidad`, `/api/v1/bienes-tecnologicos/:id`, `/api/v1/red/:recurso/:id`                                        |
| `PUT`    | `/api/v1/atenciones-tecnicas/:id/mantenimiento`, `/api/v1/atenciones-tecnicas/:id/evaluacion-tecnica`                                             |
| `DELETE` | no existe endpoint DELETE de dominio identificado                                                                                                 |

## 9. Seguridad y auditoría

La autenticación está en `seguridad/application/autenticacion.service.ts`. Usa `ScryptPasswordHasher`, token aleatorio de sesión y hash del token almacenado en `seg.sesion_usuario`. No se almacena la contraseña reversible.

Los guards son:

- `SessionAuthGuard`: valida la cookie de sesión y carga el usuario actual.
- `PermissionGuard`: verifica el permiso declarado por `@RequirePermission`.
- `CsrfGuard`: compara token de cookie y header `X-CSRF-Token`.

Código real de `permission.guard.ts`:

```ts
if (!permissions.every((permission) => request.currentUser.permisos.includes(permission))) {
  throw new ForbiddenException('No cuenta con el permiso requerido.');
}
```

El frontend usa `credentials: 'same-origin'` y agrega `X-CSRF-Token` desde `apps/frontend/src/shared/api/http-client.ts`.

La auditoría se guarda en `aud.registro_auditoria`. Se insertan eventos como cambio de password, movimiento de stock, confirmación de atención y operaciones de fichas. No se deben guardar contraseñas, tokens o secretos.

## 10. Transacciones y concurrencia

`DatabaseService.transaction()` crea un `QueryRunner`, inicia `READ COMMITTED`, hace `commit` si todo sale bien o `rollback` si ocurre un error. `AsyncLocalStorage` reutiliza el runner si ya existe una transacción activa.

```ts
await runner.startTransaction('READ COMMITTED');
try {
  const result = await this.transactionContext.run(runner, () => operation(runner));
  await runner.commitTransaction();
  return result;
} catch (error) {
  await runner.rollbackTransaction();
  throw error;
}
```

Las defensas de concurrencia son:

1. `WITH(UPDLOCK,HOLDLOCK)` para bloquear lecturas críticas.
2. `ROWVERSION`, enviada por API como `version` codificada.
3. `UNIQUE`, `FK` y `CHECK` de SQL Server.
4. Operaciones de historial y secuencias dentro de una transacción.

Ejemplos: la atención de ficha calcula `MAX(secuencia)+1` bajo bloqueo; el consumo de stock bloquea componente, unidad y movimientos antes de calcular saldo; la atención técnica compara `row_version` y revisa `@@ROWCOUNT`.

## 11. Flujo completo de una incidencia

1. React usa `httpPost` o `httpPatch` del cliente HTTP central.
2. La petición llega a `SoporteController` bajo `/api/v1`.
3. `SessionAuthGuard`, `PermissionGuard` y `CsrfGuard` validan sesión, permiso y CSRF.
4. El DTO pasa por `ValidationPipe`.
5. `IncidenciaService` abre transacción.
6. `IncidenciaRepository` bloquea solicitud y clasificación, inserta `sop.incidencia`, registra `sop.cambio_estado_incidencia` con estado `REGISTRADA` y crea `sop.determinacion_prioridad_incidencia`.
7. NestJS devuelve ID, código `INC-...` y `version`; React vuelve a consultar o invalida su estado remoto.

## 12. Implementado y pendiente

Implementado: migraciones, API, autenticación local, sesiones, CSRF, permisos, inventario, soporte/prioridad, fichas, red, stock, atención técnica, actas, software y dashboard.

Pendiente o no verificable como integración real: protocolo de Firma Perú, configuración final Windows Auth/SQL Auth, TLS concreto para SQL Server, RPO/RTO. La firma simulada no puede operar en producción. No se hallaron procedures, UDF, vistas ni triggers propios.

## 13. Preguntas del jurado y respuestas

1. **¿Qué arquitectura usa?** Monolito modular: una aplicación NestJS dividida por capacidades y capas.
2. **¿Por qué no microservicios?** El sistema se despliega como una unidad y los módulos reducen acoplamiento sin complejidad distribuida.
3. **¿Qué motor de base de datos usa?** SQL Server 2012.
4. **¿Qué evita SQL injection?** SQL parametrizado con `@0`, `@1` y valores separados.
5. **¿Usan ORM?** Sí, TypeORM está configurado; además hay SQL explícito parametrizado.
6. **¿Qué hace SELECT?** Lee datos sin modificarlos.
7. **¿Qué hace INSERT?** Crea registros, como una incidencia o movimiento.
8. **¿Qué hace UPDATE?** Modifica campos o estados permitidos.
9. **¿Dónde existe DELETE?** Solo se detectó DELETE interno de causales de ficha baja.
10. **¿Qué JOIN usan?** `INNER JOIN`, `LEFT JOIN` y `OUTER APPLY`.
11. **¿Hay RIGHT o FULL JOIN?** No se encontraron.
12. **¿INNER vs LEFT JOIN?** INNER exige coincidencia; LEFT conserva la fila izquierda aunque no exista relación.
13. **¿Qué es OUTER APPLY?** Ejecuta una subconsulta por cada fila; se usa para identificador patrimonial vigente.
14. **¿Hay procedimientos almacenados?** No se implementaron.
15. **¿Hay triggers?** No se encontraron; la lógica está en NestJS y transacciones.
16. **¿Qué es una PK?** Identificador único de cada fila.
17. **¿Qué es una FK?** Restricción que obliga a que una referencia exista en otra tabla.
18. **¿Qué hace CHECK?** Restringe valores permitidos, como cantidad mayor que cero.
19. **¿Qué es un índice filtrado?** Índice que aplica a ciertas filas, por ejemplo IP activas.
20. **¿Qué es ROWVERSION?** Valor que cambia al modificar una fila y permite detectar conflictos.
21. **¿Cómo controlan concurrencia?** Transacción, locks, ROWVERSION y constraints.
22. **¿Para qué UPDLOCK y HOLDLOCK?** Evitan que otra transacción modifique datos críticos antes del commit.
23. **¿Qué garantiza una transacción?** Todos los cambios se confirman juntos o ninguno.
24. **¿Qué aislamiento se usa?** `READ COMMITTED`, reforzado con bloqueos explícitos.
25. **¿Cómo se autentica?** Scrypt, sesión server-side y cookie de sesión.
26. **¿Cómo se autoriza?** Por permisos con `PermissionGuard`, no comparando roles en controllers.
27. **¿Para qué CSRF?** Evita mutaciones fraudulentas desde otro sitio usando cookies.
28. **¿Cómo auditan?** Con inserciones semánticas en `aud.registro_auditoria`.
29. **¿Por qué el estado de incidencia es histórico?** Para mantener trazabilidad mediante secuencias append-only.
30. **¿Cómo se pagina?** Con `OFFSET ... FETCH NEXT` y `COUNT(*) OVER()`.
31. **¿Qué hace OUTPUT inserted?** Devuelve ID y versión generados por el INSERT/UPDATE.
32. **¿Cuál es el principal riesgo tecnológico?** SQL Server 2012 está fuera de soporte y exige mínimo privilegio y pruebas reales.

## 14. Guion oral de 5 a 10 minutos

### Expositor 1 - Arquitectura, módulos y SQL

“Nuestro proyecto es un Sistema Web de Gestión de Soporte e Inventario Tecnológico para el Hospital Rezola. Usa una arquitectura monolítica modular. Esto significa que existe un solo backend NestJS, pero está separado en módulos como seguridad, inventario, soporte, stock y red. Cada módulo se divide en presentation, application, domain e infrastructure.”

“React consume la API REST `/api/v1`. El controller recibe la petición, los guards validan sesión y permisos, el service ejecuta reglas de negocio y el repository se comunica con SQL Server 2012. La base usa 84 migraciones, con PK, FK, CHECK, UNIQUE, índices filtrados y ROWVERSION.”

“Las consultas usan SELECT, INSERT y UPDATE parametrizados. Encontramos INNER JOIN y LEFT JOIN. Por ejemplo, una ficha se une con su unidad organizacional; una atención se une con mantenimiento o evaluación. No existen stored procedures, triggers, vistas ni funciones propias.”

### Expositor 2 - Seguridad, concurrencia y flujo

“La seguridad está en el backend. La contraseña se procesa con scrypt, se usa sesión server-side con cookie, PermissionGuard verifica permisos y CsrfGuard protege mutaciones. El frontend solo envía la solicitud; no decide la seguridad.”

“Para evitar errores simultáneos se usan transacciones, ROWVERSION y bloqueos UPDLOCK/HOLDLOCK. En stock se bloquea el componente, se calcula el saldo dentro de la transacción y luego se registra el movimiento. Si ocurre un error, se ejecuta rollback.”

“En el flujo de una incidencia, React envía POST; NestJS valida sesión, permisos, CSRF y DTO; IncidenciaService inicia una transacción; se crea la incidencia, su estado inicial REGISTRADA y su prioridad. Finalmente se devuelve el código y la versión. Esto mantiene integridad y trazabilidad.”
