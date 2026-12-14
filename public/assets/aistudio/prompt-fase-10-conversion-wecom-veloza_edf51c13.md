# Prompt de Ejecución: Fase 10 — WECOM · Veloza (Conversión < $50k, Tiendas Oficiales y Limpieza Editorial frente a la Competencia)

**Estado base confirmado (Fases 1 a 9):**
- Estética editorial arena (`#F5F1E8`), retícula `1px`, barra lateral fija (`56px`), Header compacto de 2 niveles (`<= 100px` con *Smart Hide-on-Scroll*), tarjetas con vista previa difuminada en reposo y nitidez total en hover, precios en `COP` y motor `ec_gamify_v1`.
- **Fases 1–8:** `lenis`, `LazyMotion`, `View Transitions API`, `haptics.ts`, `@google/model-viewer` + Showroom 2.5D/3D, `TryOnModal` (`MediaPipe`), Búsqueda Visual en Web Worker (`Transformers.js`), `Dexie.js` (`wecomDb.ts`), PWA offline, `NegotiationDrawer` (`PriceLockToken` + DLP), `OrderEscrowTracker`, `CompareModal`, Lupa `2.2×`, `soundFx.ts`, `BundleBuilderModal` y `SellerPublishModal`.
- **Fase 9:** Jerarquía UX estandarizada con `ActionButton` (4 niveles), objetivos táctiles `>= 44×44px`, ficha en 3 zonas y barra *sticky* inferior en móvil.

**Objetivo estratégico de la Fase 10:** Superar directamente los puntos fuertes de marketplaces masivos tradicionales en Colombia (como *somosElHueco.com*) tomando sus ganchos de conversión más efectivos —productos de entrada `< $50.000 COP`, *Tiendas Oficiales* y promesa de envío `24–48h`— pero ejecutados con curaduría editorial limpia, cero códigos crudos de bodega, cero reseñas `0 (0)` y negociación/soporte protegidos dentro de la app (sin derivar a WhatsApp externo).

> **Instrucción de uso:** Copia y pega el bloque completo en **Google AI Studio** sobre tu proyecto actual de **WECOM · Veloza**.

---

## PROMPT FASE 10 — Ganchos de Conversión Colombia, Tiendas Oficiales y Cero Ruido Visual

```markdown
Actúa como un **Staff Product Engineer & Conversion UX Architect** trabajando sobre mi aplicación existente **WECOM · Veloza** (React + TypeScript + Tailwind CSS, con las Fases 1 a 9 ya integradas).

### REGLAS ESTRICTAS (NO ROMPER LO EXISTENTE)
1. **Sistema visual y UX intactos:** Conserva `#F5F1E8`, las líneas de `1px`, las tarjetas difuminadas en reposo, la barra lateral de `56px`, el Header compacto (`<= 100px`), el componente `ActionButton` (máximo 1 `primary` por punto de decisión) y el layout en 3 zonas de la ficha de detalle.
2. **Estado y compatibilidad:** No rompas `ec_gamify_v1`, los cupones (`WECOM30`, `VELOZA35`, etc.), `Dexie.js` (`wecomDb.ts`), `data-lenis-prevent` ni `prefers-reduced-motion: reduce`.
3. **100% Frontend y TypeScript estricto** (sin `any`).

---

### OBJETIVO DE LA FASE 10: SUPERAR A MARKETPLACES TRADICIONALES EN CONVERSIÓN Y CONFIANZA

Implementa estas 4 mejoras modulares:

#### 1. Normalizador Editorial de Títulos y Regla "Cero `0 (0)`" (`src/utils/catalogFormatters.ts`)
Los catálogos masivos suelen ensuciar las tarjetas con códigos internos (`sx24`, `ref f303-2886`) y calificaciones vacías `0 (0)`.
- Crea `formatEditorialTitle(rawTitle: string): { cleanTitle: string; internalRef?: string }`:
  - Extrae automáticamente códigos de bodega/referencia alfanuméricos o prefijos tipo `ref ...`, `cod ...`, `sku ...` para moverlos a `internalRef` (visible únicamente en la tabla de especificaciones técnicas dentro de la ficha de detalle), dejando `cleanTitle` limpio y legible en la grilla.
