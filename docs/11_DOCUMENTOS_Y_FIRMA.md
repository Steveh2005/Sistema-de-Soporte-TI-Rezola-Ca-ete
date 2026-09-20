# Documentos, PDF y Firma

## Modelo

```text
Documento = identidad lógica
VersionDocumento = contenido exacto
PasoFirmaVersionDocumento = flujo instanciado
DesignacionFirmantePaso = quién y por qué
FirmaDocumento = acto efectivo
```

## Estado de Version

- BORRADOR
- EN_REVISION
- EN_FIRMA
- OBSERVADO
- FIRMADO

Vigencia deriva de `fecha_sustitucion`.

## Congelamiento

Al entrar a EN_FIRMA:

1. validar origen;
2. construir snapshot;
3. renderizar PDF temporal;
4. calcular SHA-256;
5. guardar PDF base inmutable;
6. en transacción revalidar rowversion, seleccionar flujo, instanciar pasos, resolver designaciones, crear reservas de Acta si aplica, persistir snapshot/ref/hash y registrar EN_FIRMA.

Después no se modifica contenido; cualquier cambio requiere nueva Version.

## Snapshot

`contenido_snapshot NVARCHAR(MAX)` contiene los datos históricos necesarios para renderizar sin consultar libremente el estado actual.

`version_esquema_snapshot` permite evolucionar estructura. La plantilla visual tiene su propia versión.

## Storage

SQL Server conserva referencias, hashes, relaciones y estados. Filesystem privado conserva PDFs.

Referencia persistida = clave relativa, no ruta absoluta.

Artefactos permanentes = write-once.

## PDF

`Snapshot → Template HTML/CSS → Chromium → PDF`.

No desde React. Assets locales/versionados; no CDN externo.

## Cadena de firma

```text
PDF base
↓
Firma 1 → PDF firmado 1
↓
Firma 2 → PDF firmado 2
↓
...
```

Cada Firma genera nuevo artefacto. Nunca modificar en sitio un PDF firmado. Documento final = artefacto de la última Firma.

## Designaciones

Cambiar designación externa sin cambiar contenido puede mantener Version. Cambiar participantes que son contenido del acto, como receptor del Acta, exige nueva Version si ya estaba en firma.

## SignatureProvider

Puerto: `SignatureProvider`.

Implementaciones:

- `SimulatedSignatureProvider`
- futuro `FirmaPeruSignatureProvider`

Firma simulada lleva marca `FIRMA SIMULADA — SIN VALIDEZ LEGAL` y está prohibida en producción.

## Operación externa

`doc.operacion_firma_externa` separa interacción externa de `FirmaDocumento`.

Flujo:

1. TX corta: validar y crear operación ACTIVA.
2. Fuera de TX: interactuar con proveedor.
3. Guardar artefacto firmado.
4. TX corta: revalidar, crear Firma, completar operación.
5. Si es última Firma: ejecutar efectos finales y Version→FIRMADO.

Máximo una operación ACTIVA por Paso.

## Efectos finales

### Mantenimiento
No repite efectos técnicos; ocurrieron en confirmación.

### Evaluación
Última Firma puede actualizar situación patrimonial.

### Acta
Última Firma formaliza asignaciones, movimientos y reservas en una transacción.

## Backups

BD + DocumentStorage constituyen el estado persistente.

Orden lógico: backup BD → backup DocumentStorage.

## Pendiente Firma Perú

Obtener protocolo, endpoints, autenticación, callbacks/polling, metadatos, validación y credenciales técnicas del hospital. El desarrollo continúa con `SignatureProvider`.
