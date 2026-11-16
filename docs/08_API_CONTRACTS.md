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
