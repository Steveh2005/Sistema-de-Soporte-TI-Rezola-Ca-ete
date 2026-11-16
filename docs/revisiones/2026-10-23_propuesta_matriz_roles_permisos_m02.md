# Propuesta institucional — Matriz de roles y permisos (M02)

**Estado:** propuesta para aprobación institucional; no es una migración ni modifica el modelo congelado.

## Alcance y evidencia

La revisión se basó en `docs/10_SEGURIDAD_ROLES_PERMISOS.md`, las migraciones de seguridad y los guards `@RequirePermission` del backend. La consulta realizada en `REZOLA_SOPORTE_TI_DEV` encontró un único rol: `administrador`, activo, con 48 permisos y una cuenta vigente.

El documento de seguridad enumera seis perfiles funcionales, pero no define códigos persistibles, matriz `rol_permiso` ni el detalle de privilegios de cada uno. Por tanto, la única asignación **respaldada por migraciones aplicadas** es la del Administrador. Toda asignación a un perfil no administrador es una **propuesta pendiente de aprobación**.

## Inventario de permisos existentes y superficie protegida

| Módulo | Permisos existentes | Endpoints u operaciones protegidas |
|---|---|---|
| Seguridad | `seguridad.usuarios.administrar` | Cuentas: listar, detalle, historial, crear, roles, activar, desactivar y resetear credencial. |
| Organización | `organizacion.consultar`, `organizacion.estructura.administrar`, `organizacion.personas.asignar`, `organizacion.funciones.asignar` | Consultas de unidades, ubicaciones y personas; administración de estructura; personas/asignaciones; funciones institucionales. |
| Bienes | `inventario.bienes.consultar`, `inventario.bienes.crear`, `inventario.bienes.actualizar` | Listado, detalle, alta y edición de bienes tecnológicos. |
| Identificadores | `inventario.identificadores.consultar`, `inventario.identificadores.crear`, `inventario.identificadores.actualizar` | Consulta, apertura, cierre y reemplazo de identificadores de bien. |
| Asignaciones y movimientos | `inventario.asignaciones.consultar`, `inventario.asignaciones.crear`, `inventario.asignaciones.actualizar`, `inventario.movimientos.consultar`, `inventario.movimientos.registrar` | Asignar, cerrar o reasignar bienes; consultar y registrar movimientos. |
| Componentes | `stock.componentes.consultar`, `stock.componentes.crear`, `stock.componentes.actualizar` | Consultar, crear y editar componentes/accesorios. |
| Soporte e incidencias | `soporte.solicitudes.consultar`, `soporte.solicitudes.crear`, `soporte.solicitudes.actualizar`, `soporte.incidencias.consultar`, `soporte.incidencias.crear`, `soporte.incidencias.actualizar`, `soporte.incidencias.estado.cambiar`, `soporte.incidencias.prioridad.ajustar`, `soporte.clasificaciones.administrar` | Solicitudes, incidencias, transición de estado, prioridad y clasificaciones. |
| Prioridad | `prioridad.politicas.consultar`, `prioridad.politicas.administrar` | Consulta, edición de borradores/reglas y activación de políticas. |
| Fichas UEI | `soporte.fichas.pedido.consultar`, `soporte.fichas.pedido.crear`, `soporte.fichas.pedido.actualizar`, `soporte.fichas.pedido.atender`, `soporte.fichas.pedido.definir.requisito.fs`, `soporte.fichas.pedido.definir.requisito.fb`, `soporte.fichas.soporte.consultar`, `soporte.fichas.soporte.crear`, `soporte.fichas.soporte.actualizar`, `soporte.fichas.soporte.generar.pdf`, `soporte.fichas.baja.consultar`, `soporte.fichas.baja.crear`, `soporte.fichas.baja.actualizar`, `soporte.fichas.baja.generar.pdf` | Fichas de pedido, atención técnica, fichas de soporte y fichas de baja. |
| Red/IP | `red.consultar`, `red.configurar`, `red.interfaces.consultar`, `red.interfaces.configurar` | Consulta/configuración de VLAN, subredes, pools, IP, interfaces y asignaciones. |

Los 48 permisos anteriores están activos y actualmente asignados al rol `administrador` mediante los seeds aplicados. Las consultas usan `GET`; las mutaciones usan CSRF, sesión y el permiso indicado por sus controladores.

