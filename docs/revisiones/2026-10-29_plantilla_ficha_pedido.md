# v1.1 — Elaboración de Ficha de Pedido

Estado: autorizado por el usuario para desarrollo y pruebas el 2026-10-29.

## Requerimiento aprobado

Reproducir la estructura del pedido institucional proporcionado en fotografía: encabezado institucional, lema opcional, número de pedido, registro de documento y expediente, destinatario y cargo, remitente y cargo, asunto, lugar y fecha, cuerpo de solicitud, identificación del equipo y código patrimonial, despedida y espacio de firma en blanco.

Los nombres, cargos, fechas y números de la fotografía son ejemplos; no deben convertirse en valores predeterminados de nuevas fichas. No copiar sellos, firmas ni constancias de recepción.

## Compatibilidad

Actualmente M08 registra un documento externo principal obligatorio. La elaboración interna debe coexistir con ese registro y conservar los archivos históricos. No modificar estados ni autorizar firmas mediante este cambio.

La implementación debe conservar los campos editables al guardar y volver a abrir el pedido, validar longitudes en backend y generar el PDF desde HTML/CSS mediante Chromium en backend. Los datos documentales constituyen contenido histórico del pedido; no otorgan autoridad al destinatario o remitente escrito.

## Criterios de aceptación

- Crear y editar los campos del formato y recuperarlos sin pérdida.
- Mantener los pedidos previamente registrados y sus adjuntos.
- Generar PDF A4 legible con textos españoles, párrafos extensos y paginación.
- Mostrar correctamente valores que contengan caracteres HTML sin ejecutarlos.
- Conservar control de permisos, concurrencia y auditoría.
- Firma y recepción quedan en blanco; el documento generado se identifica como provisional.
- Validar creación, actualización, recuperación y descarga con datos ficticios.

Firma Perú y designaciones institucionales quedan para una implementación posterior.

## Contrato implementado

POST/PATCH `/api/v1/fichas-pedido` admite `contenidoPedido` como JSON en multipart, con registroDocumento, destinatario, cargoDestinatario, remitente, cargoRemitente, asunto, lugar, cuerpo, equipos y lema. En modo elaboración se genera el archivo principal PDF al guardar; el adjunto externo sigue disponible para pedidos sin contenido interno. Número y expediente se toman del pedido y la fecha civil se combina con el lugar.

La migración 000800 agrega `contenido_pedido NVARCHAR(MAX) NULL`; SQL Server 2012 conserva el JSON como texto, validado en la aplicación. El agregado y su contenido se guardan en la misma transacción con rowversion. Los pedidos anteriores conservan NULL y su archivo original. Al editar un pedido elaborado se exige su contenido y se genera un nuevo archivo, conservando los anteriores.

GET de detalle retorna `contenidoPedido`. GET `/api/v1/fichas-pedido/:id/archivo` abre el PDF con el permiso existente de consulta. No cambia el circuito de firmas.

Despliegue: instalar Chromium para Playwright (`npx playwright install chromium`) con la identidad de servicio o configurar su ruta de navegadores. Playwright es dependencia de ejecución del backend para esta generación.
