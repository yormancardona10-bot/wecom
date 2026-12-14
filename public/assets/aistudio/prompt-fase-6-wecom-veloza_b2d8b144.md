# Prompt de Ejecución: Fase 6 — WECOM · Veloza (Tarjetas con Vista Previa Difuminada + Testing, Optimización y Despliegue)

**Estado base (Fases 1 a 5):**
- **Fase 1–2:** `#F5F1E8`, retícula `1px`, barra lateral `56px`, Header `<= 100px`, `lenis`, `LazyMotion` (`layoutId`), `View Transitions API`, `haptics.ts`, `@google/model-viewer` diferido y Showroom 2.5D/3D con `LUZ: DÍA / NOCHE` y *hotspots*.
- **Fase 3:** Probador Virtual 2.5D (`TryOnModal` con `@mediapipe/tasks-vision`), Búsqueda Visual en Web Worker (`@huggingface/transformers`) y `recommender.ts`.
- **Fase 4:** `Dexie.js` (`wecomDb.ts`), analítica en vivo en **WECOM STORE** (`useLiveQuery`) y **PWA offline** (`vite-plugin-pwa`).
- **Fase 5:** Chat de negociación con DLP + `PriceLockToken`, tracker de custodia *Escrow* con QR/PIN, Comparador `1px` y catálogo escalable a `+200 SKUs`.

> **Instrucción de uso:** Copia y pega el bloque completo en **Google AI Studio** para cerrar la **Fase 6**, incluyendo el nuevo efecto de **vista previa difuminada en reposo** para las tarjetas de producto.

---

## PROMPT FASE 6 — Vista Previa Difuminada en Tarjetas + Testing, Code-Splitting, a11y y Despliegue

```markdown
Actúa como un **Staff Frontend Reliability Engineer & Creative Technologist** realizando el pulido visual final, la auditoría técnica y el cierre de producción de **WECOM · Veloza** (React + TypeScript + Tailwind CSS, Fases 1 a 5 completadas).

### REGLAS ESTRICTAS
1. **NO alteres** la paleta editorial arena (`#F5F1E8`), las divisiones de `1px`, la barra lateral `56px`, el Header `<= 100px`, los precios en `COP`, los cupones, `ec_gamify_v1` ni las funcionalidades de las Fases 1–5.
2. Respeta `prefers-reduced-motion: reduce` en transiciones visuales y animaciones.
3. Todo cambio de optimización debe verificarse con métricas reales de build y tests pasando en `exit 0`.

---

### OBJETIVO DE LA FASE 6: VISTA PREVIA DIFUMINADA EN REPOSO + CALIDAD DE PRODUCCIÓN

#### 1. Tarjetas de Producto con Vista Previa Difuminada en Reposo (Sin Hover)
- Actualmente, en la grilla editorial de 4 columnas, el producto solo se revela completamente al pasar el ratón por encima (*hover*). Modifica las tarjetas/columnas para que **los productos se insinúen y se vean parcialmente sin tener que poner el ratón encima**:
  - **Estado en reposo (sin hover):** Muestra la imagen/tarjeta del producto de forma continua pero suavemente difuminada y translúcida (`filter: blur(6px)`, `opacity: 0.45` a `0.55`, y una leve escala `0.97` o velo editorial `#F5F1E8/35`), de modo que su silueta y colores se distingan a simple vista sin competir con la tipografía ni ensuciar el minimalismo `1px`.
  - **Estado `:hover` / `:focus-visible`:** Transición suave (`250ms–300ms ease-out`, desactivada o instantánea bajo `prefers-reduced-motion: reduce`) hacia **`blur(0px)`**, **`opacity: 1`**, el relleno de color sólido de la categoría y la tarjeta flotante inclinada `-3deg` tal como funciona ahora.
  - **Dispositivos táctiles (`@media (hover: none)`):** Reduce el difuminado en reposo (`blur(2.5px)` y `opacity: 0.72`) para que en móvil el usuario distinga claramente cada artículo sin depender del cursor.
  - **Rendimiento GPU:** Usa `transform` / `opacity` / `filter` de forma limpia sin provocar *layout shifts* (CLS = `0`) ni romper el `layoutId` de `LazyMotion` al abrir la ficha a pantalla completa.