## Matriz propuesta de perfiles

Leyenda: **R** = respaldada por seed/documentación actual; **P** = propuesta pendiente de aprobación; **—** = no corresponde según la documentación disponible.

| Grupo de permisos | Administrador | Jefe UEI | Ingeniero/Técnico | Practicante | Firmante / Área usuaria | Jefe Control Patrimonial | Justificación y estado |
|---|---|---|---|---|---|---|---|
| `seguridad.usuarios.administrar` | R | — | — | — | — | — | Administración técnica de seguridad documentada para Administrador. |
| Organización: consultar | R | P | P | P | P | P | Consulta transversal; los perfiles operativos o firmantes podrían requerirla. El alcance por perfil no está definido. |
| Organización: estructura/personas/funciones administrar | R | P | — | — | — | — | Jefe UEI podría requerir administración organizacional; requiere confirmación institucional. |
| Bienes, componentes, identificadores: consultar | R | P | P | P | P | P | Inventario y consulta son compatibles con trabajo operativo y consulta; detalle pendiente. |
| Bienes, componentes, identificadores: crear/actualizar | R | P | P | P | — | — | Técnico y Practicante tienen trabajo operativo; no se aprobó el límite de edición/supervisión. |
| Asignaciones y movimientos: consultar | R | P | P | P | P | P | Consulta de inventario/actas potencialmente necesaria; pendiente. |
| Asignaciones y movimientos: crear/actualizar/registrar | R | P | P | P | — | P | Operación técnica para UEI; Control Patrimonial requiere evaluación específica, no está definido para movimientos. |
| Solicitudes e incidencias: consultar/crear/actualizar | R | P | P | P | P | — | Soporte operativo para UEI; Área usuaria requiere alcance reducido que aún no tiene permisos específicos. |
| Incidencia: estado/atención/prioridad | R | P | P | P | — | — | Técnico puede confirmar técnicamente según documento; la separación entre Técnico y Practicante requiere aprobación. |
| Clasificaciones y políticas de prioridad | R | P | — | — | — | — | Configuración y gobierno de reglas; Jefe UEI propuesto, no aprobado. |
| Fichas de pedido/soporte: consultar/crear/actualizar | R | P | P | P | P | P | Perfiles operativos y de control podrían intervenir según proceso; faltan reglas por etapa. |
| Fichas de pedido: atender | R | P | P | P | — | — | Reservado para atención técnica; el documento menciona Técnico/Practicante, sin matriz precisa. |
| Fichas de baja | R | P | P | P | — | P | Jefe de Control Patrimonial tiene acceso especializado a evaluaciones y documentos pertinentes; requiere definición precisa. |
| Red/IP consultar/configurar/interfaces | R | P | P | P | — | — | Red es actividad técnica; distribución Jefe/Técnico/Practicante requiere aprobación. |
| `documentos.firmar` | — | P | P | — | P | P | Es permiso documentado, pero no se encuentra entre los 48 permisos materializados. Su uso además exige designación y autoridad vigente. |
| `mantenimiento.confirmar` | — | P | P | — | — | — | Permiso documentado, pero no materializado entre los 48 actuales. |

## Permisos faltantes o no materializados

No se propone insertar ninguno en esta revisión. Se identifican estos vacíos para decisión institucional:

| Código | Situación | Uso propuesto | Decisión requerida |
|---|---|---|---|
| `documentos.firmar` | Documentado, no presente en `seg.permiso` | Firma de documentos, con designación y autoridad vigente adicionales. | Aprobar materialización y roles autorizados. |
| `mantenimiento.confirmar` | Documentado, no presente en `seg.permiso` | Confirmación técnica de mantenimiento. | Aprobar materialización y roles autorizados. |
| Permisos de bandeja/observación de Área usuaria | No definidos | Consulta reducida, observación y firma cuando corresponda. | Definir recursos y restricciones; no reutilizar permisos operativos amplios. |
| Permisos de aprobación/supervisión de Practicante | No definidos | Separar operación permitida de confirmaciones que requieren validación. | Definir flujo de supervisión y responsabilidad. |
| Permisos específicos de Control Patrimonial | No definidos | Delimitar evaluación técnica, fichas y documentos pertinentes. | Definir operaciones exactas; no otorgar inventario completo por defecto. |

