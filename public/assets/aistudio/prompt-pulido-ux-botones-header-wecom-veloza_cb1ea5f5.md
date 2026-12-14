# Prompt de Pulido UX: Jerarquía de Botones, Cabecera y Barra de Filtros — WECOM · Veloza

**Inspirado en:** `impeccable` (*polish / quieter / critique*), `frontend-atlas`, `design-taste-frontend` (*minimalist-ui*), `emil-design-eng` y `web-design-guidelines`.  
**Objetivo:** Eliminar la saturación de cápsulas ovaladas y controles duplicados en la cabecera y barra de sub-filtros (vista de categoría / listado), aplicando jerarquía visual editorial sobre `#F5F1E8` sin alterar las mecánicas ni la lógica de negocio existente.

---

## PROMPT LISTO PARA COPIAR Y PEGAR EN GOOGLE AI STUDIO

```markdown
Actúa como un **Staff Design Engineer & UX Architect** aplicando principios de `impeccable/polish`, `minimalist-ui` y `web-design-guidelines` sobre mi aplicación **WECOM · Veloza** (React + TypeScript + Tailwind CSS).

### DIAGNÓSTICO DE LO QUE VAMOS A CORREGIR
En la vista de listado por categoría (ej. *Hogar Inteligente & Botánica*), actualmente hay:
1. **Redundancia entre 3 niveles:** `< $50.000`, `Relámpago` y `Tiendas Oficiales` aparecen repetidos entre la barra superior, la fila de sub-filtros y la cabecera del título junto al paginador `01 / 05`.
2. **Fatiga de píldoras (`rounded-full`):** Todos los botones tienen el mismo peso visual (cápsulas con borde o relleno negro sólido), haciendo que un filtro secundario compita con el botón de regreso y la navegación principal.
3. **Ruido en la cabecera del listado:** El botón `Volver a Vista 4 Columnas WECOM` y el botón de `Tiendas Oficiales` compiten en la misma línea que el título editorial y el paginador.

### REGLAS ESTRICTAS (NO ROMPER LO EXISTENTE)
1. **NO alteres** la paleta `#F5F1E8` / `#ECE6DA` / `#1A1816`, las líneas divisorias de `1px`, la barra lateral fija de `56px`, los precios en `COP`, las tarjetas difuminadas en reposo, ni `ec_gamify_v1` / `Dexie.js`.
2. **NO elimines funcionalidades:** Todos los filtros (`Todos`, `Envío 24h`, `< $50.000`, `Relámpago`, `Tiendas Oficiales`) y el ordenamiento deben seguir funcionando exactamente igual, pero organizados en **un solo lugar lógico** y con jerarquía visual clara.
3. Respeta `prefers-reduced-motion: reduce`, `data-lenis-prevent` en modales/drawers y entrega TypeScript estricto sin `any`.

---

### PLAN DE PULIDO UX (4 CAMBIOS QUIRÚRGICOS)

#### 1. Unificar el Sistema de Botones (`src/components/ui/ActionButton.tsx` o componente equivalente)
Refina las variantes del botón para romper el aspecto genérico de cápsulas repetidas:
- **`primary`:** Relleno sólido `#1A1816` con texto `#F5F1E8`, `rounded-sm` o `rounded-md` (radio editorial contenido `4px–6px`, **no** píldora genérica en acciones principales), `whileTap={{ scale: 0.97 }}`, reservado **exclusivamente** para 1 CTA principal por zona (`Drop in the basket`, `Confirmar pedido`).
- **`secondary`:** Borde sutil `1px solid rgba(26,24,22,0.22)`, fondo transparente con hover cálido `#ECE6DA`, tipografía limpia.
- **`ghost`:** Sin borde ni fondo en reposo; solo texto + ícono de `14px–16px` con opacidad `0.72` → `1` en hover y subrayado sutil `1px`. Ideal para navegación de retorno y utilidades secundarias.
- **`pill-filter` (solo para filtros rápidos globales):** Más compacta (`h-8`, radio sutil o `rounded-full` suave sin borde negro grueso; usar fondo `#E8E1D3` en reposo y `#1A1816` únicamente cuando está activa).
- **Reglas táctiles (`WCAG 2.2` / Fitts):** Área táctil mínima de `44px` de alto en móvil (`min-h-[44px] sm:min-h-[36px]`), `gap-2` (`>= 8px`) entre controles, `tabular-nums` en cualquier contador numérico y `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]`.

#### 2. Eliminar Duplicación en el Header Superior (Máximo 2 Niveles Limpios)
- **Nivel 1 (Sticky, `54px–56px`):** Logo + Buscador integrado (`Ctrl+K` / `⌘K`) + Píldora de urgencia/puntos (`🔥 HH:MM:SS · pts`) + Perfil + Carrito *"Tu Selección"*.
- **Nivel 2 (`40px–42px` con *Smart Hide-on-Scroll*):** Exclusivamente las **categorías principales** + un único acceso a **`Tiendas Oficiales`** al final.
- **Limpieza:** Retira de este Nivel 2 cualquier chip duplicado de `< $50.000` o `Relámpago` si ya viven en la barra contextual de filtros del catálogo, o deja `< $50.000` solo en la vista general de 4 columnas y ocúltalo al entrar a una categoría específica para evitar duplicidad.

#### 3. Transformar la Barra de Sub-filtros en Tabs Editoriales Planas (`SubcategoryBar.tsx`)
Sustituye la tercera barra llena de cápsulas ovaladas con bordes negros por una **franja editorial de pestañas (`role="tablist"`)** integrada directamente bajo la cabecera de la categoría:
- **Diseño visual:** Sin caja contenedora pesada ni bordes redondeados por cada opción. Solo texto limpio en fila horizontal con scroll táctil (`overflow-x-auto no-scrollbar`) separando cada filtro (`Todos (54)`, `Envío 24h (29)`, `< $50.000 (36)`, `Relámpago (21)`).
- **Indicador activo:** Subrayado inferior de `2px` en `#1A1816` animado con `motion` (`layoutId="active-filter-underline"`, transición spring rápida sin rebote excesivo) y conteo en `tabular-nums` con opacidad `0.6`.
- **A la derecha de la misma línea (en desktop):** Selector de ordenamiento minimalista (`Ordenar: Relevancia ▾`) con estilo `ghost` para no abrir otra fila extra.

#### 4. Limpiar la Cabecera del Listado (`Hogar Inteligente & Botánica`)
Organiza la cabecera del catálogo en una sola composición respirable:
- **Arriba del título (breadcrumb sutil):** Botón `ghost` **`← Vista 4 Columnas`** (sin borde pesado ni cápsula negra) para regresar sin competir con el título.
- **Línea del título:** Título editorial grande a la izquierda (`Hogar Inteligente & Botánica`) y, a la derecha, únicamente el indicador de página **`01 / 05`** con flechas prev/next minimalistas de `1px`.
- **Elimina** el botón redundante de `Tiendas Oficiales` que estaba pegado al paginador `01 / 05` (ya vive en el Nivel 2 del Header).

---

### VERIFICACIÓN FINAL
Al terminar, ejecuta y confírmame:
1. Que `npx tsc --noEmit`, `npx vitest run` y `npm run build` pasan con `exit 0`.
2. Que en la vista de categoría desapareció la duplicación de `< $50.000`, `Relámpago` y `Tiendas Oficiales`, pasando de 3 filas de cápsulas a 1 cabecera limpia + 1 línea de tabs editoriales con subrayado activo.
3. Que todos los botones mantienen foco visible con teclado y área táctil cómoda en móvil.
```
