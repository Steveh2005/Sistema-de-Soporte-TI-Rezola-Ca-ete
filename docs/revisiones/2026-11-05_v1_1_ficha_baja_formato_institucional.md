# v1.1 — Ficha de Evaluación Técnica de Baja

**Estado:** aprobado por el usuario para desarrollo el 2026-11-05.

## Motivo

El formato institucional de referencia incorpora una recomendación única y varias
causales de baja, que no podían expresarse con los campos iniciales de
`sop.ficha_baja`.

## Decisiones

- Se agrega `recomendacion` a la Ficha de Baja: `DAR_DE_BAJA`, `RECUPERAR` o
  `REASIGNAR`.
- Se agrega `sop.ficha_baja_causal`, con una o más causales y descripción
  obligatoria solo para `OTROS`.
- La condición, el estado técnico y el detalle del bien no se duplican en la
  ficha: se consultan desde Inventario al generar la versión provisional.
- Responsable y unidad se obtienen de la asignación vigente; ambiente, del
  último movimiento efectivo del bien. Si no existe fuente, el PDF declara el
  dato como no consignado.
- La ficha sigue siendo un borrador técnico y no produce baja patrimonial ni
  firma. Las firmas conservan el flujo pendiente de la infraestructura
  documental institucional.

## Compatibilidad

La migration `000810_expandir_ficha_baja_formato_institucional.sql` no modifica
migrations anteriores y es compatible con SQL Server 2012.
