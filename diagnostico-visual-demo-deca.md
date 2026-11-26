# Diagnóstico visual de la demo (Demo_Deca / SGI)

Documento de referencia para dejar el sistema real (NexoDeca) idéntico en estilo. Es solo lectura y documentación: no se modificó código de la demo.

**Fuentes leídas:** `tailwind.config.js`, `index.html`, `src/index.css`, `src/components/{ui,Layout,PieMarca,LogoEmpresa,PaginaPublica}.jsx`, `src/config/empresa.js`, `src/lib/calculos.js` (TONOS, TONOS_HEX, ESTADOS), `src/App.jsx` y todas las páginas de `src/pages/`.

**Stack visual:** React 19 + Tailwind CSS **3.4** (no v4) + `qrcode.react`. No hay librería de gráficos ni de íconos: los gráficos son SVG a mano y los íconos son paths SVG propios. No hay modo oscuro. No hay animaciones salvo `transition-colors`/`transition-all`, un `animate-spin` en el login y un `rotate-180` en el chevron de OPS.

> Convención: todas las clases citadas son literales del código. Dónde dice "(tailwind)" es una clase estándar sin configuración propia.

---

## 1. Fundamentos (design tokens)

### 1.1 Paleta de marca (`tailwind.config.js` → `theme.extend.colors.brand`)

La rampa sale del logo de Nexoris (la consultora), no del de Deca. Dos anclas fijas y el resto interpolado hacia el blanco.

| Token | Hex | Origen / uso típico |
|---|---|---|
| `brand-50` | `#f4f9fe` | Interpolado. Fondo de selección suave (`bg-brand-50`), hover de filas de certificado (`hover:bg-brand-50/40`), caja del ícono de certificado. |
| `brand-100` | `#e5f1fc` | Interpolado. Fondo del `Avatar`; texto de nav inactiva en header (`text-brand-100`). |
| `brand-200` | `#c7e0f8` | Interpolado. Anillo del `Avatar` (`ring-brand-200`); subtexto del banner "Escanear QR" (`text-brand-200`). |
| `brand-300` | `#9cc8f3` | Interpolado. Subtítulo del header (`text-brand-300`), ícono salir, hover de borde en tarjetas (`hover:border-brand-300`). |
| `brand-400` | `#63a9ec` | Interpolado. Borde de selección (`border-brand-400`), hover del dropzone, subrayado del banner QR. |
| **`brand-500`** | **`#2787e5`** | **Ancla 1: azul del isotipo de Nexoris.** Barras de `Columnas` (`bg-brand-500`), foco de inputs (`ring-brand-500/30`, `border-brand-500`), foco de botón primario. |
| `brand-600` | `#1f71c0` | Interpolado. Spinner del login (`border-t-brand-600`), barra de progreso de inspección, íconos de certificado (`text-brand-600`), eyebrow de tarjetas de curso (`text-brand-600`). |
| `brand-700` | `#185d9e` | Interpolado. **Fondo de `btn-primary`**, links de acción (`text-brand-700`), IDs de equipo (`font-mono text-brand-700`), tab activa mobile (`text-brand-700`), borde y eyebrow del certificado. |
| `brand-800` | `#11487d` | Interpolado. Hover de `btn-primary`, nav activa desktop (`bg-brand-800`), **chip de filtro activo** (`bg-brand-800 text-white border-brand-800`), borde doble del certificado (`border-brand-800`), texto del `Avatar` (`text-brand-800`). |
| **`brand-900`** | **`#04223d`** | **Ancla 2: azul marino del logotipo de Nexoris.** Fondo del header (`bg-brand-900`), banner "Escanear QR" del operario, `theme-color` del meta. |
| `brand-950` | `#021524` | Interpolado. Definido pero **no se usa** en ningún componente. |

Notas:
- `EMPRESA.colorPrimario = '#0b0c66'` (azul de Deca) solo se usa como fondo/letra del logo vectorial de respaldo (`LogoEmpresa`). No entra en la UI.
- Los neutros son los `slate` de Tailwind sin tocar. Fondo de app: `bg-slate-100` (en `body` y en los contenedores raíz). Texto base: `text-slate-800`.

### 1.2 Neutros (slate) y su rol

| Clase | Rol |
|---|---|
| `bg-slate-100` | Fondo de toda la app (body, Layout, PaginaPublica, login). |
| `bg-white` | Cards, inputs, nav mobile, footer, header de PaginaPublica. |
| `bg-slate-50` | Cabecera de tablas (`thead bg-slate-50` en tablas de dashboard), hover de filas (`hover:bg-slate-50` / `hover:bg-slate-50/70`), inputs `disabled`, ítems "No aplica". |
| `border-slate-200` | Borde de cards, separadores de header de card, divisores de tabla (`divide-slate-200` entre filas del `<table>`). |
| `divide-slate-100` | Separador entre filas del `<tbody>` y entre ítems de listas. |
| `border-slate-300` | Borde de inputs, botón secundario, chips de filtro inactivos. |
| `text-slate-900` | Títulos, valores, nombres propios. |
| `text-slate-800` | Texto base del body, texto de ítems de checklist. |
| `text-slate-700` | Texto de celdas de tabla (`.td`), botón secundario. |
| `text-slate-600` | Labels (`.label`), texto secundario, botón ghost. |
| `text-slate-500` | Descripciones, encabezado de tabla (`.th`), subtítulos. |
| `text-slate-400` | Texto auxiliar/terciario, placeholders (`placeholder:text-slate-400`), fechas relativas, pies. |
| `text-slate-300` | Íconos de estado vacío (`Vacio`), chevrons. |
| `bg-slate-200` | Riel de `Barra` y del anillo de `Donut` (hex `#e2e8f0`). |

### 1.3 Colores de estado semánticos (`src/lib/calculos.js`)

`TONOS` es el único mapa de color semántico. Cada tono expone 6 clases. `TONOS_HEX` es su espejo en hex para SVG.

| Tono | `chip` | `punto` | `barra` | `borde` | `fondo` | `texto` | `TONOS_HEX` |
|---|---|---|---|---|---|---|---|
| **verde** | `bg-emerald-50 text-emerald-700 ring-emerald-600/20` | `bg-emerald-500` | `bg-emerald-500` | `border-emerald-200` | `bg-emerald-50` | `text-emerald-700` | `#10b981` |
| **ambar** | `bg-amber-50 text-amber-800 ring-amber-600/20` | `bg-amber-500` | `bg-amber-500` | `border-amber-200` | `bg-amber-50` | `text-amber-800` | `#f59e0b` |
| **rojo** | `bg-red-50 text-red-700 ring-red-600/20` | `bg-red-500` | `bg-red-500` | `border-red-200` | `bg-red-50` | `text-red-700` | `#ef4444` |
| **gris** | `bg-slate-100 text-slate-600 ring-slate-500/20` | `bg-slate-400` | `bg-slate-400` | `border-slate-200` | `bg-slate-50` | `text-slate-600` | `#94a3b8` |

Importante para el port: los hex de `TONOS_HEX` coinciden con el `-500` de Tailwind (emerald-500, amber-500, red-500, slate-400) para que un donut y un chip al lado queden del mismo color. Hay que mantener esa alineación.

Mapa de estados → tono (`ESTADOS` en `calculos.js`):

| Clave | Texto | Tono |
|---|---|---|
| `ok` | OK | verde |
| `al_dia` | Al día | verde |
| `por_vencer` | Por vencer | ámbar |
| `pendiente` | Pendiente | ámbar |
| `vencido` | Vencido | rojo |
| `vencida` | Inspección vencida | rojo |
| `no_conforme` | No conforme | rojo |
| `sin_inspeccion` | Sin inspección | rojo |
| (puesto sin cursos) `sin_asignar` | Sin cursos | gris |

Umbrales de tono por porcentaje (repetidos en Dashboard): `pct >= 80` verde, `>= 50` ámbar, resto rojo.

Colores semánticos usados **fuera de `TONOS`** (clases sueltas):
- **Botón peligro:** `bg-red-600 hover:bg-red-700 focus:ring-red-400`.
- **Selección "correcta"** en CursoNuevo y opción elegida "positiva" en OPS: `border-emerald-400 bg-emerald-50` / `border-emerald-500 bg-emerald-50`; radio `accent-emerald-600`.
- **Botonera Cumple/No cumple/No aplica** (`COLOR_ACTIVO` en InspeccionForm): `bg-emerald-600 text-white` / `bg-red-600 text-white` / `bg-slate-500 text-white`.
- **Fila de ítem de checklist:** no cumple `bg-red-50/60`, faltante `bg-amber-50`, no aplica `bg-slate-50`.
- **Tarjeta de equipo no conforme:** `border-red-300 bg-red-50/50` (listado) y `border-2 border-red-300 bg-red-50 hover:bg-red-100` (alerta del dashboard).
- **Progreso de inspección:** `bg-red-500` si hay no conformes, `bg-emerald-500` al 100 %, `bg-brand-600` en curso.
- **Link de error:** `text-red-600` (mensajes de campo obligatorio), `text-red-600 underline` para "Confirmar reinicio".

### 1.4 Tipografía

- **Familia:** `Inter` con fallback `system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif` (`font-sans`). Mono: `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`.
- **Atención:** `index.html` **no carga Inter** (no hay `<link>` a Google Fonts ni `@font-face`). En la demo, Inter solo se ve si está instalada en la máquina; si no, cae a `system-ui`. Para igualar el sistema real hay que decidir si se carga Inter explícitamente o se acepta el fallback (hoy es el fallback en la mayoría de los equipos).
- `body`: `bg-slate-100 text-slate-800 antialiased` + `font-feature-settings: 'cv02','cv03','cv04','cv11'` (alternativas de glifos de Inter: `a`, `l`, `y`... solo tienen efecto si la fuente es Inter real).
- `html { -webkit-text-size-adjust: 100% }`.
- `tabular-nums` se usa de forma sistemática en cifras (KPI, tablas, porcentajes, fechas, DNI, legajo).
- `font-mono` se usa para IDs de equipo (`E-01`…), códigos de ítem de checklist, N.º de certificado y de registro, código en `<code>`.

