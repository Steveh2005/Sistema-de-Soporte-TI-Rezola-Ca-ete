# Revisión v1.1 — Inventario simple de Red/IP

**Fecha:** 2026-10-26  
**Decisión:** aprobada por solicitud explícita del usuario.

## Cambio

Se incorpora `red.registro_inventario_simple` como registro independiente de `BienTecnologico`.
Su alcance operativo se limita a los cinco datos solicitados: IP, MAC, Dependencia, Ambiente y Usuario.

## Integridad

- IP es única en este inventario simple.
- MAC se normaliza a `BINARY(6)`.
- Dependencia, Ambiente y Usuario son referencias obligatorias a `org.unidad_organizacional`, `org.ubicacion_fisica` y `org.persona`.
- No reemplaza ni altera `red.vlan`, `red.subred_ip`, `red.direccion_ip`, `red.interfaz_red_bien` ni `red.asignacion_red` v1.0.

## API

- `GET /api/v1/red/inventario-simple`
- `GET /api/v1/red/inventario-simple/catalogos`
- `POST /api/v1/red/inventario-simple`
