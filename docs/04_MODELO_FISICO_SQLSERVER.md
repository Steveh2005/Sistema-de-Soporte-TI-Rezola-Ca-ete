# Modelo Físico SQL Server v1.0

**Motor objetivo:** Microsoft SQL Server 2012  
**Estado:** APROBADO Y CONGELADO

## 1. Convenciones globales

- Tablas y columnas en `snake_case`.
- Sin prefijo `tbl_`.
- PK ordinaria: `INT IDENTITY(1,1)`.
- Auditoría: `BIGINT IDENTITY(1,1)`.
- FKs: `<entidad>_id`.
- Texto humano: `NVARCHAR`.
- Códigos técnicos: `VARCHAR`.
- Fecha civil: `DATE`.
- Instantes: `DATETIME2(0)`; Auditoría puede usar `(3)`.
- Dominios pequeños: `VARCHAR + CHECK`.
- `ROWVERSION` selectivo en agregados editables.
- Sin soft-delete universal.
- Sin `ON DELETE CASCADE` destructivo por defecto.
- Máximo uno activo: índices `UNIQUE` filtrados cuando aplique.
- Intervalos `DATETIME2`: `[desde, hasta)`.
- Instantes almacenados conceptualmente en UTC.
- Una fecha de negocio desconocida permanece `NULL`.

## 2. Schemas

`org`, `seg`, `inv`, `sop`, `tec`, `stock`, `acta`, `doc`, `sw`, `red`, `cfg`, `aud`.

## 3. Organización y seguridad

### `org.persona`
- `persona_id INT IDENTITY PK`
- `nombres NVARCHAR(100)`
- `apellidos NVARCHAR(150)`
- `observaciones NVARCHAR(1000) NULL`
- `estado VARCHAR(10)` (`ACTIVO`,`INACTIVO`)
- `row_version ROWVERSION`

### `org.unidad_organizacional`
- PK identity.
- `unidad_padre_id` self FK nullable.
- `nombre_oficial NVARCHAR(200)`.
- `tipo_unidad VARCHAR(30)`.
- `criticidad_configurada VARCHAR(10) NULL` (`NORMAL`,`ALTA`,`CRITICA`).
- estado, observaciones, rowversion.
- CHECK no auto-padre; ciclos se validan en NestJS.

### `org.alias_unidad_organizacional`
- Unidad FK.
- `alias NVARCHAR(200)`.
- UNIQUE Unidad+Alias.

### `org.ubicacion_fisica`
- jerarquía self FK.
- `nombre`.
- `tipo_ubicacion` (`SEDE`,`EDIFICIO`,`PABELLON`,`PISO`,`AMBIENTE`).
- estado, observaciones, rowversion.

### `org.asignacion_organizacional_persona`
- Persona, Unidad.
- `cargo_referencia NVARCHAR(150) NULL`.
- `vigente_desde`, `vigente_hasta`.
- UNIQUE filtrado Persona abierta.

### `org.funcion_institucional`
- código UNIQUE, nombre, descripción, estado, rowversion.

### `org.asignacion_funcion_institucional`
- Persona, Función.
- modalidad `TITULAR`/`ENCARGADO`/`SUPLENTE`.
- vigencia, observaciones.

### `seg.cuenta_usuario`
- Persona UNIQUE.
- `nombre_usuario VARCHAR(100)` UNIQUE.
- estado `ACTIVA`/`BLOQUEADA`/`DESACTIVADA`.
- `estado_desde`, `motivo_estado`, `fecha_creacion`, rowversion.
- No contiene contraseña.

### `seg.rol_sistema`
Código UNIQUE, nombre, descripción, estado, rowversion.

### `seg.permiso`
Código UNIQUE, nombre, descripción, ámbito funcional opcional, estado.

### `seg.asignacion_rol_cuenta`
Cuenta, Rol, vigencia, motivo. UNIQUE filtrado Cuenta+Rol abiertos.

### `seg.rol_permiso`
PK compuesta Rol+Permiso.

## 4. Inventario

### `inv.tipo_elemento_tecnologico`
Código UNIQUE, nombre, descripción, estado, rowversion.

### `inv.marca`
Nombre canónico, descripción, estado, rowversion.

### `inv.modelo_tecnologico`
Tipo + Marca + denominación. UNIQUE Tipo+Marca+Denominación. Candidate key `(modelo_tecnologico_id,tipo_elemento_tecnologico_id,marca_id)`.

### `inv.unidad_medida`
Código UNIQUE, nombre, símbolo, descripción, estado, rowversion.

### `inv.caracteristica_tecnica`
Código UNIQUE, nombre, descripción, `tipo_valor` (`TEXTO`,`ENTERO`,`DECIMAL`,`BOOLEANO`,`FECHA`,`OPCION`), UnidadMedida opcional solo para `ENTERO`/`DECIMAL`, estado, rowversion.

