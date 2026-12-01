# Backup y restauración SQL Server

## Backup

El comando `npm run db:backup` ejecuta un backup completo de `SQL_DATABASE` usando la conexión de `.env.local`.

Requiere definir `SQL_BACKUP_DIRECTORY`, que debe ser una ruta visible por el servicio de SQL Server, no solo por el equipo cliente. El script usa `WITH INIT, CHECKSUM` y genera un archivo con fecha UTC.

Ejemplo de configuración local, sin guardar credenciales en Git:

```env
SQL_BACKUP_DIRECTORY=D:\SQLBackups\Rezola
```

## Restauración de prueba

La restauración debe realizarse sobre una base separada de preproducción, nunca sobre producción:

1. Copiar el `.bak` a una ruta visible por SQL Server.
2. Ejecutar `RESTORE VERIFYONLY FROM DISK = 'ruta-del-backup.bak'`.
3. Restaurar con `WITH MOVE` hacia archivos `.mdf` y `.ldf` de una base de prueba.
4. Ejecutar `npm run db:migrate:status` apuntando a la base restaurada.
5. Ejecutar health checks, OpenAPI y pruebas de humo.
6. Verificar también el DocumentStorage, porque los PDFs se almacenan fuera de la base.

El backup de la base y el respaldo del DocumentStorage deben coordinarse para conservar la correspondencia entre snapshots y archivos.
