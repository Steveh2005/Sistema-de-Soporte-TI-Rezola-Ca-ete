# Red/IP — alcance de implementación v1

## Fuente de verdad aplicada

Esta implementación se basa en `docs/01_ALCANCE_Y_REGLAS_NEGOCIO.md`,
`docs/04_MODELO_FISICO_SQLSERVER.md`, `docs/05_REGLAS_INTEGRIDAD_BD.md`,
`docs/07_MODULOS_BACKEND.md`, `docs/10_SEGURIDAD_ROLES_PERMISOS.md` y
`docs/12_AUDITORIA.md`.

El archivo `UEI_PLAN_MAESTRO_DESARROLLO_CODEX(1).md` no estaba disponible al
momento de definir este alcance. Por ello este documento no afirma cumplimiento
íntegro de aquel plan.

## Operaciones aprobadas

- Crear, consultar y actualizar VLAN, Subred IP, Pool de direcciones y Dirección IP.
- Crear, consultar, actualizar y finalizar Interfaces de red de un Bien.
- Crear configuraciones `ESTATICA`, `DHCP` y `RESERVA_DHCP`, y finalizar una
  Asignación de red.
- Mantener historial temporal mediante `vigente_desde` y `vigente_hasta`.
- Registrar auditoría semántica de comandos; las consultas no modifican datos.
- Revalidar la disponibilidad de una Dirección IP en la misma transacción y
  respaldarla con unicidad filtrada para una ocupación activa.
- Mostrar coincidencias de MAC como advertencia. Una MAC no es única en v1.

## Decisiones derivadas del modelo congelado

- Una Dirección IP siempre pertenece a una Subred; un Pool es opcional y debe
  pertenecer a esa misma Subred.
- Una Interfaz pertenece a un Bien Tecnológico. No se agregan vínculos directos
  desde Red/IP a Persona o Unidad Organizacional.
- `ESTATICA` requiere Dirección IP; `RESERVA_DHCP` requiere Dirección IP y MAC;
  `DHCP` usa Pool o Subred, sin lease concreto.
- Las finalizaciones son comandos explícitos con fecha y motivo. No se emplea
  borrado ni soft-delete.

## Diferencias pendientes de ampliación contractual

- No existen registros IP independientes de Subred.
- No se permite duplicar una ocupación o reserva activa de IP con justificación.
- No se crea una entidad ni campos de justificación de duplicidad MAC.
- No se agregan asociaciones directas Red/IP–Persona o Red/IP–Unidad.
- El nombre M07 no coincide con la Fase 10 de Red/IP del plan de implementación
  congelado; se conserva el alcance funcional aprobado, sin renumerar fases.
