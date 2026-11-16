# M06 — Stock: contrato físico para aprobación

Fecha: 2026-10-24. Estado: **pendiente de aprobación institucional**. Este anexo recoge únicamente las decisiones restantes para materializar M06 y desbloquear el consumo atómico de M05; no autoriza migraciones, permisos, roles ni cambios SQL.

## Base aprobada y estado actual

| Elemento | Estado |
|---|---|
| `stock.componente_accesorio` | Aprobado y materializado por migración `000500` |
| `stock.valor_caracteristica_componente` | Aprobado, no materializado |
| `stock.unidad_componente` | Aprobado, no materializado |
| `stock.movimiento_componente` | Aprobado, no materializado |
| `stock.configuracion_stock_minimo` | Aprobado, no materializado |
| `stock.reserva_componente_acta` | Aprobado para Actas; no se usa para Mantenimiento |
| Stock actual/libre | Aprobado como valor derivado de Movimientos y Reservas; no se persiste una columna saldo |
| Consumo de Mantenimiento | Aprobado como efecto transaccional con actualización técnica de Bien |

El modelo aprobado exige cantidades positivas, tipos de movimiento cerrados (`ENTRADA`, `ENTREGA`, `SALIDA`, `CONSUMO`, `DEVOLUCION`, `TRASLADO`, `AJUSTE`, `CAMBIO_ESTADO`), movimiento append-only `EFECTIVO/ANULADO`, y que el sentido se derive de tipo y origen/destino. Stock libre = usable menos reservas activas. No se adopta FIFO ni reservas de mantenimiento.

## Contrato físico que se materializará tras aprobación

### Unidad y Movimiento

`stock.unidad_componente` tendrá identidad, Componente, código visible y serie opcionales, observaciones y `ROWVERSION`; la clave candidata Unidad+Componente y la no-unicidad global de serie ya están aprobadas.

`stock.movimiento_componente` tendrá identidad, Componente, Unidad opcional, tipo, cantidad positiva, contexto origen/destino, fecha efectiva/registro UTC, procedencia de entrada, vínculo de recuperación/Mantenimiento, estado `EFECTIVO/ANULADO` y trazabilidad de anulación. Es historia append-only: no habrá actualización funcional del movimiento efectivo. Para un consumo de Mantenimiento se insertará exactamente un movimiento `CONSUMO` vinculado al uso correspondiente.

`stock.configuracion_stock_minimo` tendrá Componente, Ubicación, mínimo no negativo, `ROWVERSION` y UNIQUE Componente+Ubicación. Es configuración, no fuente de saldo.

### Saldo, insuficiencia y concurrencia

No habrá tabla ni columna `saldo`. El backend calcula bajo transacción: movimientos efectivos aplicables, unidades/estado usable y reservas activas aprobadas. Antes de insertar un `CONSUMO`, bloquea las filas origen y revalida disponibilidad; si no alcanza, responde `422 STOCK_INSUFICIENTE` y revierte todo. El orden de locks y el cálculo se implementan en repositorio/caso de uso, no en trigger.

La unicidad de `tec.uso_componente_mantenimiento.movimiento_componente_id` es la barrera contra doble descuento: confirmación repetida encuentra el efecto previo y responde 409. El caso de uso inserta Uso, Movimiento, actualización técnica del Bien y confirmación de Mantenimiento en una única transacción.

## Decisiones institucionales restantes

| Decisión | Alternativa recomendada | Justificación | Impacto SQL | Impacto backend/frontend | Aprobación |
|---|---|---|---|---|---|
| Granularidad de stock por ubicación | Derivar saldo por Componente+Ubicación y usar Ubicación origen obligatoria para `CONSUMO` por cantidad | El modelo menciona origen/destino y mínimo por Ubicación; evita descontar de un saldo global ambiguo | columnas/FKs e índices de Movimiento | selector de Ubicación y saldo | Sí |
| Estados exactos de UnidadComponente | Usar solo los estados ya definidos `NORMAL`, `REGULAR`, `DE_BAJA` para stock usable | El modelo define usable = NORMAL + REGULAR | CHECK | validación de selector | Sí, para confirmar DDL |
| Semántica origen/destino de cada tipo | Tabla de matriz en código, con `CONSUMO` desde Ubicación a consumo técnico sin destino almacenable | Evita inferir dirección por signo; las cantidades siguen positivas | CHECKs limitados | caso de uso y formularios | Sí |
| Procedencia y anulación de Movimiento | Mantener enlace único Uso→Movimiento y anulación append-only; definir datos de anulación | Trazabilidad e idempotencia sin borrar historia | FK/UNIQUE/columnas de anulación | comandos explícitos | Sí |
| Permiso de consultar saldo | Crear permiso específico separado de catálogo | Consultar catálogo no equivale a conocer saldo operativo | seed de permisos posterior | guards/menú | Sí |
| Permiso de registrar movimientos | Crear permiso distinto de catálogo y de confirmación | Separa almacén, operación técnica y confirmación | seed de permisos posterior | guards/flujo | Sí |
| Confirmación de Mantenimiento | Materializar `mantenimiento.confirmar` y asignar roles expresamente | Es el único comando que consume y modifica Bien | seed posterior | CSRF, confirmación y auditoría | Sí |
| Reservas de mantenimiento | No implementar | No están aprobadas; solo existe Reserva para Actas | ninguno | ninguno | No se requiere si se mantiene exclusión |
| FIFO/valuación | No implementar | No está en el modelo | ninguno | ninguno | No se requiere si se mantiene exclusión |

