# Prompts de Ejecución: Fases 3 y 4 — WECOM · Veloza (IA Local + PWA & Analítica Viva)

**Estado base confirmado (Fases 1 y 2 completadas):**
- Estética editorial arena (`#F5F1E8`), retícula `1px`, barra lateral fija (`56px`), Header compacto (`<= 100px`), grilla `01 / 02` (24 productos en `COP`), cupones y motor `ec_gamify_v1`.
- **Fase 1:** `lenis`, `motion` (`LazyMotion` + `layoutId`), `View Transitions API`, `haptics.ts` y cierre deslizando en carrito (`prefers-reduced-motion` respetado).
- **Fase 2:** Selector `FOTOS | VISTA 3D / 360° | LUZ: DÍA / NOCHE`, `@google/model-viewer` en *chunk* diferido y Showroom interactivo 2.5D/3D con zoom, brillo especular y *hotspots* de `1px`.

> **Instrucción de uso:** Copia y pega el **Prompt de Fase 3** en Google AI Studio. Cuando termine y lo valides en el navegador, copia y pega el **Prompt de Fase 4**.

---

## PROMPT FASE 3 — IA Local en el Navegador (Try-On 2.5D + Búsqueda Visual + Recomendador)

```markdown
Actúa como un **Principal Frontend AI Engineer & Creative Technologist** trabajando sobre mi aplicación existente **WECOM · Veloza** (React + TypeScript + Tailwind CSS, con las Fases 1 y 2 ya integradas).

### REGLAS ESTRICTAS (NO ROMPER LO EXISTENTE)
1. **NO reescribas** la estructura editorial (`#F5F1E8`, líneas `1px`, barra lateral `56px`, Header `<= 100px`), ni rompas los precios en `COP`, los cupones ni `ec_gamify_v1`.
2. **100% Client-Side y 60 FPS:** Toda inferencia pesada (MediaPipe / Transformers.js) debe cargarse **bajo demanda (lazy)** cuando el usuario active la función y ejecutarse con escalera de capacidades (**WebGPU → WASM SIMD → heurística local**), moviendo embeddings a un **Web Worker** para no congelar el hilo principal ni el scroll de `lenis`.
3. **Scroll seguro en modales:** Todo nuevo modal o panel (`TryOnModal`, resultados de búsqueda visual) debe incluir `data-lenis-prevent` en su contenedor desplazable.
4. Entrega código TypeScript estricto sin `any` y respeta `prefers-reduced-motion: reduce`.

### OBJETIVO DE LA FASE 3: INTELIGENCIA LOCAL CON CERO BACKEND

#### 1. Probador Virtual 2.5D en Vivo (`src/components/TryOnModal.tsx`)
- Instala `@mediapipe/tasks-vision` y cárgalo de forma diferida al abrir el botón **`[ PROBAR EN VIVO ]`** dentro de la ficha de producto (habilitado especialmente para **Optics & Film** y accesorios compatibles).
- Usa **`FaceLandmarker`** (478 puntos faciales) sobre `<video>` + `<canvas>` local (cero subida a servidores):
  - Calcula distancia interpupilar (escala) y ángulo de inclinación/rotación 3D de la cabeza (`roll` y `yaw` aproximado) para posicionar la silueta/overlay 2.5D del producto sobre el rostro en tiempo real.
  - Incluye **modo respaldo sin cámara**: si el usuario niega permisos o no tiene webcam, permite subir o elegir un retrato de prueba para probar el ajuste sobre imagen estática.
  - HUD editorial minimalista de `1px` con botón de **Captura rápida** (descarga PNG o previsualización) y botón directo **`Drop in the basket`** (conectado a `haptics.success()`).

#### 2. Búsqueda Visual por Foto en `CommandPalette` (`Ctrl+K` / `⌘K`)
- Crea un Web Worker dedicado (`src/workers/visualSearch.worker.ts`) usando `@huggingface/transformers` (carga diferida al primer uso, intentando `device: 'webgpu'` con fallback automático a `'wasm'`) para extraer *embeddings* visuales de una imagen subida por el usuario.
- Crea un mecanismo de respaldo determinístico ligero (similitud por paleta dominante + categoría/aspecto) por si el usuario está offline antes de cachear el modelo o si el dispositivo no soporta WebGPU/WASM rápido.
- Añade en el **Command Palette** existente un botón discreto **`Buscar por foto`** (input file + drag & drop):
  - Muestra barra de progreso editorial de `1px` durante la carga única del modelo.
  - Compara similitud coseno contra los productos del catálogo y muestra los **Top 4–6 resultados** ordenados por porcentaje de afinidad visual, abriendo su ficha con un clic.

#### 3. Motor de Recomendación Local (`src/utils/recommender.ts`)
- Registra localmente en `localStorage` (clave ligera `wecom_behavior_v1` con límite circular) las interacciones de sesión: categorías vistas, tiempo aproximado de permanencia en ficha y rango de precios en `COP` explorados.
- Usa estos pesos para:
  - Mostrar una fila o bloque sutil **"Curado para tu mirada"** / **"Para ti"** sin romper la grilla editorial `01 / 02`.
  - Reordenar dinámicamente los **add-ons en 1 clic** del drawer *"Tu Selección"* priorizando artículos afines que ayuden a completar el siguiente umbral de regalo (`$80.000` / `$160.000` / `$250.000`).

