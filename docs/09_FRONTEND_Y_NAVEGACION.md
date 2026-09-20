# Frontend y Navegación

## Stack

- React
- TypeScript
- Vite
- React Router
- TanStack Query
- TanStack Table
- React Hook Form
- Zod
- MUI Core
- date-fns / timezone equivalente

Sin Redux preventivo.

## Estructura

```text
src/
├── app/
│   ├── router/
│   ├── providers/
│   └── layout/
├── features/
│   ├── auth/
│   ├── organizacion/
│   ├── inventario/
│   ├── soporte/
│   ├── atencion-tecnica/
│   ├── stock/
│   ├── actas-entrega/
│   ├── documentos/
│   ├── software/
│   ├── red/
│   ├── reportes/
│   └── administracion/
└── shared/
```

## Navegación principal

### Panel General
Dashboard.

### Soporte Técnico
- Incidencias
- Mantenimientos
- Evaluaciones técnicas para baja

### Inventario
- Bienes tecnológicos
- Componentes y accesorios
- Actas de entrega
- Movimientos
- Software y licencias
- Red/IP

### Documentos y Firma
- Bandeja
- Documentos

### Reportes
Consultas y reportes.

### Datos Maestros

- Organización
  - Unidades organizacionales
  - Ubicaciones físicas
  - Asignaciones de personas
  - Funciones institucionales

### Administración

- Usuarios
- Roles y permisos
- Configuración técnica
- Auditoría

## Rutas

Ejemplos:

- `/panel`
- `/soporte/incidencias`
- `/soporte/incidencias/:incidenciaId`
- `/inventario/bienes`
- `/inventario/bienes/:bienId`
- `/inventario/actas`
- `/documentos`
- `/documentos/:documentoId/versiones/:versionId`
- `/administracion/cuentas`

Deep links deben funcionar desde IIS mediante fallback SPA.

## Estado

- TanStack Query: server state.
- React Hook Form: form state.
- URL: página, sort y filtros relevantes.
- local state: tabs, dialogs y UI efímera.

## Formularios

- validación de forma con Zod;
- backend vuelve a validar dominio;
- operaciones críticas tienen Guardar/Confirmar explícitos;
- no autosave silencioso en Mantenimiento, Evaluación o Acta;
- conflicto ROWVERSION nunca sobrescribe cambios ajenos.

## Tablas

Paginación, filtros y sort del lado servidor. No cargar todo el inventario para filtrar en React.

## UX crítica

Las confirmaciones describen el efecto real. No usar solo “¿Está seguro?”.

No optimistic UI para firma, mantenimiento, evaluación, formalización, stock, licencias o red.

## Bien como centro de consulta

Tabs sugeridos:

- Resumen
- Características
- Identificadores
- Asignación
- Movimientos
- Atenciones
- Software
- Red

## Firma

Bandeja es proyección. Antes de firmar mostrar Documento, Paso, calidad del firmante y preview PDF.

En dev/test mostrar claramente `MODO DE FIRMA SIMULADA — SIN VALIDEZ LEGAL`.

## Fecha/hora

- UI institucional: `America/Lima`.
- `DATE` no se convierte a UTC.
- timestamp sí se presenta en zona institucional.
- locale `es-PE`.

## Permisos

React puede ocultar menús/acciones según permisos, pero NestJS siempre revalida. Acceso directo sin permiso muestra 403 claro.