**Escala por tipo de texto** (de arriba hacia abajo en jerarquía):

| Tipo | Clases | Dónde |
|---|---|---|
| Título de página (`Encabezado`) | `text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight` | Todas las páginas del Layout. |
| Título de página alternativo (páginas con formulario propio sin `Encabezado`) | `text-xl font-semibold text-slate-900 tracking-tight` (OpsNueva, ConsultaCertificados); `text-lg font-semibold text-slate-900 leading-tight` (InspeccionForm cabecera equipo, TomarCurso) | |
| Descripción de página | `text-sm text-slate-500 mt-1` | Bajo el título. |
| Título de card (`.card-title`) | `text-sm font-semibold text-slate-900 tracking-tight` | Header de `Card`. |
| Subtítulo de sección fuera de card | `text-sm font-semibold text-slate-900` (+ `mb-2.5`) | Equipos (categorías), MisCursos, alerta no conformes. |
| Valor KPI | `text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums leading-none`; unidad `text-base font-medium text-slate-400 ml-0.5` | `KPI`. |
| Etiqueta KPI / `.th` | `text-[11px] font-semibold uppercase tracking-wider text-slate-500` (KPI añade `leading-tight`; `.th` añade `whitespace-nowrap`, `text-left`) | |
| Label de formulario (`.label`) | `block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5` | Todos los campos. |
| Texto de tabla (`.td`) | `text-sm text-slate-700 align-middle` | |
| Nombre propio en tabla | `font-medium text-slate-900` | |
| Texto de input | `text-sm text-slate-900` (en mobile 16 px, ver §1.7) | |
| Botón | `text-sm font-semibold` | |
| Botón-texto chico | `text-xs font-semibold text-brand-700 hover:underline` | Acciones inline ("Editar", "Guardar"). |
| Chip | `text-xs font-medium` | `Chip`. |
| Chip de filtro | `text-xs font-semibold` (píldora: `font-medium`) | |
| Texto auxiliar | `text-xs text-slate-500` (secundario) / `text-xs text-slate-400` (terciario) | Fechas relativas, metadatos. |
| Micro-texto | `text-[11px] text-slate-400` | Pies, leyendas, hints bajo input, tabs mobile (`text-[11px] font-medium`). |
| Micro-texto de impresión | `text-[10px]` / `text-[9px]` | Solo certificado y etiquetas QR. |
| Eyebrow de tarjeta | `text-[11px] font-semibold uppercase tracking-wide text-brand-600` | Categoría en tarjetas de curso. |
| Dato (dt) | `text-xs font-semibold uppercase tracking-wide text-slate-400` (dd: `text-slate-800 mt-0.5`) | `Dato` en EquipoDetalle, OPS. |
| Valor grande de resultado | `text-4xl font-semibold tabular-nums leading-none` | Puntaje en TomarCurso. |
| Título de certificado | `text-2xl sm:text-3xl font-semibold tracking-tight` (nombre), `text-lg sm:text-xl font-semibold` (curso) | |
| Eyebrow de certificado | `text-[11px] uppercase tracking-[0.25em] text-brand-700 font-semibold` | |

Pesos usados: solo `font-medium` (500), `font-semibold` (600) y `font-bold` (700, únicamente en IDs de equipo en etiquetas QR / selector). No hay `font-light` ni `font-black`.

### 1.5 Espaciado, radios y sombras

**Radios**

| Clase | Uso |
|---|---|
| `rounded-lg` | Cards (`.card`), tarjetas de selección, `Aviso`, bloques de pregunta, ítems de lista seleccionables, dropzone, tarjetas de equipo/OPS. |
| `rounded-md` | Inputs, botones, chips de filtro rectangulares, nav desktop, botonera Cumple/No cumple, avisos inline. |
| `rounded-full` | `Chip`, `Avatar`, `Barra`, puntos de estado, chips-píldora de filtro (Equipos, `rounded-full px-3 py-1.5`), spinner. |
| `rounded-t-md` | Barras de `Columnas`. |
| `rounded-xl` | **Solo** el botón "Continuar con Google" del login. |
| `rounded` | Cajas de QR (`rounded border border-slate-200 p-1.5`), inputs numéricos chicos de checklist. |

**Sombras**

| Token | Valor | Uso |
|---|---|---|
| `shadow-card` (custom) | `0 1px 2px 0 rgb(15 23 42 / 0.04), 0 1px 3px 0 rgb(15 23 42 / 0.06)` | Incluida en `.card`. Muy sutil. |
| `hover:shadow-md` | (tailwind) | Hover de tarjetas clicables (Equipos, Capacitaciones, certificados). |
| `shadow-lg` | (tailwind) | Barras de acción pegajosas (`sticky bottom-4`): botones de PersonalDetalle y CursoNuevo, barra de guardado de Inspección/OPS. |
| `shadow-sm hover:shadow-md` | (tailwind) | Botón de Google. |

**Espaciado típico**

| Contexto | Valor |
|---|---|
| Contenedor de página | `mx-auto max-w-7xl px-3 sm:px-6 py-5` (main); header igual sin `py`. Páginas públicas: `max-w-3xl px-4 sm:px-6 py-6`. |
| Ancho de páginas de formulario/detalle | `max-w-2xl mx-auto` (PersonalDetalle, OpsNueva, TomarCurso, resultado de inspección), `max-w-3xl mx-auto` (CursoNuevo, InspeccionForm), `max-w-xl mx-auto` (resultado de TomarCurso), `max-w-md` (login). |
| Padding interno de `Card` | `p-4 sm:p-5` (por defecto); con `bodyClass="p-0"` para tablas/listas; `p-3 sm:p-4` para barras de filtros. |
| `card-header` | `px-4 py-3 sm:px-5`, `border-b border-slate-200`, `flex flex-wrap items-center justify-between gap-x-3 gap-y-2`. |
| Margen bajo `Encabezado` | `mb-5`. |
| Separación entre cards apiladas | `mb-4` (formularios, listados), `space-y-4` (listas de cards), `mb-5` entre bloques de dashboard. |
| Gap en grids de KPIs | `gap-3`. |
| Gap en grids de cards grandes (dashboard) | `gap-5`. |
| Gap en grids de formulario | `gap-4` (campos), `gap-2.5`/`gap-3` (filtros y selectores). |
| Gap en tarjetas de equipo/curso | `gap-3`. |
| Gaps en botonera | `gap-2`. |
| Padding de celda | `.th`: `px-4 py-2.5`; `.td`: `px-4 py-3`. |
| Filas de lista dentro de card | `px-4 py-2.5` (listas con avatar). |
| Padding de `Vacio` | `py-10 px-4`. |
| Padding de `Aviso` | `p-3.5`. |
| Espacio para la nav mobile | operario: `pb-24 md:pb-6` en main; otros roles: `pb-8`; footer: `mb-16 md:mb-0`. |

### 1.6 Breakpoints (Tailwind por defecto: sm 640, md 768, lg 1024, xl 1280)

No hay breakpoints custom ni `2xl`. Qué cambia en cada uno:

| Breakpoint | Qué cambia |
|---|---|
| **< `sm` (móvil)** | Controles táctiles de **44 px** (`min-h-11`) en `.input`, `.btn`, `.btn-texto`, `.chip-filtro` y filas seleccionables. `font-size: 16px` forzado en input/select/textarea (evita zoom de iOS). Título de página `text-xl`, KPI `text-2xl`. Padding horizontal `px-3`. Grids de 1 columna (`grid-cols-1`); KPIs de reporte/vencimientos/capacitaciones en 2 columnas (`grid-cols-2`). Botonera de acción apilada (`flex-col`). Nombre/rol de usuario del header oculto (`hidden sm:block`). Botonera Cumple/No cumple pasa a `grid grid-cols-3` bajo el texto del ítem. Código del ítem de checklist va arriba (`sm:hidden`) en lugar de a la izquierda. Footer apilado y centrado. |
| **`sm` ≥ 640** | `min-h-0` en controles (altura natural compacta: input ≈ `py-2` + `text-sm`). `font-size: inherit` en inputs (14 px). Título `sm:text-2xl`, KPI `sm:text-3xl`. Padding `sm:px-6`, `card-header sm:px-5`, body `sm:p-5`. Grids pasan a 2 columnas (`sm:grid-cols-2`) o 4 (filtros de Personal `sm:grid-cols-4`). Se muestra nombre y rol en el header. Botonera Cumple/No cumple vuelve a `sm:flex` en fila, a la derecha. Margen del cuerpo de observación `sm:pl-[46px]`. `sm:flex-row` en barras de acción y footer. |
| **`md` ≥ 768** | **Cambia la navegación:** aparece la nav horizontal del header (`hidden md:flex`) y desaparece la nav inferior (`md:hidden`). `pb-24` del operario baja a `md:pb-6`; `mb-16` del footer a `md:mb-0`. Barras pegajosas suben/bajan: `sticky bottom-16 md:bottom-4` (para librar la nav mobile) y barra de progreso `top-[3.5rem] md:top-[6.25rem]` (altura del header sin/ con nav desktop). |
| **`lg` ≥ 1024** | Grids de KPIs a 4 columnas (`lg:grid-cols-4`); dashboard en 3 columnas (`lg:grid-cols-3`, tabla de empleados `lg:col-span-2`); ficha de equipo `lg:grid-cols-3`; tarjetas de capacitaciones/equipos `xl:grid-cols-3`. |
| **`xl` ≥ 1280** | Listados de tarjetas (Equipos, Capacitaciones, Plan Anual) a 3 columnas (`xl:grid-cols-3`). |
| **`print`** | Variante `print:flex` usada en `ReporteMensual` para el encabezado solo-impresión (`hidden print:flex`). Ver §4.5. |

### 1.7 Foco, estados interactivos y accesibilidad

