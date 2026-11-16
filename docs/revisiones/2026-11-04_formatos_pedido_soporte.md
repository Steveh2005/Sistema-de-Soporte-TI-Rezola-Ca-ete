# Formatos PDF de Pedido y Soporte Técnico

Fecha: 2026-11-04. Ajuste solicitado mediante fotografía de Pedido y captura del PDF actual de Soporte Técnico. Extiende la elaboración aprobada el 2026-10-29; conserva los campos, estados, permisos, contratos y archivos históricos.

## Soporte Técnico

La fotografía institucional corresponde a la Ficha de Soporte Técnico y reemplaza la salida simple anterior. Se sustituyó su generador PDF manual, que reemplazaba los caracteres no ASCII por `?`, por HTML UTF-8 y Chromium. Se conservan sus campos de diagnóstico, trabajo y resultado; se incorpora a la salida el campo existente de características manuales. El formato sigue la composición de la fotografía: cabecera institucional, título subrayado, recuadro de Pedido y Expediente, bloque de datos y secciones técnicas.

El renderizado comparte con Pedido los logotipos, bloqueo de red/scripts y pie de página. La generación de Soporte es ahora asíncrona y su caso de uso espera los bytes antes de guardarlos. Las versiones históricas permanecen intactas; generar un nuevo PDF crea una nueva versión mediante el flujo existente.

## Operación

- Backend: distribuir `apps/backend/assets/branding/` junto a `dist/`, conservando ambas carpetas dentro de la raíz del backend. La cuenta de servicio necesita lectura de los PNG.
- Chromium debe estar instalado para la identidad de servicio, como ya exige la elaboración de Pedido; no requiere fuentes, imágenes o servicios externos.
- Soporte: generar una nueva versión PDF desde el detalle de la ficha; volver a abrir una versión antigua seguirá mostrando su archivo histórico.
- Muestras ficticias: después de `npm run build:backend`, ejecutar `node scripts/preview-fichas-pdf.mjs`. No consulta ni modifica SQL. Los ejemplos quedan en `output/pdf/`; las pruebas extensas, en `tmp/pdfs/`.

## Evidencia

- Build backend y comprobación de tipos backend/frontend: aprobados.
- Pruebas backend focalizadas: 5 aprobadas (contenido y PDF de soporte).
- Pruebas del formulario: 3 aprobadas (modo inicial/externo, recuperación/envío de contenido y versión, permisos canónicos). Pruebas existentes del shell: 12 aprobadas.
- ESLint focalizado: aprobado.
- Generación real con Chromium y revisión visual de ambos ejemplos: una página A4 cada uno, con logotipos, acentos y fecha en español.
- Pedido y Soporte extensos: cuatro páginas cada uno; extracción con pypdf confirma que los 60 párrafos de prueba permanecen completos.
- No se ejecutaron escrituras SQL ni E2E autenticados durante este ajuste. No se declara validación del circuito institucional de firmas.

La salida conserva su identificación provisional. Este cambio no implementa Firma Perú ni modifica el modelo físico.
