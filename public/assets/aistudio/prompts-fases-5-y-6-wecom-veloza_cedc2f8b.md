# Prompts de Ejecución: Fases 5 y 6 — WECOM · Veloza (Escrow/Negociación + Escala +200 SKUs + Auditoría de Producción)

**Estado base (Fases 1 a 4):**
- **Fase 1–2:** `#F5F1E8`, retícula `1px`, barra lateral `56px`, Header `<= 100px`, `lenis`, `LazyMotion` (`layoutId`), `View Transitions API`, `haptics.ts`, `@google/model-viewer` diferido y Showroom 2.5D/3D con `LUZ: DÍA / NOCHE` y *hotspots*.
- **Fase 3:** Probador Virtual 2.5D (`TryOnModal` con `@mediapipe/tasks-vision`), Búsqueda Visual en Web Worker (`@huggingface/transformers`) y `recommender.ts`.
- **Fase 4:** `Dexie.js` (`wecomDb.ts`), analítica en vivo en **WECOM STORE** (`useLiveQuery`) y **PWA offline** (`vite-plugin-pwa`).

> **Instrucción de uso:** Copia y pega el **Prompt de Fase 5** en Google AI Studio una vez hayas validado las Fases 3 y 4. Cuando termine, ejecuta el **Prompt de Fase 6** para cerrar pruebas, rendimiento y despliegue.

---

## PROMPT FASE 5 — Negociación & Escrow Interactivo + Comparador Editorial + Escala (+200 SKUs)

```markdown
Actúa como un **Principal Product Engineer & Full-Stack Frontend Architect** trabajando sobre mi aplicación existente **WECOM · Veloza** (React + TypeScript + Tailwind CSS, con las Fases 1 a 4 ya integradas).

### REGLAS ESTRICTAS (NO ROMPER LO EXISTENTE)
1. **Identidad intacta:** Conserva `#F5F1E8`, divisiones `1px`, barra lateral `56px`, Header `<= 100px`, precios en `COP`, `ec_gamify_v1` y la base `Dexie` (`wecomDb.ts`).
2. **Scroll y accesibilidad:** Todo nuevo modal o drawer debe llevar `data-lenis-prevent`, soporte de cierre con `Escape` y respetar `prefers-reduced-motion: reduce`.
3. **100% Frontend:** Todas las simulaciones (chat vendedor, `PriceLockToken`, estados *Escrow* y lote +200 SKUs) deben correr localmente en `Dexie.js` / `localStorage` sin requerir servidores externos.
4. Entrega TypeScript estricto sin `any`.

### OBJETIVO DE LA FASE 5: MECÁNICAS DE MARKETPLACE DE ALTA CONVERSIÓN Y ESCALA REAL

#### 1. Chat de Negociación, DLP Anti-Evasión y `PriceLockToken` (`src/components/NegotiationDrawer.tsx`)
- Añade en la vista de detalle de producto un botón editorial secundario **`[ HACER OFERTA ]`** junto a `Drop in the basket`.
- Al abrir `NegotiationDrawer` (con `data-lenis-prevent`):
  - Simula un hilo de negociación contextual vinculado al `product.id` y al vendedor curado de la categoría (con respuesta automática realista en `600–1200 ms`).
  - **Oferta / Contraoferta:** El usuario puede proponer un monto en `COP` (o elegir `-10%`, `-15%`). Si la oferta está dentro del margen razonable (`>= 82%` del precio), el vendedor acepta o envía una contraoferta; al aceptar, se genera un **`PriceLockToken`** válido por **15 minutos** con cuenta regresiva visible que bloquea ese precio exclusivo al añadir el producto a *"Tu Selección"*.
  - **Filtro DLP Anti-Evasión en el Cliente:** Detecta patrones de contacto externo (teléfonos, `wa.me`, `t.me`, `@usuario`, correos o números disfrazados) antes de enviar el mensaje, mostrando una alerta editorial clara (*"Por tu garantía Escrow, las negociaciones y pagos deben permanecer dentro de WECOM · Veloza"*).

#### 2. Ciclo de Custodia (*Escrow*) y Entrega con QR/PIN en Órdenes (`src/components/OrderEscrowTracker.tsx`)
- Extiende el visor de órdenes guardadas en `db.orders` (accesible desde Perfil / *WECOM STORE*) para mostrar la línea de tiempo interactiva del **Escrow**:
  - `HELD_IN_ESCROW` (pago retenido) → `IN_TRANSIT` → `DELIVERY_PIN_READY` (código PIN de 6 dígitos + QR SVG determinístico generado en cliente) → `RELEASED` (fondos liberados) o `DISPUTE_FROZEN`.
- Incluye botones de demostración en el tracker (**`[ Simular llegada ]`**, **`[ Validar PIN y liberar Escrow ]`**, **`[ Abrir disputa de prueba ]`**) que actualizan el registro en `Dexie` en tiempo real y disparan `haptics.success()` y `trackEvent`.

#### 3. Comparador Editorial de `1px` (`src/components/CompareTray.tsx` + `CompareModal.tsx`)
- Permite marcar hasta **3 productos** con un icono/botón discreto **`[ ± Comparar ]`** en la grilla o ficha de detalle.
- Muestra una píldora flotante minimalista en la esquina inferior (sin tapar el botón de carrito) que abre una tabla comparativa `1px` en `#F5F1E8`: precio en `COP`, categoría, variantes disponibles, especificaciones/hotspots clave y banda de mercado sugerida (`P25 / P50 / P75`), con botón directo `Drop in the basket` en cada columna.