- Foco de input: `focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500`.
- Foco de botón: `focus:outline-none focus:ring-2 focus:ring-offset-1` + color por variante (`focus:ring-brand-500` primary, `focus:ring-slate-400` secondary, `focus:ring-red-400` danger, `focus:ring-slate-300` ghost).
- Deshabilitado: botón `disabled:opacity-50 disabled:cursor-not-allowed`; input `disabled:bg-slate-50`; botón-texto `disabled:opacity-40 disabled:no-underline`.
- Hover en filas: `hover:bg-slate-50` o `hover:bg-slate-50/70`.
- Hover en links dentro de tabla: `hover:underline hover:text-brand-700`.
- Transiciones: `transition-colors` (botones, chips de filtro, filas), `transition-all` (tarjetas con borde+sombra), `transition-shadow`, `transition-transform` (chevron).
- Íconos decorativos: `aria-hidden="true"`. Botones segmentados usan `aria-pressed`.
- Para texto solo para lector de pantalla: `sr-only` (input file de CursoNuevo).

---

## 2. Componentes base (`src/components/ui.jsx` + `src/index.css`)

### 2.1 Clases utilitarias de `index.css` (`@layer components`)

| Clase | Definición | Notas |
|---|---|---|
| `.card` | `bg-white rounded-lg border border-slate-200 shadow-card` | Base de toda superficie. También se usa directo (`className="card p-4 …"`) en tarjetas clicables. |
| `.card-header` | `px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 sm:px-5` | En InspeccionForm se le suma `bg-slate-50`. |
| `.card-title` | `text-sm font-semibold text-slate-900 tracking-tight` | |
| `.label` | `block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5` | Con `mb-0` cuando comparte fila con otro elemento. |
| `.input` | `w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 min-h-11 sm:min-h-0 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 disabled:bg-slate-50` | Se usa para `<input>`, `<select>`, `<textarea>`. No hay estilo propio de select (flecha nativa). Variantes inline: `input tabular-nums`, `input w-24`, `input pl-9` (con ícono a la izquierda), `input bg-slate-50 text-slate-600` (campo solo lectura). |
| `.btn` | `inline-flex items-center justify-center gap-2 rounded-md px-3.5 py-2 text-sm font-semibold min-h-11 sm:min-h-0 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed` | Base. No se usa sola. |
| `.btn-primary` | `btn bg-brand-700 text-white hover:bg-brand-800 focus:ring-brand-500` | Acción principal (una por pantalla/zona). |
| `.btn-secondary` | `btn bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 focus:ring-slate-400` | Acción secundaria, paginación, "Importar CSV", "Cancelar". |
| `.btn-danger` | `btn bg-red-600 text-white hover:bg-red-700 focus:ring-red-400` | Solo para confirmar bajas y guardar inspección con no conformidades. |
| `.btn-ghost` | `btn text-slate-600 hover:bg-slate-100 focus:ring-slate-300` | "Volver" (con `-ml-2 mb-2 text-sm`), "Cancelar" suave, "← Usar otra cuenta". |
| `.btn-texto` | `inline-flex items-center min-h-11 sm:min-h-0 -my-2 sm:my-0 py-2 sm:py-0` | Enlace-acción chico: suma área táctil en móvil sin cambiar el aspecto. Se combina con `text-xs font-semibold text-brand-700 hover:underline` (primaria) o `text-xs text-slate-400 hover:text-red-600` (destructiva sutil). |
| `.chip-filtro` | `inline-flex items-center min-h-11 sm:min-h-0 transition-colors` | Solo aporta tamaño táctil. El look (rectangular o píldora, activo/inactivo) se escribe en cada uso, ver §4.1. |
| `.tabs-scroll` | `overflow-x-auto` + `scrollbar-width: none; -ms-overflow-style: none` + `::-webkit-scrollbar { display: none }` | Nav inferior mobile. |
| `.th` | `px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap` | Se le suma `text-center` / `text-right` según la columna. |
| `.td` | `px-4 py-3 text-sm text-slate-700 align-middle` | Se le suma `align-top` en filas con edición inline (Puestos, Catálogo). Fila vacía: `td text-center text-slate-400 py-8` con `colSpan`. |

**Impresión** (fuera de `@layer`):

```css
@media print {
  .no-print { display: none !important; }
  body { background: #fff !important; }
  .print-area { box-shadow: none !important; border: none !important; margin: 0 !important; max-width: none !important; }
  @page { margin: 12mm; }
}
```

### 2.2 `Card({ titulo, accion, children, className = '', bodyClass = 'p-4 sm:p-5' })`

- Renderiza `<section class="card …">`. Si hay `titulo` o `accion`, agrega `<header class="card-header"><h2 class="card-title">` + `accion` a la derecha.
- `bodyClass` controla el padding del cuerpo: usar `"p-0"` (o `""`) cuando adentro va una `TablaScroll` o lista con divisores a sangre; `"p-3 sm:p-4"` para barras de filtros.
- `accion` es cualquier nodo: un `<span class="text-xs text-slate-500">` (conteo/leyenda), un `Chip`, un botón-texto (`+ Agregar pregunta`), o un grupo de puntos de leyenda + link "Ver todos".
- `className` típico: `mb-4`, `mt-5`, `lg:col-span-2`, `flex flex-col`.

### 2.3 `Encabezado({ titulo, descripcion, acciones })`

- Contenedor `flex flex-wrap items-start justify-between gap-3 mb-5`. `<h1>` + `<p>` opcional a la izquierda; `acciones` a la derecha en `flex flex-wrap items-center gap-2`.
- `acciones` suele contener `btn-primary`/`btn-secondary`, un `select.input`, o un `ChipEstado` (con `className="text-sm px-3 py-1"` para agrandarlo).
- Páginas con formulario propio que **no** lo usan: OpsNueva, ConsultaCertificados, InspeccionForm, TomarCurso (arman el título a mano; ver §1.4).

### 2.4 `Chip({ tono = 'gris', children, punto = true, className })` y `ChipEstado({ estado, className })`

- Píldora: `inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap` + `TONOS[tono].chip`. Punto de 6 px (`h-1.5 w-1.5 rounded-full`) con `TONOS[tono].punto`, desactivable con `punto={false}` (usado en chips de puestos dentro del catálogo).
- `ChipEstado` es un atajo que recibe `{ clave, texto, tono }` (el shape de `ESTADOS`) y devuelve `null` si no hay estado.
- Usos: estado de persona/puesto/curso (Activo verde / Inactivo rojo), tipo de curso (Obligatorio ámbar / otro gris), conteos en `accion` de Card (`gris` o `rojo`), resultado de evaluación (Aprobado verde / Desaprobado rojo con `(NN%)`), vigencia de certificado, tipo de observación OPS, aviso de mes en curso (ámbar).

### 2.5 `KPI({ etiqueta, valor, unidad, detalle, tono = 'gris', icono })`

- `div.card p-4 flex flex-col justify-between min-h-[108px]`.
- Fila superior: etiqueta (`text-[11px] uppercase tracking-wider`) + `icono` opcional coloreado con `TONOS[tono].texto` (`shrink-0`).
- Valor `text-2xl sm:text-3xl … tabular-nums leading-none` + `unidad` opcional (`text-base text-slate-400`).
- `detalle` (`text-xs mt-1.5 leading-snug`) toma el color de `TONOS[tono].texto`. **El tono solo tiñe icono y detalle; el valor siempre es `text-slate-900`.**
- Grids: `grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` (Dashboard) o `grid-cols-2 lg:grid-cols-4` (Vencimientos, Reporte, OPS, Capacitaciones, Comunicaciones). Mobile: MisCursos usa un `grid-cols-3` propio para 3 contadores.
- KPI sin tono (gris por defecto) para conteos neutros ("Temas dictados").

### 2.6 `Barra({ pct, tono = 'verde' })`

- Riel `h-1.5 w-full rounded-full bg-slate-200 overflow-hidden`; relleno `h-full rounded-full` con `TONOS[tono].barra`, `width` clamp 0–100 %.
- Siempre va acompañada de texto (`{alDia}/{total}` arriba a la derecha y `NN% al día` abajo, `text-[11px] text-slate-400 mt-1`). En InspeccionForm se reimplementa a mano con el mismo riel y `transition-all`.

### 2.7 `Donut({ datos, size = 132, grosor = 18 })`

- `datos`: `[{ estado: { clave, texto, tono }, cantidad }]`.
- SVG con `-rotate-90`; riel `stroke="#e2e8f0"`, arcos con `strokeDasharray`, `strokeLinecap="round"`, separación de 3 px entre arcos cuando hay más de uno; color `TONOS_HEX[tono]`.
- Centro: total (`text-2xl font-semibold tabular-nums`) y "total" (`text-[11px] text-slate-400`).
- Leyenda a la derecha (`ul.space-y-1.5 min-w-[140px] flex-1`): punto `h-2 w-2` (clase `TONOS[tono].punto`) + texto `text-sm text-slate-600` + cantidad `font-medium text-slate-900 tabular-nums`. Solo lista categorías con valor > 0; sin datos muestra "Sin datos.".
- Contenedor `flex flex-wrap items-center gap-5`: en cards angostas la leyenda cae debajo.
- Diseño deliberado: la identidad nunca depende solo del color (punto + etiqueta + número).

### 2.8 `Columnas({ datos })`

- `datos`: `[{ mes, etiqueta, cantidad }]` (6 meses). Serie única, sin leyenda ni ejes.
- Cada columna: valor arriba (`text-xs font-medium text-slate-700 tabular-nums h-4`), barra en contenedor `h-24` (`w-full max-w-[28px] mx-auto rounded-t-md bg-brand-500`, alto mínimo 6 % si hay valor), etiqueta de mes abajo (`text-[11px] text-slate-400`). `title` con "etiqueta: N certificado(s)". `flex items-end gap-2`.
- Es el **único** gráfico que usa `brand-500` en lugar de un tono semántico.

### 2.9 `Vacio({ titulo, descripcion, accion, icono })`

- `text-center py-10 px-4`; ícono opcional `mx-auto mb-3 text-slate-300` (se usan tamaño 32); título `text-sm font-semibold text-slate-700`; descripción `text-sm text-slate-500 mt-1 max-w-sm mx-auto`; acción `mt-4`.
- Siempre dentro de un `<Card>`. Variante mínima inline: `<p class="text-sm text-slate-500 text-center py-6">` (sin componente) y fila de tabla vacía (`td text-center text-slate-400 py-8`).

