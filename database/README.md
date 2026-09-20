# Base de datos

Los cambios de esquema productivo se implementan exclusivamente mediante SQL explícito en
`database/migrations/*.sql`. TypeORM mantiene `synchronize: false` y no ejecuta migrations al
arrancar la aplicación.

El runner técnico llevará el ledger `dbo.schema_migration` con identidad de migration, checksum
SHA-256 y fecha UTC de aplicación. El DDL del ledger y el runner se incorporarán en una tarea
específica antes de la primera migration productiva.

No existen migrations ni tablas de dominio en este scaffold.