### `inv.tipo_elemento_caracteristica`
PK compuesta Tipo+Característica; `es_obligatoria`, `participa_diferenciacion_componente`, orden, estado, rowversion.

### `inv.opcion_caracteristica`
Característica + código; UNIQUE Característica+Código, estado, rowversion.

### `inv.bien_tecnologico`
- Tipo requerido; Marca/Modelo opcionales y coherentes.
- descripción institucional, color, fecha adquisición. La serie no es columna del Bien: se registra como IdentificadorBien del TipoIdentificadorBien `SERIE` cuando corresponda.
- condición: `OPERATIVO`,`INOPERATIVO`.
- estado técnico: `BUENO`,`REGULAR`,`MALO_POR_REPARAR`,`MALO_PARA_BAJA`.
- situación patrimonial: `ACTIVO`,`BAJA_RECOMENDADA`.
- validación: `PENDIENTE_VALIDACION`,`VALIDADO`,`ANULADO`.
- observaciones, rowversion.
- No guarda responsable/ubicación/IP/software actuales.

### `inv.valor_caracteristica_bien`
Bien + Característica; columnas tipadas texto/entero/decimal/booleano/fecha/opción; CHECK exactamente un valor; UNIQUE Bien+Característica.

### `inv.tipo_identificador_bien`
Código UNIQUE, nombre, `alcance_unicidad` (`NINGUNA`,`GLOBAL`), estado, rowversion.

### `inv.identificador_bien`
Bien, Tipo, valor, `vigente_desde`, `vigente_hasta`, rowversion. UNIQUE filtrado Bien+Tipo vigente; el alcance `GLOBAL` se valida transaccionalmente por Tipo+Valor y no permite reutilización histórica entre Bienes.

### `inv.asignacion_bien`
Bien, modalidad, Unidad, Persona condicional, vigencia, observaciones, rowversion. UNIQUE filtrado Bien abierto.

### `inv.movimiento_bien`
Bien, secuencia, tipo cerrado, `fecha_efectiva`, `fecha_registro`, Unidad/Ubicación origen-destino, motivo y observaciones. Es append-only, sin `ROWVERSION`, Persona, estado `EFECTIVO`/`ANULADO` ni datos de anulación; el estado físico actual se deriva del destino del movimiento de mayor secuencia.

## 5. Soporte y atención técnica

La especificación detallada de Solicitudes, Incidencias, historiales y política de prioridad está en docs/19_ANEXO_FISICO_SOPORTE_PRIORIDAD.md.

### `sop.solicitud_soporte`
Sin estado propio. Referencias externas opcionales, fecha recepción, asunto, descripción, Unidad solicitante, Persona solicitante opcional, remitente snapshot, observaciones, rowversion. Una Solicitud persistida tiene al menos una Incidencia creada atómicamente.

### `sop.clasificacion_incidencia`
Código UNIQUE, nombre, descripción, estado, rowversion.

### `sop.incidencia`
Código UNIQUE, Solicitud, Clasificación, Bien opcional, referencia original inmutable del bien reportado, problema, impacto BAJO/MEDIO/ALTO, severidad BAJA/MEDIA/ALTA, observaciones, rowversion. No guarda estado/prioridad/criticidad actual.

### `sop.determinacion_prioridad_incidencia`
Incidencia más secuencia UNIQUE, tipo CALCULADA/AJUSTE_MANUAL, snapshots criticidad/impacto/severidad/prioridad, Regla condicionada, motivo ajuste, fecha. Es append-only y no tiene ROWVERSION.

### `sop.cambio_estado_incidencia`
Incidencia más secuencia UNIQUE, estado anterior/nuevo, fecha, motivo, observaciones. Es append-only y no tiene ROWVERSION; estado actual deriva de la mayor secuencia.

### `tec.atencion_tecnica`
Bien obligatorio, Incidencia opcional pero coherente con Bien, secuencia por Incidencia, Persona elaboradora/confirmadora, estado `EN_ELABORACION`/`CONFIRMADA`/`ANULADA`, contexto de AsignacionBien o Unidad fallback justificada, ubicación de intervención, rowversion.

### `tec.mantenimiento`
Shared PK con Atencion. Tipo `PREVENTIVO`/`CORRECTIVO`; diagnóstico, trabajo, resultado técnico, recomendación, observaciones, rowversion.

### `tec.evaluacion_tecnica`
Shared PK. Resultado técnico, fundamentación, recomendación `DAR_DE_BAJA`/`RECUPERAR`/`REASIGNAR`, observaciones, rowversion.

### `tec.causa_evaluacion_tecnica`
Código UNIQUE, nombre, descripción, `requiere_descripcion BIT`, estado, rowversion.

