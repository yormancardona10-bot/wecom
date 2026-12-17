# Historial Completo de Módulos, Fases y Detalles Técnicos — WECOM · Veloza

> Documento consolidado de todo lo construido desde el inicio del proyecto hasta la versión actual **100% Frontend** (`React 19 + TypeScript + Vite + Tailwind CSS v4`).  
> **Verificación del código base:** `tsc --noEmit`, `vitest run` (7 archivos / 27 pruebas) y `vite build` (PWA con `dist/sw.js`).

---

## 1. Arquitectura General y Stack Implementado

- **Estética y Layout Base:** Lienzo editorial arena (`#F5F1E8`), retícula divisoria `1px`, barra lateral fija de `56px` en escritorio (`SlimRail`), cabecera compacta de 2 niveles (`<= 100px`) y precios en pesos colombianos (`COP`, formato `$49.900`).
- **Animación y Física:** `Motion` (`LazyMotion` + `domAnimation` + `layoutId`), `Lenis` (scroll suave desactivado en modales mediante `data-lenis-prevent`), `View Transitions API` y micro-vibración háptica (`navigator.vibrate`).
- **IA y 3D 100% Client-Side (Carga Diferida):** `@google/model-viewer` + Showroom 2.5D/3D procedural, `@mediapipe/tasks-vision` (`FaceLandmarker` 478 puntos), `@huggingface/transformers` en Web Worker (WebGPU / WASM + respaldo cromático) y `Web Audio API`.
- **Persistencia Local Híbrida:**
  - `localStorage`: estado de tienda y carrito (`wecom_veloza_store_v1`), gamificación (`ec_gamify_v1`), comportamiento/recomendador (`wecom_behavior_v1`) y audio táctil (`wecom_sfx_enabled`).
  - `IndexedDB` vía **Dexie.js** (`WecomVelozaDB` v3): tablas `products`, `events`, `orders`, `searchLogs` y `favorites`.
- **PWA Offline:** `vite-plugin-pwa` (Workbox) con `manifest.webmanifest`, precaché del App Shell y caché `StaleWhileRevalidate` / `CacheFirst` para imágenes y fuentes.

---

## 2. Evolución Cronológica Completa (Desde el Origen hasta Hoy)

### Etapa 0 — Fundación Visual y Catálogo Editorial-Comercial (`Veloza` + `WECOM`)
- **Identidad de 8 Categorías en 2 Páginas (`01 / 02`):**
  - Página 1: `01 Tech Core` (`#0F1D3A`), `02 Moda Atelier` (`#9E1B32`), `03 Electro Lab` (`#C84B28`), `04 Living Objects` (`#1E3528`).
  - Página 2: `05 Footwear Studio` (`#2C1E30`), `06 Optics & Film` (`#163038`), `07 Carry & Travel` (`#5C4028`), `08 Botanic Lab` (`#283324`).
- **Catálogo Base Curado:** 24 productos (`3` por categoría) con variantes de talla/color/capacidad, precios tachados, porcentajes de descuento, conteo de vistas/ventas, marcas de agua tipográficas gigantes y 12 imágenes locales en `src/assets/images/`.
- **Navegación y Pantallas Base:**
  - `SlimRail.tsx`: barra lateral izquierda fija (`56px`) en desktop con logo vertical **WECOM**, menú de índice/herramientas, perfil y bolsa.
  - `EditorialColumnsGrid.tsx`: grilla de 4 columnas interactivas con relleno sólido al hover y tarjeta flotante inclinada `-3deg`.
  - `VelozaFlashGrid.tsx`: vista rápida filtrada para ofertas relámpago, top ventas, categorías y `< $50.000 COP`.
  - `CategoryImmersionView.tsx`: inmersión a pantalla completa por categoría con selector de producto, variantes, ángulos, cantidad y botón `Drop in the basket`.
  - `CartDrawer.tsx`: panel lateral *"Tu Selección"* con cálculo en tiempo real en COP, ahorro acumulado, cupones y eliminación de ítems.
  - `DashboardView.tsx`: panel *"WECOM STORE"* con KPIs, gráfica semanal, top productos y órdenes.
  - `LiveSocialProofToast.tsx` y `WelcomeModal.tsx`: prueba social rotativa discreta y modal de bienvenida/perfil.