## Diferencias con el modelo congelado

1. La documentación funcional enumera perfiles, pero las migraciones solo materializan `administrador`.
2. No existen códigos aprobados para los otros cinco perfiles ni una matriz `seg.rol_permiso` aprobada.
3. Dos permisos citados por seguridad (`documentos.firmar`, `mantenimiento.confirmar`) no están en los permisos materializados actualmente.
4. El rol nunca sustituye designación, función institucional ni autoridad de firma; esa separación debe conservarse.

## Riesgos de seguridad

- Reutilizar `administrador` para personal técnico elimina la segregación de funciones y concede administración de cuentas.
- Crear roles de prueba en la base compartida puede convertirse en acceso institucional no revisado.
- Asignar permisos de firma por rol sin validar designación permitiría firmar fuera de la autoridad vigente.
- Otorgar permisos genéricos de creación/edición a Área usuaria o Control Patrimonial ampliaría acceso sin una regla aprobada.
- La ausencia de perfiles funcionales bloquea pruebas de autorización negativa realistas.

## Decisiones institucionales pendientes

1. Aprobar códigos y descripción persistible de los cinco roles no materializados.
2. Aprobar la matriz `rol_permiso` por operación, con especial atención a Practicante, Área usuaria y Control Patrimonial.
3. Determinar si cada perfil requiere cuenta de usuario o solo participa mediante designación/flujo documental.
4. Aprobar la materialización de `documentos.firmar` y `mantenimiento.confirmar` si continúan en alcance v1.
5. Aprobar una base aislada para pruebas SQL de seguridad y concurrencia.

## Propuesta de migraciones futuras, posterior a la aprobación

1. Nueva migración aditiva para insertar exclusivamente los roles y permisos aprobados, con `codigo`, nombre, descripción y estado.
2. Nueva migración aditiva para la matriz aprobada de `seg.rol_permiso`, idempotente y sin modificar seeds aplicados.
3. Migración separada, solo si se aprueban, para materializar permisos hoy documentados pero ausentes.
4. Pruebas SQL aisladas que creen fixtures `M02_IT_*`, sin usar cuentas institucionales ni Administrador como sustituto de perfiles funcionales.

No ejecutar estas migraciones ni asignar roles hasta contar con aprobación institucional explícita.

---

# Matriz v1 de mínimos privilegios — para revisión institucional

**Estado:** propuesta conservadora. Sustituye ninguna asignación existente ni autoriza cambios de SQL Server.

## Criterio de lectura

- **Sí / P**: recomendado como propuesta; requiere aprobación antes de crear `rol_permiso`.
- **No / R**: no se recomienda para el perfil; la negativa está respaldada por la separación de funciones documentada.
- **No / D**: pendiente de definición o de un control backend que hoy no existe; no debe concederse.
- El actual rol `administrador` posee los 48 permisos por seed. La columna Administrador expresa la **recomendación v1**, no una revocación automática.
- Una recomendación no reemplaza designación, autoridad institucional, participación en trámite, pertenencia a dependencia ni concurrencia del recurso.

## Matriz completa de permisos materializados

