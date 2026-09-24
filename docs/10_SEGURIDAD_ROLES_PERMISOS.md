# Seguridad, Roles, Permisos y Autoridad

## Separaciones obligatorias

```text
Autenticación
≠ Permiso del sistema
≠ Función institucional
≠ Designación/participación en proceso
```

## Roles funcionales iniciales

### Ingeniero/Técnico
Acceso operativo amplio; puede confirmar técnicamente y firmar cuando corresponda a la designación.

### Jefe UEI
Acceso amplio y autoridad institucional para firmar como Jefe cuando su asignación de Función esté vigente.

### Administrador
Acceso técnico a seguridad/configuración/auditoría. No se convierte automáticamente en firmante institucional.

### Practicante
Trabajo operativo amplio; no firma como Especialista/Jefe y determinadas acciones requieren validación.

### Firmante/Área usuaria
Acceso reducido a bandeja, consulta, observación y firma correspondiente.

### Jefe Control Patrimonial
Acceso especializado para Evaluaciones y documentos pertinentes.

## Autenticación v1

- autenticación local inicial;
- proveedor desacoplado `AuthenticationProvider`;
- futuro AD/LDAP/OIDC posible;
- la autorización del sistema sigue Cuenta→Rol→Permiso.

### Credenciales

`seg.credencial_local`:

- scrypt;
- salt aleatorio;
- hash versionado;
- mínimo recomendado 12 caracteres;
- máximo 128;
- no expiración periódica arbitraria por defecto;
- reset administrativo obliga cambio.

Nunca contraseña reversible.

## Sesiones

`seg.sesion_usuario`.

Cookie:

- HttpOnly;
- Secure;
- SameSite=Lax;
- host-only;
- HTTPS.

BD guarda SHA-256 del token, no el token original.

Baseline configurable: 30 min inactividad y 12 h duración absoluta.

La sesión identifica Cuenta; Roles/Permisos se resuelven vigentes.

## Bloqueos

- `CuentaUsuario.BLOQUEADA` = decisión administrativa.
- `bloqueado_hasta` = lockout temporal de autenticación.

No se confunden.

## Guards

- `SessionAuthGuard`
- `PermissionGuard`

Controllers no comparan nombres de Roles hardcodeados.

## Permisos

Convención `lowercase.dot.notation` con dominio en español.

Ejemplos:

- `inventario.bienes.consultar`: consultas de Bienes y catálogos/configuración asociados.
- `inventario.bienes.crear`: alta de Bien.
- `inventario.bienes.actualizar`: modificación de Bien y sus características.
- `inventario.identificadores.consultar`: consulta de tipos de identificador e historial de identificadores de Bien.
- `inventario.identificadores.crear`: apertura de un identificador cuando no existe uno vigente.
- `inventario.identificadores.actualizar`: cierre del identificador vigente o reemplazo atómico del vigente por otro valor. El reemplazo no requiere además el permiso crear.
- `inventario.asignaciones.consultar`: consulta de la asignación actual e historial de asignaciones de Bienes.
- `inventario.asignaciones.crear`: primera asignación o reapertura cuando el Bien no tiene una asignación abierta.
- `inventario.asignaciones.actualizar`: cierre de una asignación vigente o reasignación formal atómica que cierra la vigente y abre otra.
- `inventario.movimientos.consultar`: consulta del estado físico actual e historial de movimientos de Bienes.
- `inventario.movimientos.registrar`: registro append-only del siguiente movimiento físico de un Bien.
- `soporte.solicitudes.consultar`: consulta de Solicitudes de Soporte.
- `soporte.solicitudes.crear`: junto con `soporte.incidencias.crear`, registro atómico de Solicitud, primera Incidencia, estado inicial y prioridad calculada. La operación requiere ambos permisos (AND), no `soporte.incidencias.prioridad.ajustar` ni `soporte.incidencias.atender`.
- `soporte.solicitudes.actualizar`: corrección de Solicitud; el cambio de Unidad recalcula prioridades no terminales.
- `soporte.incidencias.consultar`: consulta de Incidencias e historiales derivados.
- `soporte.incidencias.crear`: alta de Incidencias adicionales en una Solicitud; junto con `soporte.solicitudes.crear`, alta combinada de Solicitud.
- `soporte.incidencias.actualizar`: corrección de campos editables e identificación de Bien bajo concurrencia.
- `soporte.incidencias.estado.cambiar`: registro de una transición válida de estado.
- `soporte.incidencias.prioridad.ajustar`: registro de ajuste manual de prioridad con motivo.
- `soporte.clasificaciones.administrar`: administración de Clasificaciones de Incidencia.
- `prioridad.politicas.consultar`: consulta de Políticas y Reglas de Prioridad.
- `prioridad.politicas.administrar`: creación y edición de Borradores, Reglas y activación de Políticas.
- `soporte.incidencias.atender`: reservado para la futura Atención Técnica de Fase 5; no autoriza operaciones de Fase 4.
- `mantenimiento.confirmar`
- `documentos.firmar`
- `seguridad.usuarios.administrar`

## Firma

Requiere:

1. sesión válida;
2. Cuenta activa;
3. Persona activa;
4. permiso `documentos.firmar`;
5. Version vigente en `EN_FIRMA`;
6. Paso habilitado;
7. Designación vigente;
8. Persona autenticada = designada;
9. fuente de autoridad vigente.

Fuentes:

- Función institucional;
- Asignación organizacional;
- Confirmador técnico;
- Acta entregador;
- Acta receptor.

No existe bypass de Administrador.

## CSRF/XSS

- same-origin preferido;
- cookie sesión + token CSRF separado;
- mutaciones envían `X-CSRF-Token`;
- no HTML arbitrario sin revisión;
- CSP/headers en despliegue.

## Reset administrativo

- contraseña temporal aleatoria;
- `debe_cambiar_password=1`;
- revocar sesiones;
- auditar.

No hay credenciales por defecto en repositorio.

## Bootstrap

Proceso controlado para primer Administrador; nunca `admin/admin`, `123456`, DNI o contraseña conocida.

## Firma Perú

El sistema nunca almacena PIN DNIe, clave privada, password personal o secretos del proveedor en snapshots/auditoría.