### Etapa 1 — Header Compacto (`<= 100px`) y Motor de Gamificación (`ec_gamify_v1`)
- **`CompactHeader.tsx` + `useScrollDirection.ts`:** consolidación en 2 niveles (`54px–56px` Nivel 1 + `40px–44px` Nivel 2) con *Smart Hide-on-Scroll* sin *layout shift* (`CLS = 0`).
- **`CommandPaletteModal.tsx`:** buscador instantáneo accesible con `Ctrl+K` / `⌘K`, flechas `↑/↓`, `Enter`, búsquedas en tendencia, historial reciente y acceso rápido a categorías/cupones.
- **`useGamificationStore.ts` (`ec_gamify_v1`):**
  - `TieredRewardBar.tsx`: barra de progreso escalonado en el carrito (`$80.000` Envío Gratis → `$160.000` 10% Extra → `$250.000` Caja Misteriosa) con disparo de confeti editorial (`canvas-confetti`).
  - `DailyStreakWidget.tsx`: check-in diario de 7 días con puntos y cupones desbloqueables (`RACHA15` en día 3, `RACHA30` en día 7).
  - `ScratchCardModal.tsx`: tarjeta Raspa y Gana sobre `<canvas>` (`globalCompositeOperation = 'destination-out'`, umbral `>= 45%`) con premios `SCRATCH10` / `SCRATCH15`.
  - `MysteryBoxModal.tsx`: caja misteriosa de 3 estados (`idle → shaking → revealed`) con premio VIP (`MYSTERY35`).
  - `CouponCatchGame.tsx`: minijuego de habilidad de 5 segundos (1 intento cada 24 h) para atrapar fichas y ganar `FLASH25`.
  - `GamificationHubModal.tsx`: centro unificado de recompensas, rachas, juegos y cupones activos.

### Fase 1 — Experiencia Táctil, Motion y Micro-interacciones (60 FPS)
- **`SmoothScrollProvider.tsx`:** integración de `Lenis` (`lerp: 0.1`, `smoothWheel: true`) respetando `prefers-reduced-motion: reduce` y contenedores `data-lenis-prevent`.
- **Transiciones Compartidas (`Motion`):** `LazyMotion` en `App.tsx` + `layoutId` entre la grilla y la ficha inmersiva, más gesto táctil de arrastre horizontal para cerrar `CartDrawer`.
- **`src/utils/viewTransition.ts`:** transiciones editoriales entre páginas `01 ↔ 02` y filtros usando `document.startViewTransition` con respaldo instantáneo.
- **`src/utils/haptics.ts`:** pulsos hápticos (`tap`, `success`, `reward`, `tick`) desactivados automáticamente bajo `prefers-reduced-motion`.

### Fase 2 — Showroom 3D Interactivo Diferido (`ProductStage3D.tsx`)
- **Carga Diferida (`React.lazy`):** `@google/model-viewer` se carga únicamente al pulsar `VISTA 3D / 360°`, sin pesar en la grilla inicial.
- **Respaldo Procedural 2.5D/3D:** cuando un SKU no tiene `.glb` externo, ofrece órbita interactiva por arrastre (`rotateX / rotateY`), zoom `1x → 1.75x`, brillo especular dinámico y sombra reactiva para el 100% de los productos.
- **Controles Editoriales:** selector `[ FOTOS ]` | `[ VISTA 3D / 360° ]`, selector `[ LUZ: DÍA / NOCHE ]` y pines técnicos interactivos `1px` (`hotspots`) en productos de *Tech Core*, *Footwear Studio*, *Optics & Film* y *Electro Lab*.

