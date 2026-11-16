# Pendientes institucionales para cierre

## Decisiones necesarias antes de M05/M06

1. Aprobar el DDL físico de Atención Técnica y Stock, incluidos estados, anulaciones y restricciones de subtipo.
2. Aprobar la matriz de movimientos Stock por tipo, origen/destino, evidencia de compensación y estado resultante de SALIDA/CONSUMO.
3. Aprobar permisos `stock.saldos.consultar`, `stock.movimientos.consultar`, `stock.movimientos.registrar`, `stock.consumos.registrar` y `mantenimiento.confirmar`, junto con su asignación mínima por rol.
4. Definir la autoridad vigente para confirmar Mantenimiento y, separadamente, Evaluaciones técnicas.

## Seguridad y operación

1. Aprobar la matriz efectiva de permisos de los cinco roles funcionales M02; actualmente existen con cero permisos.
2. Definir ámbitos por dependencia, participación documental y supervisión de practicantes donde el backend deba imponerlos.
3. Definir autenticación de SQL, TLS/certificados, cuenta de servicio, RPO/RTO y retención de backups.
4. Entregar especificación técnica, certificados y ambiente de prueba de Firma Perú; no se solicitan ni registran secretos en el repositorio.

## Entorno de pruebas

1. Un administrador local debe crear `REZOLA_SOPORTE_TI_INTEGRATION_TEST` mediante el script versionado, pues la cuenta de migraciones no tiene `CREATE ANY DATABASE`.
2. Debe crearse una credencial técnica limitada, no versionada, y una cuenta E2E sintética autorizada tras aprobar sus permisos.
3. Las pruebas que escriben requieren fixtures aisladas y guardas de destino cerradas; DEV no es destino de pruebas destructivas.

## Límites mantenidos deliberadamente

- No hay consumos de Stock, confirmaciones de Mantenimiento ni bajas patrimoniales automáticas.
- No hay firma digital real ni PDF provisional presentado como firmado.
- No se crea CRUD administrativo de catálogos si su permiso/contrato aún no está aprobado.
