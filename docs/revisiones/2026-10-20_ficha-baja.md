# Revisión del formato de ficha técnica para baja

## Ajuste posterior de la vista de prueba

Por indicación del usuario, el formulario ahora inicia vacío: los datos del bien,
responsable, unidad, dependencia, ambiente y fechas son editables manualmente en
la vista de prueba. Condición, estado, recomendación y causales tampoco se
preseleccionan. La vista documental muestra los valores ingresados.
Se incorporan número de documento de origen y número de expediente, opcionales,
como referencias del pedido y distintos del número de la ficha.
La pantalla se identifica como elaboración del ingeniero/especialista.
Este ajuste reemplaza los valores precargados descritos en la revisión inicial
que sigue abajo; no cambia el modelo de persistencia ni crea columnas.

## Evidencia y estado

Se contrastaron las dos capturas del formato institucional, el PDF base ya analizado
y los documentos aprobados 01, 04, 05, 07, 08, 09, 10, 11 y 14.
Al revisar el repositorio, Evaluaciones figura como opción futura del menú.
No existe aún implementación del módulo de atención técnica ni migrations de sus tablas.
No debe confundirse la maqueta previa del chat con una funcionalidad terminada.

## Aclaración del usuario

El 20/10/2026 el usuario confirmó que la segunda firma corresponde al **Jefe de la UEI**.
La captura dice “Jefe de dependencia de área usuaria”; esa leyenda no debe copiarse.
Participantes propuestos: Especialista, Jefe UEI y Jefe de Control Patrimonial.
La configuración operativa deberá resolver personas y autoridad vigente, sin nombres fijos.
Esta aclaración no modifica tablas ni decisiones congeladas.

## Cobertura de la vista de prueba

- Contexto de responsable, dependencia y ambiente, consultado desde inventario.
- Tipo del bien y detalle técnico: inventario, patrimonio, descripción, marca,
  modelo, serie, dimensiones, color y fecha de adquisición.
- Condición y estado técnico separados, con los valores aprobados.
- Fundamentación, recomendación única, causales múltiples y descripción de Otros.
- Observaciones, vista documental y copia de borrador únicamente en memoria.
- Incidencia obligatoria; un bien por evaluación.
- Fecha 29/04/2026 identificada expresamente como la del formato de referencia.
- Datos personales y serie sustituidos por datos de demostración.

El ejemplo recibido fundamenta obsolescencia, pero marca siniestro y chatarra.
La vista conserva esas selecciones y advierte la discrepancia; no diagnostica ni
altera automáticamente las causales.

Ruta solo de desarrollo: `/vista-previa/ficha-baja`.
No tiene APIs, permisos nuevos, persistencia, confirmación, PDFs oficiales ni firmas.
No aparece en el router de producción. No es una barrera de seguridad para datos
reales: la pantalla no accede a ellos.

## Trabajo pendiente para integración real

Implementar la Fase 5 y la infraestructura documental de Fase 8 siguiendo el plan.
Antes del DDL, completar la especificación física detallada de atención técnica
(el documento 04 solo resume columnas, longitudes, contexto y resultado técnico)
y los contratos de alta/edición/confirmación. No inventar esos contratos como parte
del prototipo ni editar migrations ya aplicadas.

Configurar los catálogos: las categorías generales del impreso no deben confundirse
automáticamente con tipos de elemento tecnológicos existentes. El año/código de
inventario y las dimensiones deben resolverse desde identificadores/características,
sin introducir columnas duplicadas en el bien.

La confirmación actualiza condición/estado técnico. La última firma puede aplicar
BAJA_RECOMENDADA o, cuando corresponda, ACTIVO. No equivale a baja patrimonial oficial.
Son necesarias validaciones de servidor, transacciones, concurrencia e idempotencia
y pruebas sobre SQL Server real antes de habilitar operaciones.

Firma Perú continúa pendiente de especificación externa. El prototipo no firma.
