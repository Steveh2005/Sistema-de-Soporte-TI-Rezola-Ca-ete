# Módulos Backend y Casos de Uso

## Estructura

```text
apps/backend/src/modules/<modulo>/
├── presentation/
├── application/
├── domain/
└── infrastructure/
```

## Módulos

### Horarios del personal (v1.1 aprobada)

Consulta y edición del rol mensual por persona, régimen, Servicio/Área y fecha. La persistencia usa `cfg.horario_mensual*`, con permisos `horarios.consultar` y `horarios.editar`.

### `organizacion`
Personas, Unidades, Alias, Ubicaciones, Asignaciones organizacionales, Funciones institucionales.

Casos típicos: CrearPersona, ActualizarPersona, AsignarPersonaAUnidad, FinalizarAsignacionOrganizacional, AsignarFuncionInstitucional.

### `seguridad`
Cuentas, Roles, Permisos, asignaciones temporales, autenticación y sesiones.

Casos: CrearCuenta, BloquearCuenta, DesbloquearCuenta, DesactivarCuenta, ReactivarCuenta, AsignarRol, FinalizarRol, CambiarPassword, ResetearPassword.

### `inventario`
Tipos, Marca, Modelo, Características, Bienes, Identificadores, Asignaciones y Movimientos.

Casos: CrearBien, ActualizarBien, ValidarBien, AsignarBien, ReasignarBien, RegistrarMovimientoBien, RegularizarBien.

### `soporte`
Solicitudes e Incidencias.

Casos: RegistrarSolicitudSoporte, CrearIncidencia, IdentificarBienIncidencia, DeterminarPrioridad, AjustarPrioridad, CambiarEstadoIncidencia, CerrarIncidencia, AnularIncidencia.

### `atencion-tecnica`
Atenciones, Mantenimientos y Evaluaciones.

Casos: CrearMantenimiento, GuardarBorradorMantenimiento, ConfirmarMantenimiento, CrearEvaluacion, ConfirmarEvaluacion.

### `stock`
Componentes, unidades, movimientos, reservas y mínimos.

Casos: RegistrarComponente, RegistrarEntrada, AjustarStock, ReservarComponenteParaActa, LiberarReserva, ConsumirComponente.

### `actas-entrega`
Acta y detalles.

Casos: CrearActa, AgregarBien, AgregarComponente, ActualizarBorradorActa, PrepararActaParaFirma, FormalizarActa.

### `documentos`
Documento, Version, flujo, pasos, designaciones, firmas y observaciones.

Casos: CrearDocumentoParaProceso, CrearNuevaVersion, IniciarRevision, EntrarEnFirma, DesignarFirmante, SustituirDesignacion, FirmarPaso, ObservarVersion, AnularDocumento.

### `software`
Productos, Versiones, Licencias, Asignaciones e Instalaciones.

Casos: RegistrarProductoSoftware, RegistrarLicencia, AsignarLicencia, LiberarLicencia, RegistrarInstalacion, RegistrarDesinstalacion.

### `red`
VLAN, Subredes, Pools, Direcciones, Interfaces y asignaciones.

Casos: CrearVlan, CrearSubred, CrearPool, RegistrarDireccionIp, RegistrarInterfaz, AsignarIpEstatica, CrearReservaDhcp, ConfigurarDhcp, FinalizarAsignacionRed.

### `prioridad`
Política y Reglas de prioridad.

Casos: CrearPoliticaBorrador, AgregarRegla, ActivarPolitica, CerrarVigenciaPolitica.

### `auditoria`
Registro append-only de eventos semánticos.

### `reportes`
Query Services de lectura: dashboard, inventario, incidencias, stock, licencias, software, red y documentos.

## Reglas de dependencia

- Un módulo no importa internals arbitrarios de otro.
- Casos intermodulares usan contratos explícitos/orquestadores.
- Controllers no conocen SQL.
- Dominio no depende de TypeORM.
- Reportes pueden usar SQL optimizado sin hidratar agregados completos.

## Repositorios

No existe GenericRepository universal.

Ejemplos: `BienRepository`, `MovimientoBienRepository`, `DocumentoRepository`, `LicenciaRepository`.

Implementaciones iniciales pueden ser `TypeOrmBienRepository`, etc. Si TypeORM falla en SQL Server 2012, la infraestructura puede cambiar a `mssql` directo sin cambiar casos de uso.

## Naming

Conceptos del dominio en español; sufijos técnicos convencionales pueden estar en inglés:

- `CrearBienUseCase`
- `ConfirmarMantenimientoUseCase`
- `AsignarLicenciaUseCase`
- `BienTecnologicoOrmEntity`
