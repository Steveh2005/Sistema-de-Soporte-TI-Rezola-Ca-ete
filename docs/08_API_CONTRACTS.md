# Contratos REST y OpenAPI

## Reglas generales

- Base: `/api/v1`.
- Rutas en español, plural, `kebab-case`.
- JSON en `camelCase`.
- OpenAPI es el contrato técnico oficial.
- DTO HTTP != entidad TypeORM.

## Métodos

- `GET`: consulta.
- `POST`: creación o comando.
- `PATCH`: actualización parcial de campos editables.
- `PUT`: excepcional.
- `DELETE`: solo cuando el dominio realmente lo permite.

Transiciones críticas usan subrecursos:

- `POST /mantenimientos/:id/confirmacion`
- `POST /evaluaciones-tecnicas/:id/confirmacion`
- `POST /incidencias/:id/cierre`
- `POST /documentos/versiones/:id/inicio-firma`
- `POST /pasos-firma/:id/firmas`
- `POST /cuentas/:id/desactivacion`

## Fechas

`DATE`:

```json
{ "fechaAdquisicion": "2026-09-19" }
```

## Horarios v1.1

- `GET /api/v1/horarios?mes=YYYY-MM&regimen=&unidadOrganizacionalId=` consulta el rol mensual.
- `GET /api/v1/horarios/personas-disponibles` lista solo personas con una cuenta activa, elegibles para agregarse al rol.
- `POST /api/v1/horarios/personas?mes=YYYY-MM` agrega al rol una persona ya registrada en Organización.
- `PUT /api/v1/horarios/personas/:id/turno` guarda el turno de una fecha, sus horas civiles y la cuenta que lo actualizó.
- `DELETE /api/v1/horarios/personas/:id/turno?fecha=YYYY-MM-DD` elimina la asignación de ese día.

Los códigos permitidos son `HN`, `M`, `T`, `MT`, `N` y `VAC`; las horas son obligatorias salvo `VAC`.

Instantes:

```json
{ "fechaFirma": "2026-09-20T01:15:22Z" }
```

## Concurrencia

`ROWVERSION` se expone como campo opaco:

```json
{ "version": "AAAAAAAAB9M=" }
```

Conflicto: HTTP `409` + código `CONCURRENCIA_REGISTRO_MODIFICADO`.

No se usa ETag en v1.

## Paginación

Query: `?page=1&pageSize=25`

Respuesta:

```json
{
  "items": [],
  "pagination": {
    "page": 1,
    "pageSize": 25,
    "totalItems": 0,
    "totalPages": 0
  }
}
```

Tamaños usuales: 10, 25, 50, 100.

## Orden y filtros

Orden: `?sort=fechaRecepcion:desc`.

Los campos se validan contra allowlist; nunca se interpolan nombres SQL enviados por el cliente.

Filtros: `?estadoValidacion=VALIDADO&tipoElementoId=5`.

Entidades grandes usan lookup remoto, por ejemplo:

`GET /personas/lookup?search=garcia&limit=20`

## Errores

Formato:

```json
{
  "error": {
    "code": "BIEN_NO_VALIDADO",
    "message": "El bien debe estar validado para realizar esta operación.",
    "details": { "bienId": 524 },
    "requestId": "..."
  }
}
```

Uso general:

- 400: DTO/request inválido.
- 401: sesión inválida/no autenticado.
- 403: sin permiso/autoridad.
- 404: recurso inexistente/no accesible.
- 409: concurrencia/conflicto de recurso.
- 422: regla de negocio.
- 500: error inesperado.

## DTO strict

NestJS debe usar DTO explícito, whitelist y rechazo de campos no declarados. Longitudes coherentes con el modelo físico.

No se aceptan campos como `personaId`, `soyJefe` o `estado=CONFIRMADA` cuando el backend debe derivarlos.

## Dashboard operativo

`GET /api/v1/reportes/dashboard?from=YYYY-MM-DD&to=YYYY-MM-DD` incluye lectura de
Incidencias sin crear contadores persistentes: `incidenciasEstado` (estado actual en el
periodo), `incidenciasAtendidas` (resueltas o cerradas dentro del periodo),
`incidenciasHoy` (registradas hoy según hora de Perú) e `incidenciasPrioritarias`.
Esta última devuelve como máximo cinco Incidencias abiertas, ordenadas por prioridad
`CRITICA`, `ALTA`, `MEDIA`, `BAJA`; `CRITICA` es la prioridad máxima definida por el
modelo vigente.

## PDF

- Streaming binario.
- `Content-Type: application/pdf`.
- No Base64 en JSON.
- Acceso por identidad del dominio, nunca por ruta física.

Ejemplos:

- `/documentos/versiones/:id/archivo-base`
- `/documentos/versiones/:id/archivo-actual`

## Autenticación

Cookie HttpOnly y `credentials: same-origin`. Mutaciones llevan CSRF a través del cliente HTTP centralizado.

## Idempotencia

No existe `Idempotency-Key` genérico en v1. La idempotencia se protege por estado, constraints y transacciones. Firma externa posee key persistida propia.

## Historial de atención de Ficha de Pedido