#### 4. Prueba de Escala Real (+200 SKUs en `Dexie.js`)
- Añade en el Dashboard **WECOM STORE** una sección de utilidades de catálogo:
  - **`[ Poblar catálogo a 200+ SKUs ]`** (genera variantes editoriales realistas distribuidas en las 8 categorías con paginación dinámica `01 / 02 / ... / N` en la grilla sin degradar FPS).
  - **`[ Restaurar 24 SKUs base ]`** para volver al catálogo curado original en 1 clic.
- Asegúrate de que la grilla de 4 columnas y `CommandPalette` (`Ctrl+K`) paginen/filtren usando índices de `Dexie` para mantener `< 16 ms` por cuadro.

### VERIFICACIÓN FINAL
Al terminar, confirma:
1. Que `PriceLockToken` aplica el precio negociado únicamente al ítem correspondiente dentro del carrito y convive sin conflictos con los cupones (`WECOM30`, `VELOZA35`, etc.).
2. Que al poblar +200 SKUs el cambio de página (`View Transitions`) y el buscador `Ctrl+K` siguen instantáneos.
3. Que `npx tsc --noEmit` y `npm run build` terminan en `exit 0`.
```

---

## PROMPT FASE 6 — Testing Automatizado, Code-Splitting, Accesibilidad (a11y) y Listo para Despliegue

```markdown
Actúa como un **Staff Frontend Reliability Engineer & Performance Architect** realizando la auditoría y cierre de producción de **WECOM · Veloza** (React + TypeScript + Tailwind CSS, Fases 1 a 5 completadas).

### REGLAS ESTRICTAS
1. **NO alteres** el diseño visual `#F5F1E8`, ni elimines funcionalidades de las Fases 1–5.
2. Todo cambio de optimización debe verificarse con métricas reales de build y tests pasando en `exit 0`.

### OBJETIVO DE LA FASE 6: CALIDAD DE PRODUCCIÓN, PRUEBAS Y DESPLIEGUE

#### 1. Suite de Tests Automatizados (`Vitest`)
- Configura `vitest` (si no está instalado) y añade scripts `"test"` y `"check"` (`tsc --noEmit && vitest run && npm run build`) en `package.json`.
- Escribe tests unitarios reales (usando `fake-indexeddb` si aplica para Dexie) cubriendo:
  1. Cálculo de descuentos, umbrales escalonados (`$80.000` / `$160.000` / `$250.000`) y persistencia de `ec_gamify_v1`.
  2. Validación del filtro DLP anti-evasión y expiración de `PriceLockToken` (`15 min`).
  3. Lógica de `recommender.ts` (reordenamiento de *add-ons* por afinidad).
  4. Flujo de `wecomDb.ts` (`trackEvent`, creación de orden en `Escrow` y transición a `RELEASED`).

#### 2. Optimización de Chunks y Carga Inicial (`vite.config.ts`)
- Configura `build.rollupOptions.output.manualChunks` para separar limpiamente:
  - `vendor-react` (`react`, `react-dom`)
  - `vendor-motion` (`motion`, `lenis`)
  - `vendor-db` (`dexie`, `dexie-react-hooks`)
  - Manteniendo `@google/model-viewer`, `@mediapipe/tasks-vision` y `@huggingface/transformers` estrictamente en sus *chunks* diferidos (`lazy`).
- Añade `prefetch` inteligente al hacer hover sobre un producto de la grilla (precargando su imagen de alta resolución) y añade un modo de diagnóstico discreto activable por URL (`?perf=1`) que muestre FPS en vivo y tiempo de consulta a IndexedDB sin ensuciar la UI normal.

#### 3. Auditoría de Accesibilidad (`a11y`) y Teclado
- Verifica que todos los drawers y modales (`CommandPalette`, `TryOnModal`, `NegotiationDrawer`, `CompareModal`, *"Tu Selección"*) tengan:
  - `role="dialog"`, `aria-modal="true"` y `aria-labelledby`.
  - Gestión de foco al abrir/cerrar y cierre limpio con `Escape`.
  - `aria-live="polite"` para anuncios de prueba social, desbloqueo de escalones de regalo y alertas DLP.
- Verifica contraste de textos secundarios sobre `#F5F1E8` y foco visible (`focus-visible:outline`) en todos los botones y tarjetas.

#### 4. Documentación y Guía de Despliegue
- Crea o actualiza:
  - `README.md`: Resumen de **WECOM · Veloza**, arquitectura 100% frontend, comandos (`dev`, `test`, `check`, `build`, `preview`) y despliegue en **Vercel / Cloudflare Pages / Netlify** (incluyendo cabeceras recomendadas para PWA y WebGPU/WASM).
  - `CONTROLS_AND_SHORTCUTS.md`: Atajos (`Ctrl+K` / `⌘K`, `Escape`, gestos táctiles, `?perf=1`) y códigos de cupones activos de prueba.

### VERIFICACIÓN FINAL
Al terminar, reporta:
1. Resultado de `npm run check` (`tsc --noEmit` + `vitest run` + `npm run build`).
2. Desglose de tamaños de los *chunks* en `dist/assets/` confirmando que los módulos 3D e IA no están en el bundle principal.
3. Confirmación de que el Service Worker de la PWA y los tests pasan al 100%.
```
