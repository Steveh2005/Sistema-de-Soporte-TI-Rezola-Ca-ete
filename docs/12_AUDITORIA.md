# Auditoría v1.0

## Propósito

`aud.registro_auditoria` registra eventos semánticos relevantes. No sustituye historiales de dominio como `MovimientoBien`, `MovimientoComponente`, `CambioEstadoIncidencia`, `CambioEstadoVersionDocumento` o `AsignacionBien`.

## Estructura conceptual

- fecha evento `DATETIME2(3)`;
- tipo actor `CUENTA_USUARIO`/`SISTEMA`;
- Cuenta opcional condicionada;
- categoría;
- acción;
- tipo objeto;
- clave objeto nullable;
- resultado `EXITO`/`RECHAZADO`/`ERROR`;
- detalle;
- valores anteriores/nuevos;
- contexto técnico;
- `operacion_id` opcional.

## Acción semántica

Ejemplos:

- `CONFIRMAR_MANTENIMIENTO`
- `AJUSTAR_PRIORIDAD`
- `FORMALIZAR_ACTA`
- `FIRMAR_DOCUMENTO`
- `ANULAR_INCIDENCIA`
- `ASIGNAR_ROL`
- `BLOQUEAR_CUENTA`

No limitarse a INSERT/UPDATE/DELETE.

## Referencia genérica

`tipo_objeto + clave_objeto` se permite por tratarse de infraestructura transversal. No se generaliza este patrón al dominio.

`clave_objeto` puede ser NULL cuando una operación es rechazada antes de crear el recurso.

## Inmutabilidad

Desde la aplicación ordinaria:

- INSERT permitido.
- UPDATE/DELETE no permitidos.

La protección principal debe venir de permisos de BD y arquitectura.

## Secretos

Nunca auditar:

- contraseña;
- password hash;
- cookie;
- token CSRF;
- PIN DNIe;
- clave privada;
- secreto Firma Perú;
- bytes del PDF.

## Eventos de seguridad

- LOGIN_EXITOSO
- LOGIN_RECHAZADO
- LOGOUT
- REVOCAR_SESIONES
- CAMBIAR_PASSWORD
- RESET_PASSWORD_ADMIN
- CREAR_CUENTA
- BLOQUEAR_CUENTA
- DESACTIVAR_CUENTA
- REACTIVAR_CUENTA
- ASIGNAR_ROL
- FINALIZAR_ROL

Un login de username inexistente puede quedar solo en logging técnico porque no existe Cuenta para referenciar.

## Auditoría vs logging

Auditoría: “Cuenta X formalizó Acta Y”.

Log: “POST /api/v1/... 184 ms”.

Stack traces, timeouts y errores técnicos van al log, no a la tabla de Auditoría.

## Índices

- fecha_evento;
- cuenta_usuario_id + fecha;
- tipo_objeto + clave_objeto + fecha;
- operacion_id;
- categoría + fecha si reportes lo justifican.

No indexar `NVARCHAR(MAX)` de contexto.