- Crea `getCardStatusBadge(product)`:
  - **Prohibido mostrar `0 (0)`** cuando un producto no tiene reseñas (`reviewsCount === 0`).
  - En su lugar, devuelve **máximo 1 badge editorial** priorizado así:
    1. Si aplica bajada/token activo → `BAJÓ DE PRECIO`
    2. Si `priceCop < 50000` → `< $50K`
    3. Si pertenece a tienda verificada con despacho rápido → `ENVÍO 24H`
    4. Si no tiene reseñas aún → `NUEVO DROP`
  - Si `reviewsCount > 0`, muestra la calificación real (`★ 4.8 (12)`).

#### 2. Gancho de Impulso: Colección `< $50.000 COP` (Sin perder estética editorial)
- Asegúrate de que el catálogo inicial (`wecomDb.ts` / catálogo base) incluya al menos **4 a 6 accesorios o productos curados por debajo de `$50.000 COP`** (respetando las 8 categorías, sin alterar los productos estrella existentes).
- **Filtro rápido en Header (Nivel 2):** Añade una pill editorial destacada con borde `1px` **`[ < $50.000 ]`** junto a las categorías (usando `startViewTransition` si está disponible) para filtrar al instante compras rápidas de bajo ticket.
- **Sugerencias `< $50k` en "Tu Selección":** En el drawer del carrito, cuando al usuario le falte poco para desbloquear el siguiente escalón (`$80.000` Envío Gratis / `$160.000` 10% Extra / `$250.000` Caja Misteriosa), prioriza mostrar *add-ons* reales `< $50.000 COP` en 1 clic con `recommender.ts`.

#### 3. Directorio y Sello de **Tiendas Oficiales Verificadas** + **Envío 24–48h** (`src/components/OfficialStoresModal.tsx`)
- Define un catálogo ligero de **4 Tiendas Oficiales curadas** asociadas a las categorías del marketplace (ej. *Atelier Bogotá*, *Studio Medellín*, *Optics Lab CO*, *Botanic House*), cada una con:
  - `id`, `name`, `city`, `badge: 'KYC_VERIFIED' | 'PRO_STORE'`, `dispatchSla: '24-48h'`, `responseMedian: '< 12 min'`, `escrowProtected: true`.
- Añade en la barra de navegación / `CommandPalette (Ctrl+K)` el acceso rápido **`[ Tiendas Oficiales ]`**.
- Al abrir `OfficialStoresModal` (con `role="dialog"`, `aria-modal="true"`, `Escape` y `data-lenis-prevent`):
  - Muestra tarjetas editoriales `1px` por tienda verificada con su SLA de despacho (`Recibe en 24–48h`), número de productos en `Dexie` y botón `ActionButton` (`secondary`) para filtrar la grilla por esa tienda.
- En la ficha de detalle de cada producto, muestra la línea de confianza compacta: **`Tienda Oficial Verificada · Envío 24–48h · Garantía Escrow WECOM`** (manteniendo toda negociación/soporte dentro de `NegotiationDrawer` sin sacar al usuario a WhatsApp).

#### 4. Tests Unitarios y Validación Final (`Vitest`)
- Añade tests en `src/utils/__tests__/catalogFormatters.test.ts` verificando:
  1. Limpieza de códigos crudos (`"Audífonos Pro ref f303-2886 sx24"` → `cleanTitle` sin códigos e `internalRef` extraído).
  2. Que `getCardStatusBadge` **nunca** devuelve `"0 (0)"` cuando `reviewsCount === 0`.
  3. Que el filtro `< $50.000 COP` y el conteo por Tienda Oficial funcionan sobre `wecomDb`.
- Ejecuta `npm run check` (`tsc --noEmit && vitest run && npm run build`) y confirma que todo termina en `exit 0`.
```
