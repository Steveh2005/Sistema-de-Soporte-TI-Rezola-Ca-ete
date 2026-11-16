# Guía de despliegue hospitalario — precondiciones

Este documento es una guía de preparación; no autoriza un despliegue de producción.

## Requisitos previos obligatorios

- SQL Server 2012 Standard compatible, con una base nueva respaldada antes de cualquier migración.
- Cuenta de servicio con mínimo privilegio; decidir y documentar Windows Auth o SQL Auth.
- Certificado HTTPS, TLS validado contra SQL Server 2012 y configuración de IIS/reverse proxy.
- Ruta privada de almacenamiento documental con ACL de la cuenta de servicio.
- Política institucional de backups, restauración, RPO/RTO y monitoreo.
- Roles/permisos aprobados y asignados expresamente; los roles funcionales con cero permisos no habilitan operación.
- Especificación y ambiente no productivo de Firma Perú. El proveedor simulado nunca opera en producción.

## Secuencia segura

1. Crear una base vacía de preproducción y restaurar una copia de prueba, nunca sobre producción.
2. Ejecutar migraciones versionadas con una cuenta limitada y verificar `dbo.schema_migration`.
3. Cargar solo la configuración institucional aprobada: organizaciones, roles, permisos y cuentas iniciales.
4. Configurar variables fuera de Git, incluyendo conexión, secretos de sesión, CSRF, almacenamiento y certificados.
5. Ejecutar health checks, OpenAPI, pruebas de humo autenticadas y pruebas de restauración.
6. Validar transacciones críticas: último administrador, asignaciones de bienes, prioridad, IP activa y, cuando estén aprobados, Stock/Mantenimiento.
7. Obtener aceptación institucional y recién programar el cambio productivo con plan de reversión basado en backup.

## Prohibiciones

- No usar `synchronize: true`.
- No editar migraciones aplicadas ni ejecutar DDL manual no versionado.
- No copiar datos de desarrollo/test como datos institucionales.
- No habilitar Firma Perú real, confirmación de mantenimiento o movimientos de Stock sin sus contratos y permisos aprobados.
