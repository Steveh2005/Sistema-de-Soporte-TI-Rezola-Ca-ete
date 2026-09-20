# 16 — Guía de Identidad Visual y UI v1.0
## REZOLA_SOPORTE_TI

**Producto:** Sistema Web de Gestión de Soporte e Inventario Tecnológico
**Institución:** Hospital Regional de Cañete – Rezola
**Estado:** BASE VISUAL APROBADA PARA IMPLEMENTACIÓN Y AJUSTE FINO POSTERIOR
**Alcance:** login, panel, shell principal, componentes visuales reutilizables y reglas de branding.

---

## 1. Principio visual

La interfaz utilizará una combinación controlada de:

- base institucional limpia y sobria;
- glassmorphism moderado;
- neumorfismo suave;
- componentes MUI como base estructural;
- contraste y legibilidad por encima del efecto visual.

No se implementará neumorfismo puro. Los campos, tablas, alertas y estados críticos deben conservar bordes, etiquetas y contraste suficientes.

Proporción visual orientativa:

- 70 % interfaz institucional limpia;
- 20 % glassmorphism;
- 10 % neumorfismo suave.

---

## 2. Activos institucionales

### 2.1 Logo principal del sistema

Archivo preferido para composición:

`branding/enhanced/logo_hospital_rezola_circular_enhanced.png`

Uso:

- login;
- sidebar;
- pantalla de bienvenida;
- encabezados institucionales destacados.

El original aportado por el usuario se conserva en:

`branding/original/logo_hospital_rezola_circular_original.png`

### 2.2 Identidad Gobierno Regional de Lima – Hospital Rezola Cañete

Archivo preferido:

`branding/enhanced/logo_gobierno_regional_lima_hospital_rezola_enhanced.png`

Uso:

- footer institucional;
- pantalla Acerca de;
- documentos o vistas institucionales;
- login solo como identidad secundaria si el layout tiene espacio suficiente.

No colocar simultáneamente ambos logos grandes en el mismo bloque visual.

Original:

`branding/original/logo_gobierno_regional_lima_hospital_rezola_original.png`

### 2.3 Fotografía exterior

Archivo preferido:

`branding/enhanced/hospital_rezola_exterior_enhanced.png`

Uso:

- hero visual del login;
- pantalla institucional o Acerca de;
- material de bienvenida.

No usar esta fotografía como fondo permanente de módulos operativos, tablas o formularios.

Original:

`branding/original/hospital_rezola_exterior_original.png`

### 2.4 Nota de fidelidad institucional

Los archivos `original/` son la referencia visual aportada por el usuario. Los archivos `enhanced/` son reconstrucciones/mejoras de calidad para la interfaz. Si el Hospital entrega posteriormente SVG/PNG maestros oficiales, estos deben reemplazar las versiones enhanced sin modificar el layout.

---

## 3. Paleta base del sistema

| Token | Valor | Uso |
|---|---|---|
| `brand.primary` | `#075985` | navegación, acciones primarias, identidad |
| `brand.primaryDark` | `#064663` | sidebar/hover/gradientes |
| `brand.primaryLight` | `#0A6FAE` | focus, links, información |
| `brand.accentRed` | `#C8102E` | acento institucional, alertas visuales puntuales |
| `background` | `#F3F7FA` | fondo general |
| `surface` | `#FFFFFF` | superficies sólidas |
| `surfaceMuted` | `#EAF1F6` | paneles secundarios |
| `text.primary` | `#16232D` | texto principal |
| `text.secondary` | `#5D6B77` | texto secundario |
| `border` | `#D8E2EA` | divisores y contornos |
| `success` | `#2E7D32` | éxito |
| `warning` | `#A15C00` | advertencia |
| `error` | `#B42318` | error |
| `info` | `#0A6FAE` | información |

Los múltiples colores del isotipo del Gobierno Regional no se convierten en colores principales de la aplicación. Se preservan únicamente dentro del logo.

El rojo institucional se usa como acento y no como color dominante de navegación.

---

## 4. Tipografía

Prioridad:

`Inter, "Segoe UI", Roboto, Arial, sans-serif`

Mientras no exista una tipografía institucional oficialmente entregada, usar la pila anterior sin descargar fuentes externas obligatorias.

Pesos:

- display: 700;
- títulos: 600–700;
- subtítulos: 600;
- cuerpo: 400;
- labels: 500–600.

No usar fuentes condensadas del logotipo como tipografía de interfaz.

---

## 5. Forma y profundidad

Radios:

- pequeño: 8 px;
- medio: 14 px;
- grande: 22 px;
- extra grande: 28 px.

### Glassmorphism

Uso permitido:

- tarjeta del login;
- KPI;
- paneles destacados;
- diálogos seleccionados;
- header flotante cuando tenga sentido.

Base:

```css
background: rgba(255, 255, 255, 0.74);
backdrop-filter: blur(18px);
border: 1px solid rgba(255, 255, 255, 0.62);
box-shadow: 0 18px 45px rgba(7, 89, 133, 0.18);
```

Debe existir fallback sólido para navegadores/entornos donde `backdrop-filter` no esté disponible.

### Neumorfismo suave

Permitido en:

- botones;
- cards secundarias;
- controles no críticos;
- chips o toggles.

No usar neumorfismo como única señal de borde en:

- inputs;
- tablas;
- campos disabled;
- errores;
- formularios extensos.

Sombras propuestas:

```css
/* raised */
box-shadow:
  0 8px 20px rgba(22, 35, 45, 0.10),
  0 -3px 10px rgba(255, 255, 255, 0.72);

/* pressed */
box-shadow:
  inset 0 3px 8px rgba(22, 35, 45, 0.10),
  inset 0 -2px 6px rgba(255, 255, 255, 0.68);
```