### Fase 3 — Inteligencia Local en el Navegador (Cero Backend)
- **Probador Virtual 2.5D (`TryOnModal.tsx` + `mediapipeConsoleGuard.ts`):**
  - Carga diferida de `@mediapipe/tasks-vision` (`FaceLandmarker`, 478 puntos faciales) para alinear gafas y accesorios sobre `<video>` + `<canvas>` en tiempo real.
  - Incluye modo respaldo con retratos estáticos/foto subida, captura PNG, botón directo `Drop in the basket` y filtro silencioso para mensajes `INFO` inofensivos de TFLite XNNPACK.
- **Búsqueda Visual por Foto (`src/workers/visualSearch.worker.ts`):**
  - Web Worker dedicado con `@huggingface/transformers` (WebGPU → WASM) para extraer *embeddings* visuales y ordenar resultados por similitud coseno dentro de `CommandPaletteModal`, con respaldo determinístico por paleta cromática si está offline.
- **Motor de Recomendación Local (`src/utils/recommender.ts`):**
  - Registra afinidades de sesión en `wecom_behavior_v1` para reordenar sugerencias *"Para ti"* y *add-ons* en 1 clic del carrito.

### Fase 4 — Base de Datos `Dexie.js`, Analítica Viva y PWA Instalable
- **`src/db/wecomDb.ts` (`WecomVelozaDB`):** esquema indexado en IndexedDB con siembra automática idempotente de productos.
- **`src/utils/analytics.ts`:** bus de eventos no bloqueante (`view_product`, `add_to_cart`, `coupon_applied`, `game_played`, `tryon_used`, `visual_search`, `checkout_completed`, `negotiation_started`, `price_lock_accepted`, `escrow_updated`, `bundle_added`, `product_published`).
- **Dashboard en Vivo (`DashboardView.tsx`):** conectado mediante `useLiveQuery` para calcular ventas, órdenes, conversión, ticket promedio, gráfica semanal, top productos y utilidades de demostración (*Sembrar analítica* / *Limpiar analítica*).
- **PWA Offline (`vite.config.ts` + `usePWAInstall.ts` + `PWAInstallButton.tsx`):** generación de `manifest.webmanifest`, Service Worker `sw.js` e indicador discreto de instalación (`beforeinstallprompt` + guía iOS).

### Fase 5 — Negociación, Custodia Escrow, Comparador `1px` y Escala a 216+ SKUs
- **Negociación y Filtro DLP (`NegotiationDrawer.tsx` + `src/utils/negotiation.ts`):**
  - Botón `Hacer oferta` en ficha de producto, contraoferta automática del taller (`>= 82%`), emisión de tokens `PriceLockToken` válidos por 15 minutos compatibles con cupones, y detector DLP anti-evasión (bloquea teléfonos, `wa.me`, `t.me`, `@usuario` y correos).
- **Ciclo de Custodia Escrow (`OrderEscrowTracker.tsx` + `src/utils/qrSvg.ts`):**
  - Flujo completo `HELD_IN_ESCROW` → `IN_TRANSIT` → `DELIVERY_PIN_READY` → `RELEASED` / `DISPUTE_FROZEN` con PIN determinístico de 6 dígitos y matriz QR 21×21 en SVG puro sin librerías externas.
- **Comparador Editorial (`CompareTray.tsx` + `CompareModal.tsx`):**
  - Comparación simultánea de hasta 3 productos con precios COP, variantes, especificaciones y bandas de mercado (`P25 / P50 / P75`).
- **Escala de Catálogo (`seedScaledCatalog200` / `restoreBaseCatalog24`):**
  - Generación en 1 clic de **216 SKUs** (`24 base + 192 ediciones`) distribuidos en las 8 categorías con paginación dinámica y búsqueda instantánea en `Dexie`.