### 2.10 `Aviso({ tono = 'ambar', titulo, children })`

- `rounded-lg border {borde} {fondo} p-3.5`; título `text-sm font-semibold {texto}`; cuerpo `text-sm {texto} opacity-90` (con `mt-1` si hay título).
- Tonos usados: **rojo** (errores de validación en formularios con `<ul class="list-disc pl-4 mt-1 space-y-0.5">`; equipo no conforme; ítems que no cumplen), **ámbar** (faltan ítems/datos, importación con rechazos), **verde** (importación OK, plan copiado).
- Variantes no-componente con la misma receta: mensaje inline rojo (`text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-2.5 py-2`); aviso verde de confirmación (`rounded-lg border border-emerald-200 bg-emerald-50 p-3` con ícono `IcoOk`).

### 2.11 `Avatar({ nombre, size = 'md' })`

- Iniciales (primeras 2 palabras) en círculo: `shrink-0 inline-flex items-center justify-center rounded-full bg-brand-100 text-brand-800 font-semibold ring-1 ring-brand-200`.
- Tamaños: `sm` `h-7 w-7 text-[10px]` (header, tablas, listas), `md` `h-9 w-9 text-xs` (login, resultado de DNI), `lg` `h-12 w-12 text-sm` (definido, no usado en las páginas leídas).
- Sin foto: siempre iniciales.

### 2.12 `TablaScroll({ children })`

- `div.overflow-x-auto -mx-px w-full min-w-0` → `<table class="min-w-full divide-y divide-slate-200">`. Recibe `<thead>`/`<tbody>` directamente.
- Convención de tabla: `thead` con `bg-slate-50` solo en tablas del dashboard y resúmenes (en Personal/Puestos/Catálogo el `thead` no lleva fondo); `tbody` con `divide-y divide-slate-100` (+ `bg-white` en las del dashboard); `tr` con `hover:bg-slate-50` o `/70`.
- Siempre dentro de `<Card bodyClass="p-0">` o `Card bodyClass=""`.
- Paginación (Personal y Catálogo, 25 por página): pie `flex items-center justify-between px-4 py-3 border-t border-slate-100 text-sm` con "Página X de Y · N persona(s)" (`text-slate-500`) y dos `btn-secondary` ("Anterior"/"Siguiente").

### 2.13 Inputs y selectores (patrones, no componentes)

- **Campo de formulario:** `<div><label class="label" htmlFor>…</label><input class="input" /></div>`; hint opcional `text-[11px] text-slate-400 mt-1`; error de campo `text-xs text-red-600 mt-1.5`.
- **Grillas de campos:** `grid grid-cols-1 gap-4 sm:grid-cols-2` (o `sm:grid-cols-4` con `sm:col-span-2`); campos angostos `sm:w-1/2`.
- **Select:** `<select class="input">`, sin estilo propio (apariencia nativa). Opción placeholder "Seleccioná un puesto…".
- **Input con ícono:** wrapper `relative` + `<span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">` + `input pl-9` (InspeccionSelector con `IcoBuscar`).
- **Numéricos chicos** (cantidad, plazo, kilometraje): input a medida `w-16/w-20/w-24/w-32 min-h-11 sm:min-h-0 rounded(-md) border border-slate-300 px-2 py-1 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-brand-500/30` (no usan `.input`; ojo: no cambian el borde en foco).
- **Textarea:** `<textarea class="input" rows={2|3|4}>`.
- **Checkbox/radio:** nativos con `h-4 w-4 accent-brand-700` (selección de personal) o `accent-emerald-600` (respuesta correcta); el checkbox "Firmado" usa `rounded border-slate-300 text-brand-700 focus:ring-brand-500/30`. El `<label>` completo es la fila clicable (`flex items-center min-h-11 gap-3 rounded-lg border px-3 py-2.5 cursor-pointer`), con seleccionado `border-brand-400 bg-brand-50` y no seleccionado `border-slate-200 hover:bg-slate-50`.
- **Dropzone de archivo:** `<label>` con `flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center cursor-pointer hover:border-brand-400 hover:bg-brand-50/40 transition-colors` + `<input type="file" class="sr-only">`. En Personal el import de CSV usa un `<input type="file" class="input">` simple.
- **Segmentado (tabs de modo)**: botones `chip-filtro rounded-md px-3 py-1.5 text-xs font-semibold border` (ver 4.1) — "Subir archivo | Pegar link".
- **Botonera Cumple / No cumple / No aplica:** `shrink-0 grid grid-cols-3 sm:flex rounded-md overflow-hidden border border-slate-300`; botones `min-h-11 sm:min-h-0 px-2.5 py-2 text-xs font-semibold leading-tight`, divisor `border-l border-slate-300`, activo con `COLOR_ACTIVO`, inactivo `bg-white text-slate-500 hover:bg-slate-50`.

### 2.14 Botones: cuándo usar cada uno

| Botón | Cuándo | Ejemplos |
|---|---|---|
| `btn-primary` | La acción principal de la pantalla; máximo una visible por zona. Suele llevar ícono de 16 px a la izquierda. | "Nueva persona" (`IcoMas`), "Crear curso y asignar a N", "Imprimir / Guardar PDF", "Buscar", "Guardar observación". En un `<Link>` o `<button>` indistintamente. Mobile en barras: `flex-1`. |
| `btn-secondary` | Acción alternativa de peso similar o navegación auxiliar. | "Importar CSV", "Cancelar" en barras, paginación, "Hoja de QR para imprimir", "Descargar Excel (CSV)", "Ver ficha del equipo". |
| `btn-danger` | Confirmar baja, o guardar inspección con no conformidades. Se muestra recién tras un primer click en "Desactivar" (confirmación en dos pasos, sin modal). | "Confirmar baja". |
| `btn-ghost` | Navegación de vuelta y cancelaciones de bajo peso. | "Volver" con `IcoVolver` (`-ml-2 mb-2 text-sm`), "Cancelar", "Volver". |
| `btn-texto` + clases | Acciones inline dentro de tablas/headers de card. Versión primaria: `text-xs font-semibold text-brand-700 hover:underline`; versión mudita: `text-xs text-slate-400 hover:text-slate-600`; destructiva sutil: `hover:text-red-600`; confirmación destructiva: `font-semibold text-red-600 hover:underline`. | "Editar / Guardar / Cancelar / Desactivar / Confirmar" en Puestos y Catálogo; "+ Agregar pregunta"; "Marcar todo Cumple"; "+ Agregar observación" (`text-[11px] font-medium text-slate-400 hover:text-brand-700`). |
| Barra pegajosa | En formularios largos, los botones principales quedan fijos: `flex flex-col sm:flex-row gap-2 sticky bottom-4` con cada botón `shadow-lg`. En checklists/OPS la barra es una card: `sticky bottom-16 md:bottom-4 z-20` → `card p-3 flex items-center gap-3 shadow-lg`. | PersonalDetalle, CursoNuevo, InspeccionForm, OpsNueva. |

---

## 3. Layout general

### 3.1 Estructura (`Layout.jsx`)

```
<div min-h-screen flex flex-col bg-slate-100>
  <header  bg-brand-900 text-white sticky top-0 z-30 no-print>
  <main    flex-1 mx-auto w-full max-w-7xl px-3 sm:px-6 py-5 (pb-24 md:pb-6 operario | pb-8 resto)>  <Outlet/>
  <nav     md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 no-print pb-[env(safe-area-inset-bottom)]>
  <footer  border-t border-slate-200 bg-white no-print mb-16 md:mb-0>
```

### 3.2 Header desktop

- Contenedor: `mx-auto max-w-7xl px-3 sm:px-6`. Primera fila `flex items-center justify-between gap-3 h-14` (56 px).
- **Izquierda:** `LogoEmpresa size={26} variante="claro"` (logo blanco de Deca, alto 26 px) + bloque `border-l border-white/20 pl-3` con producto (`text-sm font-semibold truncate` → "SGI") y módulo (`text-[11px] text-brand-300 truncate` → "Módulo de Seguridad").
- **Derecha:** un único `<button>` (cierra sesión; `title="Cambiar de rol"`) `flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-brand-800 transition-colors` con: bloque de texto alineado a la derecha (`hidden sm:block`; nombre `text-xs font-semibold`, rol/puesto `text-[11px] text-brand-300`), `Avatar size="sm"` y `IcoSalir size={16} text-brand-300`. No hay menú desplegable ni botón de logout separado.
- **Nav horizontal (≥ md):** `hidden md:flex items-center gap-1 pb-2`; cada ítem `NavLink` con ícono de 16 px + texto: `inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md transition-colors`. Activo `bg-brand-800 text-white`; inactivo `text-brand-100 hover:bg-brand-800/60 hover:text-white`.
- La nav **no tiene `flex-wrap` ni scroll**: el rol Gerente tiene 12 ítems y a anchos cercanos a 768–1100 px puede desbordar el contenedor. Es un comportamiento actual de la demo.
- Altura total del header con nav ≈ 100 px (relacionado con `md:top-[6.25rem]` de la barra de progreso).

**Ítems de nav por rol** (texto — ícono — ruta):

| Gerente (12) | Capacitador (10) | Operario (4) |
|---|---|---|
| Dashboard — IcoPanel — `/dashboard` | Personal — IcoUsuario | Mis cursos — IcoCurso — `/mis-cursos` |
| Personal — IcoUsuario — `/personal` | Puestos — IcoPuesto | Inspección — IcoEquipo — `/inspeccion` |
| Puestos — IcoPuesto — `/puestos` | Capacitaciones — IcoCurso | Consultas — IcoChat — `/comunicaciones` |
| Equipos — IcoEquipo — `/equipos` | Catálogo — IcoCatalogo | Certificados — IcoCert — `/mis-certificados` |
| Capacitaciones — IcoCurso — `/capacitaciones` | Plan Anual — IcoCalendario | |
| Catálogo — IcoCatalogo — `/catalogo` | Vencimientos — IcoAlerta | |
| Plan Anual — IcoCalendario — `/plan-anual` | Reporte Mensual — IcoReporte | |
| Vencimientos — IcoAlerta — `/vencimientos` | Códigos QR — IcoQR — `/equipos/qr` | |
| Reporte Mensual — IcoReporte — `/reporte-mensual` | OPS — IcoOjo | |
| OPS — IcoOjo — `/ops` | Consultas — IcoChat | |
| Consultas — IcoChat — `/comunicaciones` | | |
| Historial — IcoHistorial — `/historial` | | |

