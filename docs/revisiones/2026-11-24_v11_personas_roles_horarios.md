# Revisión v1.1 — Personas, perfiles y horarios

## Objetivo

Completar el alta institucional de personal y reutilizar sus datos en cuentas,
asignaciones organizacionales y horarios, sin duplicar la dependencia ni crear
permisos implícitos fuera del catálogo de seguridad.

## Alcance aprobado

El registro de Persona deberá contemplar nombres, apellido paterno, apellido
materno, DNI, fecha de nacimiento, correo electrónico, teléfono y régimen
laboral. La dependencia seguirá siendo una asignación vigente en
`org.asignacion_organizacional_persona`.

La cuenta de usuario se creará después de la Persona. El perfil seleccionado
asignará el rol correspondiente y podrá complementarse con permisos adicionales
expresamente seleccionados por un Administrador.

Perfiles iniciales:

- Administrador: acceso total según el catálogo de permisos vigente.
- Informático: operación de inventario, incidencias, fichas de pedido y fichas de baja.
- Usuario: registro y consulta de sus solicitudes y atenciones autorizadas.

## Integración con Horarios

Horarios reutilizará Persona y la asignación organizacional vigente. El régimen
laboral será el valor inicial para preparar el mes; el valor mensual conservará
la historia del rol de ese mes y no modificará silenciosamente los datos
maestros de la Persona.

## Compatibilidad

La migración deberá conservar los datos existentes. El campo histórico de
apellidos se transformará sin perder información y las respuestas antiguas de
la API mantendrán el nombre completo mientras frontend y backend terminan la
transición a los campos separados.

## No incluido

No se agregan tablas de permisos paralelas, no se duplica la dependencia en
Persona y no se cambia el significado de los estados de Cuenta, Persona u
Horario.