### `tec.evaluacion_tecnica_causa`
PK compuesta Evaluación+Causa; descripción complementaria.

### `tec.uso_componente_mantenimiento`
Mantenimiento, Componente, Unidad opcional, cantidad >0, ubicación/estado fuente, movimiento generado opcional UNIQUE, observaciones, rowversion.

## 6. Stock y Actas

### `stock.componente_accesorio`
Tipo, Marca/Modelo coherentes, denominación, modalidad `INDIVIDUAL`/`POR_CANTIDAD`, estado, observaciones, rowversion.

### `stock.valor_caracteristica_componente`
Patrón tipado análogo a Bien; UNIQUE Componente+Característica.

### `stock.unidad_componente`
Componente, código visible/serie opcionales, observaciones, rowversion. Candidate key Unidad+Componente. Serie no UNIQUE global.

### `stock.movimiento_componente`
Componente + Unidad opcional, tipo cerrado, cantidad positiva, origen/destino de stock y estado, fecha efectiva/registro, procedencia de entrada, vínculos de recuperación/mantenimiento, estado EFECTIVO/ANULADO.

### `stock.configuracion_stock_minimo`
Componente + Ubicación, mínimo >=0, UNIQUE Componente+Ubicación.

### `acta.acta_entrega`
Fecha/hora entrega, entregador/receptor, Unidad/Ubicación destino, operación/modalidad/responsable de Bien condicionales, observaciones, rowversion.

### `acta.detalle_acta_entrega`
Acta + secuencia UNIQUE, observaciones, rowversion.

### `acta.detalle_acta_bien`
Shared PK, Bien, condición snapshot, asignación origen/resultante, movimiento resultante.

### `acta.detalle_acta_componente`
Shared PK, Componente, Unidad opcional, cantidad >0, estado entrega, movimiento resultante.

### `stock.reserva_componente_acta`
Detalle de Acta, Componente + Unidad opcional, cantidad, ubicación, estado, situación `ACTIVA`/`LIBERADA`/`FINALIZADA`, fechas y motivo de liberación. Índices filtrados críticos.

## 7. Documentos y firma

### `doc.tipo_documento`
Código UNIQUE, nombre, descripción, estado, rowversion.

### `doc.documento`
Exactamente un origen XOR: Mantenimiento/Evaluación/Acta. Situación `ACTIVO`/`ANULADO`; datos de anulación; rowversion. Sin `tipo_documento_id`.

### `doc.version_documento`
Documento + número versión UNIQUE, fecha generación, `contenido_snapshot NVARCHAR(MAX)`, `version_esquema_snapshot SMALLINT`, referencia PDF base, `huella_documento_generado VARCHAR(64)` opcional, `fecha_sustitucion`, motivo, rowversion. UNIQUE filtrado Documento vigente.

### `doc.definicion_flujo_firma`
TipoDocumento, código versión, nombre, descripción, estado `BORRADOR`/`ACTIVO`/`INACTIVO`, vigencia, observaciones, rowversion.

### `doc.definicion_paso_firma`
Flujo + secuencia UNIQUE, nombre, tipo de resolución (`CONFIRMADOR_TECNICO`,`FUNCION_INSTITUCIONAL`,`REPRESENTANTE_UNIDAD_USUARIA`,`ACTA_ENTREGADOR`,`ACTA_RECEPTOR`), Función opcional condicionada.

### `doc.paso_firma_version_documento`
Versión + Definición, snapshots de secuencia/nombre/tipo/función, fecha instanciación. UNIQUE Versión+Secuencia.

### `doc.designacion_firmante_paso`
Paso, Persona, fuente de designación, referencias de autoridad opcionales, vigencia, motivo sustitución, observaciones. UNIQUE filtrado Paso abierto.

### `doc.firma_documento`
Designación UNIQUE, fecha, método `SIMULADA`/`FIRMA_PERU`, evidencia_ref, operacion_externa_ref, observaciones técnicas. Referencia externa única cuando exista según método.

### `doc.observacion_documento`
Versión, Paso opcional, Persona, fecha, motivo, situación `PENDIENTE`/`ATENDIDA`/`CERRADA`, `fecha_atencion`, `fecha_cierre`, rowversion.

### `doc.cambio_estado_version_documento`
Versión + secuencia UNIQUE, estado anterior/nuevo, fecha, Persona promotora, motivo, observaciones.

## 8. Software y licencias

### `sw.producto_software`
Nombre canónico, descripción, régimen de control de licencia, estado, observaciones, rowversion.

### `sw.version_software`
Producto + etiqueta de versión UNIQUE, descripción, fecha publicación opcional, estado, rowversion.

### `sw.licencia_software`
Producto, Versión opcional coherente, cantidad derechos >0, modalidad temporal, vigencia, referencia compra/contrato, identificador comercial, estado administrativo, observaciones, rowversion.