### Fase 6 — Tarjetas Difuminadas en Reposo, Testing, Code-Splitting, a11y y Documentación
- **Vista Previa Difuminada en Reposo:** las columnas de `EditorialColumnsGrid.tsx` muestran la pieza insinuada en reposo (`blur(6px)` / `opacity: 0.52`, reducido en dispositivos táctiles `hover: none`) y revelan nitidez total (`blur(0px)`) al hacer hover o foco.
- **Code-Splitting y Rendimiento (`vite.config.ts`, `prefetch.ts`, `PerfDiagnosticsOverlay.tsx`):**
  - Chunks separados `vendor-react`, `vendor-motion` y `vendor-db`, dejando 3D e IA estrictamente diferidos.
  - Precarga inteligente de imágenes al hover y monitor `?perf=1` con FPS en vivo, latencia de IndexedDB y conteo de SKUs.
- **Accesibilidad (`useDialogA11y.ts`):** gestión de foco, cierre con `Escape`, `role="dialog"`, `aria-modal="true"` y regiones `aria-live="polite"`.
- **Suite Vitest + Documentación:** pruebas con `fake-indexeddb` + `README.md` y `CONTROLS_AND_SHORTCUTS.md`.

### Fases 7 y 8 — Lupa Macro `2.2×`, Audio Procedural, Bundles `-12%`, Snap-to-List, Watchlist y Portabilidad JSON
- **`OpticalLoupe.tsx`:** lupa óptica macro `2.2×` con retícula `1px` y coordenadas `X:% Y:%` sobre el modo `FOTOS` (compatible con mouse y táctil).
- **`src/utils/soundFx.ts`:** motor de audio táctil procedural con `Web Audio API` (ticks, drop, reward) y conmutador `[ SFX ] / MUTE` persistido en `wecom_sfx_enabled`.
- **`BundleBuilderModal.tsx` + `src/utils/bundle.ts`:** armador de sets de 2 o 3 piezas de categorías distintas con aplicación automática del cupón `SET12` (`12% extra`).
- **`SellerPublishModal.tsx` + `src/utils/imageProcessor.ts`:** publicador *Snap-to-List* local que comprime imágenes a WebP sin metadatos EXIF, extrae el color dominante para sugerir categoría, calcula bandas `P25 / P50 / P75` e inserta el producto en `Dexie`.
- **`WatchlistModal.tsx` + `src/utils/watchlist.ts`:** lista de favoritos persistida en `wecomDb.favorites` con detección automática de alertas `[ BAJÓ DE PRECIO ]`.
- **`src/utils/snapshot.ts`:** exportación e importación validada de *Snapshots* `.json` completos (`Dexie` + `ec_gamify_v1` + `wecom_veloza_store_v1` + `wecom_sfx_enabled`).

### Fase 9 — Reorganización UX de Botones (Baymard, Ley de Fitts y Ley de Hick)
- **`src/components/ui/ActionButton.tsx`:** estandarización de variantes (`primary`, `secondary`, `ghost`, `danger`, `pill-filter`) con áreas táctiles mínimas `44×44px` en móvil, separación `>= 8px` y regla de **1 solo botón `primary` por punto de decisión**.
- **Ficha de Producto en 3 Zonas UX:**
  1. Cabecera de utilidades (`Watchlist`, `± Comparar`, `Cerrar`).
  2. Barra de inspección del visor (`FOTOS | VISTA 3D / 360°` + controles contextuales `Lupa 2.2×`, `Luz`, `Probar en vivo`).
  3. Bloque de conversión (`Drop in the basket` como único `primary` + `Hacer oferta` como `secondary`) con barra sticky inferior en móvil.