---

## 6. Login definitivo

### Desktop

Layout recomendado:

- viewport completo;
- columna visual izquierda de aproximadamente 55–60 %;
- columna de autenticación de aproximadamente 40–45 %;
- imagen exterior del hospital en la zona visual;
- overlay azul institucional para garantizar contraste;
- logo circular como marca principal;
- tarjeta de login glass;
- wordmark Gobierno Regional como identidad secundaria discreta.

Contenido:

- Hospital Regional de Cañete – Rezola;
- Sistema Web de Gestión de Soporte e Inventario Tecnológico;
- Usuario;
- Contraseña;
- control mostrar/ocultar contraseña;
- Iniciar sesión;
- mensajes de error genéricos;
- indicador de carga.

No añadir:

- “Olvidé mi contraseña” mientras no exista el flujo;
- registro público;
- redes sociales;
- enlaces ficticios.

### Móvil/tablet

- ocultar o reducir el hero fotográfico;
- tarjeta centrada;
- logo circular visible;
- ancho de formulario adaptativo;
- mantener tamaño mínimo táctil;
- no sacrificar contraste por efectos glass.

---

## 7. Shell principal

Desktop:

- sidebar izquierda: 264 px aprox.;
- header superior: 72 px aprox.;
- área de contenido flexible;
- fondo general claro;
- navegación sobria.

Sidebar:

1. Panel General
2. Soporte Técnico
   - Incidencias
   - Mantenimientos
   - Evaluaciones técnicas para baja
3. Inventario
   - Bienes tecnológicos
   - Componentes y accesorios
   - Actas de entrega
   - Movimientos
   - Software y licencias
   - Red/IP
4. Documentos y Firma
5. Reportes
6. Datos Maestros
7. Administración

La navegación visible depende de permisos, pero la autorización real permanece en backend.

### Branding del shell

- logo circular pequeño en sidebar;
- nombre corto visible: `Soporte e Inventario TI`;
- nombre institucional completo en tooltip/área Acerca de;
- wordmark horizontal reservado para footer institucional o Acerca de.

---

## 8. Panel General

Debe evolucionar desde la pantalla técnica actual hacia:

- saludo e identidad de usuario;
- indicadores KPI;
- pendientes relevantes;
- actividad reciente;
- accesos rápidos según permisos.

Cards KPI pueden usar glass/neumorfismo suave.

Las tablas y listas operativas deben ser sólidas y sobrias.

---

## 9. Componentes

### Botones

Primario:

- fondo azul institucional;
- texto blanco;
- estado hover más oscuro;
- foco visible;
- sombra suave.

Secundario:

- fondo blanco o muted;
- borde institucional;
- texto azul.

Acción destructiva:

- rojo semántico;
- nunca depender solo del color; incluir label/icono/contexto.

### Inputs

- borde visible;
- label persistente;
- focus azul;
- error rojo + texto explicativo;
- altura cómoda;
- iconos solamente cuando aporten significado.

### Tablas

- fondo sólido;
- encabezado claro;
- separadores suaves;
- sticky header cuando proceda;
- estados/chips semánticos;
- paginación backend;
- sin glassmorphism detrás del contenido tabular.

### Modales

- backdrop moderado;
- superficie sólida o glass de alta opacidad;
- acción primaria claramente diferenciada;
- confirmaciones críticas explican efectos.

---

## 10. Accesibilidad

Obligatorio:

- contraste suficiente para texto y controles;
- focus visible con teclado;
- labels asociados a inputs;
- `aria-label` donde proceda;
- no usar color como único indicador;
- errores legibles;
- targets táctiles razonables;
- animaciones discretas y respetar `prefers-reduced-motion`.

No sacrificar accesibilidad para imitar neumorfismo puro.

---

## 11. Responsive

En desktop se prioriza productividad.

Breakpoints prácticos:

- móvil: < 600 px;
- tablet: 600–899 px;
- desktop: >= 900 px;
- desktop ancho: >= 1200 px.

Sidebar:

- permanente en desktop;
- drawer en tablet/móvil.

Tablas complejas:

- scroll horizontal controlado;
- no transformar automáticamente cada tabla en cards si reduce utilidad.

---

## 12. Motion

Duraciones:

- microinteracciones: 120–180 ms;
- paneles/drawers: 180–240 ms.

No usar animaciones decorativas largas.

Login puede tener entrada sutil de la tarjeta; no animaciones continuas.

---

## 13. Reglas de implementación MUI

Crear tokens del tema y evitar valores de color/sombra dispersos.

Estructura sugerida:

```text
apps/frontend/src/app/theme/
├── theme.ts
├── palette.ts
├── typography.ts
├── shadows.ts
├── components.ts
└── mui.d.ts
```

Los componentes visuales compartidos deben consumir el theme.

No introducir una segunda librería visual de componentes.

---

## 14. Fase de implementación

Primera aplicación de esta guía:

1. assets institucionales;
2. tokens MUI;
3. login definitivo;
4. shell principal;
5. sidebar/header;
6. panel base;
7. responsive;
8. pruebas de UI;
9. revisión visual.

La lógica existente de autenticación no debe reescribirse por el rediseño.

---

## 15. Criterios de aceptación visual de Fase 1D

- login usa la identidad real del hospital;
- foto exterior solo actúa como recurso visual y no reduce legibilidad;
- logos no aparecen deformados;
- glassmorphism es moderado;
- neumorfismo es sutil;
- formulario mantiene contraste;
- layout funciona en desktop y móvil;
- panel tiene shell/sidebar/header reutilizables;
- no se modifica contrato auth;
- no se guardan assets externos mediante CDN;
- todos los assets se sirven localmente;
- no se agregan fuentes o recursos de internet obligatorios;
- tests existentes continúan pasando.
