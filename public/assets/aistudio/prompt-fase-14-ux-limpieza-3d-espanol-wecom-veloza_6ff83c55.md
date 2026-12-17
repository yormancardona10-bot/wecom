# Prompt Fase 14 — Español Integral, Fix de Scroll en Landing, Bolsa Limpia, Ficha Modular y Showroom 3D Real

> **Contexto auditado:** Basado en `resumen-repositorio-wecom-veloza.md` (Fases 1–13 completadas, `npm run check` en verde con 31 tests).
> **Objetivo:** Corregir el secuestro de scroll con la rueda del ratón en la landing, traducir el 100% de los textos visibles al español natural, desaturar la bolsa *"Tu Selección"* y la ficha de producto mediante divulgación progresiva (metodología UX Baymard / NN/g), y elevar `ProductStage3D` a un estudio 3D mucho más real y funcional.

---

```markdown
Actúa como un **Principal Product Engineer & UX/Creative Technologist** trabajando sobre **WECOM · Veloza** (React + TypeScript + Tailwind CSS, con las Fases 1 a 13 ya integradas).

### REGLAS ESTRICTAS (NO ROMPER LO EXISTENTE)
1. **Estética y arquitectura intactas:** Conserva el lienzo `#F5F1E8`, las líneas `1px`, la barra lateral `56px`, el Header `<= 100px`, los precios en `COP`, `ActionButton`, `ec_gamify_v1`, `Dexie.js` (`wecomDb.ts`), el bus de toasts y `data-lenis-prevent` en contenedores desplazables.
2. **Sin perder funcionalidades:** Limpiar y ordenar **NO significa borrar** funciones (cupones, barra de regalos, *add-ons*, reseñas, specs, *Escrow*, *hotspots*, Try-On, Lupa `2.2×`, negociación). Debes organizarlas con **divulgación progresiva** (acordeones y pestañas `1px`) para que el cliente entienda todo de un vistazo sin sentirse abrumado.
3. Entrega TypeScript estricto sin `any`, respeta `prefers-reduced-motion: reduce` y verifica que `npm run check` (`tsc --noEmit && vitest run && npm run build`) pase en `exit 0`.

---

### OBJETIVO DE LA FASE 14: CLARIDAD TOTAL EN ESPAÑOL, SCROLL LIBRE Y ENTORNO 3D REAL

#### 1. Fix Crítico de Scroll en Landing (`src/components/EditorialColumnsGrid.tsx`)
- **Problema actual:** `handleWheel` intercepta el evento `onWheel` de la rueda del ratón (`Math.abs(e.deltaY) >= 40`) y cambia inmediatamente entre Página `01` y Página `02`, impidiendo hacer *scroll* normal hacia abajo (por ejemplo hacia `TrustFooterStrip` o navegar cómodo en portátil/ratón).
- **Solución:**
  - **Elimina `onWheel={handleWheel}`** de `EditorialColumnsGrid.tsx` para devolver el *scroll* natural de la página (regla UX: nunca secuestrar la dirección ni velocidad del scroll).
  - Mantén el paginador lateral `01 / 02` con `ActionButton` y añade al pie de la grilla (sobre `TrustFooterStrip`) un botón editorial claro y cómodo: **`[ Ver colecciones 05–08 → ]`** (en página 1) o **`[ ← Volver a colecciones 01–04 ]`** (en página 2), para que el cambio de página sea siempre intencional.

#### 2. Traducción 100% al Español Natural para el Cliente
Revisa toda la app y reemplaza cualquier término técnico o en inglés visible para el comprador por español claro y natural:
- `"Explore"` (en `EditorialColumnsGrid.tsx`) → **`"Explorar"`** (o `"Ver colección"`).
- `"Drop in the basket"` (en `CategoryImmersionView.tsx` desktop, móvil y demás vistas) → **`"Agregar a tu bolsa"`**.
- `"Watchlist"` en etiquetas visibles, títulos y `WatchlistModal` → **`"Favoritos"`** (manteniendo el `aria-label` claro en español).
- `"LOCK -X%"` / `PriceLockToken` visible al cliente → **`"Precio protegido -X%"`** (en `CategoryImmersionView`, `CartDrawer` y `CheckoutFlowModal`).
- Estados técnicos crudos de `Escrow` (`HELD_IN_ESCROW`, `IN_TRANSIT`, `DELIVERY_PIN_READY`, `RELEASED`, `DISPUTE_FROZEN`) en `DashboardView` y `OrderEscrowTracker` → muestra etiquetas legibles en español (**`Pago en custodia`**, **`En camino`**, **`Listo para entrega (PIN/QR)`**, **`Fondos liberados`**, **`En revisión`**) conservando el código interno solo como detalle secundario si aplica.
- Revisa también `Hotspots`, `Try-On` y `Badges` para asegurar que **ningún botón o etiqueta de cara al cliente quede en inglés**.