#### 2. Suite de Tests Automatizados (`Vitest`)
- Configura `vitest` (y `fake-indexeddb` si aplica para Dexie) y añade scripts `"test"` y `"check"` (`tsc --noEmit && vitest run && npm run build`) en `package.json`.
- Escribe tests unitarios reales cubriendo:
  1. Cálculo de descuentos, umbrales escalonados (`$80.000` / `$160.000` / `$250.000`) y persistencia de `ec_gamify_v1`.
  2. Validación del filtro DLP anti-evasión y expiración de `PriceLockToken` (`15 min`).
  3. Lógica de `recommender.ts` (reordenamiento de *add-ons* por afinidad).
  4. Flujo de `wecomDb.ts` (`trackEvent`, creación de orden en *Escrow* y transición a `RELEASED`).

#### 3. Optimización de Chunks y Carga Inicial (`vite.config.ts`)
- Configura `build.rollupOptions.output.manualChunks` para separar limpiamente:
  - `vendor-react` (`react`, `react-dom`)
  - `vendor-motion` (`motion`, `lenis`)
  - `vendor-db` (`dexie`, `dexie-react-hooks`)
  - Manteniendo `@google/model-viewer`, `@mediapipe/tasks-vision` y `@huggingface/transformers` estrictamente en sus *chunks* diferidos (`lazy`).
- Añade `prefetch` inteligente al hacer hover sobre un producto de la grilla (precargando su imagen de alta resolución) y añade un modo de diagnóstico discreto activable por URL (`?perf=1`) que muestre FPS en vivo y tiempo de consulta a IndexedDB sin ensuciar la UI normal.

#### 4. Auditoría de Accesibilidad (`a11y`) y Teclado
- Verifica que todos los drawers y modales (`CommandPalette`, `TryOnModal`, `NegotiationDrawer`, `CompareModal`, *"Tu Selección"*) tengan:
  - `role="dialog"`, `aria-modal="true"` y `aria-labelledby`.
  - Gestión de foco al abrir/cerrar y cierre limpio con `Escape`.
  - `aria-live="polite"` para anuncios de prueba social, desbloqueo de escalones de regalo y alertas DLP.
- Verifica contraste de textos secundarios sobre `#F5F1E8` (especialmente ahora sobre las tarjetas con vista previa difuminada) y foco visible (`focus-visible:outline`) en todos los botones y tarjetas.

#### 5. Documentación y Guía de Despliegue
- Crea o actualiza:
  - `README.md`: Resumen de **WECOM · Veloza**, arquitectura 100% frontend, comandos (`dev`, `test`, `check`, `build`, `preview`) y despliegue en **Vercel / Cloudflare Pages / Netlify** (incluyendo cabeceras recomendadas para PWA y WebGPU/WASM).
  - `CONTROLS_AND_SHORTCUTS.md`: Atajos (`Ctrl+K` / `⌘K`, `Escape`, gestos táctiles, `?perf=1`) y códigos de cupones activos de prueba.

### VERIFICACIÓN FINAL
Al terminar, reporta:
1. Confirmación visual/técnica de que las tarjetas muestran la vista previa difuminada en reposo y pasan a nitidez total al hacer hover (con adaptación en pantallas táctiles y `prefers-reduced-motion`).
2. Resultado de `npm run check` (`tsc --noEmit` + `vitest run` + `npm run build`).
3. Desglose de tamaños de los *chunks* en `dist/assets/` confirmando que los módulos 3D e IA no están en el bundle principal.
4. Confirmación de que el Service Worker de la PWA y los tests pasan al 100%.
```