### `sw.asignacion_licencia`
Licencia + Bien, vigencia, motivo liberación, observaciones, rowversion. UNIQUE filtrado Licencia+Bien activo.

### `sw.instalacion_software`
Bien + Versión, AsignacionLicencia opcional pero del mismo Bien, fecha instalación opcional, fecha registro, fecha desinstalación, observaciones, rowversion. UNIQUE filtrado Bien+Versión activo.

## 9. Red/IP

### `red.vlan`
Tag VLAN SMALLINT UNIQUE; CHECK 1..4094; nombre, descripción, estado, observaciones, rowversion.

### `red.subred_ip`
VLAN, familia `IPV4`/`IPV6`, `direccion_red BINARY(16)`, prefijo, gateway opcional BINARY(16), descripción, estado, observaciones, rowversion. UNIQUE familia+red+prefijo.

### `red.pool_direccion_ip`
Subred, nombre, inicio/fin BINARY(16), propósito, estado, observaciones, rowversion. CHECK inicio<=fin; no solapamiento vía NestJS.

### `red.direccion_ip`
Subred + Pool opcional coherente, `direccion BINARY(16)`, propósito, `es_asignable_bien BIT`, estado administrativo `HABILITADA`/`FUERA_DE_USO`, motivo, observaciones, rowversion. UNIQUE Subred+Dirección.

### `red.interfaz_red_bien`
Bien, tipo `ETHERNET`/`WIFI`/`OTRA`, nombre referencia, `mac_normalizada BINARY(6)` opcional, `mac_legacy_ref`, vigencia, motivo fin, observaciones, rowversion. MAC no UNIQUE; se indexa para advertencia.

### `red.asignacion_red`
Interfaz, tipo `ESTATICA`/`DHCP`/`RESERVA_DHCP`, DirecciónIP/Pool/Subred condicionales, vigencia, motivo fin, observaciones, rowversion. CHECK XOR por tipo; UNIQUE filtrado DirecciónIP activa; UNIQUE filtrados DHCP idénticos por Interfaz+Pool/Subred.

## 10. Auditoría y prioridad

### `aud.registro_auditoria`
`BIGINT IDENTITY`, fecha `DATETIME2(3)`, actor `CUENTA_USUARIO`/`SISTEMA`, Cuenta opcional condicionada, categoría, acción, tipo objeto, clave objeto nullable, resultado `EXITO`/`RECHAZADO`/`ERROR`, detalle, anteriores/nuevos/contexto técnico, `operacion_id UNIQUEIDENTIFIER` opcional.

### `cfg.politica_prioridad_incidencia`
Código versión UNIQUE, nombre, descripción, estado BORRADOR/ACTIVA/INACTIVA, vigencia, observaciones, rowversion. Máximo una ACTIVA abierta y sin solapamiento de políticas activas; una ACTIVA es inmutable.

### `cfg.regla_politica_prioridad`
Política, criticidad NORMAL/ALTA/CRITICA, impacto BAJO/MEDIO/ALTO, severidad BAJA/MEDIA/ALTA, prioridad resultante BAJA/MEDIA/ALTA/CRITICA, rowversion. UNIQUE Política+Criticidad+Impacto+Severidad. Política completa: 27 reglas.

## 11. Tablas técnicas fuera de las 70

### `seg.credencial_local`
PK/FK CuentaUsuario, hash codificado scrypt, debe cambiar password, fecha cambio, fallos consecutivos, último fallo, `bloqueado_hasta`, rowversion.

### `seg.sesion_usuario`
`BIGINT IDENTITY`, CuentaUsuario, `token_hash BINARY(32)` UNIQUE, creación, última actividad, expiración absoluta, revocación, motivo, user-agent.

### `doc.operacion_firma_externa`
`BIGINT IDENTITY`, Paso, Designación, proveedor, `idempotency_key`, referencia proveedor, estado técnico, artefacto entrada/salida, fechas, error, rowversion. Máximo una operación ACTIVA por Paso.

## 12. Estrategia DDL

1. Crear schemas.
2. Crear tablas base.
3. Crear tablas dependientes.
4. Agregar FKs diferidas/cíclicas.
5. Agregar CHECK, UNIQUE e índices filtrados.
6. Ejecutar seeds esenciales.

Fuente canónica: `database/migrations/*.sql`.

## 13. Revisión v1.1 — Horarios del personal

La revisión aprobada el 2026-11-16 añade en `cfg` las tablas `horario_mensual`, `horario_mensual_persona` y `horario_turno_persona`. El detalle normativo y la migration canónica son `docs/revisiones/2026-11-16_v11_horarios_personal.md` y `database/migrations/000870_create_cfg_horarios_personal_v11.sql`.