## Permisos actuales y requeridos

Existentes: `stock.componentes.consultar`, `stock.componentes.crear`, `stock.componentes.actualizar`. No autorizan saldo, movimiento ni consumo. `soporte.incidencias.atender` está reservado para M05 y no materializado. `mantenimiento.confirmar` está documentado pero pendiente de materialización y asignación. Los códigos exactos de permiso de saldo/movimiento deben aprobarse antes del seed; este anexo no los crea.

## Secuencia ejecutable tras aprobación

1. Crear migraciones SQL Server 2012 aditivas de Unidad, Movimiento, Mínimos y FKs/índices aprobados.
2. Materializar permisos expresamente aprobados, sin asignarlos a roles no autorizados.
3. Implementar repositorios y casos de uso NestJS: consulta derivada, movimiento y concurrencia.
4. Implementar pantallas React de consulta/registro con selectores y sin edición directa de saldo.
5. Implementar M05 en borrador y enlazar `UsoComponenteMantenimiento`.
6. Implementar confirmación atómica M05–M06 y auditoría.
7. Ejecutar pruebas de concurrencia, saldo insuficiente, idempotencia, CSRF, permisos y rollback exclusivamente contra SQL Server aislado; después E2E con credenciales sintéticas autorizadas.

## Riesgos que la aprobación debe aceptar o resolver

Sin la granularidad por Ubicación y la matriz tipo-origen-destino, no se puede calcular ni descontar saldo de forma determinista. Sin permisos separados, se rompe mínimos privilegios. Sin una base aislada no se puede certificar transacciones ni concurrencia. Ninguno de estos puntos se resuelve con React o con un trigger.

## Matriz de movimientos para aprobación

Los tipos, cantidades positivas, saldo derivado y carácter append-only son **APROBADOS**. La semántica por tipo siguiente es **PROPUESTA** y no autoriza una migración.

| Tipo | Origen y destino | Unidad individual | Precondición/estado | Saldo | Anulación y auditoría |
|---|---|---|---|---|---|
| `ENTRADA` | externo a Ubicación interna | permitida | alta física; destino `NORMAL` o `REGULAR` | aumenta | procedencia obligatoria; compensar solo si el objeto puede localizarse |
| `ENTREGA` | Ubicación interna a responsable/Ubicación autorizada | permitida | saldo libre suficiente | disminuye | referencia formal; retorno mediante nueva DEVOLUCIÓN |
| `SALIDA` | Ubicación interna a destino externo | permitida | saldo libre suficiente | disminuye | motivo obligatorio; no asume `DE_BAJA` ni recuperación física |
| `CONSUMO` | Ubicación interna a Mantenimiento | condicionado a modalidad | saldo libre y Uso M05 único | disminuye | vínculo Uso/Mantenimiento; no asume `DE_BAJA` ni anulación automática |
| `DEVOLUCION` | responsable/externo a Ubicación interna | permitida | recepción verificable | aumenta | referencia de origen propuesta |
| `TRASLADO` | Ubicación interna a otra interna, distintas | permitida | saldo libre suficiente | conserva total | traslado inverso nuevo; auditar ambos contextos |
| `AJUSTE` | una Ubicación, aumento o disminución | inventario físico | evidencia y motivo obligatorios | ajusta | nunca edita; compensa con otro AJUSTE |
| `CAMBIO_ESTADO` | sin origen/destino ni cantidad | obligatorio | Unidad existente y estado distinto | no cambia | motivo obligatorio; reversión como nuevo cambio |

Estados de Unidad `NORMAL`, `REGULAR`, `DE_BAJA` son **APROBADOS**; qué estado deja SALIDA o CONSUMO es **PENDIENTE INSTITUCIONAL**.

## Permisos propuestos, sin materializar

| Código | Operación protegida | Restricción y rol candidato | Estado |
|---|---|---|---|
| `stock.saldos.consultar` | `GET /stock/saldos` | lectura operativa; rol por decidir | Propuesto |
| `stock.movimientos.consultar` | historial de Stock | no permite registro | Propuesto |
| `stock.movimientos.registrar` | entradas, salidas, traslado, ajuste y cambio de estado | separar de catálogo | Propuesto |
| `stock.consumos.registrar` | consumo desde Mantenimiento | solo dentro de confirmación transaccional | Propuesto |
| `mantenimiento.confirmar` | `POST /mantenimientos/:id/confirmacion` | CSRF, autoridad y transacción; sin rol automático | Pendiente de materialización |