### 3.3 Nav inferior mobile (< md)

- `md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 no-print pb-[env(safe-area-inset-bottom)]` (respeta el notch de iOS).
- Contenedor interno `.tabs-scroll flex` (scroll horizontal sin barra visible).
- Cada tab: `flex-1 shrink-0 min-w-[5.25rem] flex flex-col items-center justify-center gap-0.5 px-1.5 py-2.5 text-[11px] font-medium transition-colors`; ícono de **20 px** arriba y etiqueta debajo (`whitespace-nowrap`; activa `font-semibold`). Activa `text-brand-700`, inactiva `text-slate-500`. No hay fondo ni indicador extra: solo cambia color y peso.
- Con 4 ítems (operario) entran repartidos; con 10–12 (gerente/capacitador) la fila se desplaza horizontalmente. El `main` reserva `pb-24` solo para operario; en los otros roles (`pb-8`) el contenido final puede quedar bajo la nav fija salvo por el `mb-16` del footer.

### 3.4 Footer (`PieMarca`)

Footer del Layout: `border-t border-slate-200 bg-white no-print mb-16 md:mb-0`, interior `mx-auto max-w-7xl px-4 sm:px-6 py-4`:

1. `<PieMarca compacto />`
2. Línea fina: `mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-400 flex flex-col sm:flex-row gap-1 sm:justify-between text-center sm:text-left` con "{EMPRESA.nombre} — SGI Módulo de Seguridad" a la izquierda y "Entorno de demostración · datos de ejemplo" a la derecha.

`PieMarca({ compacto, className })`: `flex flex-col items-center gap-4 sm:flex-row sm:justify-between`.
- Izquierda: `flex items-center gap-6 sm:gap-9` con los logos de `PIE_MARCA.logos`: **Nexoris** (alto 64 normal / 52 compacto; es un lockup apilado) y **Deca** (alto 40 / 32; apaisado). Cada logo `object-contain max-w-[42vw] sm:max-w-none`, `loading="lazy"`; si falla la carga o no hay `src` se muestra un recuadro punteado con el nombre (`rounded border border-dashed border-slate-300 px-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400`).
- Derecha: crédito `text-[11px] text-slate-400 text-center sm:text-right` → **"Servicio y desarrollado por SCdev"**.
- Archivos: `/logos/nexoris.png`, `/logos/deca.png`, `/logos/deca-blanco.png` (para fondos oscuros). Hay además `public/images/Logo_*.jpeg` sin uso en la UI.

### 3.5 `LogoEmpresa({ size, variante })`

`size` es el **alto** (el ancho sale por proporción, `width:auto`). `variante="claro"` usa el logo blanco. Respaldo vectorial si falla la imagen: cuadrado redondeado (`rx=10`) con una "D" (fondo `colorPrimario` o blanco en variante clara). Tamaños usados: 26 (header), 36 (hoja QR, reporte impreso), 44 (certificado), 72 (login, `max-w-[min(340px,80vw)]`).

### 3.6 Otros marcos de página

- **`PaginaPublica`** (rutas sin login): header blanco `bg-white border-b border-slate-200` con logo (26 px, versión normal) + "SGI" y "Deca Electromecánica · acceso público" (`text-[11px] text-slate-400`) separados por `border-l border-slate-200`; contenido `max-w-3xl px-4 sm:px-6 py-6`; footer blanco con `PieMarca compacto`. Header y footer son `no-print`. Sin nav.
- **Login (`SeleccionRol`)**: fuera de Layout, ver §4.6.
- **Favicon/título:** `/favicon.png`; `<title>Deca Electromecánica · SGI — Módulo de Seguridad</title>`; `<meta name="theme-color" content="#04223d">`; `viewport-fit=cover`.

---

## 4. Patrones por tipo de pantalla

Estructura común de toda página con Layout: `Encabezado` → (avisos/filtros) → contenido en `Card`s. Todo en el ancho `max-w-7xl` del main salvo las pantallas de formulario/detalle que se angostan con `max-w-2xl|3xl mx-auto`.

### 4.1 Listado con filtros

**Personal** (`Personal.jsx`, tabla paginada)
1. `Encabezado` con acciones (solo Gerente): `btn-secondary` "Importar CSV" + `btn-primary` con `IcoMas` "Nueva persona".
2. Panel de importación opcional (`Card titulo="Importación masiva por CSV"`), con `Aviso` de resultado (verde o ámbar).
3. **Card de filtros** `Card className="mb-4" bodyClass="p-3 sm:p-4"`: grid `grid-cols-1 gap-2.5 sm:grid-cols-4` → búsqueda (`input sm:col-span-2`, placeholder "Buscar por DNI, nombre, puesto o legajo…") + dos `select.input` (puesto, estado). Debajo, `flex items-center gap-2 mt-2.5`: "Ordenar por:" (`text-xs text-slate-500`) + chips de orden.
4. **Card de tabla** `bodyClass="p-0"` → `TablaScroll`. Columnas: Nombre (link `font-medium text-slate-900 hover:underline hover:text-brand-700`), DNI/Legajo/Ingreso (`tabular-nums`), Puesto, Estado (`Chip` verde/rojo). Fila vacía y paginación al pie.

**Chip de filtro — dos variantes**:
- Rectangular (Personal orden, Catálogo estado, CursoNuevo modo, OPS tipo): `chip-filtro rounded-md px-2.5 py-1 text-xs font-semibold border` + activo `bg-brand-800 text-white border-brand-800` / inactivo `bg-white text-slate-600 border-slate-300 hover:bg-slate-50`.
- Píldora (Equipos): `chip-filtro rounded-full px-3 py-1.5 text-xs font-medium border`, mismos colores.
- Pasos de TomarCurso: `flex-1 rounded-md px-3 py-2 text-xs font-semibold text-center border` activo `bg-brand-800 text-white border-brand-800`, inactivo `bg-white text-slate-400 border-slate-200` (no son botones).

**Puestos** (`Puestos.jsx`): `Encabezado` con botón de alta → card inline de alta (grid de 2 campos + `btn-primary` "Crear puesto" / `btn-ghost`) → tabla con **edición inline** (la fila cambia a `input` y los botones-texto "Guardar/Cancelar"; "Desactivar" pide confirmación en la misma celda, sin modal) → `Chip` de estado. Columna de acciones `th text-right` y celda `td text-right` con `flex gap-2 justify-end`.

**Catálogo** (`CatalogoCapacitaciones.jsx`): mismo esqueleto que Personal (card de filtros: búsqueda + chips de estado, tabla paginada, edición inline). Chips: tipo (`Obligatorio` ámbar / otro gris); puestos como chips sin punto (`Chip tono="gris" punto={false}`); en edición los puestos son botones-píldora `rounded-full px-2 py-0.5 text-[11px] font-medium border` seleccionables; inputs numéricos `input w-24|w-20 tabular-nums` con sufijo `text-[11px] text-slate-400` ("meses", "min").

**Equipos** (`Equipos.jsx`, tarjetas agrupadas — usa funcionalidad Fase 2, ver §6): `Encabezado` + botón con `IcoQR` → chips-píldora de filtro (`flex flex-wrap gap-2 mb-4`) → secciones por categoría (`space-y-6`): cabecera de grupo `flex items-baseline justify-between gap-3 mb-2.5 border-b border-slate-200 pb-1.5` (h2 `text-sm font-semibold`, descripción `text-xs text-slate-500`, conteo `text-xs text-slate-400 tabular-nums`) y grid `grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3` de tarjetas `card p-4 hover:shadow-md transition-shadow flex gap-4` (QR de 62 px en caja `rounded border border-slate-200 bg-white p-1.5` + bloque con ID mono azul, nombre, marca/modelo, `ChipEstado`, y `dl` de Última/Próxima). Estado no conforme: `border-red-300 bg-red-50/50`. Cierra con una `Card titulo="Resumen"` con tabla.

**Otras tarjetas de listado**: Capacitaciones (`card p-4 hover:shadow-md hover:border-brand-300 transition-all flex flex-col`, con eyebrow de categoría, descripción `line-clamp-3`, metadatos `text-[11px]`, `Barra` de avance y pie `border-t border-slate-100`); MisCursos (`card p-4 block active:bg-slate-50 hover:border-brand-300` + `btn-primary w-full mt-3` simulado como `span`); Plan Anual (12 cards de mes en `grid sm:grid-cols-2 xl:grid-cols-3`, con ítems `rounded-lg border border-slate-200 px-2.5 py-2`); Comunicaciones y OPS (ítems de lista expandibles `rounded-lg border overflow-hidden` con cabecera botón y chevron que rota `rotate-180`).

**Listas dentro de card (Vencimientos, Capacitaciones "últimas evaluaciones")**: `ul.divide-y.divide-slate-100` con `li.flex.items-center.gap-3.px-4.py-2.5` → `Avatar sm` + texto `flex-1 min-w-0` (`truncate`) + dato `text-right shrink-0` + `Chip`.

### 4.2 Dashboard (`Dashboard.jsx`)

