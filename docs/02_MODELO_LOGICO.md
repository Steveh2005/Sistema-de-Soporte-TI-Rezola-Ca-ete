# Modelo Lógico v1.0

**Estado:** APROBADO Y CONGELADO

## 1. Principios

- `Persona ≠ CuentaUsuario ≠ RolSistema ≠ FuncionInstitucional ≠ ParticipacionProceso`.
- El estado actual se deriva de historial cuando existe una fuente histórica autoritativa.
- La duplicación histórica en snapshots es válida cuando conserva evidencia.
- No se crean entidades genéricas universales de catálogo/parámetro.
- Las especializaciones se modelan explícitamente.

## 2. Bloques y entidades

### Organización, persona y seguridad

1. Persona
2. CuentaUsuario
3. RolSistema
4. Permiso
5. AsignacionRolCuenta
6. RolPermiso
7. UnidadOrganizacional
8. AliasUnidadOrganizacional
9. UbicacionFisica
10. AsignacionOrganizacionalPersona
11. FuncionInstitucional
12. AsignacionFuncionInstitucional

### Inventario

13. TipoElementoTecnologico
14. Marca
15. ModeloTecnologico
16. CaracteristicaTecnica
17. TipoElementoCaracteristica
18. OpcionCaracteristica
19. UnidadMedida
20. BienTecnologico
21. ValorCaracteristicaBien
22. TipoIdentificadorBien
23. IdentificadorBien
24. AsignacionBien
25. MovimientoBien

### Soporte

26. SolicitudSoporte
27. Incidencia
28. ClasificacionIncidencia
29. DeterminacionPrioridadIncidencia
30. CambioEstadoIncidencia
31. AtencionTecnica

### Mantenimiento y evaluación

32. Mantenimiento
33. EvaluacionTecnica
34. CausaEvaluacionTecnica
35. EvaluacionTecnicaCausa
36. UsoComponenteMantenimiento

### Componentes y stock

37. ComponenteAccesorio
38. ValorCaracteristicaComponente
39. UnidadComponente
40. MovimientoComponente
41. ConfiguracionStockMinimo
42. ReservaComponenteActa

### Actas

43. ActaEntrega
44. DetalleActaEntrega
45. DetalleActaBien
46. DetalleActaComponente

### Documentos y firma

47. TipoDocumento
48. Documento
49. VersionDocumento
50. DefinicionFlujoFirma
51. DefinicionPasoFirma
52. PasoFirmaVersionDocumento
53. DesignacionFirmantePaso
54. FirmaDocumento
55. ObservacionDocumento
56. CambioEstadoVersionDocumento

### Software/licencias

57. ProductoSoftware
58. VersionSoftware
59. LicenciaSoftware
60. AsignacionLicencia
61. InstalacionSoftware

### Red/IP

62. VLAN
63. SubredIP
64. PoolDireccionIP
65. DireccionIP
66. InterfazRedBien
67. AsignacionRed

### Auditoría

68. RegistroAuditoria

### Configuración de prioridad

69. PoliticaPrioridadIncidencia
70. ReglaPoliticaPrioridad

## 3. Relaciones clave

- Persona 1 → 0..1 CuentaUsuario.
- CuentaUsuario N:M RolSistema mediante AsignacionRolCuenta temporal.
- RolSistema N:M Permiso mediante RolPermiso.
- UnidadOrganizacional y UbicacionFisica son jerarquías independientes.
- ModeloTecnologico pertenece a TipoElementoTecnologico + Marca.
- TipoElementoTecnologico N:M CaracteristicaTecnica.
- BienTecnologico → valores, identificadores, asignaciones y movimientos.
- SolicitudSoporte 1 → 1..N Incidencia.
- Incidencia → N cambios de estado y N determinaciones de prioridad.
- AtencionTecnica → exactamente un Bien.
- AtencionTecnica → Mantenimiento XOR EvaluacionTecnica.
- ActaEntrega → 1..N DetalleActaEntrega; detalle → Bien XOR Componente.
- Documento → N VersionDocumento.
- VersionDocumento → pasos, designaciones, firmas, observaciones e historial.
- ProductoSoftware → VersionSoftware → InstalacionSoftware.
- LicenciaSoftware → AsignacionLicencia → BienTecnologico.
- VLAN → SubredIP → PoolDireccionIP/DireccionIP.
- BienTecnologico → InterfazRedBien → AsignacionRed.
- PoliticaPrioridadIncidencia → 27 ReglaPoliticaPrioridad.

## 4. No son entidades

- Técnico, Firmante, ResponsableBien, Receptor.
- SituacionActualBien.
- ExistenciaComponente.
- SituacionDireccionIP.
- BandejaFirma.
- Dashboard/Reporte.
- EdicionSoftware.
- AdquisicionLicencia/RenovacionLicencia.
- Catálogo/Ítem universal.
- ParametroSistema genérico.

## 5. Decisiones de normalización

- Tipo de Documento deriva del origen de negocio.
- Firma deriva Persona/Paso desde Designación.
- Política de una Determinación deriva de Regla aplicada.
- Estado actual de Incidencia deriva de historial.
- Estado de flujo de Version deriva de historial.
- Tipo/Marca/Modelo se mantienen coherentes.
- Licencia Producto/Versión se mantienen coherentes.
- DirecciónIP Subred/Pool se mantienen coherentes.
- No se guarda un atributo variable `POR_DISPOSITIVO`; v1 asigna licencia por Bien.
- Características dinámicas solo para atributos técnicos variables.
- Fuente de autoridad de Designación es explícita.
- Snapshots históricos son duplicación intencional.
