# Fase 9 — Reorganización UX de Botones, Jerarquía de Acciones y Ergonomía Táctil (`WECOM · Veloza`)

**Base de investigación UX aplicada:** Baymard Institute (E-commerce Button Design & Sticky CTA), Laws of UX / Nielsen Norman Group (Ley de Fitts y Ley de Hick), WCAG 2.2 / Apple HIG / Material Design (Touch Targets `44–48px`) y arquitectura actual de **WECOM · Veloza** (`#F5F1E8`, retícula `1px`, Fases 1–8).

---

## 1. Diagnóstico y Metodología UX Aplicada

Tras las Fases 1–8, la aplicación acumuló múltiples acciones valiosas (`FOTOS`, `VISTA 3D / 360°`, `LUZ: DÍA / NOCHE`, `LUPA 2.2×`, `PROBAR EN VIVO`, `HACER OFERTA`, `± COMPARAR`, `WATCHLIST`, `DROP IN THE BASKET`, `+ PUBLICAR`, `ARMAR SET`, `SFX`, `INSTALAR APP`). Sin una jerarquía estricta, demasiados botones con el mismo peso visual generan **parálisis por elección (Ley de Hick)** y **errores de toque (Ley de Fitts)**.

### Principios que regirán todos los botones de WECOM · Veloza:
1. **Regla de 1 CTA Primario por punto de decisión (Baymard / Hick):** En cualquier pantalla, tarjeta o modal solo puede existir **1 botón relleno de máximo contraste** (ej. `Drop in the basket`, `Confirmar pedido`). Si dos botones compiten con el mismo peso visual, la conversión cae.
2. **Sistema de 4 Niveles Visuales (`src/components/ui/Button.tsx`):**
   - **`primary` (Solid Fill `#1A1816` o color de acento de marca):** Acción principal de compra/conversión.
   - **`secondary` (Outline `1px solid`):** Alternativa directa importante sin robar el foco del primario (ej. `Hacer oferta`, `Vista 3D / Probar en vivo`).
   - **`ghost` / `utility` (Sin relleno ni borde pesado, o pill `1px` sutil):** Herramientas de inspección y utilidad (`Lupa 2.2×`, `± Comparar`, `Watchlist`, `SFX`).
   - **`danger` (Semántico `#D9381E`):** Acciones destructivas (`Limpiar analítica`, `Eliminar`, `Abrir disputa`), siempre separadas con espacio (`>= 16px`) y confirmación.
3. **Ley de Fitts + Ergonomía Móvil (`Thumb Zone` & `44×44px`):**
   - Todo botón o ícono interactivo debe tener un área táctil mínima de **`44×44px`** (`min-h-[44px] min-w-[44px]`) y al menos **`8px`** (`gap-2`) de separación entre objetivos adyacentes.
   - En móvil, el bloque de compra de la ficha de producto (`Drop in the basket` + `Hacer oferta`) debe vivir en una **barra sticky inferior en la zona del pulgar**, rodeada de aire/padding (recomendación Baymard: nunca pegar un botón full-width sin margen visual).
4. **Agrupación por Intención (*Chunking* en 3 zonas):**
   - **Zona A (Visor / Inspección):** Solo controles de cómo ver el producto (`FOTOS | 3D` + controles contextuales que solo aparecen cuando aplican).
   - **Zona B (Decisión / Compra):** Precio en `COP` + `Drop in the basket` (`primary`) + `Hacer oferta` (`secondary`).
   - **Zona C (Utilidades y Navegación):** `Watchlist`, `± Comparar` en la cabecera de la ficha (`44×44px`), y acciones globales (`+ Publicar`, `Armar Set`, `SFX`) ordenadas en la barra lateral (`56px`) o menú editorial sin saturar el Header `<= 100px`.

---

## 2. Prompt Listo para Copiar y Pegar en Google AI Studio (Fase 9)

```markdown
Actúa como un **Staff Product Designer (UX Systems) & Senior React/TypeScript Engineer** trabajando sobre mi aplicación existente **WECOM · Veloza** (React + TypeScript + Tailwind CSS, Fases 1 a 8 ya integradas).

### REGLAS ESTRICTAS (NO ROMPER LO EXISTENTE)
1. **Estética intacta:** Conserva el lienzo `#F5F1E8`, las líneas divisorias de `1px`, las tarjetas con vista previa difuminada en reposo, la barra lateral fija de `56px`, el Header compacto de 2 niveles (`<= 100px`), los precios en `COP` y todo el motor `ec_gamify_v1` / `Dexie.js`.
2. **Cero pérdida de funciones:** Ninguna funcionalidad de las Fases 1–8 debe desaparecer; el objetivo es **reorganizar, unificar y jerarquizar** todos los botones existentes siguiendo metodología UX real (Ley de Fitts, Ley de Hick, Baymard E-commerce Guidelines y WCAG 2.2).
3. **Scroll y accesibilidad:** Mantén `data-lenis-prevent` en todos los modales/drawers, `prefers-reduced-motion: reduce`, `role="dialog"` y foco visible (`focus-visible:outline`).
4. Entrega TypeScript estricto sin `any`.

---

### OBJETIVO DE LA FASE 9: SISTEMA UNIFICADO Y REORGANIZACIÓN UX DE BOTONES