### Fase 10 — Conversión `< $50.000 COP`, Tiendas Oficiales y Regla "Cero `0 (0)`"
- **`src/utils/catalogFormatters.ts`:** normalizador `formatEditorialTitle` (limpia códigos de bodega/referencia como `ref` o `sku` llevándolos a especificaciones) y `getCardStatusBadge` (prohíbe mostrar `0 (0)` en productos sin reseñas, priorizando `BAJÓ DE PRECIO`, `< $50K`, `ENVÍO 24H` o `NUEVO DROP`).
- **Colección `< $50.000 COP`:** integración de productos curados bajo `$50.000` en las categorías y priorización de *add-ons* `< $50k` en `CartDrawer`.
- **`src/data/officialStores.ts` + `OfficialStoresModal.tsx`:** directorio de 4 Tiendas Oficiales Verificadas (*Atelier Bogotá*, *Studio Medellín*, *Optics Lab CO*, *Botanic House*) con sello KYC/Pro, SLA `24–48h`, mediana de respuesta y filtro directo en la grilla.

### Fases 11 y 12 — Checkout Baymard, Sub-filtros, Reseñas Verificadas, Concierge In-App y Garantías
- **`CheckoutFlowModal.tsx` + `src/utils/checkout.ts`:** checkout en 2 pasos (`01. ENVÍO Y CIUDAD` → `02. PAGO PROTEGIDO ESCROW`), cálculo transparente de envío antes de pedir pago (`$0` automático desde `$80.000 COP` o `ENVIOGRATIS`), validación *inline* `onBlur` (nombre, celular 10 dígitos, dirección) y métodos `PSE`, `Nequi / Daviplata`, `Tarjeta` y `Contraentrega`.
- **`SubcategoryBar.tsx` + `src/utils/subcategoryFilters.ts`:** sub-filtros dinámicos con conteo real (nunca muestra facetas con `0` resultados) y selector de ordenamiento (`Curados`, `Menor precio COP`, `Mayor precio COP`, `Mejor valorados`).
- **`ProductReviewsSection.tsx` + `src/utils/reviews.ts`:** reseñas con insignia `Compra Escrow Verificada` o estado positivo `Drop Recién Curado · Garantía Escrow 100%` con acceso a pregunta directa protegida por DLP.
- **`HelpConciergeDrawer.tsx` + `src/utils/helpFaq.ts`:** concierge in-app con 3 pestañas (*Respuestas Rápidas*, *Mis Órdenes y Escrow*, *Garantía WECOM*) para resolver soporte, PIN/QR y mediación sin sacar al usuario a WhatsApp.
- **`TrustFooterStrip.tsx`:** franja editorial `1px` al pie de la grilla con los 4 pilares de confianza (*Custodia Escrow 100%*, *Despacho 24–48h*, *Inspección 3D & Try-On*, *Soporte In-App*).

### Pulidos UX Finales — Jerarquía de Header, Tabs Planas y Comodidad Visual Global
- **Limpieza de Cabecera y `SubcategoryBar.tsx`:** eliminación de filtros duplicados (`< $50.000`, `Relámpago`, `Tiendas Oficiales`) entre niveles; conversión de la barra de sub-filtros en pestañas planas (`role="tablist"`) con subrayado animado de `2px` (`layoutId`) y selector `ghost` de ordenamiento.
- **Pulido Global de Botones:** bordes suaves (`border-[#1A1816]/20`), menor carga de mayúsculas forzadas en utilidades, respiro horizontal consistente y aplicación uniforme de `ActionButton` en tarjetas, ficha, carrito, checkout, modales y `DashboardView`.

---

## 3. Inventario Completo de Módulos Actuales en `src/`