| Permiso | Administrador | Jefe UEI | Ingeniero/Técnico | Practicante | Firmante / Área usuaria | Control Patrimonial | Justificación, evidencia y restricción adicional |
|---|---|---|---|---|---|---|---|
| `seguridad.usuarios.administrar` | Sí / R | No / R | No / R | No / R | No / R | No / R | Seguridad reserva la administración técnica al Administrador. Sin delegación operativa. |
| `organizacion.consultar` | Sí / P | Sí / P | Sí / P | Sí / P | No / D | No / D | Consulta transversal propuesta; para Área usuaria y Control Patrimonial faltan filtros por dependencia/participación. |
| `organizacion.estructura.administrar` | Sí / P | Sí / P | No / R | No / R | No / R | No / R | Configuración organizacional; Jefe UEI requiere aprobación explícita. |
| `organizacion.personas.asignar` | Sí / P | No / D | No / R | No / R | No / R | No / R | Crear/editar personas y asignaciones no está documentado como competencia del Jefe UEI. |
| `organizacion.funciones.asignar` | Sí / P | No / D | No / R | No / R | No / R | No / R | Una función institucional afecta autoridad; exige decisión institucional específica. |
| `inventario.bienes.consultar` | Sí / P | Sí / P | Sí / P | Sí / P | No / D | No / D | Técnico necesita consulta operativa; consultas externas requieren alcance por dependencia o expediente inexistente hoy. |
| `inventario.bienes.crear` | No / P | No / D | Sí / P | No / D | No / R | No / D | Alta técnica propuesta para Ingeniero; Practicante requiere supervisión no implementada. |
| `inventario.bienes.actualizar` | No / P | No / D | Sí / P | No / D | No / R | No / D | Edición técnica propuesta para Ingeniero; no recomendar edición patrimonial sin reglas de competencia. |
| `inventario.identificadores.consultar` | Sí / P | Sí / P | Sí / P | Sí / P | No / D | No / D | Consulta operativa; faltan filtros de visibilidad para perfiles externos. |
| `inventario.identificadores.crear` | No / P | No / D | Sí / P | No / D | No / R | No / D | Apertura de identificador es operación técnica; Practicante no tiene supervisión técnica persistida. |
| `inventario.identificadores.actualizar` | No / P | No / D | Sí / P | No / D | No / R | No / D | Cierre/reemplazo tiene efecto histórico; solo propuesto para Ingeniero. |
| `inventario.asignaciones.consultar` | Sí / P | Sí / P | Sí / P | Sí / P | No / D | No / D | Consulta de asignaciones es amplia; falta control por bien, dependencia o participación. |
| `inventario.asignaciones.crear` | No / P | No / D | Sí / P | No / D | No / R | No / D | Operación técnica propuesta; no hay autorización adicional por dependencia en el backend. |
| `inventario.asignaciones.actualizar` | No / P | No / D | Sí / P | No / D | No / R | No / D | Cierre/reasignación formal; requiere trazabilidad y competencia técnica. |
| `inventario.movimientos.consultar` | Sí / P | Sí / P | Sí / P | Sí / P | No / D | No / D | Lectura operativa propuesta; no habilitar externos hasta filtrar alcance. |
| `inventario.movimientos.registrar` | No / P | No / D | Sí / P | No / D | No / R | No / D | Registro append-only propuesto para Ingeniero; competencia patrimonial no está definida. |
| `stock.componentes.consultar` | Sí / P | Sí / P | Sí / P | Sí / P | No / D | No / D | Consulta técnica; aplica el mismo vacío de segmentación de lectura. |
| `stock.componentes.crear` | No / P | No / D | Sí / P | No / D | No / R | No / D | Alta técnica propuesta para Ingeniero. |
| `stock.componentes.actualizar` | No / P | No / D | Sí / P | No / D | No / R | No / D | Edición técnica propuesta para Ingeniero. |
| `soporte.solicitudes.consultar` | Sí / P | Sí / P | Sí / P | Sí / P | No / D | No / R | Área usuaria requiere consulta únicamente de sus trámites; el backend no aplica esa regla. |
| `soporte.solicitudes.crear` | No / P | No / D | Sí / P | No / D | No / R | No / R | Alta conjunta de solicitud/incidencia; propuesta para Ingeniero. El flujo de Área usuaria no está definido. |
| `soporte.solicitudes.actualizar` | No / P | No / D | Sí / P | No / D | No / R | No / R | Cambiar Unidad recalcula prioridad; requiere responsabilidad técnica. |
| `soporte.incidencias.consultar` | Sí / P | Sí / P | Sí / P | Sí / P | No / D | No / R | Área usuaria no recibe consulta hasta que exista filtro por participación. |
| `soporte.incidencias.crear` | No / P | No / D | Sí / P | No / D | No / R | No / R | Propuesto para Ingeniero; creación por Área usuaria necesita flujo propio. |
| `soporte.incidencias.actualizar` | No / P | No / D | Sí / P | No / D | No / R | No / R | Edita datos técnicos e identificación de bien bajo concurrencia. |
| `soporte.incidencias.estado.cambiar` | No / P | Sí / P | Sí / P | No / D | No / R | No / R | Jefe UEI supervisa y Técnico opera; Practicante queda excluido hasta definir validación. |
| `soporte.incidencias.prioridad.ajustar` | No / P | Sí / P | No / D | No / R | No / R | No / R | Ajuste manual exige motivo; se recomienda supervisión Jefe UEI, no una asignación técnica genérica. |
| `soporte.clasificaciones.administrar` | Sí / P | No / D | No / R | No / R | No / R | No / R | Configuración de catálogo; falta decisión sobre autoridad de gobierno funcional. |
| `prioridad.politicas.consultar` | Sí / P | Sí / P | Sí / P | Sí / P | No / R | No / R | Consulta técnica interna propuesta. |
| `prioridad.politicas.administrar` | Sí / P | No / D | No / R | No / R | No / R | No / R | Activar políticas afecta el sistema; no hay aprobación para delegarlo a Jefe UEI. |
| `soporte.fichas.pedido.consultar` | Sí / P | Sí / P | Sí / P | Sí / P | No / D | No / D | Firma/Control Patrimonial necesitan filtro por documento, expediente o participación aún inexistente. |
| `soporte.fichas.pedido.crear` | No / P | No / D | Sí / P | No / D | No / R | No / D | Elaboración técnica propuesta para Ingeniero; otros flujos no definidos. |
| `soporte.fichas.pedido.actualizar` | No / P | No / D | Sí / P | No / D | No / R | No / D | Corrección de expediente/documento: solo propuesta para elaborador técnico. |
| `soporte.fichas.pedido.atender` | No / P | Sí / P | Sí / P | No / D | No / R | No / R | Atención confirma trabajo técnico; Practicante requiere control de supervisor que no existe. |
| `soporte.fichas.pedido.definir.requisito.fs` | No / P | Sí / P | Sí / P | No / D | No / R | No / R | Requisito técnico propuesto para Jefe/Técnico. |
| `soporte.fichas.pedido.definir.requisito.fb` | No / P | No / D | No / D | No / R | No / R | Sí / P | Propuesto para Control Patrimonial; backend debe exigir competencia sobre expediente. |
| `soporte.fichas.soporte.consultar` | Sí / P | Sí / P | Sí / P | Sí / P | No / D | No / D | Lectura externa requiere filtro por participación/documento. |
| `soporte.fichas.soporte.crear` | No / P | No / D | Sí / P | No / D | No / R | No / R | Ficha de soporte es producto técnico; propuesta para Ingeniero. |
| `soporte.fichas.soporte.actualizar` | No / P | No / D | Sí / P | No / D | No / R | No / R | Corrección técnica bajo `ROWVERSION`; propuesta para Ingeniero. |
| `soporte.fichas.soporte.generar.pdf` | No / P | Sí / P | Sí / P | No / D | No / R | No / R | PDF provisional no firma; se limita a responsables técnicos. |
| `soporte.fichas.baja.consultar` | Sí / P | No / D | No / D | No / R | No / R | Sí / P | Competencia especializada documentada para Control Patrimonial; falta filtro por expediente. |
| `soporte.fichas.baja.crear` | No / P | No / D | No / D | No / R | No / R | Sí / P | Propuesto para Control Patrimonial, condicionado a definir evaluación y autoridad. |
| `soporte.fichas.baja.actualizar` | No / P | No / D | No / D | No / R | No / R | Sí / P | Mismo condicionamiento; no asignar a perfiles técnicos por defecto. |
| `soporte.fichas.baja.generar.pdf` | No / P | No / D | No / D | No / R | No / R | Sí / P | PDF provisional propuesto para Control Patrimonial. |
| `red.consultar` | Sí / P | Sí / P | Sí / P | Sí / P | No / R | No / R | Consulta técnica interna propuesta; Practicante no obtiene configuración. |
| `red.configurar` | Sí / P | No / D | Sí / P | No / R | No / R | No / R | Configuración de VLAN/IP propuesta solo para Ingeniero; Jefe UEI requiere decisión específica. |
| `red.interfaces.consultar` | Sí / P | Sí / P | Sí / P | Sí / P | No / R | No / R | Consulta técnica interna propuesta. |
| `red.interfaces.configurar` | Sí / P | No / D | Sí / P | No / R | No / R | No / R | Asignación de IP y MAC propuesta solo para Ingeniero. |