### VERIFICACIÓN FINAL
Al terminar, confirma:
1. Paquetes instalados (`@mediapipe/tasks-vision`, `@huggingface/transformers`).
2. Que el bundle inicial no descarga modelos de IA hasta que el usuario abre `Try-On` o `Buscar por foto`.
3. Que `npx tsc --noEmit` y `npm run build` pasan con `exit 0`.
```

---

## PROMPT FASE 4 — IndexedDB (`Dexie.js`), Analítica Viva en WECOM STORE y PWA Offline

```markdown
Actúa como un **Staff Frontend Architect & Offline-First Specialist** trabajando sobre mi aplicación existente **WECOM · Veloza** (React + TypeScript + Tailwind CSS, con las Fases 1, 2 y 3 ya integradas).

### REGLAS ESTRICTAS (NO ROMPER LO EXISTENTE)
1. **Compatibilidad total:** Conserva `ec_gamify_v1` en `localStorage` para no romper cupones, racha diaria, ruleta ni raspa y gana; usa **IndexedDB (`Dexie.js`)** como capa estructurada para catálogo escalable, órdenes históricas y analítica real.
2. **Estética intacta:** Mantén `#F5F1E8`, las divisiones `1px`, la barra lateral `56px`, el Header `<= 100px` y `data-lenis-prevent` en modales y drawers.
3. Entrega TypeScript estricto sin `any` y verifica que el build de producción compile limpio.

### OBJETIVO DE LA FASE 4: ESCALA (+200 SKUs), ANALÍTICA REAL Y PWA INSTALABLE

#### 1. Base de Datos Local Estructurada (`src/db/wecomDb.ts`)
- Instala `dexie` y `dexie-react-hooks`.
- Define la base `WecomVelozaDB` con tablas indexadas:
  - `products`: `id, category, priceCop, page, updatedAt` (siembra idempotente inicial con los 24 productos actuales, diseñada para soportar +200 SKUs con paginación y filtrado instantáneo).
  - `events`: `++id, type, productId, category, amountCop, timestamp` (`view_product`, `add_to_cart`, `coupon_applied`, `game_played`, `tryon_used`, `visual_search`, `checkout_completed`).
  - `orders`: `id, items, subtotalCop, discountCop, totalCop, couponCode, paymentMethod, createdAt`.
  - `searchLogs`: `++id, query, mode, resultsCount, timestamp`.

#### 2. Bus de Telemetría Real (`src/utils/analytics.ts`)
- Crea una función segura `trackEvent(event)` (no bloqueante, con `try/catch` para modos incógnito restrictivos) e intégrala en:
  - Apertura de ficha de producto (`view_product`).
  - Botón `Drop in the basket` (`add_to_cart`).
  - Aplicación de cupones en el drawer (`coupon_applied`).
  - Uso de Ruleta / Raspa y Gana / Minijuego Flash (`game_played`).
  - Apertura de Try-On o Búsqueda Visual (`tryon_used`, `visual_search`).
  - Confirmación del checkout simulado (`checkout_completed` + guardado de la orden en `db.orders`).

#### 3. Dashboard **WECOM STORE** Conectado en Vivo (`useLiveQuery`)
- Conecta la vista administrativa **WECOM STORE** directamente a `Dexie` mediante `useLiveQuery`:
  - **KPIs reales en tiempo real:** Ventas acumuladas (`COP`), número de órdenes, tasa de conversión (`checkout_completed / view_product`), ticket promedio y usos de cupones/gamificación.
  - **Gráfica semanal y Top Productos:** Calculados dinámicamente desde `db.events` y `db.orders` (si la base está recién creada, muestra un botón editorial discreto **`[ Sembrar datos de demostración ]`** y otro **`[ Limpiar analítica ]`** para probar al instante).
  - **Visor de Órdenes Recientes:** Lista de compras simuladas guardadas en IndexedDB con método (`Contraentrega` / `PSE`) y detalle en `COP`.

#### 4. App Instalable Offline (`vite-plugin-pwa`)
- Instala `vite-plugin-pwa` (como devDependency) y configúralo en `vite.config.ts`:
  - `manifest`: `name: "WECOM · Veloza"`, `short_name: "WECOM"`, `theme_color: "#F5F1E8"`, `background_color: "#F5F1E8"`, `display: "standalone"`.
  - Estrategia Workbox *Stale-While-Revalidate* / *CacheFirst* para assets estáticos, fuentes e imágenes de producto, manteniendo el App Shell operativo sin conexión.
- Añade en la barra lateral o menú un botón discreto **`Instalar App`** que escuche el evento `beforeinstallprompt` (y desaparezca si ya está instalada).

### VERIFICACIÓN FINAL
Al terminar, confirma:
1. Paquetes instalados (`dexie`, `dexie-react-hooks`, `vite-plugin-pwa`).
2. Que `npx tsc --noEmit` y `npm run build` pasan con `exit 0` generando el Service Worker (`sw.js` / `manifest.webmanifest`) en `dist/`.
3. Confirma que los modales y el Dashboard **WECOM STORE** conservan `data-lenis-prevent` y muestran datos actualizados al instante tras realizar una compra de prueba.
```