### 3.1. Componentes (`src/components/` — 37 archivos)
| Módulo | Función Principal |
| :--- | :--- |
| `ui/ActionButton.tsx` | Sistema unificado de botones (`primary`, `secondary`, `ghost`, `danger`, `pill-filter`) con accesibilidad y física `whileTap`. |
| `CompactHeader.tsx` | Cabecera sticky de 2 niveles (`<= 100px`) con buscador `Ctrl+K`, píldora de puntos/temporizador y *Smart Hide-on-Scroll*. |
| `SlimRail.tsx` | Barra lateral fija (`56px`) en desktop y menú drawer con acceso a categorías, Watchlist, Bundles, Publicar, Ayuda y Dashboard. |
| `SubcategoryBar.tsx` | Pestañas planas contextuales (`role="tablist"`) sin facetas vacías y selector de ordenamiento en COP/rating. |
| `EditorialColumnsGrid.tsx` | Grilla editorial de 4 columnas con vista previa difuminada en reposo, hover sólido y tarjeta inclinada `-3deg`. |
| `VelozaFlashGrid.tsx` | Grilla rápida por filtros (`Ofertas Relámpago`, `Top Ventas`, `< $50.000`, Tienda Oficial o categoría) con paginación. |
| `CategoryImmersionView.tsx` | Ficha de producto full-screen en 3 zonas UX con variantes, stock, galería, 3D, Try-On, reseñas, oferta y compra. |
| `ProductStage3D.tsx` | Visor `3D / 360°` diferido (`@google/model-viewer`) + Showroom 2.5D/3D procedural, luz `DÍA / NOCHE` y hotspots `1px`. |
| `OpticalLoupe.tsx` | Lupa macro `2.2×` interactiva con retícula de precisión sobre fotografías del producto. |
| `ProductReviewsSection.tsx` | Reseñas verificadas por Escrow o estado `Drop Recién Curado` libre de contadores `0 (0)`. |
| `TryOnModal.tsx` | Probador virtual 2.5D con cámara (`@mediapipe/tasks-vision`) y modo respaldo con retrato estático. |
| `NegotiationDrawer.tsx` | Chat de negociación con filtro DLP anti-evasión y emisión de `PriceLockToken` (15 min). |
| `CompareTray.tsx` / `CompareModal.tsx` | Bandeja flotante y tabla comparativa editorial `1px` (hasta 3 productos + bandas `P25 / P50 / P75`). |
| `CartDrawer.tsx` | Drawer deslizable *"Tu Selección"* con cupones, tokens negociados, *add-ons* `< $50k` y resumen en COP. |
| `TieredRewardBar.tsx` | Barra de 3 hitos progresivos (`$80k`, `$160k`, `$250k`) con confeti y desbloqueo de envío/descuento/caja misteriosa. |
| `CheckoutFlowModal.tsx` | Checkout progresivo de 2 pasos (Envío transparente + Pago Escrow) con validación inline `onBlur`. |
| `OrderEscrowTracker.tsx` | Línea de tiempo interactiva de custodia Escrow con PIN de 6 dígitos, QR SVG determinístico y disputa de prueba. |
| `DashboardView.tsx` | Panel administrativo **WECOM STORE** conectado en vivo a `Dexie` (`useLiveQuery`), escala a 216 SKUs y Snapshots JSON. |
| `HelpConciergeDrawer.tsx` | Centro de ayuda in-app (FAQ instantáneo, Órdenes/Escrow y Garantías WECOM) sin derivar a WhatsApp. |
| `OfficialStoresModal.tsx` | Directorio de las 4 Tiendas Oficiales Verificadas con SLA `24–48h` y filtro por tienda. |
| `BundleBuilderModal.tsx` | Armador de sets multi-categoría (2–3 productos) con cupón automático `SET12` (`12%` extra). |
| `SellerPublishModal.tsx` | Publicador local *Snap-to-List* con compresión WebP sin EXIF e inserción directa en `Dexie`. |
| `WatchlistModal.tsx` | Lista de favoritos en `Dexie` con detección de alertas `BAJÓ DE PRECIO`. |
| `CommandPaletteModal.tsx` | Buscador global `Ctrl+K` / `⌘K` indexado en `Dexie` + búsqueda visual por foto en Web Worker. |
| `GamificationHubModal.tsx` | Hub unificado de puntos, racha diaria, cupones desbloqueados y acceso a minijuegos. |
| `DailyStreakWidget.tsx` | Widget de check-in diario de 7 días con recompensas acumulativas. |
| `ScratchCardModal.tsx` | Tarjeta Raspa y Gana en `<canvas>` HTML5 con premios diarios. |
| `MysteryBoxModal.tsx` | Caja Misteriosa animada desbloqueada por umbral del carrito. |
| `CouponCatchGame.tsx` | Minijuego Flash de 5 segundos para capturar cupones/puntos. |
| `WelcomeModal.tsx` | Modal de perfil e identidad del comprador (`WECOM ID`) con acceso rápido al Dashboard. |
| `TrustFooterStrip.tsx` | Franja editorial inferior de 4 pilares de confianza y acceso al Concierge de Ayuda. |
| `LiveSocialProofToast.tsx` | Notificaciones discretas periódicas de compras recientes simuladas (`aria-live="polite"`). |
| `PerfDiagnosticsOverlay.tsx` | Overlay de diagnóstico activable con `?perf=1` (FPS, ms de IndexedDB, SKUs indexados). |
| `PWAInstallButton.tsx` | Botón editorial para instalar la PWA (`beforeinstallprompt` / instrucciones iOS). |
| `ResilientImage.tsx` | Renderizador de imágenes con fallback tipográfico limpio si falla la carga. |
| `SmoothScrollProvider.tsx` | Proveedor global de scroll suave `Lenis` respetando `prefers-reduced-motion` y `data-lenis-prevent`. |