## Restricciones que el backend actual no puede imponer por rol general

La matriz mantiene **No / D** cuando sería indispensable uno de estos controles, pero la operación protegida solo valida sesión y permiso:

1. Área usuaria: acceso a sus propias solicitudes, incidencias, fichas o documentos por dependencia, autoría o participación en trámite.
2. Firmantes: acceso al documento y firma exclusivamente en el paso habilitado, para la persona designada y con autoridad vigente.
3. Control Patrimonial: competencia por expediente, evaluación o documento patrimonial concreto.
4. Practicante: aprobación previa, supervisor vigente o prohibición de confirmar/atender sin revisión.
5. Jefe UEI: autoridad institucional vigente para funciones de supervisión o firma; el rol no debe sustituirla.

## Decisiones institucionales requeridas para aprobar la v1

1. Confirmar los códigos de los cinco perfiles no materializados y cuáles requieren realmente Cuenta de Usuario.
2. Aprobar o corregir cada celda **Sí / P** de la matriz, con prioridad para Bienes, Red/IP, Fichas y Control Patrimonial.
3. Definir los controles de ámbito de lectura y acción para Área usuaria, Firmante y Control Patrimonial antes de conceder permisos existentes.
4. Definir el modelo de supervisión de Practicante antes de conceder creación, edición, atención o transición de estado.
5. Decidir quién administra clasificaciones, políticas de prioridad, estructura, personas y funciones institucionales.
6. Decidir si `documentos.firmar` y `mantenimiento.confirmar` se materializan en v1; no crearlos hasta aprobar código, guard y reglas de autoridad.