Los permisos actuales de catálogo no cubren estas operaciones. Auditoría propuesta: actor, comando, ids, cantidad, origen/destino, motivo y resultado.

## Contrato físico lógico propuesto

`stock.unidad_componente`: `unidad_componente_id INT IDENTITY` PK; `componente_accesorio_id INT NOT NULL` FK; código visible y serie opcionales; `estado VARCHAR(10) NOT NULL DEFAULT 'NORMAL' CHECK ('NORMAL','REGULAR','DE_BAJA')`; observaciones; `ROWVERSION`; clave candidata `(unidad_componente_id, componente_accesorio_id)`.

`stock.movimiento_componente`: identidad PK; Componente; Unidad opcional; tipo cerrado; `cantidad DECIMAL(18,4) NOT NULL CHECK(cantidad>0)`; Ubicación origen/destino opcionales FKs; estados origen/destino; `fecha_efectiva` y `fecha_registro DATETIME2(0)` UTC; procedencia; enlace opcional a Mantenimiento; enlace opcional al movimiento compensado; `estado VARCHAR(10) DEFAULT 'EFECTIVO' CHECK ('EFECTIVO','ANULADO')`; motivo y observaciones. Índice: Componente+Ubicación origen+estado. Los CHECK validan filas; disponibilidad y continuidad se validan en caso de uso transaccional.

No existe tabla saldo: se deriva de Movimientos efectivos menos reservas Acta aprobadas. Para evitar dependencia circular, Movimiento no referencia Uso; `tec.uso_componente_mantenimiento.movimiento_componente_id` referencia Movimiento con `UNIQUE`. La transacción inserta Movimiento, enlaza Uso, actualiza Bien y confirma Mantenimiento una sola vez.

## Concurrencia, plan y pendientes finales

El caso de uso toma `UPDLOCK,HOLDLOCK` sobre Movimientos efectivos del Componente+Ubicación, Unidad si aplica y reservas Acta; rederiva saldo y solo entonces inserta. Saldo insuficiente devuelve 422 y hace rollback. Reintento encuentra el vínculo único y devuelve 409, sin doble descuento. Los movimientos y auditoría son append-only.

Falta aprobar: estado final de SALIDA/CONSUMO; si Movimiento referencia `mantenimiento_id` o `atencion_tecnica_id`; evidencia de anulación; códigos de permisos y roles. Luego: migraciones SQL 2012, backend, frontend, integración M05 y pruebas de saldo, concurrencia, idempotencia, CSRF, permisos y auditoría en base aislada. No se ejecutó SQL ni se modificó una base de datos.

## Decisiones del proyecto consolidadas el 2026-10-24

Las siguientes decisiones guían la implementación técnica, pero siguen sujetas a aprobación institucional de los permisos, roles y evidencia documental indicada:

1. **SALIDA:** reduce existencias de la Ubicación origen; conserva destino, procedencia e historial; no cambia automáticamente la condición de Unidad a `DE_BAJA`.
2. **CONSUMO:** reduce existencias, se vincula directamente con Mantenimiento y conserva el vínculo indirecto con Atención Técnica; no genera baja patrimonial ni `DE_BAJA` automáticamente.
3. **M05–M06:** Movimiento tendrá referencia opcional directa a Mantenimiento. La relación Uso→Movimiento seguirá en `tec.uso_componente_mantenimiento.movimiento_componente_id UNIQUE`; así no existe FK circular.
4. **ANULACIÓN:** no se edita ni borra el Movimiento original. Una operación compensatoria append-only conserva original, motivo, actor, fecha UTC y referencia de evidencia cuando el caso autorizado la exija. La compensación no restaura existencias sin retorno físico verificable u otra operación autorizada.
5. **PERMISOS:** se reservan los códigos `stock.saldos.consultar`, `stock.movimientos.consultar`, `stock.movimientos.registrar`, `stock.consumos.registrar` y `mantenimiento.confirmar`; no se crearán ni asignarán hasta aprobación expresa.

## Preparación técnica posterior a aprobación

Las migraciones futuras serán aditivas y SQL Server 2012: UnidadComponente, MovimientoComponente, ConfiguraciónStockMínimo y sus FKs/índices; el vínculo `mantenimiento_id` se agregará solo junto con el contrato físico M05. Los endpoints previstos son consulta de saldo/historial, registro de movimiento y comandos de consumo/confirmación; los últimos exigen CSRF, permisos aprobados y transacción. Las pantallas permitidas antes de confirmación son consulta de componentes, unidades, saldo e historial; no habrá edición directa de saldo ni botón de confirmación de Mantenimiento.

La validación obligatoria posterior cubre saldo insuficiente, movimientos simultáneos, idempotencia del consumo, compensación sin retorno físico, ROWVERSION, CSRF, permisos y auditoría append-only en una base SQL aislada. Ninguna de estas decisiones habilita migraciones ejecutadas, confirmaciones reales o asignaciones automáticas de privilegios.