### 3.2. Base de Datos, Hooks, Datos y Workers
- **`src/db/wecomDb.ts`:** Base `WecomVelozaDB` en `Dexie.js` (versiones 1→3), siembra base de 24 SKUs, generador a **216 SKUs** (`seedScaledCatalog200`), ciclo Escrow (`updateOrderEscrowStatus`, `verifyAndReleaseEscrow`), datos demo y Watchlist.
- **`src/data/catalog.ts` & `src/data/officialStores.ts`:** 8 categorías, 24 productos base con hotspots 3D y variantes, 13 códigos de cupones (`WECOM30`, `SET12`, `VELOZA20`, `VELOZA25`, `VELOZA35`, `VELOZA40`, `ENVIOGRATIS`, `RACHA15`, `RACHA30`, `SCRATCH10`, `SCRATCH15`, `FLASH25`, `MYSTERY35`) y 4 Tiendas Oficiales.
- **`src/hooks/` (6 hooks):** `useStore.ts`, `useGamificationStore.ts`, `useCatalogProducts.ts`, `useScrollDirection.ts`, `useDialogA11y.ts`, `usePWAInstall.ts`.
- **`src/workers/visualSearch.worker.ts`:** Worker de inferencia visual CLIP (`@huggingface/transformers`) con fallback cromático offline.

### 3.3. Utilidades (`src/utils/` — 19 módulos) y Pruebas (`7` archivos / `27` tests)
- **Utilidades:** `analytics.ts`, `bundle.ts`, `catalogFormatters.ts`, `checkout.ts`, `haptics.ts`, `helpFaq.ts`, `imageProcessor.ts`, `mediapipeConsoleGuard.ts`, `negotiation.ts`, `prefetch.ts`, `pricing.ts`, `qrSvg.ts`, `recommender.ts`, `reviews.ts`, `snapshot.ts`, `soundFx.ts`, `subcategoryFilters.ts`, `viewTransition.ts`, `watchlist.ts`.
- **Tests Automatizados (`Vitest` + `fake-indexeddb`):**
  - `src/__tests__/pricing-gamification.test.ts`
  - `src/__tests__/negotiation.test.ts`
  - `src/__tests__/recommender.test.ts`
  - `src/__tests__/wecomDb.test.ts`
  - `src/__tests__/phase7-8.test.ts`
  - `src/utils/__tests__/catalogFormatters.test.ts`
  - `src/utils/__tests__/phases11-12.test.ts`
