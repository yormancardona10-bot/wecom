# WECOM · Veloza — Documento Maestro del Proyecto (Por Dentro y Por Fuera)

> **Fuente única de verdad del repositorio** (`React 19.0.1 + TypeScript 7 + Vite 8 + Tailwind CSS v4`).  
> Aplicación **100% Frontend** (cero backend o APIs externas obligatorias), estado de ejecución al cierre de la **Fase 18 (Gamificación 3D Avanzada)**.  
> **Verificación vigente (`npm run check`):** `tsc --noEmit` en `0` errores · `vitest run` (`13` archivos / `54` pruebas en verde) · `vite build` + PWA (`dist/sw.js`).

---

## Índice Rápido
0. [Estado Actual (Showroom Editorial 2D, Publicador e IA Local)](#estado-actual-showroom-editorial-2d-publicador-e-ia-local)
1. [Visión por Fuera: Diseño Editorial, Experiencia de Usuario, Vistas y Controles](#1-visión-por-fuera-diseño-editorial-experiencia-de-usuario-vistas-y-controles)
2. [Arquitectura por Dentro: Árbol Real, Estado, Persistencia, Workers, Bundles y Pruebas](#2-arquitectura-por-dentro-árbol-real-estado-persistencia-workers-bundles-y-pruebas)
3. [Dossier Técnico Exacto para Fase 18A (Contratos Reales de `package.json`, `GamificationHubModal.tsx`, Escenas 3D y `src/types/store.ts`)](#3-dossier-técnico-exacto-para-fase-18a-contratos-reales-de-packagejson-gamificationhubmodaltxs-escenas-3d-y-srctypesstorets)
4. [Historial Consolidado de Fases (0–18) y Hoja de Ruta (19–22)](#4-historial-consolidado-de-fases-018-y-hoja-de-ruta-1922)

---

## Estado Actual (Showroom Editorial 2D, Publicador e IA Local)

- **Showroom Editorial 2D (`src/components/EditorialProductShowroom.tsx`):** Visor editorial de producto con **5 láminas editoriales** —`front`, `params`, `lifestyle`, `rear` y `macro`— montadas sobre lienzo `#F5F1E8` con carrusel táctil `snap-x`, flechas de `44×44px`, lupa móvil `2.2×`, modo comparador *Macro vs. Base*, parallax/tilt sutil y respeto por `prefers-reduced-motion`. Traduce la terminología 3D a lenguaje editorial 2D (`toEditorial`).
- **Previo de imagen en el publicador (`src/components/SellerPublishModal.tsx`):** Panel **«Previo de imagen»** que renderiza las 5 láminas generadas (`N láminas editoriales generadas (5 / 5)`), con conmutador **Vista catálogo (reposo)** —tarjeta `2D` sobre `#F5F1E8` con pieza difuminada— frente a la vista nítida/Showroom Editorial 2D, además del botón **«Ambientar en escena real»** conectado al adapter de staging IA.
- **Recoloreado en Canvas 2D (`src/utils/recolorProductCanvas.ts`):** `recolorProductCanvas(baseImageUrl, targetColorHex)` convierte píxeles opacos de RGB a HSL, protege zonas neutras y especulares (`s < 0.08`, `l > 0.90`, `l < 0.10`) y conserva la luminancia original; caché FIFO en memoria de `128` entradas, validación estricta de hex y fallback seguro devolviendo `baseImageUrl` si falla Canvas 2D o CORS. Se usa en `CategoryImmersionView` para variantes de color en vivo.
- **Adapter de ambientación fotográfica IA (`src/utils/aiProductStagingAdapter.ts`):** `requestAiProductStaging()` opera con gateway opcional (`VITE_AI_STAGING_GATEWAY_URL`) y, si no está configurado o falla, resuelve en **modo local inmediato** vía Canvas 2D sin claves ni red. Escenas: `studio-relight`, `lifestyle-in-use`, `model-tryon` y `color-variant`; caché acotada de `32` entradas, timeout de carga y contrato que nunca lanza (`{ imageUrl, mode, scene }`).

---

## 1. Visión por Fuera: Diseño Editorial, Experiencia de Usuario, Vistas y Controles

### 1.1. Sistema Visual, Tipografía y Reglas de Diseño
- **Identidad Dual:** Editorial de alta curaduría (**WECOM**) fusionada con urgencia comercial y descuentos relámpago en Colombia (**Edición Veloza**).
- **Paleta Editorial & Semántica:**
  - Lienzo principal: `#F5F1E8` (arena cálida editorial).
  - Superficies secundarias: `#FFFFFF`, `#ECE6DA`, `#EAE3D5`, `#E8E1D3`.
  - Tinta principal y bordes `1px`: `#1A1816` / `#1C1917` (opacidades `10%–20%`), texto secundario `#57534E` / `#78716C`.
  - Acento comercial / urgencia: `#C84B28` (terracota vivo) y `#E84A27` (píldora de puntos/temporizador).
  - Acento verificación / Escrow / éxito: `#2F5E4E` / `#045743` / `#1E3528`.
  - Acento premios / VIP: `#C49A45` / `#D4AF37` (dorado editorial).
- **Tipografía:** `Plus Jakarta Sans` (`--font-sans` / `--font-display`) + `JetBrains Mono` (`--font-mono`) con `tabular-nums` en contadores, precios `COP` (`$49.900`) y cronómetros.
- **Reglas Estrictas de UI/UX:**
  - Todo modal o drawer implementa `useDialogA11y` (`role="dialog"`, `aria-modal="true"`, cierre con `Escape`, retorno de foco) y `data-lenis-prevent` en contenedores de scroll interno (`max-h-[92vh] flex flex-col overflow-hidden`).
  - Sistema unificado `ActionButton.tsx` (`primary`, `secondary`, `ghost`, `danger`, `pill-filter`; superficies `light` y `dark`; tamaños `md`, `sm`, `icon` con mínimo `44×44px` táctil en móvil y máximo **1 CTA `primary`** por punto de decisión).
  - **100% español natural** en todo texto visible al comprador o vendedor.
  - **Cero contadores `0 (0)`:** `catalogFormatters.ts` oculta métricas vacías y prioriza insignias `BAJÓ DE PRECIO`, `< $50K`, `ENVÍO 24H` o `NUEVO DROP`.

### 1.2. Pantallas y Navegación Principal (`ViewMode` en `src/App.tsx`)
El enrutamiento es cliente puro mediante estado tipado `ViewMode`:
1. **`{ kind: 'store' }` — Portada Editorial y Grilla Rápida:**
   - **Portada Editorial (`EditorialColumnsGrid.tsx`):** 4 columnas full-height con marca de agua gigante, paginación `01 / 02` (mouse wheel o botones) para recorrer las 8 categorías; las tarjetas muestran pieza destacada difuminada en reposo (`blur(6px)`) y nítida inclinada `-3deg` al hacer hover/foco.
   - **Grilla Rápida Filtrada (`VelozaFlashGrid.tsx`):** se activa al usar `searchQuery`, `quickFilter` (`all`, `flash`, `top`, `tech`, `living`, `under49`) o `selectedStoreId`. Incluye `SubcategoryBar.tsx` (pestañas planas con `layoutId` sin facetas en `0` y ordenamiento COP/rating) y paginación dinámica.
2. **`{ kind: 'immersion', categoryId, productId? }` — Inmersión de Producto (`CategoryImmersionView.tsx`):**
   - Ficha en 3 zonas UX: utilidades superiores (`Watchlist ♥`, `± Comparar`, `Cerrar`), visor central con modo `FOTOS` (5 ángulos: `front`, `left-34`, `right-34`, `rear / 04 · Vista Posterior`, `macro` + `OpticalLoupe` `2.2×`) y modo `VISTA 3D / 360°` (`ProductStage3D` con `@google/model-viewer` diferido o showroom procedural doble cara 360° con relieves 2.5D, luz `Estudio Día / Luz Cálida / Noche` y hotspots `01–03`), más bloque de conversión (`Drop in the basket`, `Hacer oferta`, `Armar Set -12%`, `Probar en vivo` Try-On, selector de variantes con stock en tiempo real y `ProductReviewsSection.tsx`).
3. **`{ kind: 'dashboard' }` — Panel `WECOM STORE` (`DashboardView.tsx`):**
   - Conectado en vivo a IndexedDB (`useLiveQuery`): KPIs en COP, gráfica semanal, top productos, órdenes con gestión interactiva **Escrow** (`HELD_IN_ESCROW` → `IN_TRANSIT` → `DELIVERY_PIN_READY` → `RELEASED` / `DISPUTE_FROZEN`), utilidades demo (*Sembrar analítica*, *Poblar 216 SKUs*, *Restaurar 24 SKUs*), *Snapshot JSON* (exportar/importar estado completo) y acceso a *Publicar pieza*.

### 1.3. Barra Lateral, Header, Drawers y Modales
- **`SlimRail.tsx`:** barra lateral fija de `56px` en desktop (y drawer Bento en móvil/herramientas) con acceso a Inicio, Categorías, Ofertas Relámpago, Tiendas Oficiales, Watchlist (`♥`), Armar Set (`-12%`), Centro de Recompensas, Publicador (`+ Publicar`), Ayuda/Escrow, Perfil (`WECOM ID`), Bolsa y Dashboard.
- **`CompactHeader.tsx`:** cabecera sticky de 2 niveles (`<= 98px`, *Smart Hide-on-Scroll* vía `useScrollDirection.ts`): buscador (`Ctrl+K`), píldora de temporizador + puntos (`onOpenRewardsHub`), perfil, bolsa (`primary`) y nivel 2 con filtros contextuales + acceso a `Tiendas Oficiales`.
- **Flujo de Compra y Confianza:**
  - `CartDrawer.tsx` (*Tu Selección* con swipe horizontal para cerrar, `TieredRewardBar.tsx` con hitos `$80k / $160k / $250k`, *add-ons* `< $50k`, tokens `PriceLockToken` y cupones).
  - `CheckoutFlowModal.tsx` (2 pasos Baymard: `01. ENVÍO Y CIUDAD` → `02. PAGO PROTEGIDO ESCROW` con `PSE`, `Nequi / Daviplata`, `Tarjeta`, `Contraentrega`, validación `onBlur`).
  - `OrderEscrowTracker.tsx` + `qrSvg.ts` (PIN de 6 dígitos + QR SVG 21×21 determinístico).
  - `HelpConciergeDrawer.tsx` (FAQ, Órdenes/Escrow y Garantías sin salir a WhatsApp).
- **Herramientas Avanzadas:** `CommandPaletteModal.tsx` (búsqueda instantánea + visual por foto), `TryOnModal.tsx`, `NegotiationDrawer.tsx` (filtro DLP anti-fuga de contacto + `PriceLockToken` 15 min), `CompareTray.tsx`/`CompareModal.tsx` (hasta 3 SKUs + bandas `P25/P50/P75`), `BundleBuilderModal.tsx`, `SellerPublishModal.tsx` (*Snap-to-List* local con compresión WebP sin EXIF y 5 vistas + mapa 2.5D), `WatchlistModal.tsx`, `OfficialStoresModal.tsx`, `WelcomeModal.tsx`.
- **Gamificación 3D:** `GamificationHubModal.tsx`, `SpinWheel3D.tsx`, `EditorialWheel.tsx`, `CouponCatchGame.tsx`, `ScratchCardModal.tsx`, `DailyStreakWidget.tsx`, `MysteryBoxModal.tsx`.

### 1.4. Catálogo Base, Tiendas Oficiales, Cupones y Atajos
- **8 Categorías en 2 Páginas (`src/data/catalog.ts` — 24 SKUs base escalables a 216 SKUs):**
  - Página `01`: `tech-core` (`#0F1D3A`), `moda-atelier` (`#9E1B32`), `electro-lab` (`#C84B28`), `living-objects` (`#1E3528`).
  - Página `02`: `footwear-studio` (`#2C1E30`), `optics-film` (`#163038`), `carry-travel` (`#5C4028`), `botanic-lab` (`#283324`).
- **4 Tiendas Oficiales (`src/data/officialStores.ts`):** `atelier-bogota`, `studio-medellin`, `optics-lab-co`, `botanic-house`.
- **13 Códigos de Cupón Activos (`COUPONS` en `src/data/catalog.ts`):**

| Código | Beneficio | Mínimo COP | Origen |
| :--- | :--- | :--- | :--- |
| `WECOM30` | 30% extra | `$60.000` | Base / Gira & Gana |
| `SET12` | 12% extra | `$0` | `BundleBuilderModal` (2–3 categorías) |
| `VELOZA20` | 20% extra | `$0` | Base / Gira & Gana |
| `VELOZA25` | 25% extra | `$0` | Gira & Gana |
| `VELOZA35` | 35% extra | `$50.000` | Gira & Gana |
| `VELOZA40` | 40% VIP | `$80.000` | Gira & Gana |
| `ENVIOGRATIS` | Envío `$0` | `$0` | Base / Gira & Gana / Racha Día 5 |
| `RACHA15` | 15% extra | `$0` | `DailyStreakWidget` (Día 3) |
| `RACHA30` | 30% extra | `$60.000` | `DailyStreakWidget` (Día 7) |
| `SCRATCH10` | 10% extra | `$0` | `ScratchCardModal` |
| `SCRATCH15` | 15% extra | `$40.000` | `ScratchCardModal` |
| `FLASH25` | 25% extra | `$0` | `CouponCatchGame` (`>= 60 pts`) |
| `MYSTERY35` | 35% VIP | `$80.000` | `MysteryBoxModal` |

- **Atajos & Diagnóstico:** `Ctrl+K` / `⌘+K` (Command Palette), `Escape` (cierra modales), `↑`/`↓` + `Enter` (resultados), swipe derecha en `CartDrawer`, rueda del ratón en portada (`01 ↔ 02`), `?perf=1` en URL (`PerfDiagnosticsOverlay` con FPS, latencia IndexedDB ms y conteo de SKUs).

---

## 2. Arquitectura por Dentro: Árbol Real, Estado, Persistencia, Workers, Bundles y Pruebas

### 2.1. Estructura Exacta del Repositorio
```text
.
├── .github/workflows/static.yml
├── index.html                  # Título, meta OG, theme-color #F5F1E8, Google Fonts
├── metadata.json               # Identificador del proyecto
├── netlify.toml / vercel.json  # Despliegue SPA + cabeceras PWA
├── package.json                # Dependencias exactas (ver Sección 3.1)
├── tsconfig.json
├── vite.config.ts              # VitePWA + manualChunks + copy-unbundled-src-assets
├── vitest.config.ts
├── README.md
├── WECOM_VELOZA_MASTER.md      # Este documento maestro
├── public/                     # icon.svg, apple-touch-icon.png, pwa-192/512/maskable.png
└── src/
    ├── App.tsx                 # Shell principal, ViewMode, lazy loading de vistas/modales
    ├── index.css               # @import "tailwindcss"; @theme tokens y view transitions
    ├── main.tsx
    ├── __tests__/              # 10 suites Vitest (negotiation, phase7-8, phase13..16, phase18, pricing-gamification, recommender, wecomDb)
    ├── assets/images/          # 12 imágenes JPG locales de catálogo
    ├── components/
    │   ├── three/              # ⚠️ MÓDULOS 3D R3F/RAPIER VIVEN AQUÍ (NO en games3d/)
    │   │   ├── CouponCatch3DCanvas.tsx
    │   │   ├── MysteryBox3DCanvas.tsx
    │   │   ├── ScratchCard3DCanvas.tsx
    │   │   ├── SpinWheel3DCanvas.tsx
    │   │   └── ThreeStageWrapper.tsx
    │   ├── ui/
    │   │   ├── ActionButton.tsx
    │   │   ├── AnimatedNumber.tsx
    │   │   └── EditorialToast.tsx
    │   ├── BundleBuilderModal.tsx
    │   ├── CartDrawer.tsx
    │   ├── CategoryImmersionView.tsx
    │   ├── CheckoutFlowModal.tsx
    │   ├── CommandPaletteModal.tsx
    │   ├── CompactHeader.tsx
    │   ├── CompareModal.tsx
    │   ├── CompareTray.tsx
    │   ├── CouponCatchGame.tsx
    │   ├── DailyStreakWidget.tsx
    │   ├── DashboardView.tsx
    │   ├── EditorialColumnsGrid.tsx
    │   ├── EditorialWheel.tsx
    │   ├── GamificationHubModal.tsx
    │   ├── HelpConciergeDrawer.tsx
    │   ├── InteractiveDepth25DView.tsx
    │   ├── LiveSocialProofToast.tsx
    │   ├── ModelViewerStage.tsx
    │   ├── MysteryBoxModal.tsx
    │   ├── NegotiationDrawer.tsx
    │   ├── OfficialStoresModal.tsx
    │   ├── OpticalLoupe.tsx
    │   ├── OrderEscrowTracker.tsx
    │   ├── PWAInstallButton.tsx
    │   ├── PerfDiagnosticsOverlay.tsx
    │   ├── ProductReviewsSection.tsx
    │   ├── ProductStage3D.tsx
    │   ├── ResilientImage.tsx
    │   ├── ScratchCardModal.tsx
    │   ├── SellerPublishModal.tsx
    │   ├── SlimRail.tsx
    │   ├── SmoothScrollProvider.tsx
    │   ├── SpinWheel3D.tsx
    │   ├── SubcategoryBar.tsx
    │   ├── TieredRewardBar.tsx
    │   ├── TryOnModal.tsx
    │   ├── VelozaFlashGrid.tsx
    │   ├── WatchlistModal.tsx
    │   └── WelcomeModal.tsx
    ├── data/
    │   ├── catalog.ts
    │   ├── officialStores.ts
    │   └── wheelSlices.ts
    ├── db/
    │   └── wecomDb.ts
    ├── hooks/
    │   ├── useCatalogProducts.ts
    │   ├── useDialogA11y.ts
    │   ├── useGamificationStore.ts
    │   ├── usePWAInstall.ts
    │   ├── useScrollDirection.ts
    │   └── useStore.ts
    ├── types/
    │   └── store.ts
    ├── utils/
    │   ├── __tests__/          # catalogFormatters.test.ts, multiViewGenerator.test.ts, phases11-12.test.ts
    │   ├── analytics.ts
    │   ├── bundle.ts
    │   ├── catalogFormatters.ts
    │   ├── checkout.ts
    │   ├── escrowLabels.ts
    │   ├── haptics.ts
    │   ├── helpFaq.ts
    │   ├── imageProcessor.ts
    │   ├── mediapipeConsoleGuard.ts
    │   ├── multiViewGenerator.ts
    │   ├── negotiation.ts
    │   ├── prefetch.ts
    │   ├── pricing.ts
    │   ├── qrSvg.ts
    │   ├── recommender.ts
    │   ├── reviews.ts
    │   ├── snapshot.ts
    │   ├── soundFx.ts
    │   ├── subcategoryFilters.ts
    │   ├── viewTransition.ts
    │   ├── visualSearchUrl.ts
    │   ├── watchlist.ts
    │   └── webglSupport.ts
    └── workers/
        ├── depthMap.worker.ts
        └── visualSearch.worker.ts
```

### 2.2. Persistencia Híbrida (`localStorage` + `IndexedDB`)
- **`localStorage`:**
  1. `wecom_veloza_store_v1` (`src/hooks/useStore.ts`): `cart`, `wishlist`, `couponCode`, `userName`, `userCity`, `priceLocks` (tokens vigentes 15 min), `compareIds` (máx. 3).
  2. `ec_gamify_v1` (`src/hooks/useGamificationStore.ts`): `points`, `streakCount`, `lastCheckInDate`, `lastScratchDate`, `lastScratchPrize`, `lastFlashGameDate`, `lastWheelDate`, `lastWheelPrize`, `catchBestScore`, `mysteryBoxClaimed`, `mysteryGiftName`, `unlockedCoupons`, `recentSearches`, `celebratedTiers`.
  3. `wecom_behavior_v1` (`src/utils/recommender.ts`): afinidades por categoría/producto en la sesión.
  4. `wecom_sfx_enabled` (`src/utils/soundFx.ts`): `'1'` o `'0'` para activar/silenciar audio procedural.
- **`IndexedDB` (`WecomVelozaDB` v3 en `src/db/wecomDb.ts`):**
  - `products`: `'id, category, priceCop, page, isFlashDeal, updatedAt'` (almacena `productData?: Product` completo).
  - `events`: `'++id, type, productId, category, amountCop, timestamp'` (12 tipos de `AnalyticsEventType`).
  - `orders`: `'id, paymentMethod, escrowStatus, createdAt, totalCop'` (con `deliveryPin` y `escrowHistory`).
  - `searchLogs`: `'++id, query, mode, resultsCount, timestamp'`.
  - `favorites`: `'productId, priceAtSaveCop, savedAt'`.
  - Portabilidad completa vía `src/utils/snapshot.ts` (exporta e importa Dexie + `localStorage`).

### 2.3. Code-Splitting (`vite.config.ts`), Web Workers y PWA
- **Chunks aislados en `vite.config.ts`:**
  - `vendor-react`: `react`, `react-dom`, `scheduler`.
  - `vendor-motion`: `motion`, `framer-motion`, `lenis`.
  - `vendor-db`: `dexie`.
  - `vendor-3d`: `@google/model-viewer`, `@react-three/*`, `three`, `three-stdlib`, `troika-*`, `lit` (`~1,647 kB` / `~477 kB` gzip, cargado solo bajo demanda).
  - `vendor-physics`: `@dimforge/rapier3d`, `@react-three/rapier` (`~2,260 kB` / `~851 kB` gzip, cargado solo en `Atrapa Cupones 3D`).
  - `vendor-ai`: `@huggingface/transformers`, `onnxruntime-web`.
  - **Bundle inicial (`dist/assets/index-*.js`):** `~132.3 kB` (`~35.1 kB` gzip).
- **Web Workers (`worker.format: 'es'`):**
  - `src/workers/visualSearch.worker.ts`: embeddings CLIP (`@huggingface/transformers`) con fallback cromático offline.
  - `src/workers/depthMap.worker.ts`: mapa de profundidad 2.5D (`ProductDepthMapData`) con fallback heurístico en `multiViewGenerator.ts`.
- **PWA (`vite-plugin-pwa`):** genera `dist/sw.js` y `dist/manifest.webmanifest`, excluyendo del precaché inicial `**/vendor-3d*`, `**/vendor-physics*`, `**/vendor-ai*`, `**/ort-wasm*`, `**/ModelViewerStage*`, `**/vision_bundle*`.

### 2.4. Estado Actual de Pruebas (`npm run check`)
- **13 archivos / 54 pruebas en Vitest (`jsdom` + `fake-indexeddb`):**
  - `src/__tests__/negotiation.test.ts` (3)
  - `src/__tests__/pricing-gamification.test.ts` (4)
  - `src/__tests__/recommender.test.ts` (2)
  - `src/__tests__/wecomDb.test.ts` (2)
  - `src/__tests__/phase7-8.test.ts` (4)
  - `src/__tests__/phase13.test.ts` (4)
  - `src/__tests__/phase14.test.ts` (5)
  - `src/__tests__/phase15.test.ts` (5)
  - `src/__tests__/phase16.test.ts` (6)
  - `src/__tests__/phase18.test.ts` (3)
  - `src/utils/__tests__/catalogFormatters.test.ts` (3)
  - `src/utils/__tests__/multiViewGenerator.test.ts` (4)
  - `src/utils/__tests__/phases11-12.test.ts` (9)

---

## 3. Dossier Técnico Exacto para Fase 18A (Contratos Reales de `package.json`, `GamificationHubModal.tsx`, Escenas 3D y `src/types/store.ts`)

> **Aclaración Crítica de Rutas para Generación de Prompts:**
> - **NO existe** la carpeta `src/components/games3d/`.
> - Los **contenedores/lógica de juego + fallback 2D** viven en `src/components/`: `GamificationHubModal.tsx`, `SpinWheel3D.tsx`, `EditorialWheel.tsx`, `CouponCatchGame.tsx`, `ScratchCardModal.tsx`, `MysteryBoxModal.tsx`, `DailyStreakWidget.tsx`.
> - Los **lienzos WebGL (`<Canvas>`) y escenas R3F/Rapier** viven en `src/components/three/`: `ThreeStageWrapper.tsx`, `SpinWheel3DCanvas.tsx`, `CouponCatch3DCanvas.tsx`, `ScratchCard3DCanvas.tsx`, `MysteryBox3DCanvas.tsx`.
> - Toda la lógica 3D se importa con `React.lazy(() => import('./three/...'))` + `<Suspense>` y usa `ThreeStageWrapper` para iluminación procedural, `ErrorBoundary`, `webglcontextlost`/`webglcontextrestored`, detección SwiftShader/llvmpipe y `prefers-reduced-motion: reduce`.

### 3.1. `package.json` Exacto
```json
{
  "name": "react-example",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite --port=3000 --host=0.0.0.0",
    "build": "vite build",
    "preview": "vite preview",
    "clean": "rm -rf dist server.js",
    "lint": "tsc --noEmit",
    "test": "vitest run",
    "check": "tsc --noEmit && vitest run && npm run build"
  },
  "dependencies": {
    "@google/model-viewer": "^4.4.0",
    "@huggingface/transformers": "^4.3.2",
    "@mediapipe/tasks-vision": "^1.4.0",
    "@react-three/drei": "^10.0.0",
    "@react-three/fiber": "^9.0.0",
    "@react-three/rapier": "^2.0.0",
    "@tailwindcss/vite": "^4.3.3",
    "@types/canvas-confetti": "^1.9.0",
    "@types/three": "^0.187.0",
    "@vitejs/plugin-react": "^6.1.1",
    "canvas-confetti": "^1.9.4",
    "dexie": "^4.4.7",
    "dexie-react-hooks": "^4.4.0",
    "lenis": "^1.3.30",
    "lucide-react": "^0.546.0",
    "motion": "^12.23.24",
    "react": "^19.0.1",
    "react-dom": "^19.0.1",
    "three": "^0.187.0",
    "vite": "^8.3.0"
  },
  "devDependencies": {
    "@types/node": "^22.14.0",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
    "autoprefixer": "^10.4.21",
    "esbuild": "^0.28.2",
    "fake-indexeddb": "^6.2.9",
    "jsdom": "^31.3.0",
    "tailwindcss": "^4.3.3",
    "typescript": "^7.0.2",
    "vite-plugin-pwa": "^2.0.0",
    "vitest": "^5.1.2"
  }
}
```

### 3.2. `src/types/store.ts` Exacto
```ts
export type CategoryId =
  | 'tech-core'
  | 'moda-atelier'
  | 'electro-lab'
  | 'living-objects'
  | 'footwear-studio'
  | 'optics-film'
  | 'carry-travel'
  | 'botanic-lab';

export interface CategoryDefinition {
  id: CategoryId;
  number: string;
  name: string;
  subtitle: string;
  bgColor: string;
  accentColor: string;
  watermarkWord: string;
  maxDiscountPercent: number;
  heroImage: string;
  page: 1 | 2;
}

export interface ProductVariant {
  id: string;
  label: string;
  colorHex: string;
  stock: number;
  priceDelta?: number;
}

export interface ProductHotspot {
  id: string;
  label: string;
  detail: string;
  position: string;
  xPct: number;
  yPct: number;
}

export type LightingPreset = 'studio' | 'warm' | 'night';

export type ProductViewAngleId =
  | 'front'
  | 'left-34'
  | 'right-34'
  | 'rear'
  | 'macro';

export interface ProductDerivedView {
  id: ProductViewAngleId;
  label: string;
  image: string;
}

export interface ProductDepthMapData {
  width: number;
  height: number;
  values: number[];
  source: 'neural' | 'heuristic';
}

export type OfficialStoreId =
  | 'atelier-bogota'
  | 'studio-medellin'
  | 'optics-lab-co'
  | 'botanic-house';

export interface Product {
  id: string;
  code: string;
  categoryId: CategoryId;
  officialStoreId?: OfficialStoreId;
  name: string;
  shortLabel: string;
  price: number;
  originalPrice: number;
  discountPercent: number;
  rating: number;
  reviewCount: number;
  soldCount: number;
  viewsCount: number;
  image: string;
  imageAlt: string;
  description: string;
  specs: string[];
  isFlashDeal: boolean;
  isTopSeller: boolean;
  variants: ProductVariant[];
  model3dUrl?: string;
  hotspots?: ProductHotspot[];
  lightingPreset?: LightingPreset;
  galleryViews?: ProductDerivedView[];
  depthMap?: ProductDepthMapData;
}

export interface CartItem {
  productId: string;
  variantId: string;
  quantity: number;
}

export interface CouponDefinition {
  code: string;
  discountPercent: number;
  freeShipping: boolean;
  minOrder: number;
  description: string;
}

export type CheckoutPaymentMethod =
  | 'pse'
  | 'nequi_daviplata'
  | 'tarjeta'
  | 'contraentrega';

export interface CheckoutFormData {
  fullName: string;
  phone: string;
  city: string;
  address: string;
  paymentMethod: CheckoutPaymentMethod;
}

export type EscrowStatus =
  | 'HELD_IN_ESCROW'
  | 'IN_TRANSIT'
  | 'DELIVERY_PIN_READY'
  | 'RELEASED'
  | 'DISPUTE_FROZEN';

export interface EscrowHistoryEntry {
  status: EscrowStatus;
  label: string;
  timestamp: number;
}

export interface PriceLockToken {
  tokenId: string;
  productId: string;
  variantId: string;
  originalUnitPriceCop: number;
  lockedUnitPriceCop: number;
  discountPct: number;
  sellerName: string;
  createdAt: number;
  expiresAt: number;
}

export interface ConfirmedOrder {
  orderNumber: string;
  createdAt: string;
  items: Array<{
    productName: string;
    variantLabel: string;
    quantity: number;
    unitPrice: number;
  }>;
  subtotal: number;
  discountAmount: number;
  shippingCost: number;
  total: number;
  couponCode: string | null;
  customer: CheckoutFormData;
  deliveryPin?: string;
  escrowStatus?: EscrowStatus;
}

export type QuickFilterType =
  | 'all'
  | 'flash'
  | 'top'
  | 'tech'
  | 'living'
  | 'under49';
```

### 3.3. `src/components/GamificationHubModal.tsx` (Contratos, Props, Tabs y Montaje)
- **Tabs (`HubTab`):** `'wheel' | 'flash' | 'scratch' | 'streak' | 'prizes'`
  - Etiquetas exactas en `HUB_TABS`: `'Gira & Gana'`, `'Atrapa Cupones 3D'`, `'Raspa y Gana 3D'`, `'Racha 7 Días'`, `'Mis Premios'`.
- **Interfaz Exacta `GamificationHubModalProps`:**
```ts
export type HubTab = 'wheel' | 'flash' | 'scratch' | 'streak' | 'prizes';

interface GamificationHubModalProps {
  isOpen: boolean;
  points: number;
  streakCount: number;
  hasCheckedInToday: boolean;
  hasScratchedToday: boolean;
  lastScratchPrize: string | null;
  hasPlayedFlashToday: boolean;
  hasSpunWheelToday?: boolean;
  lastWheelPrize?: string | null;
  catchBestScore?: number;
  cartSubtotal?: number;
  unlockedCoupons: string[];
  activeCouponCode: string | null;
  onClose: () => void;
  onClaimCheckIn: () => {
    ok: boolean;
    earnedPoints: number;
    unlockedCoupon: string | null;
    newStreak: number;
  };
  onCompleteScratch: (code: string, bonusPoints: number) => void;
  onFinishFlashGame: (score: number, prizeCode: string | null) => void;
  onCompleteWheelSpin?: (
    bonusPoints: number,
    prizeCode: string | null,
    prizeLabel: string
  ) => void;
  onApplyCoupon: (code: string) => void;
}
```
- **Montaje en `App.tsx` (líneas 479–506):**
  Se monta bajo `{isRewardsHubOpen && (<Suspense fallback={null}><GamificationHubModal ... /></Suspense>)}` conectado directamente a `gamify` (`useGamificationStore`) y `store` (`useStore`).
- **Estructura del Modal:**
  - Contenedor diálogo: `max-w-2xl bg-[#F5F1E8] border border-[#1C1917]/15 rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden`
  - Cuerpo scrolleable: `data-lenis-prevent className="overflow-y-auto p-4 sm:p-6 space-y-4"`
  - Cabecera Bento: rango (`Explorador` `< 200`, `Curador Editorial` `200–499`, `Coleccionista Veloza` `>= 500`), juegos disponibles hoy, `AnimatedCount` de `points`, toggle `SFX` conectado a `isSfxEnabled` / `toggleSfxEnabled` / `subscribeSfx`, barra de progreso `1px` y acordeón `? Cómo funciona` (`GAME_RULES_COPY`).
  - **Regla de contexto único:** solo renderiza el componente de la pestaña activa (`tab === 'wheel'`, `tab === 'flash'`, `tab === 'scratch'`, `tab === 'streak'`, `tab === 'prizes'`), garantizando como máximo **1 `<Canvas>` WebGL vivo** a la vez.

### 3.4. Arquitectura del `<Canvas>`, Iluminación, WebGL Probe y Juegos 3D Actuales

#### A. Detección WebGL y `prefers-reduced-motion` (`src/utils/webglSupport.ts`)
- `probeWebGLCapabilities(): { supported: boolean; isSoftwareGl: boolean }` (cacheado, prueba `webgl2`/`webgl`, detecta `/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i`, libera el contexto de prueba con `WEBGL_lose_context`).
- `resetWebGLProbeCacheForTests(): void`
- `prefersReducedMotion(): boolean` y `useReducedMotionPreference(): boolean` (escucha `matchMedia('(prefers-reduced-motion: reduce)')`).

#### B. Envoltorio Compartido `<Canvas>` y Luces (`src/components/three/ThreeStageWrapper.tsx`)
```ts
export interface ThreeStageWrapperProps {
  ariaLabel: string;
  cameraPosition?: [number, number, number]; // default [0, 3.4, 5.2]
  fov?: number;                             // default 38
  backgroundColor?: string;                 // default '#1C1917'
  heightClassName?: string;                 // default 'h-[320px] sm:h-[380px]'
  fallback2d: ReactNode;
  overlay?: ReactNode;
  children: ReactNode;
  onPointerMissed?: () => void;
}
```
- **Renderizado condicional:** si `!probe.supported || reducedMotion || contextLost`, devuelve `fallback2d` sin montar `<Canvas>`.
- **Protección:** `ThreeErrorBoundary` (fallback silencioso a `fallback2d`) + listeners `webglcontextlost` (`e.preventDefault()`) y `webglcontextrestored` limpiados en unmount.
- **Configuración de `<Canvas>`:**
  - `shadows={!probe.isSoftwareGl}`
  - `dpr={probe.isSoftwareGl ? 1 : [1, 1.5]}`
  - `camera={{ position: cameraPosition, fov, near: 0.1, far: 60 }}`
  - `gl={{ antialias: !probe.isSoftwareGl, powerPreference: 'high-performance', alpha: false }}`
- **Estudio de Iluminación Procedural (`ProceduralStudioEnvironment`):**
  - `gl.outputColorSpace = THREE.SRGBColorSpace`, `gl.toneMapping = THREE.ACESFilmicToneMapping`, `gl.toneMappingExposure = 1.08`.
  - `THREE.PMREMGenerator(gl)` + `RoomEnvironment()` asignado a `scene.environment` con `dispose()` completo al desmontar (`envTarget`, `roomEnv`, `pmrem`, restaura `prevEnv`).
  - `<hemisphereLight args={['#DDE7F2', '#2E2620', 0.72]} />`
  - `<directionalLight position={[4.2, 6.5, 5.2]} intensity={1.55} color="#FFF5E6" castShadow={!isSoftwareGl} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0005} shadow-normalBias={0.02} />`
  - `<directionalLight position={[-4.5, 3.2, -3.5]} intensity={0.75} color="#D7E6FF" />`
  - `<ContactShadows position={[0, -0.02, 0]} opacity={0.44} scale={7.5} blur={2.1} far={4} resolution={256} color="#12100E" />` (omitido en software GL).

#### C. Juegos 3D Individuales (Props, Escenas y Fallbacks)
1. **Gira & Gana 3D (`src/components/SpinWheel3D.tsx` + `src/components/three/SpinWheel3DCanvas.tsx` + `src/data/wheelSlices.ts` + `src/components/EditorialWheel.tsx`):**
   - `SpinWheel3DProps`: `{ hasSpunToday, lastWheelPrize, onCompleteSpin(bonusPoints, prizeCode, prizeLabel), onApplyCoupon(code), onOpenMyPrizes(), onNavigateAlternativeGame() }`.
   - Escena (`cameraPosition={[0, 1.45, 5.25]}`, `fov={38}`, `h-[320px] sm:h-[380px]`): pedestal carbón con aro dorado, tambor inclinado `-0.2rad`, aro `TorusGeometry` dorado, `24` LEDs secuenciales (*chase lights*), `8` gajos `ExtrudeGeometry` biselados con `<Text>` de `@react-three/drei`, `8` pines cilíndricos dorados, medallón central `VELOZA`, flecha superior `#C84B28` + bisel dorado con física *spring-damper* (`stiffness: 210`, `damping: 13`) disparada por cruce de pin (`soundFx.playWheelPin()` + `haptics.tick()`).
   - Giro por botón o arrastre directo en canvas (`5.0s`, quintic ease-out), overlay con cuenta regresiva (`Deteniendo en X.Xs` → `¡Premio!`), *z-pop* del gajo ganador (`0.16`), confeti y CTA único `Aplicar en mi bolsa ahora`. Limpieza de `ExtrudeGeometry` al desmontar.
   - `WHEEL_SLICES` (8 gajos): `VELOZA25` (`+20 pts`), `+60 PTS`, `ENVIOGRATIS` (`+15 pts`), `WECOM30` (`+25 pts`), `+100 PTS`, `VELOZA35` (`+30 pts`), `VELOZA20` (`+20 pts`), `VELOZA40` (`+40 pts`).
   - Fallback 2D: `EditorialWheel.tsx` (rueda SVG `1px`, usa `prefersReducedMotion()` dinámico para completar instantáneamente sin animación cuando corresponde).

2. **Atrapa Cupones 3D (`src/components/CouponCatchGame.tsx` + `src/components/three/CouponCatch3DCanvas.tsx`):**
   - `CouponCatchGameProps`: `{ hasPlayedToday, bestScore?, onFinishGame(score, prizeCode), onApplyCoupon(code) }`.
   - `ROUND_DURATION_SEC = 25`, `COUPON_UNLOCK_SCORE = 60` (`FLASH25`).
   - Escena (`cameraPosition={[0, 0.55, 6.2]}`, `fov={42}`): `<Physics gravity={[0, -5.8, 0]}>` de `@react-three/rapier` v2, colector `RigidBody type="kinematicPosition"` (`name="collector-basket"`, `CuboidCollider sensor`), ítems dinámicos (`ticket` dorado `+15`, `bolt` destello `Combo x2` por 5s, `crate` roja `-10` que rompe combo). Control por puntero en plano 3D, táctil o teclado `← / → / A / D` + botones inferiores. Fallback 2D en el mismo componente (`phase === 'playing' && !use3D`).

3. **Raspa y Gana 3D (`src/components/ScratchCardModal.tsx` + `src/components/three/ScratchCard3DCanvas.tsx`):**
   - `ScratchCardModalProps`: `{ hasScratchedToday, lastScratchPrize, onCompleteScratch(code, bonusPoints), onApplyCoupon(code) }`.
   - Escena (`cameraPosition={[0, 0.25, 4.35]}`, `fov={38}`, `h-[260px] sm:h-[310px]`): placa metálica inclinable al puntero, `CanvasTexture` raspable por UV en tiempo real (`destination-out`), pool de 18 partículas octaédricas doradas al raspar, umbral de revelado `55%`, premios `SCRATCH15` / `SCRATCH10` (`+40 pts`), botón accesible `Revelar sin raspar` y fallback 2D en `<canvas>`.

4. **Caja Misteriosa 3D (`src/components/MysteryBoxModal.tsx` + `src/components/three/MysteryBox3DCanvas.tsx`):**
   - `MysteryBoxModalProps`: `{ isOpen, alreadyClaimed, claimedGiftName, onClose(), onClaimBox(giftName, bonusCoupon), onApplyCoupon(code) }`.
   - Escena (`cameraPosition={[0, 1.85, 4.1]}`, `fov={38}`, `h-[250px] sm:h-[290px]`): caja con cintas doradas cruzadas, lazo esculpido (`TorusGeometry` + esfera), tapa articulada trasera, emblema interior emergente, rareza (`Clásico` / `Especial` / `Edición Dorada`), mecánica 3 toques para romper sello + vibración (`shaking` 850ms → `revealed`, recompensa `MYSTERY35` + `+60 pts`). Fallback 2D con `m.button` en `MysteryBoxModal.tsx`.

### 3.5. Persistencia `ec_gamify_v1`, `soundFx.ts` y `haptics.ts`

- **`src/hooks/useGamificationStore.ts` (`STORAGE_KEY = 'ec_gamify_v1'`):**
```ts
export interface GamificationState {
  points: number;              // default: 120
  streakCount: number;         // default: 1
  lastCheckInDate: string | null;
  lastScratchDate: string | null;
  lastScratchPrize: string | null;
  lastFlashGameDate: string | null;
  lastWheelDate: string | null;
  lastWheelPrize: string | null;
  catchBestScore: number;      // default: 0
  mysteryBoxClaimed: boolean;  // default: false
  mysteryGiftName: string | null;
  unlockedCoupons: string[];   // default: ['WECOM30', 'VELOZA20', 'ENVIOGRATIS']
  recentSearches: string[];    // default: ['Reloj inteligente', 'Audífonos inalámbricos']
  celebratedTiers: number[];
}
```
  - Acciones expuestas: `claimDailyCheckIn()`, `completeScratch(prizeCode, bonusPoints = 40)`, `completeFlashGame(score, prizeCode)`, `completeWheelSpin(bonusPoints, prizeCode, prizeLabel)`, `claimMysteryBox(giftName, bonusCoupon)`, `addRecentSearch(term)`, `markTierCelebrated(tier)`, más booleanos `hasCheckedInToday`, `hasScratchedToday`, `hasPlayedFlashToday`, `hasSpunWheelToday` y helper `fireEditorialConfetti()`.

- **`src/utils/soundFx.ts` (`SFX_STORAGE_KEY = 'wecom_sfx_enabled'`):**
  - Motor Web Audio API con osciladores filtrados (`playFilteredTone`) y pub/sub (`isSfxEnabled`, `setSfxEnabled`, `toggleSfxEnabled`, `subscribeSfx`).
  - Métodos disponibles en `soundFx`: `playTick()`, `playDrop()`, `playReward()`, `playWheelPin()`, `playCatchCombo(comboLevel = 1)`, `playPenalty()`, `playBoxBreak(step = 1)`.
- **`src/utils/haptics.ts`:**
  - `haptics.tap()`, `haptics.success()`, `haptics.reward()`, `haptics.tick()` (`navigator.vibrate` respetando `prefers-reduced-motion` + disparo coordinado de `soundFx`).

---

## 4. Historial Consolidado de Fases (0–18) y Hoja de Ruta (19–22)

- **Etapas 0–1:** Identidad editorial `#F5F1E8`, 8 categorías, 24 SKUs, `CompactHeader` (`<= 98px`), `CommandPaletteModal`, motor `ec_gamify_v1` (`TieredRewardBar`, `DailyStreakWidget`, `ScratchCardModal`, `MysteryBoxModal`, `CouponCatchGame`, `GamificationHubModal`).
- **Fases 1–6:** `Lenis` (`SmoothScrollProvider`), `LazyMotion`, `View Transitions`, `haptics.ts`; Showroom 3D diferido (`ProductStage3D` + `@google/model-viewer`); Probador Virtual `TryOnModal` (`@mediapipe/tasks-vision` 478 puntos), Búsqueda Visual CLIP en Worker (`visualSearch.worker.ts`), Recomendador (`recommender.ts`); `Dexie.js` (`WecomVelozaDB` v3) + analítica viva en `DashboardView` + PWA offline; Negociación con filtro DLP y `PriceLockToken`, ciclo Escrow con PIN/QR SVG, Comparador `1px` y escala a 216 SKUs; vista previa difuminada en portada, `?perf=1`, `useDialogA11y` y suite Vitest.
- **Fases 7–12:** Lupa macro `2.2×`, `soundFx.ts`, Bundles `SET12`, Publicador *Snap-to-List*, Watchlist, Snapshot JSON; sistema `ActionButton` (Baymard/Fitts/Hick); `< $50.000 COP`, Tiendas Oficiales, regla cero `0 (0)` (`catalogFormatters.ts`); Checkout 2 pasos (`CheckoutFlowModal`), `SubcategoryBar`, `ProductReviewsSection` y `HelpConciergeDrawer`.
- **Fases 13–17:** Contadores animados `AnimatedNumber`, cola unificada `EditorialToast`, españolización integral (ej. `escrowLabels.ts`), scroll libre sin bloqueos, hub gamificado en 5 tabs, `SlimRail` Bento con herramientas unificadas, publicador multi-vista `2.5D` (`depthMap.worker.ts` + `InteractiveDepth25DView`) y vista posterior (`rear / 04 · Vista Posterior` + 360° doble cara).
- **Fase 18 (COMPLETADA):** Upgrade 3D con Three.js (`0.187.0`), R3F (`9.0.0`), Drei (`10.0.0`) y Rapier (`2.0.0`) bajo `src/components/three/`: `SpinWheel3D` (*Gira & Gana 3D*), `CouponCatchGame` (*Atrapa Cupones 3D* con físicas Rapier), `ScratchCardModal` (*Raspa y Gana 3D*), `MysteryBoxModal` (*Caja Misteriosa 3D*), `ThreeStageWrapper`, `webglSupport.ts`, `soundFx.ts` ampliado y aislamiento de chunks `vendor-3d` / `vendor-physics`.
- **Siguientes Fases Proyectadas (pendientes según evolución del prompt):**
  - **Fase 18A / Pulidos 3D de Gamificación:** mejoras específicas sobre los juegos 3D actuales de `src/components/three/` + `GamificationHubModal.tsx` + `store.ts`.
  - **Fase 19:** Estudio Multi-Vista 3D Fiel al SKU (`Product Truth`, captura ordenada sin clonar `front` en `Atrás`, adaptador `imageTo3dAdapter.ts` `.glb`).
  - **Fase 20–21:** Estudio de Video Promocional automático en navegador (`mediabunny` + `WebCodecs` + `OffscreenCanvas` + Worker) y gateway multi-modelo IA (`Kling 3.0` / `Veo 3.1` / `Seedance`) con control `Product Truth`.
  - **Fase 22:** Auditoría final de memoria WebGL/Workers, SEO/Open Graph para GitHub Pages y cierre de producción.
