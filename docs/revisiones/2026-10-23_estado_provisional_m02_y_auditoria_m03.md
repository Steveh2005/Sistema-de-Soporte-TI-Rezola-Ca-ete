# Estado provisional M02 y auditoría inicial M03

## M02 — Gestión de usuarios, roles y permisos

**Estado:** **DESARROLLO FUNCIONAL COMPLETADO — VALIDACIÓN INTEGRAL PENDIENTE.**

La administración de cuentas personales vinculadas a personas, contraseña temporal, cambio obligatorio, caducidad, roles vigentes, activación, desactivación, revocación de sesiones, auditoría, CSRF y `ROWVERSION` está implementada. Los roles `jefe.uei`, `ingeniero.tecnico`, `practicante`, `firmante.area.usuaria` y `jefe.control.patrimonial` existen en desarrollo, están activos y tienen cero permisos. La interfaz informa que dichos roles no conceden acceso y vuelve a advertirlo antes de asignarlos.

Las verificaciones de typecheck y build de backend y frontend, y la prueba OpenAPI aislada, fueron aprobadas. Las pruebas destructivas M02, la concurrencia SQL, último administrador y E2E autenticado no se ejecutaron: requieren `REZOLA_SOPORTE_TI_M02_TEST`, aislada y sin datos institucionales. La matriz de permisos operativos continúa pendiente de aprobación institucional; no se asignaron permisos automáticamente.

## M03

No existe en la documentación del repositorio una definición identificada como **M03**, ni un documento contractual que le asigne nombre, alcance, permisos, endpoints o migraciones. El plan maestro solo define la **Fase 3 — Inventario base**: tipos, marcas, modelos, características, bienes, identificadores, asignaciones, movimientos y validación.

La Fase 3 ya cuenta con migraciones `000180` a `000370`, módulo backend `inventario`, rutas de inventario y feature frontend `inventario`. Esto no permite afirmar que sea M03 ni determinar pendientes contra un contrato M03 inexistente.

Antes de implementar M03 debe incorporarse o señalarse el documento que establezca su nombre oficial, requisitos, reglas, permisos, transiciones y criterios de aceptación. No se autorizan migraciones M03 hasta esa revisión.