## Propuesta de códigos de roles, sin aprobación todavía

| Perfil | Código propuesto | Estado |
|---|---|---|
| Administrador | `administrador` | Existente. |
| Jefe UEI | `jefe.uei` | Pendiente de aprobación. |
| Ingeniero/Técnico | `ingeniero.tecnico` | Pendiente de aprobación. |
| Practicante | `practicante` | Pendiente de aprobación. |
| Firmante / Área usuaria | `firmante.area.usuaria` | Pendiente de aprobación; puede requerir separación futura en dos roles. |
| Jefe Control Patrimonial | `jefe.control.patrimonial` | Pendiente de aprobación. |

Los códigos son identificadores técnicos propuestos; no alteran designaciones, funciones institucionales ni fuentes de autoridad.

## Plan condicional de migraciones aditivas

1. Aprobar matriz y códigos; registrar la decisión institucional.
2. Crear una migración nueva para roles aprobados, sin editar `000100_seed_seguridad_minima.sql`.
3. Crear una migración nueva para las relaciones `seg.rol_permiso` aprobadas; mantenerla idempotente.
4. Crear permisos nuevos en una migración independiente solo si se aprueban `documentos.firmar`, `mantenimiento.confirmar` o permisos de alcance específico.
5. Antes de asignar permisos externos, implementar los controles de ámbito requeridos por el backend y sus pruebas.

## Plan de pruebas SQL en base aislada

1. Crear o provisionar una instancia aislada marcada explícitamente para pruebas, sin cuentas institucionales.
2. Aplicar migraciones aprobadas y crear exclusivamente fixtures con prefijo `M02_IT_`.
3. Probar, por cada rol aprobado, acceso permitido y denegado, CSRF, sesión revocada, `ROWVERSION` y auditoría.
4. Probar Firmante, Área usuaria, Control Patrimonial y Practicante solo después de que existan controles por registro/participación/supervisión.
5. Probar la regla de último Administrador únicamente en dicha instancia aislada.

M02 permanece pendiente de aprobación institucional, controles de alcance y pruebas aisladas.

---

# Anexo de decisión institucional M02 — aprobación de roles v1

**Propósito:** permitir una aprobación puntual de roles y permisos sin reabrir la arquitectura. Este anexo no aprueba ni materializa ningún dato.

## Roles propuestos

| Perfil | Código propuesto | Situación | Observación decisoria |
|---|---|---|---|
| Administrador | `administrador` | Existente | Conservar la administración de usuarios únicamente aquí. Revisar en una decisión posterior la reducción de permisos operativos actuales. |
| Jefe UEI | `jefe.uei` | Nuevo, pendiente | El rol no sustituye función institucional vigente ni autoridad de firma. |
| Ingeniero/Técnico | `ingeniero.tecnico` | Nuevo, pendiente | Perfil de operación técnica interna. |
| Practicante | `practicante` | Nuevo, pendiente | Perfil de lectura interna; acciones operativas requieren un modelo de supervisión previo. |
| Firmante / Área usuaria | `firmante.area.usuaria` | Nuevo, pendiente | Puede requerir separación posterior en dos roles; no habilitar aún permisos globales. |
| Jefe Control Patrimonial | `jefe.control.patrimonial` | Nuevo, pendiente | Limitado a Fichas de Baja y solo tras definir ámbito por expediente/evaluación. |

