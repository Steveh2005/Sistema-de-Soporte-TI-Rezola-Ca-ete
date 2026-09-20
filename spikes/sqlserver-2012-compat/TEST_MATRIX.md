# Matriz de pruebas — PEN-ARQ-001

## Reglas de evaluación

- Cada prueba se registra como `PASS`, `FAIL`, `BLOCKED` o `NOT_RUN`.
- Un `PASS` local sobre SQL Server moderno se identifica como `PASS_LOCAL`; no reemplaza el resultado sobre SQL Server 2012.
- El cierre de `PEN-ARQ-001` exige ejecutar todas las filas marcadas como obligatorias sobre una instancia real cuya versión mayor sea `11`.
- Toda evidencia debe registrar fecha, versiones exactas, edición y nivel de parche del servidor, configuración no secreta y salida resumida.
- Las credenciales y cadenas de conexión completas nunca forman parte de la evidencia versionada.

## Matriz

| ID | Área | Prueba | Entorno local moderno | SQL Server 2012 real | Criterio PASS |
|---|---|---|:---:|:---:|---|
| ENV-001 | Servidor | Consultar `SERVERPROPERTY` | Sí | Obligatoria | La ejecución final confirma versión mayor `11` y registra edición/nivel de parche. |
| CON-001 | Conexión | Abrir y cerrar pool con `mssql` | Sí | Obligatoria | Conecta, consulta y libera el pool sin conexiones retenidas. |
| CON-002 | Conexión | Abrir y cerrar `DataSource` TypeORM | Sí | Obligatoria | Inicializa y destruye el `DataSource` con `synchronize: false`. |
| CON-003 | Conexión | Timeout y servidor no disponible | Sí | Obligatoria | Falla dentro del tiempo configurado y no expone secretos. |
| CON-004 | Protocolo | Negociación TDS por defecto y configuración candidata | Sí | Obligatoria | La conexión es estable; cualquier override de TDS queda justificado por evidencia. |
| DDL-001 | Migration | Ejecutar SQL explícito | Sí | Obligatoria | La migration se aplica sin generación automática de esquema. |
| DDL-002 | Tipo | `INT IDENTITY` | Sí | Obligatoria | Genera y recupera correctamente la identidad. |
| DDL-003 | Tipo | `DATE` | Sí | Obligatoria | Conserva el día civil sin desplazamiento de zona horaria. |
| DDL-004 | Tipo | `DATETIME2(0)` y `DATETIME2(3)` | Sí | Obligatoria | Conserva precisión y semántica UTC definida por el harness. |
| DDL-005 | Tipo | `ROWVERSION` | Sí | Obligatoria | Se recupera como bytes, se serializa en Base64 y detecta escritura obsoleta. |
| DDL-006 | Tipo | `BINARY(16)` | Sí | Obligatoria | Round-trip exacto de 16 bytes. |
| DDL-007 | Tipo | `NVARCHAR(MAX)` | Sí | Obligatoria | Round-trip Unicode y contenido grande sin truncamiento. |
| DDL-008 | Integridad | FK compuesta | Sí | Obligatoria | Acepta la combinación válida y rechaza la incoherente. |
| DDL-009 | Integridad | `CHECK` | Sí | Obligatoria | Rechaza valores fuera del dominio técnico del fixture. |
| DDL-010 | Integridad | Índice `UNIQUE` filtrado | Sí | Obligatoria | Impide dos filas activas y conserva filas históricas cerradas. |
| DDL-011 | Integridad | FK agregada con `ALTER TABLE` | Sí | Obligatoria | La FK diferida se crea y aplica correctamente. |
| ORM-001 | TypeORM | Mapeo sin diseño de esquema | Sí | Obligatoria | Lee/escribe fixtures existentes sin modificar metadatos SQL. |
| ORM-002 | TypeORM | Consulta parametrizada | Sí | Obligatoria | Parámetros Unicode y binarios llegan sin interpolación. |
| ORM-003 | TypeORM | Transacción compartida | Sí | Obligatoria | Dos repositorios técnicos participan en el mismo commit/rollback. |
| SQL-001 | `mssql` | Repositorio fallback parametrizado | Sí | Obligatoria | Satisface el mismo contrato observable que el adaptador TypeORM. |
| TX-001 | Transacción | Rollback ante fallo intermedio | Sí | Obligatoria | No queda ningún efecto parcial. |
| TX-002 | Concurrencia | Dos consumidores y un único recurso | Sí | Obligatoria | Exactamente uno confirma; el otro obtiene conflicto controlado. |
| TX-003 | Concurrencia | Secuencia por agregado | Sí | Obligatoria | Dos transacciones producen secuencias distintas y contiguas. |
| TX-004 | Concurrencia | Conflicto de `ROWVERSION` | Sí | Obligatoria | La segunda escritura con versión obsoleta no sobrescribe la primera. |
| TX-005 | Locking | `READ COMMITTED` más locking explícito | Sí | Obligatoria | El comportamiento coincide con la estrategia documentada y no genera doble consumo. |
| QRY-001 | Consulta | Paginación SQL Server 2012 | Sí | Obligatoria | Página, total y orden determinista son correctos con sintaxis compatible. |
| QRY-002 | Consulta | Sort mediante allowlist | Sí | Obligatoria | Ningún identificador SQL proviene directamente de entrada no validada. |
| MIG-001 | Migration | Registro de migration aplicada | Sí | Obligatoria | Una migration aplicada no se reaplica ni se edita. |
| MIG-002 | Migration | Fallo y recuperación | Sí | Obligatoria | Un fallo deja estado conocido y permite corregir mediante una migration nueva. |
| NEST-001 | NestJS | Inicio, health técnico y cierre | Sí | Obligatoria | Arranca, verifica BD y cierra pool/DataSource limpiamente. |

## Objetos SQL del harness

Los nombres y DDL se definirán después de aprobar las versiones candidatas. Deben cumplir simultáneamente:

- estar claramente identificados como fixtures del spike;
- vivir solo en una base desechable autorizada;
- no reutilizar nombres ni estructuras de las tablas del modelo congelado;
- poder eliminarse de manera controlada sin tocar otros objetos;
- existir únicamente para demostrar capacidades técnicas de SQL Server 2012.

## Gate de decisión

TypeORM se acepta solo si todas las pruebas obligatorias alcanzan `PASS` sobre SQL Server 2012. Si alguna incompatibilidad del ORM no puede resolverse mediante configuración explícita y estable, se ejecuta el mismo gate con `mssql` directo. Ningún resultado exclusivamente local puede cambiar `PENDIENTE_SQL2012` a cerrado.
