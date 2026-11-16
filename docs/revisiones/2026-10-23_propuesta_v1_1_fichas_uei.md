# Propuesta v1.1 — Fichas UEI

Estado: aprobado para desarrollo y pruebas el 2026-10-23. No constituye aprobación institucional de producción.

## Brecha frente a v1.0

V1.0 no contiene Ficha de Pedido (FP), adjuntos de evidencia, ni origen documental FP. `doc.documento` admite solo Mantenimiento, Evaluación y Acta. Los adjuntos arbitrarios están fuera de alcance.

## Decisiones aprobadas para el piloto M08

- FP es independiente de Incidencia; su referencia a Incidencia es opcional.
- Solo se registra una FP aprobada físicamente, con estado inicial `PENDIENTE`.
- Documento + expediente es una clave única.
- El archivo principal PDF/JPG/PNG es obligatorio, privado y su límite provisional es 10 MB configurable. La retención y respaldo institucional siguen pendientes.
- M08 no transiciona estados; `EN_PROCESO` y `ATENDIDO` se reservan para M09.
- `doc.documento` y los orígenes documentales existentes no se alteran.

## Implementación aprobada

Agregar el agregado `sop.ficha_pedido` con identidad interna, número de documento, número de expediente, fecha de emisión, fecha de aprobación física, fecha de registro UTC, Unidad solicitante, Persona solicitante opcional, Cuenta registradora, estado `PENDIENTE`/`EN_PROCESO`/`ATENDIDO` y rowversion. UNIQUE (numero_documento, numero_expediente). La relación a Incidencia sería opcional y no cambiaría su estado.

Agregar `sop.archivo_ficha_pedido` exclusivamente para evidencia FP: clave relativa privada, nombre original, MIME permitido PDF/JPEG/PNG, hash SHA-256, fecha, Cuenta registradora y vigencia. Debe existir un principal vigente; reemplazarlo conserva el registro histórico y solo permite eliminación operativa del artefacto tras la política aprobada. No habilita adjuntos genéricos.

Futuras Fichas de Soporte y Baja deben relacionarse con FP mediante FKs opcionales desde sus agregados técnicos; una FP puede tener muchas. Los orígenes existentes de `doc.documento` permanecen intactos. La incorporación de FP como origen documental requiere decisión separada.

## Reglas y permisos propuestos

`PENDIENTE → EN_PROCESO` mediante comando explícito en M09; `ATENDIDO` queda sujeto a criterios de M09. M08 solo crea, corrige y consulta. Proponer permisos `soporte.fichas-pedido.consultar`, `.crear`, `.actualizar` para personal UEI autorizado; el backend debe aplicar permisos y auditar altas, cambios y reemplazos, sin guardar bytes ni secretos en auditoría.

## Pendientes institucionales

- Campos y formato institucional definitivo de FP, FS y FB.
- Retención, backup y eliminación física de archivos. El límite de 10 MB es solo provisional de desarrollo.
- Si los anexos adicionales existen y su límite.
- Alcance de consulta por Unidad y autoridad de cierre.
- Si FP puede originar `doc.documento` o solo evidencia externa.

## Compatibilidad y migración

SQL Server 2012 soporta `DATETIME2`, `VARBINARY(32)`, `ROWVERSION`, FKs e índices filtrados. Crear nuevas migrations, sin editar las aplicadas; provisionar DocumentStorage privado y probar restauración coordinada BD/archivos. Criterio de aceptación: FK, UNIQUE, MIME/hash, acceso autorizado, auditoría semántica, reemplazo histórico y pruebas SQL reales.