#### 3. Bolsa de Pedidos "Tu Selección" Más Ágil y Menos Saturada (`src/components/CartDrawer.tsx` + `TieredRewardBar.tsx`)
Aplica los principios de **Baymard Institute** para reducir carga cognitiva en el drawer del carrito:
- **Barra de progreso compacta arriba (`TieredRewardBar`):**
  - Reduce la tarjeta superior a una **franja limpia y delgada** (1 sola línea de estado + barra de progreso + los 3 hitos compactos `$80k · $160k · $250k`).
  - **Oculta por defecto el carrusel horizontal de *add-ons* `< $50.000`** detrás de un botón colapsable discreto **`[ + Completar envío gratis / ver recomendados ]`** dentro de la misma tarjeta, para que la lista de productos elegidos sea lo primero que vea el usuario sin tener que hacer scroll.
- **Cupones colapsables (Patrón Baymard):**
  - En lugar de mostrar el formulario grande + 3 píldoras de cupones ocupando espacio fijo, coloca un enlace/botón `ghost` compacto: **`"¿Tienes un cupón de descuento?"`** (si ya hay un cupón aplicado, muestra solo una línea limpia con el código activo y `[ Quitar ]`). Al expandirlo, aparecen el input y las píldoras rápidas (`WECOM30`, `VELOZA35`, `ENVIOGRATIS`).
- **Tarjetas de ítems limpias:** Muestra título limpio (usando `formatEditorialTitle`), variante, selector `- / +` compacto y total en `COP` con buen aire vertical.
- **Pie fijo ligero:** Muestra únicamente Subtotal, Descuento/Ahorro (si aplica), Envío y Total, con el único CTA primario: **`Finalizar compra · $XXX.XXX`**.

#### 4. Entorno de Descripción del Producto Más Limpio sin Quitar Funciones (`src/components/CategoryImmersionView.tsx`)
Reorganiza la columna de información del producto mediante **divulgación progresiva**:
- **Siempre visible (lo necesario para decidir en 5 segundos):**
  1. Código discreto + indicador de stock (`¡Últimas X unidades!`).
  2. Título limpio (`cleanTitle`) + Precio en `COP` con descuento.
  3. Píldora compacta de confianza: **`Tienda Oficial · Envío 24–48h · Garantía WECOM`**.
  4. Descripción editorial breve (máximo 2–3 líneas limpias).
- **Debajo, un bloque de pestañas editoriales `1px` (3 tabs compactos, 1 activo a la vez):**
  - **`[ Especificaciones ]`**: Lista de `specs` y referencia técnica interna.
  - **`[ Reseñas y Preguntas ]`**: Renderiza `ProductReviewsSection` (cero `0 (0)`).
  - **`[ Armar Set (-12%) ]`**: Resumen rápido y botón directo al `BundleBuilderModal` con este producto preseleccionado.
- De esta forma la ficha respira visualmente, el usuario no ve una pared larga de texto al entrar y todas las funciones siguen a un solo clic.

#### 5. Vista 3D Más Real y Funcional (`src/components/ProductStage3D.tsx`)
Eleva el visor `Vista 3D / 360°` para que se sienta como un **estudio interactivo real** tanto con modelos `.glb` como en el modo showroom de los 24 productos:
- **Escenario y profundidad física real:**
  - Añade una base/pedestal sutil de estudio con **sombra de contacto dinámica** que se desplaza y difumina en tiempo real según el ángulo de rotación `(rotateX, rotateY)`.
  - Implementa **3 ambientes de iluminación reales** seleccionables (`Estudio Día`, `Luz Cálida`, `Noche`) con reflejo especular suave que responde al puntero/giro y actualiza el entorno sin tapar el producto ni los textos.
  - Cuando el producto tenga múltiples variantes de color (`activeVariant.colorHex`), refleja un acento ambiental/etiqueta viva del acabado seleccionado sobre el visor 3D (y `variantName` en `<model-viewer>`).
- **Controles funcionales de cámara dentro del visor (barra inferior `1px` discreta):**
  - Botones de ángulo rápido: **`Frente`**, **`3/4`**, **`Perfil`**, botón **`Auto-giro 360°`** (pausa/reanuda, respetando `prefers-reduced-motion`) y control real de **Zoom (`-` / `1.0×` / `+` / `Restablecer`)** que funcione tanto con rueda/pinch dentro del visor como con clic.
- **Hotspots técnicos limpios:** Pines numerados de `1px` (`01`, `02`, `03`) que muestran la tarjeta técnica al hacer clic o hover en español y se cierran fácilmente al tocar fuera o pulsar `Escape`.

### VERIFICACIÓN FINAL
Al terminar, confirma y reporta:
1. Que la rueda del ratón en la landing (`EditorialColumnsGrid`) permite hacer *scroll* vertical natural sin cambiar de página accidentalmente.
2. Que no quedan textos visibles al comprador en inglés (`Explore`, `Drop in the basket`, `Watchlist`, estados crudos).
3. Que `CartDrawer` y `CategoryImmersionView` lucen mucho más limpios conservando todas sus funciones en pestañas/acordeones.
4. Que `npx tsc --noEmit`, `npx vitest run` y `npm run build` (`npm run check`) terminan en `exit 0`.
```