#### 1. Sistema de Botones Jerárquico (`src/components/ui/ActionButton.tsx`)
Crea un componente reutilizable y tipado `ActionButton` (con soporte `motion` `whileTap={{ scale: 0.97 }}` respetando `prefers-reduced-motion`) que estandarice exactamente **4 variantes** y sus tamaños táctiles (`min-h-[44px]` obligatorio en móvil/táctil y `gap-2` mínimo entre botones):
- **`primary`:** Relleno sólido de alto contraste (`#1A1816` texto `#F5F1E8`, o acento editorial), reservado **exclusivamente para 1 acción principal por punto de decisión**.
- **`secondary`:** Borde `1px solid`, fondo transparente o `#ECE6DA/60`, para acciones alternativas de peso (ej. `Hacer oferta`, `Ver carrito`).
- **`ghost`:** Minimalista de texto/ícono con hover editorial sutil, para utilidades (`± Comparar`, `Watchlist`, `Lupa 2.2×`, `Luz`, `SFX`).
- **`danger`:** Borde/texto rojo editorial (`#D9381E`), para acciones destructivas o de limpieza en **WECOM STORE**, siempre separadas del flujo principal.
- Todos los estados (`default`, `hover`, `active`, `focus-visible`, `loading` con spinner mínimo `1px`, y `disabled`) deben ser consistentes en toda la app.

#### 2. Reorganización de Botones en la Vista de Detalle de Producto (3 Zonas UX)
Audita la ficha de detalle a pantalla completa y elimina filas largas o botones compitiendo entre sí, organizándolos por **intención del usuario** en 3 zonas claras:
- **Zona 1 — Cabecera de Utilidades (esquina superior de la ficha):**
  - Agrupa únicamente `Watchlist (Favorito)` y `± Comparar` como botones `ghost` con área táctil mínima `44×44px` (`aria-label` claro + tooltip sutil) junto al botón `Cerrar (Esc)`.
- **Zona 2 — Barra de Inspección del Visor (bajo o sobre el producto):**
  - Un **Control Segmentado `1px`** limpio para el modo principal: `[ FOTOS ]` | `[ VISTA 3D / 360° ]`.
  - **Controles Contextuales Inteligentes (Progressive Disclosure — Ley de Hick):**
    - `[ Lupa 2.2× ]` solo se muestra cuando está activo `[ FOTOS ]`.
    - `[ Luz: Día / Noche ]` solo se muestra cuando está activo `[ VISTA 3D / 360° ]`.
    - `[ Probar en vivo ]` solo se muestra en categorías compatibles (ej. *Optics & Film* / accesorios).
- **Zona 3 — Bloque de Conversión y Zona del Pulgar (Thumb Zone):**
  - En escritorio: junto al precio en `COP` y selector de variantes, muestra **solo 2 botones juntos**:
    1. `Drop in the basket` (`variant="primary"`, ancho dominante).
    2. `Hacer oferta` (`variant="secondary"`).
  - En móvil (`< md`): fija una **barra sticky inferior en la zona del pulgar** (`pb-safe`, fondo `#F5F1E8/95 backdrop-blur-sm border-t`) con padding suficiente alrededor (regla Baymard: nunca botón pegado al borde sin aire), mostrando el precio en `COP` + `Drop in the basket` (`primary`) + botón compacto `Ofertar` (`secondary`).

#### 3. Limpieza de Botones en Tarjetas de la Grilla (`01 / 02`), Header y Barra Lateral
- **Tarjetas de la Grilla Editorial:** Máximo **2 micro-acciones discretas** (`44×44px` en área táctil aunque el ícono sea `16px`) en la esquina superior (`Watchlist` y `± Comparar`). El clic principal de toda la tarjeta abre la ficha de producto; cero botones amontonados sobre la foto difuminada.
- **Header Compacto (`<= 100px`) y Barra Lateral (`56px`):**
  - Deja el Header limpio: Buscador (`Ctrl+K` / `⌘K`), Píldora de Urgencia/Monedas, Perfil y Carrito.
  - Ubica las herramientas de creación y utilidades (`+ Publicar`, `Armar Set -12%`, `Juegos/Cupones`, `SFX On/Off`, `Instalar App`) de forma ordenada en la **Barra Lateral de `56px`** o dentro de un **Menú de Herramientas / Drawer** con agrupación lógica (`Explorar · Crear · Cuenta`), asegurando `>= 8px` de separación entre cada botón.

#### 4. Auditoría de Modales y Drawer "Tu Selección"
- En el Drawer del carrito (*"Tu Selección"*), verifica que el botón **`Finalizar compra`** sea el único `primary` en el footer sticky del drawer, mientras que aplicar cupones y añadir *add-ons* en 1 clic usen estilo `secondary`/`ghost` para no competir visualmente.
- En **WECOM STORE**, separa los botones de demostración/peligro (`Limpiar analítica`, `Restaurar 24 SKUs`) en una tarjeta inferior *"Utilidades de Sistema"* con variante `danger` o `secondary` y confirmación simple.

### VERIFICACIÓN FINAL
Al terminar, confírmame:
1. Lista de pantallas/componentes donde reemplazaste botones dispersos por `ActionButton` y las 3 zonas UX.
2. Confirmación de que todo elemento interactivo cumple `min-h-[44px]` (en móvil/táctil) y `gap >= 8px`, con **1 solo botón `primary` por punto de decisión**.
3. Resultado de `npm run check` (`tsc --noEmit` + `vitest run` + `npm run build`) en `exit 0`.
```