## Permisos recomendados por rol

Las listas siguientes expresan recomendación v1, no asignación vigente. Todos los elementos requieren aprobación expresa de la matriz antes de una migración.

### Administrador

- **Respaldado actualmente:** `seguridad.usuarios.administrar`.
- **Asignados actualmente por seed, pero sujetos a revisión de mínimos privilegios:** los 47 permisos restantes.
- **Recomendación v1 para futura separación:** mantener seguridad, configuración organizacional, catálogos/políticas y configuración Red/IP; no usar Administrador como sustituto de operación ordinaria de bienes, incidencias, fichas o movimientos.

### Jefe UEI

- **Consulta interna propuesta:** `organizacion.consultar`, `inventario.bienes.consultar`, `inventario.identificadores.consultar`, `inventario.asignaciones.consultar`, `inventario.movimientos.consultar`, `stock.componentes.consultar`, `soporte.solicitudes.consultar`, `soporte.incidencias.consultar`, `prioridad.politicas.consultar`, `soporte.fichas.pedido.consultar`, `soporte.fichas.soporte.consultar`, `red.consultar`, `red.interfaces.consultar`.
- **Supervisión técnica propuesta:** `soporte.incidencias.estado.cambiar`, `soporte.incidencias.prioridad.ajustar`, `soporte.fichas.pedido.atender`, `soporte.fichas.pedido.definir.requisito.fs`, `soporte.fichas.soporte.generar.pdf`.
- **No recomendar sin decisión adicional:** administración de estructura/personas/funciones, clasificación de incidencias, administración de políticas, configuración Red/IP, Fichas de Baja y cualquier firma.
- **Dependencia:** las operaciones de supervisión requieren confirmar que el rol basta o si debe validarse función institucional vigente.

### Ingeniero/Técnico

- **Consulta interna propuesta:** `organizacion.consultar`, todos los permisos `.consultar` de bienes, identificadores, asignaciones, movimientos, componentes, solicitudes, incidencias, políticas, fichas de pedido, fichas de soporte, Red/IP e interfaces.
- **Operación técnica propuesta:** `inventario.bienes.crear`, `inventario.bienes.actualizar`, `inventario.identificadores.crear`, `inventario.identificadores.actualizar`, `inventario.asignaciones.crear`, `inventario.asignaciones.actualizar`, `inventario.movimientos.registrar`, `stock.componentes.crear`, `stock.componentes.actualizar`, `soporte.solicitudes.crear`, `soporte.solicitudes.actualizar`, `soporte.incidencias.crear`, `soporte.incidencias.actualizar`, `soporte.fichas.pedido.crear`, `soporte.fichas.pedido.actualizar`, `soporte.fichas.pedido.atender`, `soporte.fichas.pedido.definir.requisito.fs`, `soporte.fichas.soporte.crear`, `soporte.fichas.soporte.actualizar`, `soporte.fichas.soporte.generar.pdf`, `red.configurar`, `red.interfaces.configurar`.
- **Excluir v1:** seguridad, organización administrativa, prioridades/clasificaciones, transición de incidencia, ajuste de prioridad y Fichas de Baja.
- **Dependencia:** si la institución exige que un técnico solo opere recursos de su unidad, el backend necesita ese filtro antes de asignar los permisos globales.

### Practicante

- **Consulta interna propuesta:** `organizacion.consultar`, los permisos de consulta de inventario, stock, solicitudes, incidencias, políticas, fichas de pedido, fichas de soporte, Red/IP e interfaces.
- **Excluir v1:** todos los permisos de creación, actualización, registro, configuración, atención, transición de estado, ajuste de prioridad y Fichas de Baja.
- **Dependencia:** no conceder mutaciones hasta aprobar e implementar supervisión vigente y una regla de responsabilidad del supervisor.

### Firmante / Área usuaria

