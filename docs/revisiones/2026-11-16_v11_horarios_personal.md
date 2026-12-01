# Revisión v1.1 — Horarios del personal

**Estado:** aprobada por el usuario el 2026-11-16.

## Alcance

- Rol mensual por año y mes, desde noviembre de 2026 en adelante.
- Personas agregadas manualmente al rol con régimen `NOMBRADO`, `CAS` o `LOCADOR`.
- Asociación opcional a Unidad Organizacional para filtrar Servicio/Área.
- Turnos por fecha: `HN`, `M`, `T`, `MT`, `N` y `VAC`.
- Hora de inicio y fin editable por turno y mes. Ejemplo: HN de `08:00–17:00` a `08:00–15:00`.
- Auditoría técnica de la cuenta que actualizó el turno.

## Reglas

- CAS y NOMBRADO muestran HN; LOCADOR puede usar M, T, MT, N y VAC.
- La API rechaza un código incompatible con el régimen.
- Las horas son obligatorias salvo vacaciones y se guardan como hora civil local del hospital.
- No se reutiliza `localStorage` como fuente de verdad cuando la API esté disponible.

## Persistencia

La fuente canónica es `database/migrations/000870_create_cfg_horarios_personal_v11.sql`. La migration es aditiva y no edita historia aplicada.
