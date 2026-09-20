# Reglas de Integridad y Concurrencia

## Filosofía

SQL Server impide estados estructuralmente imposibles. NestJS implementa reglas intertabla, autoridad, transiciones y efectos. React nunca es la última barrera de integridad.

## Matriz principal

| Regla | SQL Server | NestJS |
|---|:---:|:---:|
| PK/FK | ✓ | |
| código único | ✓ | ✓ mensaje amigable |
| dominios cerrados | ✓ CHECK | ✓ |
| cantidad > 0 | ✓ | ✓ |
| XOR local por columnas | ✓ | ✓ |
| máximo uno activo con índice filtrado | ✓ | ✓ |
| Persona pertenece a Unidad en fecha | | ✓ |
| Característica aplicable a Tipo | | ✓ |
| transición de estados | | ✓ |
| criticidad heredada | | ✓ |
| stock disponible | | ✓ transaccional |
| cupos de licencia | | ✓ transaccional |
| IP disponible | ✓ parcial | ✓ transaccional |
| subtipos totales/exclusivos | | ✓ |
| flujo secuencial de firma | | ✓ |
| autoridad institucional | | ✓ |
| congelar VersionDocumento | | ✓ |
| formalización de Acta | ✓ restricciones | ✓ transaccional |
| idempotencia | ✓ parcial | ✓ |
| auditoría semántica | | ✓ |
| bloqueo concurrencia | | ✓ + SQL |

## Índices filtrados críticos

- una Asignación Organizacional activa por Persona;
- una Asignación Rol activa por Cuenta+Rol;
- un Identificador vigente por Bien+Tipo;
- una AsignaciónBien activa por Bien;
- una Atención EN_ELABORACION por Incidencia;
- una Version vigente por Documento;
- una Designación vigente por Paso;
- una AsignacionLicencia activa por Licencia+Bien;
- una InstalacionSoftware activa por Bien+Versión;
- una ocupación activa por DirecciónIP;
- una ReservaComponenteActa activa por detalle;
- una reserva activa por UnidadComponente;
- una OperacionFirmaExterna ACTIVA por Paso;
- configuraciones DHCP activas idénticas no duplicadas.

## Temporalidad

Intervalos `DATETIME2`: `[vigente_desde, vigente_hasta)`.

CHECK usual:

`vigente_hasta IS NULL OR vigente_hasta > vigente_desde`

## Concurrencia

### Stock
Dentro de la misma transacción: bloquear/revalidar, calcular stock usable, restar reservas activas, insertar reserva/consumo y COMMIT.

### Licencias
No usar `COUNT` + INSERT fuera de transacción. El último cupo se serializa sobre la Licencia.

### IP
Revalidar dentro de transacción; índice UNIQUE de DirecciónIP activa es última barrera.

### Firma
Revalidar/bloquear Paso antes de Firma. Última Firma y efectos finales se confirman en la misma transacción.

### Secuencias
`CambioEstado*` asigna `secuencia+1` dentro de transacción sobre agregado padre.

## Idempotencia

No existe sistema HTTP genérico `Idempotency-Key` en v1.

Cada operación se protege con estado del agregado, UNIQUE, referencias de efectos, transacción y rowversion cuando aplica. Firma externa sí tiene key persistida.

## Reglas especiales

- `BAJA_RECOMENDADA` bloquea nuevas asignaciones ordinarias de Acta, Licencia y Red.
- Bien debe estar `VALIDADO` antes de efectos finales.
- Confirmar Mantenimiento genera consumo y actualiza Bien en una sola transacción.
- Confirmar Evaluación actualiza estado técnico; el efecto patrimonial espera firma final.
- Formalizar Acta crea efectos exactamente una vez.
- Determinación calculada debe coincidir con Regla aplicada.
- Pools activos de una Subred no se solapan.
- `RESERVA_DHCP` exige MAC normalizada.
- Máscara se deriva del prefijo.
- Vencimiento de Licencia se deriva de fechas.
- Estados activo/liberado de asignaciones temporales derivan de `vigente_hasta`.

## Triggers

No se usan como capa principal de negocio para formalización, prioridad, stock, firma o efectos técnicos.

## Migrations

- SQL explícito versionado.
- `synchronize: false`.
- Migration aplicada no se edita.
- FKs cíclicas por `ALTER TABLE`.
- No auto-migrations en startup.