## Actas de Entrega: entrega, recepción y formalización

El Acta identifica a dos personas distintas: el personal de Informática que
entrega y el empleado receptor. Una cuenta administrativa no sustituye ninguno
de los dos pasos.

- `POST /api/v1/actas-entrega/:id/preparacion-firma` cambia un borrador con
  ítems a `PREPARADA`.
- `GET /api/v1/actas-entrega/entregadores-disponibles` requiere
  `actas.entrega.crear` y muestra solamente Especialistas/Informáticos con
  cuenta activa y turno no vacacional para la fecha civil actual de Perú.
- Todo perfil con `actas.entrega.crear` requiere también
  `organizacion.consultar`, solo para cargar las Unidades, Ubicaciones y
  Personas receptoras activas del formulario. No concede edición de datos
  maestros.
- `POST /api/v1/actas-entrega` registra como entregador a la propia cuenta
  creadora cuando esta es Especialista/Informático. El Administrador puede
  preparar el borrador seleccionando `entregadorPersonaId` de la lista de
  personal de turno; el backend deriva y registra su cuenta real. No se
  permite que el Administrador se consigne como entregador ni que seleccione
  a una persona que no tenga cuenta, rol y turno vigentes.
- `GET /api/v1/actas-entrega/pendientes-firma/entregador` requiere
  `actas.entrega.firmar.entregador` y muestra exclusivamente Actas donde la
  cuenta autenticada fue consignada como entregadora y aún no firmó.
- `GET /api/v1/actas-entrega/pendientes-firma/receptor` requiere
  `actas.entrega.firmar.receptor` y muestra exclusivamente Actas cuya persona
  receptora corresponde a la cuenta autenticada y aún no firmó.
- `POST /api/v1/actas-entrega/:id/firma-entregador-simulada` requiere CSRF y
  `actas.entrega.firmar.entregador`. Verifica además que la cuenta sea la
  entregadora del Acta y tenga un turno de Informática no vacacional registrado
  para su fecha.
- `POST /api/v1/actas-entrega/:id/firma-receptor-simulada` requiere CSRF y
  `actas.entrega.firmar.receptor`. Verifica que la cuenta sea exactamente la
  persona receptora consignada.

Ambas firmas son de cuentas diferentes y pueden ocurrir en cualquier orden.
Con la segunda firma, el backend formaliza una única vez y en la misma
transacción las asignaciones/movimientos de Bien y los movimientos de los
componentes individuales. Si falla cualquier validación, no se persiste una
formalización parcial. Las rutas simuladas solo funcionan en desarrollo o test
y no sustituyen el proveedor institucional de Firma Perú.

Para la bandeja restringida del Especialista, `GET /api/v1/fichas-baja/pendientes-firma-especialista`
requiere `soporte.fichas.baja.firmar.especialista`. Devuelve exclusivamente las Fichas de
Baja que aún no tienen la firma de Especialista. No concede permisos de revisión, aprobación,
rechazo ni edición documental.

`GET /api/v1/fichas-baja` requiere `soporte.fichas.baja.consultar` y devuelve las Fichas de
Baja ya registradas con el estado de las firmas de Especialista y Jefe UEI, para consulta y
seguimiento documental.

`POST /api/v1/fichas-pedido/leer-documento-ia` requiere
`soporte.fichas.pedido.crear` y CSRF. Recibe `imagenDataUrl` (JPG, PNG o WEBP)
del documento y devuelve los campos institucionales estructurados, las filas de
equipos detectadas y una confianza por campo entre `0` y `1`. El cliente solo
rellena automáticamente valores con confianza suficiente; los dudosos se
presentan para revisión manual. La lectura ignora sellos, firmas, recepción y
otros elementos que no pertenecen al pedido. El resultado no crea ni modifica
una ficha.

`GET /api/v1/fichas-pedido` admite opcionalmente `incidenciaId` para consultar
solamente las fichas vinculadas a una Incidencia. Cada elemento del listado
incluye `incidenciaId` (`null` cuando no existe vínculo). El filtro no altera
el estado de la Incidencia: la relación documental es independiente de su
historial de estados.

La consulta de historial de atención de una Ficha de Pedido usa
`GET /api/v1/fichas-pedido/:fichaPedidoId/atencion/intervenciones` y requiere
`soporte.fichas.pedido.consultar`. Devuelve un arreglo en orden descendente de
`secuencia` con `fecha` UTC, `diagnostico`, `accionesRealizadas` y
`solucionAplicada`. El arreglo está vacío cuando aún no hay intervenciones.

`POST /api/v1/fichas-pedido/:fichaPedidoId/atencion/cierre-simple` requiere
`soporte.fichas.pedido.atender` y CSRF. Con diagnóstico, acciones y solución
registra la intervención y cierra la ficha en una sola transacción. Un objeto
vacío permite cerrar con una intervención previa que cumple los requisitos.
El cierre simple declara ambos requisitos documentales en falso y se rechaza
si la ficha ya requiere Soporte o Baja o tiene documentos asociados.

## OpenAPI

Swagger UI en development/staging. `openapi.json` sirve para generación de tipos frontend. Artefactos generados no se editan manualmente.
