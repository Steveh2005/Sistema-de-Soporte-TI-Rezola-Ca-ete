# M05/M06 — matriz única de aprobaciones pendientes

Estado: **pendiente de autorización institucional**. Esta matriz consolida únicamente decisiones no aprobadas; no autoriza SQL, endpoints, permisos ni asignaciones.

| Decisión | Regla propuesta | Alternativas | Consecuencia técnica | Riesgo si no se decide | Autorización formal | Desbloquea |
|---|---|---|---|---|---|---|
| DDL M05 | Aprobar columnas, nulabilidad y FKs de Atención, Mantenimiento, Evaluación, Causas y Usos | Aprobar anexo actual o publicar DDL institucional alternativo | Migraciones SQL 2012, repositorios y DTOs | Modelo ambiguo/integridad incompleta | Sí | Borradores M05 y consultas |
| Subtipo M05 | Garantizar exactamente un subtipo Mantenimiento/Evaluación por Atención | Procedimiento transaccional o constraint auxiliar aprobado | Regla de dominio y concurrencia | Atención inconsistente con ambos/ningún subtipo | Sí | Persistencia segura M05 |
| Contexto M05 | Definir exigencia de justificación cuando Bien, Incidencia y asignación no coinciden | Justificación obligatoria, opcional o prohibir el caso | Validaciones y campos finales | Contexto técnico sin trazabilidad | Sí | Creación/edición de borradores |
| Anulación M05 | Definir estados, motivo y efectos de anulación | No soportar anulación v1 o aprobar flujo append-only | Estados, auditoría y comandos | Reversión no controlada | Sí | Ciclo completo M05 |
| Confirmación M05 | Materializar permisos y autoridad para confirmar mantenimiento/evaluación | Permisos separados o regla institucional alternativa | Guards, CSRF y transacción | Efectos técnicos sin autoridad | Sí | Confirmación técnica |
| Stock por ubicación | Derivar saldo por Componente+Ubicación | Saldo global o granularidad institucional distinta | FKs, índices y selector origen | Descuento no determinista | Sí | Saldos y consumos M06 |
| Matriz de movimientos | Aprobar origen/destino y semántica por tipo | Aprobar matriz propuesta o matriz institucional | Checks/caso de uso y formularios | Movimientos con sentido ambiguo | Sí | Entradas, salidas, traslados y ajustes |
| Anulación Stock | Movimientos compensatorios append-only con evidencia | Prohibir anulación o definir otro comando histórico | Relaciones y auditoría | Restauración indebida de existencias | Sí | Anulación segura M06 |
| Permisos Stock | Crear permisos separados de saldo, movimiento y consumo | Códigos propuestos o códigos institucionales | Seeds, guards y roles | Violación de mínimos privilegios | Sí | UI/API de Stock |
| Consumo M05–M06 | Consumo único enlazado a Uso y confirmado transaccionalmente | Flujo institucional alternativo | UNIQUE, locks y rollback | Doble descuento o mantenimiento sin stock | Sí | Confirmación atómica |
| Estados de Unidad | Confirmar `NORMAL`, `REGULAR`, `DE_BAJA` y su efecto en saldo usable | Aclaración institucional por tipo de salida/consumo | CHECK y cálculo derivado | Saldo disponible incorrecto | Sí | Unidades y saldos M06 |

Siguiente acción: aprobar formalmente estas decisiones o emitir DDL/flujo alternativo; recién entonces se preparan migrations aditivas y permisos explícitos.