- **Permisos existentes recomendados v1:** ninguno.
- **Motivo:** los permisos de consulta existentes son globales; el backend actual no filtra por dependencia, autoría, participación ni documento.
- **Dependencia:** diseñar permisos o políticas de ámbito específico antes de habilitar bandeja, consulta u observación.

### Jefe Control Patrimonial

- **Permisos propuestos, no aptos aún para migración:** `soporte.fichas.pedido.definir.requisito.fb`, `soporte.fichas.baja.consultar`, `soporte.fichas.baja.crear`, `soporte.fichas.baja.actualizar`, `soporte.fichas.baja.generar.pdf`.
- **Excluir v1:** bienes, identificadores, asignaciones, movimientos, stock, soporte ordinario y Red/IP.
- **Dependencia:** el backend debe restringir el acceso a expedientes/evaluaciones de su competencia antes de concederlos.

## Clasificación para una primera migración aditiva

| Grupo | Puede entrar tras aprobación expresa | No debe entrar todavía |
|---|---|---|
| Roles | `jefe.uei`, `ingeniero.tecnico`, `practicante`, `firmante.area.usuaria`, `jefe.control.patrimonial` como registros sin permisos, si se aprueban los códigos. | Ningún rol si la institución no aprueba código, descripción y necesidad de cuenta. |
| Asignaciones técnicas internas | Ingeniero/Técnico y Practicante solo si la institución acepta alcance global de los permisos existentes o aprueba expresamente que no requieren filtro de unidad. | Toda asignación que exija dependencia, autoría, expediente, participación o supervisión no implementada. |
| Jefe UEI | Consultas y supervisión solo tras decidir si se requiere función institucional vigente por operación. | Firma, administración de personas/funciones, políticas y configuraciones no aprobadas. |
| Área usuaria/Firmante | Ninguna relación `rol_permiso` en la primera migración. | Consultas globales, operaciones técnicas y firma. |
| Control Patrimonial | Ninguna relación `rol_permiso` en la primera migración mientras falte ámbito por expediente/evaluación. | Fichas de Baja y operaciones de inventario globales. |
| Permisos nuevos | Ninguno. | `documentos.firmar` y `mantenimiento.confirmar` permanecen fuera de M02. |

La primera migración más segura es, por tanto, **roles aprobados sin permisos**, seguida de una migración separada y revisable para cada bloque de permisos aprobado. No se debe asignar automáticamente ningún rol a cuentas existentes.

## Decisiones breves para confirmación institucional

1. ¿Se aprueban los cinco códigos de rol propuestos y requieren todos una Cuenta de Usuario?
2. ¿El Ingeniero/Técnico opera globalmente o solo recursos de su dependencia/unidad?
3. ¿El Jefe UEI puede cambiar estado y prioridad solo por rol o debe tener función institucional vigente?
4. ¿Qué supervisor, regla y evidencia habilitan una mutación hecha por Practicante?
5. ¿Cuál es el criterio concreto de acceso de Área usuaria y Firmante: dependencia, autoría, documento o participación?
6. ¿Qué expediente, evaluación o trámite habilita a Control Patrimonial para operar una Ficha de Baja?
7. ¿Se aprueba mantener temporalmente los 48 permisos en Administrador o se aprueba una reducción posterior explícita?
8. ¿Se mantiene fuera de M02 la materialización de `documentos.firmar` y `mantenimiento.confirmar`? Recomendación: sí.

## Secuencia segura de implementación y pruebas

1. Registrar la respuesta institucional a las ocho decisiones anteriores.
2. Crear una migración aditiva exclusivamente con los roles aprobados; no editar migrations existentes.
3. Si se aprueba algún bloque de permisos, crear una segunda migración aditiva, idempotente y limitada al bloque firmado.
4. Implementar primero los controles backend de ámbito, supervisión o autoridad exigidos por la decisión aprobada.
5. Provisionar una base SQL aislada sin cuentas institucionales y con una marca explícita de entorno de pruebas.
6. Ejecutar la suite M02 con fixtures `M02_IT_*`; verificar permitir/denegar por rol, CSRF, sesión revocada, `ROWVERSION`, auditoría y concurrencia.
7. Ejecutar pruebas de último Administrador únicamente en esa base aislada.

M02 no está terminado ni autorizado para migrar roles/permisos hasta completar estas decisiones.
