# Alcance y Reglas de Negocio v1.0

## 1. Objetivo

El sistema centraliza la gestión de soporte técnico, inventario tecnológico, mantenimiento, evaluación técnica, stock, entregas, software/licencias, red, documentos, firma y auditoría de la Unidad de Estadística e Informática del Hospital Regional de Cañete – Rezola.

## 2. Alcance funcional

### Soporte técnico

- Registrar solicitudes de soporte.
- Una solicitud puede generar una o varias incidencias.
- Cada incidencia corresponde como máximo a un Bien identificado.
- Prioridad calculada según criticidad efectiva de la Unidad, impacto y severidad.
- Ajuste manual solo con autorización y motivo.

### Atención técnica

- `AtencionTecnica` es el supertipo de Mantenimiento y Evaluación Técnica.
- Toda atención corresponde exactamente a un Bien.
- Puede estar ligada a una Incidencia.
- Confirmación técnica no equivale a firma.

### Mantenimiento

- Preventivo: Incidencia opcional.
- Correctivo: Incidencia obligatoria.
- Confirmación actualiza condición/estado técnico y genera consumos de componentes.
- La firma posterior no repite efectos técnicos.

### Evaluación técnica

- Incidencia obligatoria.
- Una o varias causas; `OTROS` exige descripción.
- Confirmación actualiza condición/estado técnico.
- Efecto patrimonial ocurre al completarse la firma:
  - `DAR_DE_BAJA` → `BAJA_RECOMENDADA`.
  - una evaluación posterior firmada con `RECUPERAR` o `REASIGNAR` puede devolver el Bien a `ACTIVO`.

### Inventario

- Bien con identidad interna estable.
- Código visible, serie y otros identificadores no son identidad.
- Serie no es `UNIQUE` global; una repetición genera advertencia.
- El Bien no almacena responsable, ubicación, IP ni software actuales como columnas directas.
- Esos estados se derivan de relaciones/historiales.

### Asignaciones de Bien

Modalidades:

- `INDIVIDUAL`
- `UNIDAD_ORGANIZACIONAL`

Toda asignación requiere Unidad. En `INDIVIDUAL`, Persona obligatoria y perteneciente a esa Unidad en la fecha efectiva. Máximo una asignación activa por Bien.

### Movimientos de Bien

Tipos:

- `ENTREGA`
- `REASIGNACION`
- `TRASLADO_TEMPORAL_SOPORTE`
- `RETORNO_AREA`
- `RETORNO_DEFINITIVO_SOPORTE`
- `CAMBIO_AMBIENTE`
- `REGULARIZACION_INICIAL`

Ubicación/custodia actual se deriva de movimientos efectivos. Después de regularización inicial, cada movimiento deja post-estado inequívoco en las dimensiones que controla.

### Componentes y stock

Modalidades:

- `INDIVIDUAL`
- `POR_CANTIDAD`

Estados de unidad/stock:

- `NORMAL`
- `REGULAR`
- `DE_BAJA`

Stock usable = `NORMAL + REGULAR`.

Tipos de movimiento:

- `ENTRADA`
- `ENTREGA`
- `SALIDA`
- `CONSUMO`
- `DEVOLUCION`
- `TRASLADO`
- `AJUSTE`
- `CAMBIO_ESTADO`

Las cantidades son positivas; el sentido lo determina el tipo y origen/destino. Stock actual se deriva de movimientos; stock libre = stock usable - reservas activas.

### Actas de entrega

Una Acta puede contener solo Bienes, solo Componentes o ambos. Debe contener al menos un detalle.

Si contiene Bienes, todos comparten el mismo contexto de entrega/asignación; contextos diferentes requieren Actas separadas.

Antes de entrar a firma no genera efectos físicos. Al entrar a firma se crean reservas de Componentes. Con la última firma se formaliza atómicamente:

- cierre/asignación de Bienes;
- movimientos de Bien;
- movimientos de Componentes;
- finalización de reservas.

### Documentos y firma

Estado de flujo de versión:

- `BORRADOR`
- `EN_REVISION`
- `EN_FIRMA`
- `OBSERVADO`
- `FIRMADO`

Vigencia de versión se deriva de `fecha_sustitucion`. Situación de Documento: `ACTIVO` o `ANULADO`.

Una vez que una Version entra a `EN_FIRMA`, su contenido queda congelado. Cualquier cambio de contenido requiere nueva Version. La designación del firmante puede cambiar sin nueva Version solo si no altera el contenido documentado.

### Software y licencias

Separación obligatoria:

- `LicenciaSoftware` = derecho adquirido.
- `AsignacionLicencia` = derecho consumido por un Bien.
- `InstalacionSoftware` = software realmente instalado.

Una AsignacionLicencia consume exactamente un derecho.

Disponibilidad contractual = derechos adquiridos - asignaciones activas.

Disponibilidad efectiva = saldo contractual solo si la licencia está habilitada y vigente.

Liberar licencia no desinstala software; desinstalar software no libera automáticamente la licencia.

### Red/IP

Tipos:

- `ESTATICA`
- `DHCP`
- `RESERVA_DHCP`

Reglas:

- Estática: IP concreta obligatoria.
- Reserva DHCP: IP concreta + MAC.
- DHCP: no se registra lease concreto; se asocia Pool o Subred.
- Una IP concreta tiene máximo un ocupante/reserva activa.
- Una Interfaz puede tener varias asignaciones activas si son técnicamente válidas.

### Auditoría

Registra eventos semánticos relevantes. No sustituye historiales funcionales. Actor: `CUENTA_USUARIO` o `SISTEMA`. Lecturas ordinarias no se auditan por defecto.

## 3. Reglas transversales

### Bien pendiente de validación

`PENDIENTE_VALIDACION` permite registro/preparación, pero el Bien debe estar `VALIDADO` antes de:

- confirmar Mantenimiento;
- confirmar Evaluación;
- formalizar Acta;
- crear AsignacionLicencia;
- crear AsignacionRed.

### BAJA_RECOMENDADA

Bloquea nuevas operaciones ordinarias:

- asignación/reasignación por Acta;
- AsignacionLicencia;
- configuración de Red.

Permite Evaluación, Mantenimiento autorizado, consultas y regularizaciones autorizadas.

### Temporalidad

Intervalos `DATETIME2`: `[vigente_desde, vigente_hasta)`.

Una fecha de negocio desconocida no se sustituye por “ahora”.

### Concurrencia

Consultar disponibilidad y consumir forman una sola transacción en:

- stock;
- licencias;
- IP;
- firma;
- secuencias históricas.

### Idempotencia

Operaciones con efectos históricos deben reconocer si el efecto ya se aplicó. No existe un mecanismo HTTP genérico `Idempotency-Key` en v1, salvo infraestructura específica de Firma externa.

## 4. Exclusiones

- Pacientes/historias clínicas.
- Baja patrimonial oficial completa.
- Excel import en v1.
- Leases DHCP.
- Adjuntos arbitrarios.
- Notificaciones externas.
- Microservicios.