Orden vertical (`mb-5` entre bloques):
1. `Encabezado` ("Dashboard de cumplimiento").
2. **Grid de 4 KPIs** `grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`: "Capacitaciones al día" (valor %, tono dinámico verde/ámbar/rojo, `IcoOk`), "Inspecciones vencidas" (rojo si hay, `IcoAlerta`), "Próximo vencimiento" (fecha, ámbar fijo, `IcoReloj`), "Certificados de {mes}" (verde, `IcoCert`).
3. **Panorama:** `grid grid-cols-1 gap-5 lg:grid-cols-3` con 3 `Card`: "Estado del personal" (`Donut`), "Estado de equipos" (`Donut`), "Certificados emitidos" (`Columnas`, con `accion` "Últimos 6 meses").
4. **Alerta no conformes** (solo si existen): título de sección con `IcoAlerta` rojo + h2 `text-sm font-semibold`; grid `sm:grid-cols-2 lg:grid-cols-3` de tarjetas **link rojas** `rounded-lg border-2 border-red-300 bg-red-50 p-4 hover:bg-red-100` (ID `font-mono text-xs font-semibold text-red-700`, nombre `font-semibold`, `Chip rojo` "No conforme", lista de hasta 3 ítems en `text-xs text-red-800` con código mono, y pie `text-[11px] text-red-600/80`).
5. **Fila principal** `grid grid-cols-1 gap-5 lg:grid-cols-3`: tabla "Estado de capacitación del personal" (`lg:col-span-2`, filas con `Avatar sm` + nombre + legajo, "x/y" vigentes en `tabular-nums`, próximo vencimiento con fecha relativa en `text-xs text-slate-400 ml-1.5`, `ChipEstado` + microtexto rojo/ámbar) y columna lateral `flex flex-col gap-5` con dos cards de barras ("Cumplimiento por puesto", "Cobertura por curso": `ul.space-y-4` con nombre + `x/y` + `Barra` + `% al día`).
6. **Tabla "Estado de equipos"** (`Card className="mt-5"`), con `accion` de leyenda (puntos rojo/ámbar con conteos + link `btn-texto text-brand-700 font-medium hover:underline` "Ver todos"); filas no conformes `bg-red-50/60`.
7. Nota al pie `text-xs text-slate-400 mt-4`.

Dashboard secundarios con KPIs: Vencimientos, Reporte Mensual, OPS, Capacitaciones, Comunicaciones (grid de 4 KPIs `grid-cols-2 lg:grid-cols-4`).

### 4.3 Detalle de entidad

Esqueleto común: botón `btn-ghost -ml-2 mb-2 text-sm` con `IcoVolver` + nombre de la sección padre → `Encabezado` (título = nombre de la entidad, descripción, `ChipEstado` en `acciones`) → (`Aviso` si corresponde) → cards.

- **PersonalDetalle** (`max-w-2xl mx-auto`, formulario + detalle): `Aviso` rojo de errores → `Card "Datos de la persona"` (formulario `space-y-4` con grids `sm:grid-cols-2`; campos deshabilitados para Capacitador) → `Card "Capacitaciones"` (resumen en texto + `ChipEstado` + lista de certificados: cada fila es un link `flex items-center gap-2.5 rounded-md border border-slate-200 px-2.5 py-2 hover:border-brand-300 hover:bg-brand-50/40` con `IcoCert` 16 px `text-brand-600`, nombre, `text-[11px]` de emisión/vencimiento y `Chip`) → `Card "Metadatos"` (`dl` en grid de 2: `dt text-xs text-slate-400`, `dd text-slate-700`) → **barra de acciones pegajosa** `flex flex-col sm:flex-row gap-2 sticky bottom-4` (Guardar `btn-primary flex-1 shadow-lg`, Desactivar → Confirmar baja `btn-danger` → Cancelar, Volver `btn-ghost`; todo con `shadow-lg`).
- **EquipoDetalle** (ancho completo; Fase 2, ver §6): `Encabezado` con `ChipEstado className="text-sm px-3 py-1"` + `btn-primary` "Inspeccionar ahora" → `Aviso` rojo "Equipo no conforme — fuera de servicio" con lista de ítems (código mono `text-xs opacity-70` + nombre `font-medium` + observación) → grid `lg:grid-cols-3`: `Card "Ficha del equipo"` (`lg:col-span-2`; `dl` en grid `sm:grid-cols-2 gap-x-6 gap-y-3` usando el componente local `Dato`: `dt text-xs font-semibold uppercase tracking-wide text-slate-400`, `dd text-slate-800 mt-0.5`, `mono` → `font-mono text-sm`) y `Card "Código QR del equipo"` (QR 150 px centrado en caja `rounded-lg border border-slate-200 bg-white p-3`, ID mono, ayuda `text-xs text-slate-500`, `btn-secondary mt-3 w-full`) → `Card "Historial de inspecciones (N)"` con `DetalleInspeccion` por ítem o `Vacio` con acción.
- **CursoDetalle / Ops / Comunicaciones**: mismo esquema de cards con `dl` y listas expandibles.
- **Estado "no encontrado"**: `Card` + `Vacio` con título "… no encontrada/o", descripción y botón de vuelta (`btn-primary` o `btn-secondary`).

### 4.4 Formularios

Comparten: contenedor angosto `max-w-2xl|3xl mx-auto`, botón volver, `Encabezado` (o h1 manual), `Aviso` rojo de validación **arriba** (con `window.scrollTo({ top: 0, behavior: 'smooth' })` al fallar), una `Card` por sección con título numerado ("1. Datos del curso"…), `mb-4` entre cards, campos con `.label` + `.input`, y **barra de guardado fija** al fondo.

- **CursoNuevo** (`max-w-3xl`; asistente de 4 cards numeradas): 1) datos (nombre, descripción `textarea rows=3`, grid `sm:grid-cols-4` con categoría `sm:col-span-2` + duración + vigencia, puntaje mínimo `sm:w-1/2`); 2) material (segmentado "Subir archivo | Pegar link" → dropzone punteada o input URL); 3) evaluación (cada pregunta en `rounded-lg border border-slate-200 p-3.5` con enunciado, "Opciones — marcá la correcta" `text-[11px] font-semibold uppercase tracking-wide text-slate-400` y filas-radio `min-h-11 rounded-md border px-2.5 py-1.5` donde la correcta se marca `border-emerald-400 bg-emerald-50`; "+ Agregar opción" `btn-texto text-[11px] text-slate-400 hover:text-brand-700`; la acción de card "+ Agregar pregunta" va en `accion`); 4) asignación (grid `sm:grid-cols-2` de filas-checkbox con `Avatar sm`, acción de card "Seleccionar todos / Quitar todos", contador `text-xs text-slate-400`). Barra fija `sticky bottom-4`.
- **InspeccionForm** (`max-w-3xl`; **Fase 2**, ver §6): tarjeta de cabecera del equipo (ID mono `text-xs font-bold text-brand-700`, `h1 text-lg`, `ChipEstado`, aviso rojo inline si no conforme, `grid sm:grid-cols-2` con select "Realizada por" y campo de fecha de solo lectura `input bg-slate-50 text-slate-600`) → **card de progreso pegajosa** `card p-3 mb-3 sticky top-[3.5rem] md:top-[6.25rem] z-20` (contador, "N no cumple", N/A y barra `h-1.5` cuyo color depende del avance) → `Aviso` ámbar si faltan ítems → secciones `card overflow-hidden` con `card-header bg-slate-50` (título, "x/y verificados" `text-[11px]`, "Marcar todo Cumple") y `ul.divide-y.divide-slate-100` de ítems: `li px-3.5 py-3` con código mono (columna `w-9 hidden sm:block`, o encima en mobile), texto `text-sm text-slate-800 leading-snug`, inputs numéricos opcionales, botonera segmentada Cumple/No cumple/No aplica, y observación colapsable (`+ Agregar observación` → `textarea.input`) → card de observaciones generales → **barra de guardado fija** (`card p-3 flex items-center gap-3 shadow-lg` con resumen de estado en rojo/gris/verde + `btn-primary` o `btn-danger` "Guardar inspección"). Pantalla de resultado: card central con círculo de ícono, título, `Aviso` rojo con fallas, `dl grid-cols-2` y botones `flex-1`.
- **OpsNueva** (`max-w-2xl`; **Fase 2**, ver §6): cards "Tipo de observación" (dos botones-tarjeta `rounded-lg border-2 p-3.5 text-left`: activo positiva `border-emerald-500 bg-emerald-50`, negativa `border-red-500 bg-red-50`, inactivo `border-slate-200 bg-white hover:bg-slate-50`, con `Chip` "Seleccionada/Elegir"), "Acto reconocido" (textarea `rows=4`), "Responsables" (2 selects), "Acciones" (2 textareas + plazo en días con input `w-24` y texto `vence el …`), "Firma" (nombre + checkbox "Firmado" como fila clicable `rounded-md border border-slate-300`), `Aviso` ámbar de faltantes, barra de guardado pegajosa (`sticky bottom-16 md:bottom-4`).
- **Comunicaciones (nueva)**: card con confirmación verde, selector de destino en dos tarjetas y textarea.
- **Búsqueda pública por DNI**: ver §4.5.

### 4.5 Vistas públicas e impresión

**Pantallas públicas (sin login)** — dentro de `PaginaPublica` (`max-w-3xl`):
- **ConsultaCertificados** (`/certificados`): h1 `text-xl font-semibold`, descripción `text-sm text-slate-500 mt-1 mb-5`, card con `form.flex.flex-col.sm:flex-row.gap-2.5` (`input flex-1` con `inputMode="numeric"` + `btn-primary` con `IcoBuscar`). Resultados: encabezado con `Avatar` md + nombre/puesto, grid `sm:grid-cols-2` de tarjetas-link `card p-4 flex gap-3.5 hover:border-brand-300 hover:shadow-md transition-all` con ícono en caja `h-11 w-11 rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-100` (`IcoCert` 22 px), nombre del curso, `Chip` de vigencia (Vigente/Por vencer/Vencido), y metadatos `text-xs`. Sin resultado: `Card` + `Vacio` (mismo mensaje para DNI inexistente o sin certificados, por privacidad).
- **Certificado** (`/certificado/:asignacionId`): barra de acciones `no-print flex items-center justify-between gap-3 mb-4` (`btn-ghost` "Volver" + `btn-primary` "Imprimir / Guardar PDF" con `IcoImprimir`), documento, y nota `no-print text-xs text-slate-400 text-center mt-4`. Estado inválido: `Vacio` "Certificado no disponible" con botón.

