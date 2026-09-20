# Diccionario Lógico v1.0

**Estado:** congelado.

| # | Entidad | Definición |
|---:|---|---|
| 1 | `Persona` | Identidad humana; no contiene Rol, Unidad o cargo actual. |
| 2 | `CuentaUsuario` | Identidad de acceso; máximo una por Persona. |
| 3 | `RolSistema` | Agrupación de permisos funcionales. |
| 4 | `Permiso` | Capacidad técnica conocida por la aplicación. |
| 5 | `AsignacionRolCuenta` | Asignación temporal de Rol a Cuenta. |
| 6 | `RolPermiso` | Relación N:M Rol–Permiso. |
| 7 | `UnidadOrganizacional` | Nodo jerárquico de la organización. |
| 8 | `AliasUnidadOrganizacional` | Nombre alternativo de una Unidad. |
| 9 | `UbicacionFisica` | Jerarquía física de sede/edificio/piso/ambiente. |
| 10 | `AsignacionOrganizacionalPersona` | Pertenencia temporal Persona–Unidad. |
| 11 | `FuncionInstitucional` | Autoridad institucional como JEFE_UEI. |
| 12 | `AsignacionFuncionInstitucional` | Asignación temporal de Función a Persona. |
| 13 | `TipoElementoTecnologico` | Tipo de Bien o Componente. |
| 14 | `Marca` | Marca canónica. |
| 15 | `ModeloTecnologico` | Modelo perteneciente a Tipo y Marca. |
| 16 | `CaracteristicaTecnica` | Atributo técnico variable. |
| 17 | `TipoElementoCaracteristica` | Aplicabilidad de Característica a Tipo. |
| 18 | `OpcionCaracteristica` | Opción válida para Característica OPCION. |
| 19 | `UnidadMedida` | Unidad usada por Característica. |
| 20 | `BienTecnologico` | Activo tecnológico inventariado. |
| 21 | `ValorCaracteristicaBien` | Valor tipado de Característica para Bien. |
| 22 | `TipoIdentificadorBien` | Tipo de código institucional. |
| 23 | `IdentificadorBien` | Identificador histórico del Bien. |
| 24 | `AsignacionBien` | Responsabilidad formal del Bien. |
| 25 | `MovimientoBien` | Historia de custodia/ubicación. |
| 26 | `SolicitudSoporte` | Solicitud origen recibida por Soporte. |
| 27 | `Incidencia` | Problema concreto ligado a solicitud. |
| 28 | `ClasificacionIncidencia` | Clasificación controlada. |
| 29 | `DeterminacionPrioridadIncidencia` | Resultado histórico de cálculo/ajuste. |
| 30 | `CambioEstadoIncidencia` | Historial ordenado de estados. |
| 31 | `AtencionTecnica` | Supertipo de atención sobre Bien. |
| 32 | `Mantenimiento` | Atención preventiva/correctiva. |
| 33 | `EvaluacionTecnica` | Atención para evaluación y recomendación. |
| 34 | `CausaEvaluacionTecnica` | Causa controlada. |
| 35 | `EvaluacionTecnicaCausa` | Relación Evaluación–Causa. |
| 36 | `UsoComponenteMantenimiento` | Componentes previstos/consumidos. |
| 37 | `ComponenteAccesorio` | Producto/concepto de componente. |
| 38 | `ValorCaracteristicaComponente` | Valor técnico tipado del Componente. |
| 39 | `UnidadComponente` | Unidad física individual. |
| 40 | `MovimientoComponente` | Historia de stock. |
| 41 | `ConfiguracionStockMinimo` | Mínimo por Componente+Ubicación. |
| 42 | `ReservaComponenteActa` | Compromiso temporal de stock. |
| 43 | `ActaEntrega` | Acto de entrega de Bienes/Componentes. |
| 44 | `DetalleActaEntrega` | Supertipo de detalle. |
| 45 | `DetalleActaBien` | Detalle especializado de Bien. |
| 46 | `DetalleActaComponente` | Detalle especializado de Componente. |
| 47 | `TipoDocumento` | Tipo/configuración documental. |
| 48 | `Documento` | Identidad lógica vinculada a origen. |
| 49 | `VersionDocumento` | Contenido histórico exacto. |
| 50 | `DefinicionFlujoFirma` | Plantilla versionada de flujo. |
| 51 | `DefinicionPasoFirma` | Paso definido en flujo. |
| 52 | `PasoFirmaVersionDocumento` | Paso concreto instanciado. |
| 53 | `DesignacionFirmantePaso` | Persona designada y fundamento. |
| 54 | `FirmaDocumento` | Acto efectivo de firma. |
| 55 | `ObservacionDocumento` | Observación sobre Version/Paso. |
| 56 | `CambioEstadoVersionDocumento` | Historial de flujo de Version. |
| 57 | `ProductoSoftware` | Producto/familia de software. |
| 58 | `VersionSoftware` | Versión concreta del Producto. |
| 59 | `LicenciaSoftware` | Derecho institucional adquirido. |
| 60 | `AsignacionLicencia` | Consumo temporal del derecho por Bien. |
| 61 | `InstalacionSoftware` | Episodio de software instalado. |
| 62 | `VLAN` | VLAN administrada. |
| 63 | `SubredIP` | Red+prefijo asociada a VLAN. |
| 64 | `PoolDireccionIP` | Rango administrado en Subred. |
| 65 | `DireccionIP` | IP individual administrada. |
| 66 | `InterfazRedBien` | Interfaz de red del Bien. |
| 67 | `AsignacionRed` | Configuración ESTATICA/DHCP/RESERVA_DHCP. |
| 68 | `RegistroAuditoria` | Evento semántico transversal. |
| 69 | `PoliticaPrioridadIncidencia` | Versión completa de matriz de prioridad. |
| 70 | `ReglaPoliticaPrioridad` | Combinación criticidad+impacto+severidad→prioridad. |

## Conceptos que no son entidades

- Técnico, Firmante, Responsable del Bien y Receptor son participaciones de `Persona`.
- `SituacionActualBien`, `ExistenciaComponente`, `SituacionDireccionIP` son proyecciones.
- `BandejaFirma` es consulta/proyección.
- Dashboard y Reportes son modelos de lectura.
- No existe entidad universal de catálogo o parámetro.

## Regla de interpretación

“Actual” no se persiste de forma paralela cuando puede derivarse de un historial. Los identificadores internos son estables; códigos visibles no son identidad. Los subtipos heredan la identidad del supertipo.
