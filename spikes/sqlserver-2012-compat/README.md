# PEN-ARQ-001 — Harness de compatibilidad con SQL Server 2012

## Propósito

Este workspace es un harness técnico desechable para evaluar combinaciones candidatas de Node.js, NestJS, TypeORM y `mssql` contra Microsoft SQL Server 2012.

No es el backend del producto y no puede contener módulos funcionales de organización, seguridad, inventario, soporte, atención técnica, stock, actas, documentos, software, red, prioridad, auditoría o reportes.

## Límites

- No crea ninguna de las 70 tablas del modelo de dominio ni las tres tablas técnicas aprobadas.
- Usa exclusivamente objetos SQL identificados como pertenecientes al spike y una base de datos desechable autorizada.
- No usa `synchronize: true` en ningún ambiente.
- Las migrations son SQL explícito y no se generan desde el ORM.
- No incorpora credenciales, certificados, backups ni resultados con secretos al repositorio.
- Una ejecución sobre SQL Server moderno sirve para desarrollar el harness, pero no acredita compatibilidad con SQL Server 2012.
- IIS, Windows Service y Windows Server 2019 quedan fuera de la Fase 0A.

## Estado actual

La estructura inicial no declara dependencias ni versiones definitivas. La instalación y el código ejecutable se agregarán únicamente después de aprobar una matriz de versiones candidatas.

## Perfiles que deberá soportar

El mismo conjunto de pruebas deberá poder ejecutarse, sin cambiar sus expectativas, con:

1. acceso mediante TypeORM sobre el driver `mssql`;
2. acceso directo mediante `mssql` parametrizado como fallback.

## Resultado

El spike producirá una decisión técnica reproducible:

- `PASS_TYPEORM`: TypeORM satisface todas las pruebas obligatorias sobre SQL Server 2012;
- `PASS_MSSQL_DIRECTO`: TypeORM no alcanza el gate, pero `mssql` directo sí lo hace detrás de los mismos contratos del harness;
- `FAIL`: ninguna combinación candidata satisface el gate;
- `PENDIENTE_SQL2012`: solo se ejecutaron pruebas sobre SQL Server moderno.

La matriz detallada y los criterios de evidencia están en `TEST_MATRIX.md`.

La ejecución inicial sobre el entorno local está registrada en `RESULTS_LOCAL.md`.