**Layout del certificado** (`print-area card overflow-hidden`): marco interior `border-[6px] border-double border-brand-800 m-3 sm:m-5 p-5 sm:p-10`. Secciones: (a) cabecera `flex items-start justify-between pb-5 border-b border-slate-200` con logo 44 px + CUIT/domicilio a la izquierda y "Certificado N.º" (`text-[10px] uppercase tracking-widest text-slate-400 font-semibold`) con código mono a la derecha; (b) cuerpo centrado `text-center py-8 sm:py-10`: eyebrow `text-[11px] uppercase tracking-[0.25em] text-brand-700`, "Se certifica que", nombre `h1 text-2xl sm:text-3xl`, datos `text-sm text-slate-500`, curso `h2 text-lg sm:text-xl`, carga horaria y nota en `font-semibold text-slate-800`, fecha de emisión; (c) pie `grid grid-cols-1 gap-6 sm:grid-cols-3 items-end pt-6 border-t border-slate-200`: firma (línea `border-t border-slate-400`, nombre `text-xs font-semibold`, cargo y matrícula `text-[10px]`), QR de verificación 78 px nivel M en caja `rounded border border-slate-200 p-1.5` con "Verificación" `text-[9px] uppercase tracking-wide`, y "Válido hasta" con fecha `text-sm font-semibold` + "Vigencia N meses". En mobile el orden se reordena (`order-1/2/3`: QR, firma, vigencia).

**Hoja de etiquetas QR** (`EquiposQR`, dentro de Layout, **Fase 2**): título/acciones en `<div class="no-print">`; hoja `print-area card p-5 sm:p-8` con cabecera (logo 36 px + "Identificación de equipos — Higiene y Seguridad" + CUIT, a la derecha fecha y número de etiquetas), grid `gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4` de etiquetas `border-2 border-slate-300 rounded-lg p-3 flex flex-col items-center text-center break-inside-avoid` (ID `font-mono text-base font-bold`, nombre `text-[11px] font-semibold` en alto fijo `h-8`, QR 104 px, marca/modelo `text-[10px]`, "Escanear antes de usar" `text-[9px] uppercase tracking-wide`) y nota legal `text-[10px] text-slate-400 mt-6 pt-3 border-t`.

**Reporte Mensual** (`ReporteMensual.jsx`, exportación a PDF/CSV):
- Cabecera de pantalla: `Encabezado` con `select.input` del mes (en `no-print`) + barra `no-print flex flex-wrap gap-2 mb-4` con `btn-primary` "Imprimir / Guardar PDF" (`IcoImprimir`) y `btn-secondary` "Descargar Excel (CSV)" (`IcoDescarga`), ambos deshabilitados si el mes no tiene personas.
- Área imprimible `print-area`: encabezado **solo-impresión** `hidden print:flex items-center justify-between gap-4 pb-4 mb-4 border-b border-slate-200` (logo 36 + razón social y CUIT a la izquierda; "Reporte mensual de capacitación", mes/año, "— mes en curso" y fecha de emisión a la derecha). Luego `Chip` ámbar de mes en curso (`no-print`), 4 `KPI` (`grid-cols-2 lg:grid-cols-4`: Temas dictados / Personas capacitadas / Aprobados / Desaprobados) y una `Card` por tema (`bodyClass="p-0"`, `accion` con `Chip` gris "N persona(s)", franja de metadatos `px-4 py-2.5 border-b border-slate-100 text-xs text-slate-500 flex flex-wrap gap-x-4 gap-y-1` y tabla con N° de registro mono, persona, puesto, fecha y `Chip` de resultado con `(NN%)`). Estado vacío: `Vacio` con `IcoReporte size={32}`.
- CSV: separador `;`, BOM UTF-8, comillas escapadas, nombre `{empresa}_capacitaciones_{YYYY-MM}.csv`.

**Qué oculta `.no-print`** (`display: none !important` al imprimir): header y nav del Layout y de `PaginaPublica`, nav inferior, footers, barra de acciones/volver del certificado, `Encabezado` + botón de la hoja QR, selector de mes y botones de exportación del reporte, el chip de "mes en curso" y la nota al pie del certificado. Además, en impresión: `body` blanco, `.print-area` sin sombra/borde/margen/`max-width` y `@page` con margen 12 mm. `.print-area` **no** quita el padding ni el radio; en el certificado el marco `border-double` se mantiene porque es un hijo, no el propio `.print-area`.

### 4.6 Selección de rol / login (`SeleccionRol.jsx`)

Pantalla completa fuera del Layout: `min-h-screen bg-slate-100 flex flex-col`; zona central `flex-1 flex items-center justify-center px-4 py-10` con columna `w-full max-w-md`; footer propio con `PieMarca` (tamaño **normal**, no compacto) en `max-w-3xl`.

Estructura:
1. **Encabezado centrado** `text-center mb-8`: `LogoEmpresa size={72} className="max-w-[min(340px,80vw)]"` (versión normal), `h1 text-lg font-semibold tracking-tight` "SGI — Módulo de Seguridad", `text-sm text-slate-500 mt-1` "Sistema de Gestión Integrado".
2. **Paso `inicio`:** botón **"Continuar con Google"** `w-full flex items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-5 py-3.5 font-medium text-slate-700 shadow-sm hover:shadow-md hover:border-slate-400 transition-all focus:ring-2 focus:ring-brand-500/30` con la "G" multicolor (SVG de 4 paths con `#FFC107 #FF3D00 #4CAF50 #1976D2`, 20 px). Debajo `text-center text-xs text-slate-400 mt-5` con link "Consultar por DNI" (`font-semibold text-brand-700 hover:underline`) hacia `/certificados`.
3. **Paso `google-cargando`** (850 ms simulados): `card p-8 flex flex-col items-center text-center` con spinner `h-9 w-9 rounded-full border-2 border-slate-200 border-t-brand-600 animate-spin` y "Conectando con Google…" `text-sm text-slate-500 mt-4`.
4. **Paso `google-cuentas`**: `card overflow-hidden` con cabecera (`px-5 pt-5 pb-4 border-b border-slate-100`: ícono Google 20 px + "Elegí una cuenta" `text-sm font-semibold` + "para continuar a SGI · Deca Electromecánica" `text-xs text-slate-500`), lista scrolleable `max-h-[22rem] overflow-y-auto divide-y divide-slate-100` de botones `w-full flex items-center gap-3 px-5 py-3 text-left hover:bg-slate-50` (`Avatar md` + nombre `text-sm font-medium` + email `text-xs text-slate-500` + etiqueta de rol `rounded-full bg-slate-100 text-slate-600 text-[11px] font-medium px-2 py-0.5`, ej. "Operario · Soldador") y pie con `btn-ghost text-sm w-full justify-center` "← Usar otra cuenta".
5. **Leyenda inferior** `text-center text-xs text-slate-400 mt-8`: "Entorno de demostración con datos de ejemplo." (o, en el paso de cuentas, "Simulación con fines de demostración: no se conecta con una cuenta de Google real.") + "Reiniciar datos" subrayado con confirmación inline ("Confirmar reinicio" `font-semibold text-red-600 underline` · "cancelar").

El login **no usa roles como botones**: usa cuentas simuladas (Gerente, Capacitador y un operario por empleado), con el email generado como `nombre.apellido@gmail.com` sin acentos.

### 4.7 Estados vacíos y avisos

| Situación | Patrón |
|---|---|
| Lista/tabla sin resultados por filtro | Fila de tabla `td text-center text-slate-400 py-8` con `colSpan`, o `<p class="text-sm text-slate-500 text-center py-6">` dentro de `Card`. |
| Pantalla sin datos con acción posible | `Card` → `Vacio` con ícono 32 px (`IcoAlerta`, `IcoReporte`), título, descripción y botón (`btn-primary` o `btn-secondary`). |
| Entidad no encontrada | `Card` → `Vacio` sin ícono + botón de vuelta. |
| Plan Anual sin temas | `<p class="text-xs text-slate-400">Sin temas planificados.</p>` por mes. |
| Dashboard sin vencimientos | Se muestra "—" en el KPI y detalle "Sin vencimientos futuros". |
| Error de validación | `Aviso tono="rojo"` arriba con lista; error de campo `text-xs text-red-600 mt-1.5`. |
| Advertencia/faltantes | `Aviso tono="ambar"`. |
| Éxito/resumen | `Aviso tono="verde"` (importación, copia de plan) o recuadro verde con `IcoOk`. |
| Datos de demo | Pie "Entorno de demostración · datos de ejemplo" (footer y login). **Es texto específico de la demo y no debería pasar al sistema real.** |
| Confirmaciones destructivas | En línea, en dos pasos (botón → "Confirmar"/"Cancelar" en el mismo lugar); no hay modales ni toasts en ninguna parte. |

No hay modales, drawers, tooltips custom, toasts ni skeletons. El único feedback de carga es el spinner del login simulado.

---

## 5. Set completo de íconos

**Sistema de íconos:** no hay librería. En `ui.jsx` la fábrica `ico(d, extra)` devuelve un componente `({ size = 18, className })` que renderiza `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">`. **Hereda el color por `currentColor`** (se tiñe con `text-*` del contenedor) y es estilo contorno (outline) estilo Lucide/Feather, con trazo 1.8 (Lucide por defecto usa 2).

**Tamaños usados:** 16 px (botones, nav desktop, ícono de salir, "Volver", `IcoMas`), 18 px (KPI, valor por defecto), 20 px (nav mobile), 22 px (caja de certificado), 32 px (`Vacio`).

**Mapeo 1:1 propuesto a `lucide-react`** (para igualar el trazo, usar `strokeWidth={1.8}`):

| Componente demo | Sugerencia lucide-react | Dónde se usa (página / acción) |
|---|---|---|
| `IcoPanel` | `LayoutDashboard` | Nav gerente: "Dashboard". |
| `IcoCurso` | `BookOpen` | Nav: "Capacitaciones" (gerente/capacitador) y "Mis cursos" (operario). |
| `IcoEquipo` | `Truck` | Nav: "Equipos" (gerente) e "Inspección" (operario). *(Fase 2)* |
| `IcoHistorial` | `History` | Nav gerente: "Historial". |
| `IcoQR` | `QrCode` | Nav capacitador "Códigos QR"; botón "Hoja de QR para imprimir" (Equipos); banner "Escanear el QR del equipo" (InspeccionSelector). *(Fase 2)* |
| `IcoAlerta` | `TriangleAlert` | Nav "Vencimientos"; KPI "Inspecciones vencidas"; título de alertas no conformes (Dashboard); `Vacio` de Vencimientos; avisos en InspeccionForm y TomarCurso. |
| `IcoOk` | `Check` | KPI "Capacitaciones al día" (Dashboard); confirmaciones verdes (Comunicaciones, OPS, resultado de inspección); acierto en revisión de evaluación (TomarCurso). |
| `IcoReloj` | `Clock` | KPI "Próximo vencimiento" (Dashboard); duración en tarjetas de curso (MisCursos); duración en TomarCurso. |
| `IcoCert` | `Award` | Nav operario "Certificados"; KPI "Certificados de {mes}" (Dashboard); caja de certificado (ConsultaCertificados); fila de certificado (PersonalDetalle); CursoDetalle, MisCursos, MisCertificados, TomarCurso (acción "Ver certificado"). |
| `IcoImprimir` | `Printer` | Botones "Imprimir / Guardar PDF" (Certificado, ReporteMensual) e "Imprimir hoja" (EquiposQR). |
| `IcoVolver` | `ArrowLeft` | Botón "Volver" en todos los detalles/formularios (Certificado, CursoDetalle, CursoNuevo, EquipoDetalle, InspeccionForm, OpsNueva, PersonalDetalle, PlanAnual, TomarCurso); en PlanAnual se usa también con `rotate-180` como flecha "siguiente año" (año anterior/siguiente). |
| `IcoMas` | `Plus` | Acción de alta: "Nueva persona", "Nuevo puesto", "Nuevo curso", "Nueva observación" (OPS), "Nueva comunicación"; botón "Crear persona" / "Crear curso" en barras fijas. |
| `IcoUsuario` | `User` | Nav "Personal". |
| `IcoSalir` | `LogOut` | Header: botón de usuario/cerrar sesión. |
| `IcoBuscar` | `Search` | Botón "Buscar" de ConsultaCertificados; campo de búsqueda de InspeccionSelector (`pl-9`). |
| `IcoOjo` | `Eye` | Nav "OPS" (observaciones preventivas de seguridad). *(Fase 2)* |
| `IcoChat` | `MessageCircle` | Nav "Consultas" (Comunicaciones). |
| `IcoPuesto` | `Briefcase` | Nav "Puestos". |
| `IcoCatalogo` | `NotebookText` (o `BookText`) | Nav "Catálogo". |
| `IcoCalendario` | `CalendarDays` | Nav "Plan Anual". |
| `IcoReporte` | `FileBarChart` (o `FileChartColumn`) | Nav "Reporte Mensual"; `Vacio` del reporte (32 px). |
| `IcoDescarga` | `Download` | Botón "Descargar Excel (CSV)" (ReporteMensual). |
| `IcoGoogle` | *(no es de ui.jsx)* logo multicolor propio | Definido dentro de `SeleccionRol.jsx` (SVG de 4 paths, 48×48), no es Lucide: reutilizar el SVG tal cual (es la marca de Google, a color). Usado en el botón de login, en la pantalla de carga y en la cabecera de elección de cuenta. *(Fase 2)* |

Otros glifos que **no** son íconos de `ui.jsx` pero aparecen en la UI:
- Flecha de texto "← Usar otra cuenta" (carácter, no ícono).
- Chevron de OPS y Comunicaciones expandibles (SVG inline propio que rota con `rotate-180`; `text-slate-400`).
- Círculo de resultado de TomarCurso / InspeccionForm (`h-14 w-14 rounded-full text-white` con ícono `IcoOk`/`IcoAlerta` dentro, fondo verde o rojo).
- Puntos de estado (`h-1.5 w-1.5` en `Chip`, `h-2 w-2` en Donut y OPS).

Notas de fidelidad: `IcoEquipo` tiene un círculo de `r="0"` (inerte) y su path dibuja un vehículo simple (carrocería + ruedas); `IcoPuesto` es un portafolio (`rect` + manija); `IcoAlerta` es el triángulo de advertencia; `IcoReloj` es un reloj sin aguja de 12 (solo aguja corta + larga). Estas formas son aproximaciones de Lucide/Feather; elegir el equivalente más cercano de Lucide es suficiente.

---

## 6. Fase 2: qué de este diagnóstico NO existe hoy en el sistema real

> **Aclaración:** esta sección es **solo referencia**. Documentar estos patrones acá **no** es un pedido de construirlos ahora. Sirve para que, cuando el sistema real los incorpore, ya exista el estilo definido, y para que quede explícito qué partes de las secciones 1–5 no hay que replicar todavía.

### 6.1 Pantallas / módulos de la demo que corresponden a funcionalidad inexistente en el sistema real

| Funcionalidad (Fase 2) | Pantallas y piezas de la demo afectadas | Patrón documentado en este archivo |
|---|---|---|
| **Equipos** | `Equipos.jsx`, `EquipoDetalle.jsx`, `EquiposQR.jsx`, `InspeccionSelector.jsx` (selector de equipos del operario), `categorias.js` | §4.1 (Equipos: filtros píldora, tarjetas por categoría), §4.3 (EquipoDetalle), §4.5 (hoja de etiquetas QR) |
| **Inspecciones** | `InspeccionForm.jsx`, `DetalleInspeccion.jsx`, `Historial.jsx` (historial de inspecciones), `checklists.js`, nav de gerente "Historial", `IcoHistorial` | §4.4 (InspeccionForm, botonera Cumple/No cumple/No aplica, barra de progreso pegajosa, barra de guardado) |
| **OPS con datos** (observaciones preventivas de seguridad, positivas/negativas) | `Ops.jsx`, `OpsNueva.jsx`, `ops.js`, nav "OPS" (`IcoOjo`) para gerente y capacitador | §4.4 (OpsNueva), §4.1 (listas expandibles, ranking por empleado) |
| **Dashboard con datos reales** | `Dashboard.jsx` completo: las tarjetas de alerta de equipos no conformes, el donut "Estado de equipos", el KPI "Inspecciones vencidas" y la tabla "Estado de equipos" dependen de equipos/inspecciones. En la demo todo sale de `seed.js` (datos ficticios, incluso "datos de ejemplo en el mes en curso"). | §2.5–2.8 (KPI, Barra, Donut, Columnas) y §4.2. **Los componentes de visualización sí son reutilizables ahora**; lo que es Fase 2 es el dashboard consolidado con datos reales. |
| **Firma digital** | Bloque "Firma" de `OpsNueva` (nombre + checkbox "Firmado", estado "pendiente de firma"). La demo **no** tiene firma real: es un campo de texto y un checkbox. La firma impresa del certificado (responsable SyH) es una línea de texto con nombre/matrícula, no una firma digital. | §4.4 (OpsNueva, "Firma"), §4.5 (pie del certificado) |
| **Login con Google** | `SeleccionRol.jsx`: botón "Continuar con Google", pantalla "Conectando con Google…", selector de cuentas simuladas, `IcoGoogle`, reinicio de datos de demo. Es una **puesta en escena**: no hay conexión real con Google. | §4.6 |

### 6.2 Piezas del diagnóstico que dependen de lo anterior (no replicar todavía)

- Ítems de nav asociados: Equipos, Inspección, Códigos QR, OPS, Historial (§3.2).
- Íconos que solo se usan por esas funciones: `IcoEquipo`, `IcoQR`, `IcoOjo`, `IcoHistorial`, `IcoGoogle` (§5).
- Tonos/estados de equipos: `no_conforme`, `vencida`, `sin_inspeccion` (§1.3) y la botonera `COLOR_ACTIVO` Cumple/No cumple/No aplica.
- Rol **Operario** como experiencia (nav inferior de 4 pestañas, "Inspección", `pb-24`): en la demo es el uso principal en celular; su alcance real queda sujeto a lo que exista en el sistema.
- Elementos de **solo demo** que no corresponden a ninguna fase: "Entorno de demostración · datos de ejemplo", "Reiniciar datos", `reiniciarDemo`, avisos como "En la demo el archivo no se almacena", CUIT y domicilio de ejemplo (`30-71234567-9`, Av. Juan B. Justo 3450), responsable "Ing. Laura Benítez" y los datos de `seed.js`.

### 6.3 Qué SÍ es transferible hoy (fuera de esta lista)

Todo lo demás de §1–§5: tokens, clases de `index.css`, componentes de `ui.jsx`, `Layout`/`PieMarca`/`LogoEmpresa`/`PaginaPublica`, y los patrones de **Personal, Puestos, Catálogo, Plan Anual, Capacitaciones/Cursos, Certificados (consulta pública por DNI y certificado imprimible), Vencimientos y Reporte Mensual**. Estas pantallas ya existen en la demo con datos de ejemplo y usan únicamente los componentes documentados arriba.

---

## Anexo: cosas que conviene saber antes de portar

1. **Tailwind 3.4** con `tailwind.config.js` en ESM (`export default`). `@apply` en `@layer components` requiere v3. Si el sistema real está en Tailwind v4, hay que migrar `brand`, `boxShadow.card` y `fontFamily` al `@theme`.
2. **`min-h-11`** (44 px) es una utilidad de Tailwind ≥ 3.4; verificar que el repo real tenga la versión.
3. **Inter no se carga** (ver §1.4): la decisión de cargar la fuente afecta la fidelidad visual 1:1.
4. **Fondo global `bg-slate-100`**; las cards son blancas con borde `slate-200`. No hay sombras fuertes en reposo.
5. **El tono semántico solo se aplica con `TONOS`**: ningún componente usa `green-*`; el verde siempre es `emerald-*`.
6. **Contraste:** los chips usan `*-50` de fondo con texto `*-700/800`; el ámbar usa `-800` en vez de `-700` para legibilidad.
7. **Ítems de header/nav del gerente (12)** pueden desbordar en pantallas medianas; si el sistema real tiene menos módulos, el problema no aparece.
8. Hay estilos repetidos a mano que **no** están en `index.css` (chips de filtro activo/inactivo, tarjetas link, botonera segmentada, filas seleccionables). Para el port conviene definirlos una vez como componentes o clases en vez de copiar el string en cada pantalla.
