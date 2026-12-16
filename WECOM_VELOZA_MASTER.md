# WECOM · Veloza — Documento Maestro del Proyecto (Por Dentro y Por Fuera)

> **Fuente única de verdad del repositorio** (`React 19.0.1 + TypeScript 7 + Vite 8 + Tailwind CSS v4 + Dexie.js v4`).  
> Aplicación **100% Frontend** (cero backend o APIs externas obligatorias), estado de ejecución al cierre de la **Fase 27.3 (Espacio Operativo del Comerciante, Mensajería Directa con DLP, Recogida `$0 COP` y Comprobante Escrow)**.  
> **Verificación vigente (`npm run check`):** `tsc --noEmit` en `0` errores · `vitest run` (`27` archivos / `117` pruebas en verde) · `vite build` (`dist/assets/index-BqS6-zdW.js` = `163.76 kB` / `42.71 kB` gzip) + PWA (`dist/sw.js`, `93` entradas).

---

## Índice Rápido
1. [Estado Actual (Resumen Ejecutivo — Fase 27.3)](#1-estado-actual-resumen-ejecutivo--fase-273)
2. [Visión por Fuera: Experiencia Dual Comprador / Comerciante, Vistas y Flujos](#2-visión-por-fuera-experiencia-dual-comprador--comerciante-vistas-y-flujos)
3. [Arquitectura por Dentro: Árbol Real, Persistencia Dexie v5, Workers, Chunks y Pruebas](#3-arquitectura-por-dentro-árbol-real-persistencia-dexie-v5-workers-chunks-y-pruebas)
4. [Contratos Técnicos Vigentes (`package.json`, `WecomVelozaDB` v5, Gamificación 3D y `store.ts`)](#4-contratos-técnicos-vigentes-packagejson-wecomvelozadb-v5-gamificación-3d-y-storets)
5. [Historial Consolidado de Fases (0–27.3)](#5-historial-consolidado-de-fases-0273)

---

## 1. Estado Actual (Resumen Ejecutivo — Fase 27.3)

- **Marketplace Dual Comprador / Comerciante (`Valle de Aburrá` & Colombia):**
  - **Acceso y Sesión (`AuthPortalModal.tsx` + `useAuthSession.ts` + `authService.ts`):** registro e inicio de sesión por rol (`cliente` o `comerciante`), cuentas demo instantáneas y persistencia local (`wecom_auth_session_v1` + tabla `users`/`stores` en `WecomVelozaDB` v5).
  - **Mi Comercio (`MerchantWorkspaceView.tsx` + `merchantOps.ts`):** espacio operativo unificado con 6 sub-vistas conectadas en vivo vía `useLiveQuery` a IndexedDB:
    1. `Resumen`: métricas operativas en COP, alertas de pedidos en custodia y accesos rápidos.
    2. `Productos`: búsqueda interna, interruptor rápido `Activo / Pausado` (oculta pausados del catálogo público), `+ Nueva pieza` (`SellerPublishModal`) y modal **Editar pieza** (nombre, categoría, precio `COP`, precio anterior, stock por variante y *Oferta Relámpago*).
    3. `Pedidos`: filtros por estado (`Todos`, `En custodia`, `En preparación`, `En ruta`, `Entregados`), `Simular pedido entrante`, avance de etapas y **validación de PIN de 6 dígitos** que libera el Escrow (`RELEASED`).
    4. `Reportes`: selector de rango (`Hoy`, `7 días`, `30 días`), ventas brutas, descuentos, ticket promedio en `COP` y botón **Exportar reporte CSV** con descarga real `.csv` y saneamiento contra inyección de fórmulas (`= + - @`).
    5. `Promociones`: alta y activación/pausa de cupones de tienda (`percent` o `fixed` COP con monto mínimo) sincronizados en vivo con `CartDrawer.tsx` y `useStore.ts`.
    6. `Perfil Tienda`: edición en vivo de nombre comercial, descripción, municipio/barrio del Valle de Aburrá, WhatsApp `+57` y horarios/promesa de despacho en `wecomDb.stores`.
- **Mensajería Directa con Filtro DLP (`MessagesCenterModal.tsx` + `merchantChat.ts`):**
  - Modal accesible *master-detail* (`useDialogA11y`, `data-lenis-prevent`, apilado en 390px) con referencia visual de producto/orden, cambio de perspectiva Comprador/Comercio, respuestas rápidas del comerciante y **filtro DLP** que enmascara teléfonos, enlaces externos, correos y `@handles` con `[protegido por Escrow]` antes de confirmar una orden.
  - Integrado desde `CompactHeader.tsx` (contador de no leídos), `SlimRail.tsx`, `OfficialStoresModal.tsx` (`Escribir a la tienda`), `OrderEscrowTracker.tsx` / `HelpConciergeDrawer.tsx` (`Escribir a la tienda`) y `MerchantWorkspaceView.tsx`.
- **Checkout Progresivo y Comprobante (`CheckoutFlowModal.tsx` + `receiptExport.ts`):**
  - Paso 1 permite elegir entre **Domicilio urbano (Valle de Aburrá)** y **Recogida en local (`$0 COP`)** con puntos físicos en Laureles, Provenza, Envigado e Itagüí.
  - Paso 3 incorpora **Imprimir / Guardar comprobante**, que genera y descarga un comprobante HTML editorial autónomo con QR SVG determinístico, PIN Escrow de 6 dígitos y total en `COP` (con escape HTML en todos los campos dinámicos) más `window.print()`.
- **Showroom Editorial 2D, Publicador IA y Estudio Promocional:**
  - **Showroom Editorial 2D (`EditorialProductShowroom.tsx` + `ProductTruthComparator.tsx`):** visor de 5 láminas (`front`, `params`, `lifestyle`, `rear`, `macro`) con lupa `2.2×`, comparador *Macro vs. Base* y traductor de terminología editorial.
  - **Publicador *Snap-to-List* (`SellerPublishModal.tsx` + `SellerPublish3DStage.tsx` + `CameraCaptureOverlay.tsx` + `photoQualityGate.ts`):** compresión WebP sin EXIF, generación de 5 láminas editoriales, recoloreado en Canvas 2D (`recolorProductCanvas.ts`, `variantRecolorEngine.ts`), ambientación fotográfica IA (`aiProductStagingAdapter.ts` con modo local inmediato) y previsualización 3D.
  - **Estudio Publicitario (`PromoStudioModal.tsx` + `promoVideo.worker.ts` + `promoFlyerCanvas.ts` + `promoAudioSynth.ts` + `aiVideoProviders.ts`):** generación de Reel MP4 en navegador (`mediabunny` + WebCodecs) y Flyer QR descargable con deep-link `?sku=<id>`.
- **Gamificación 3D Modular (`src/components/games3d/` + `src/components/three/` + `KineticRewardButton.tsx`):**
  - Hub de 5 pestañas (`Gira & Gana`, `Atrapa Cupones 3D`, `Raspa y Gana 3D`, `Racha 7 Días` con mascota 3D `StreakPet3D`, `Mis Premios`) más `MysteryBoxModal`, botón cinético de recompensas y fallback 2D automático ante ausencia de WebGL o `prefers-reduced-motion`.

---

## 2. Visión por Fuera: Experiencia Dual Comprador / Comerciante, Vistas y Flujos

### 2.1. Sistema Visual, Tipografía y Reglas de Diseño
- **Identidad Dual:** Editorial de alta curaduría (**WECOM**) fusionada con urgencia comercial y descuentos relámpago en Colombia (**Edición Veloza**).
- **Paleta Editorial & Semántica:**
  - Lienzo principal: `#F5F1E8` (arena cálida editorial).
  - Superficies secundarias: `#FFFFFF`, `#ECE6DA`, `#EAE3D5`, `#E8E1D3`.
  - Tinta principal y bordes `1px`: `#1A1816` / `#1C1917` (opacidades `8%–20%`), texto secundario `#57534E` / `#78716C`.
  - Acento comercial / urgencia: `#C84B28` (terracota vivo) y `#E84A27` (píldora de puntos/temporizador).
  - Acento verificación / Escrow / éxito: `#045743` / `#1E3528` / `#2F5E4E`.
  - Acento premios / VIP: `#C49A45` / `#D4AF37` (dorado editorial).
- **Tipografía:** `Plus Jakarta Sans` (`--font-sans` / `--font-display`) + `JetBrains Mono` (`--font-mono`) con `tabular-nums` en contadores, precios `COP` (`$49.900`) y cronómetros.
- **Reglas Estrictas de UI/UX:**
  - Todo modal o drawer implementa `useDialogA11y` (`role="dialog"`, `aria-modal="true"`, cierre con `Escape`, retorno de foco) y `data-lenis-prevent` en contenedores con scroll interno.
  - Sistema unificado `ActionButton.tsx` (`primary`, `secondary`, `ghost`, `danger`, `pill-filter`; mínimo `44×44px` táctil y máximo **1 CTA `primary`** por punto de decisión).
  - **100% español colombiano natural** y **cero contadores `0 (0)`** (`catalogFormatters.ts`).

### 2.2. Pantallas y Navegación Principal (`ViewMode` en `src/App.tsx`)
El enrutamiento es cliente puro mediante estado tipado `ViewMode`:
1. **`{ kind: 'store' }` — Portada Editorial y Grilla Rápida:**
   - **Portada Editorial (`EditorialColumnsGrid.tsx`):** 4 columnas full-height con marca de agua gigante y paginación `01 / 02` para las 8 categorías; piezas difuminadas en reposo (`blur(6px)`) y nítidas al hacer hover/foco.
   - **Grilla Rápida Filtrada (`VelozaFlashGrid.tsx`):** activada por `searchQuery`, `quickFilter` (`all`, `flash`, `top`, `tech`, `living`, `under49`) o `selectedStoreId`; excluye automáticamente piezas pausadas por el comerciante (`!p.paused`).
2. **`{ kind: 'immersion', categoryId, productId? }` — Inmersión de Producto (`CategoryImmersionView.tsx`):**
   - Showroom Editorial 2D (`EditorialProductShowroom.tsx`), modo 3D/360° (`ProductStage3D.tsx`), recoloreado en vivo por variante (`recolorProductCanvas.ts`), lupa `2.2×`, negociación protegida (`NegotiationDrawer.tsx`), `TryOnModal.tsx`, `BundleBuilderModal.tsx`, `PromoStudioModal.tsx` y `ProductReviewsSection.tsx`.
3. **`{ kind: 'merchant' }` — Espacio Operativo `Mi Comercio` (`MerchantWorkspaceView.tsx`, lazy):**
   - Sub-navegación editorial (`Resumen`, `Productos`, `Pedidos`, `Reportes`, `Promociones`, `Perfil Tienda`) conectada en vivo a `WecomVelozaDB` v5 y enlazada con `SellerPublishModal`, `DashboardView` y `MessagesCenterModal`.
4. **`{ kind: 'dashboard' }` — Panel Analítico `WECOM STORE` (`DashboardView.tsx`, lazy):**
   - KPIs en COP, gráfica semanal, top productos, órdenes con gestión Escrow, utilidades demo (*Sembrar analítica*, *Poblar 216 SKUs*, *Restaurar 24 SKUs*) y *Snapshot JSON* (`snapshot.ts`).

### 2.3. Catálogo Base, Tiendas Oficiales, Cupones y Atajos
- **8 Categorías en 2 Páginas (`src/data/catalog.ts` — 24 SKUs base escalables a 216 SKUs):**
  - Página `01`: `tech-core` (`#0F1D3A`), `moda-atelier` (`#9E1B32`), `electro-lab` (`#C84B28`), `living-objects` (`#1E3528`).
  - Página `02`: `footwear-studio` (`#2C1E30`), `optics-film` (`#163038`), `carry-travel` (`#5C4028`), `botanic-lab` (`#283324`).
- **4 Tiendas Oficiales (`src/data/officialStores.ts`):** `atelier-bogota`, `studio-medellin`, `optics-lab-co`, `botanic-house` + tiendas creadas dinámicamente en `wecomDb.stores`.
- **Cupones Globales (`COUPONS` en `src/data/catalog.ts`) + Cupones de Tienda (`wecomDb.promotions`):**
  - 13 códigos globales (`WECOM30`, `SET12`, `VELOZA20`, `VELOZA25`, `VELOZA35`, `VELOZA40`, `ENVIOGRATIS`, `RACHA15`, `RACHA30`, `SCRATCH10`, `SCRATCH15`, `FLASH25`, `MYSTERY35`) combinados con los cupones creados por comerciantes (`percent` o `fixed` COP) resueltos dinámicamente en `pricing.ts` (`resolveCouponDefinition` y `calculateCartTotals`).
- **Atajos & Diagnóstico:** `Ctrl+K` / `⌘+K` (Command Palette), `Escape` (cierre de modales), `?sku=<id>` (deep-link desde Flyer QR/Reel), `?perf=1` (`PerfDiagnosticsOverlay`).

---

## 3. Arquitectura por Dentro: Árbol Real, Persistencia Dexie v5, Workers, Chunks y Pruebas

### 3.1. Estructura Exacta del Repositorio
```text
.
├── .github/workflows/static.yml
├── index.html                  # Título, meta OG, theme-color #F5F1E8, Google Fonts
├── metadata.json               # Identificador del proyecto
├── netlify.toml / vercel.json  # Despliegue SPA + cabeceras PWA
├── package.json                # Dependencias exactas (ver Sección 4.1)
├── tsconfig.json
├── vite.config.ts              # VitePWA + manualChunks + copy-unbundled-src-assets
├── vitest.config.ts
├── README.md
├── REPORTE_PREVISTAS_PRODUCTO.md
├── WECOM_VELOZA_MASTER.md      # Este documento maestro
├── public/                     # 404.html, robots.txt, sitemap.xml, icon.svg, pwa-*.png
└── src/
    ├── App.tsx                 # Shell principal, ViewMode (4 vistas), React.lazy en vistas/modales
    ├── index.css               # @import "tailwindcss"; @theme tokens y view transitions
    ├── main.tsx
    ├── __tests__/              # 23 suites Vitest (hasta phase27_3_merchant_chat.test.ts)
    ├── assets/images/          # Imágenes JPG locales del catálogo
    ├── components/
    │   ├── games3d/            # Escenas 3D de gamificación + mascota de racha (8 archivos)
    │   │   ├── CouponCatch3D.tsx
    │   │   ├── MysteryBox3D.tsx
    │   │   ├── Scene3DContainer.tsx
    │   │   ├── ScratchCard3D.tsx
    │   │   ├── SpinWheel3D.tsx
    │   │   ├── StreakPet3D.tsx
    │   │   ├── petTextures.ts
    │   │   └── textTexture.ts
    │   ├── three/              # Escenas R3F/Rapier + escenario del publicador (8 archivos)
    │   │   ├── AssetLoader3D.tsx
    │   │   ├── CouponCatch3DCanvas.tsx
    │   │   ├── MysteryBox3DCanvas.tsx
    │   │   ├── ScratchCard3DCanvas.tsx
    │   │   ├── SellerPublish3DStage.tsx
    │   │   ├── SpinWheel3DCanvas.tsx
    │   │   ├── ThreeStageWrapper.tsx
    │   │   └── studioMaterials.ts
    │   ├── ui/                 # Primitivas editoriales (5 archivos)
    │   │   ├── ActionButton.tsx
    │   │   ├── AnimatedNumber.tsx
    │   │   ├── EditorialToast.tsx
    │   │   ├── GeometricBrandMark.tsx
    │   │   └── KineticRewardButton.tsx
    │   ├── AuthPortalModal.tsx
    │   ├── BundleBuilderModal.tsx
    │   ├── CameraCaptureOverlay.tsx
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
    │   ├── EditorialProductShowroom.tsx
    │   ├── EditorialWheel.tsx
    │   ├── GamificationHubModal.tsx
    │   ├── HelpConciergeDrawer.tsx
    │   ├── InteractiveDepth25DView.tsx
    │   ├── LiveSocialProofToast.tsx
    │   ├── MerchantWorkspaceView.tsx
    │   ├── MessagesCenterModal.tsx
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
    │   ├── ProductTruthComparator.tsx
    │   ├── PromoStudioModal.tsx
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
    │   └── wecomDb.ts          # Dexie v5 (10 tablas)
    ├── hooks/
    │   ├── useAuthSession.ts
    │   ├── useCatalogProducts.ts
    │   ├── useDialogA11y.ts
    │   ├── useGamificationStore.ts
    │   ├── usePWAInstall.ts
    │   ├── useScrollDirection.ts
    │   └── useStore.ts
    ├── types/
    │   └── store.ts
    ├── utils/                  # 37 utilidades + 4 suites en utils/__tests__/
    │   ├── __tests__/          # aiProductStagingAdapter, catalogFormatters, multiViewGenerator, phases11-12
    │   ├── ai3dAdapter.ts / aiProductStagingAdapter.ts / aiVideoProviders.ts
    │   ├── analytics.ts / authService.ts / autoCataloger.ts
    │   ├── bundle.ts / catalogFormatters.ts / checkout.ts
    │   ├── escrowLabels.ts / haptics.ts / helpFaq.ts
    │   ├── imageProcessor.ts / mediapipeConsoleGuard.ts
    │   ├── merchantChat.ts / merchantOps.ts / multiViewGenerator.ts
    │   ├── negotiation.ts / photoQualityGate.ts / prefetch.ts
    │   ├── pricing.ts / productInfographicViews.ts / promoAudioSynth.ts / promoFlyerCanvas.ts
    │   ├── qrSvg.ts / receiptExport.ts / recolorProductCanvas.ts / recommender.ts
    │   ├── reviews.ts / snapshot.ts / soundFx.ts / subcategoryFilters.ts
    │   ├── variantRecolorEngine.ts / viewTransition.ts / visualSearchUrl.ts
    │   └── watchlist.ts / webglSupport.ts
    └── workers/
        ├── autoCatalog.worker.ts
        ├── depthMap.worker.ts
        ├── promoVideo.worker.ts
        └── visualSearch.worker.ts
```

### 3.2. Persistencia Híbrida (`localStorage` + `IndexedDB` v5)
- **`localStorage`:**
  1. `wecom_veloza_store_v1` (`useStore.ts`): `cart`, `wishlist`, `couponCode`, `userName`, `userCity`, `priceLocks` (15 min), `compareIds` (máx. 3).
  2. `wecom_auth_session_v1` (`authService.ts` / `useAuthSession.ts`): sesión activa (`cliente` / `comerciante`, `storeId`, `storeName`, `city`, `neighborhood`).
  3. `ec_gamify_v1` (`useGamificationStore.ts`): `points`, `streakCount`, fechas de juego diario, `unlockedCoupons`, `recentSearches`, `celebratedTiers`.
  4. `wecom_behavior_v1` (`recommender.ts`): afinidades por categoría/producto.
  5. `wecom_sfx_enabled` (`soundFx.ts`): `'1'` o `'0'`.
- **`IndexedDB` (`WecomVelozaDB` v5 en `src/db/wecomDb.ts` — 10 tablas):**
  - `products`: `'id, category, priceCop, page, isFlashDeal, promoVideoProvider, updatedAt'`
  - `events`: `'++id, type, productId, category, amountCop, timestamp'`
  - `orders`: `'id, paymentMethod, escrowStatus, createdAt, totalCop'`
  - `searchLogs`: `'++id, query, mode, resultsCount, timestamp'`
  - `favorites`: `'productId, priceAtSaveCop, savedAt'`
  - `users`: `'id, role, email, storeId, createdAt'`
  - `stores`: `'id, ownerUserId, slug, categoryId, city, verified, createdAt'`
  - `promotions`: `'id, storeId, code, active, expiresAt'`
  - `conversations`: `'id, buyerId, storeId, updatedAt'`
  - `messages`: `'++id, conversationId, createdAt'`
  - Portabilidad completa vía `src/utils/snapshot.ts` (exporta e importa Dexie + `localStorage`).

### 3.3. Code-Splitting (`vite.config.ts`), Web Workers y PWA
- **Bundle inicial (`dist/assets/index-BqS6-zdW.js`):** `163.76 kB` (`42.71 kB` gzip) · CSS `97.51 kB` (`16.07 kB` gzip).
- **Vistas y modales pesados en `React.lazy`:**
  - `MerchantWorkspaceView`: `65.90 kB` (`12.89 kB` gzip)
  - `MessagesCenterModal`: `18.56 kB` (`5.62 kB` gzip)
  - `AuthPortalModal`: `20.12 kB` (`4.46 kB` gzip)
  - `DashboardView`: `34.00 kB` (`8.01 kB` gzip)
  - `CheckoutFlowModal`: `34.01 kB` (`7.92 kB` gzip)
  - `CartDrawer`: `30.88 kB` (`6.69 kB` gzip)
  - `PromoStudioModal`: `45.72 kB` (`11.20 kB` gzip)
  - `CategoryImmersionView`: `55.35 kB` (`13.76 kB` gzip)
  - `SellerPublishModal`: `99.43 kB` (`24.63 kB` gzip)
- **Chunks de proveedores aislados:** `vendor-react` (`400.43 kB`), `vendor-motion` (`103.67 kB`), `vendor-db` (`98.98 kB`), `vendor-3d` (`1,575.24 kB`, bajo demanda), `vendor-physics` (`2,260.23 kB`, bajo demanda).
- **Web Workers (`worker.format: 'es'`):** `visualSearch.worker.ts`, `depthMap.worker.ts`, `autoCatalog.worker.ts`, `promoVideo.worker.ts`.
- **PWA (`vite-plugin-pwa` v2.0.0):** `dist/sw.js` (`93` entradas precacheadas, `3,363.00 KiB`), excluyendo chunks 3D/física/WASM del precaché inicial.

### 3.4. Estado Verificado de Pruebas (`npm run check`)
- **27 archivos / 117 pruebas en verde (`vitest run` con `jsdom` + `fake-indexeddb`):**
  - `src/__tests__/`: `negotiation`, `pricing-gamification`, `recommender`, `wecomDb`, `phase7-8`, `phase13`, `phase14`, `phase15`, `phase16`, `phase18`, `phase19a`, `phase19b20`, `phase21`, `phase22`, `phase22_showroom2d`, `phase23_aiStaging`, `phase23_staging`, `phase23_e2e_polish`, `phase24_final_production`, `phase25_kinetic_rewards`, `phase26_orchestra_polish`, `phase27_1_auth_db`, `phase27_3_merchant_chat`.
  - `src/utils/__tests__/`: `aiProductStagingAdapter`, `catalogFormatters`, `multiViewGenerator`, `phases11-12`.

---

## 4. Contratos Técnicos Vigentes (`package.json`, `WecomVelozaDB` v5, Gamificación 3D y `store.ts`)

### 4.1. `package.json` Exacto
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
    "mediabunny": "^1.66.7",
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

### 4.2. Extensiones Clave de `src/types/store.ts` (Fases 19–27.3)
- `UserRole = 'cliente' | 'comerciante'` · `AuthSession` · `DbUserRecord` · `DbStoreRecord` · `DbPromotionRecord` · `DbConversationRecord` · `DbMessageRecord`.
- `Product`: incorpora `paused?: boolean` (visibilidad en catálogo público), `officialStoreId?: OfficialStoreId`, `galleryViews?: ProductDerivedView[]`, `depthMap?: ProductDepthMapData`, `model3dUrl?: string` y metadatos de video promocional.
- `CouponDefinition`: amplía con `discountFixedCop?: number`, `source?: 'global' | 'store'`, `storeId?: string` para soportar tanto cupones globales como cupones de comerciante en `wecomDb.promotions`.
- `CheckoutDeliveryMode = 'domicilio' | 'recogida'` y `CheckoutFormData` (`deliveryMode?`, `pickupStoreLabel?`) para envío urbano o recogida en local `$0 COP`.
- `EscrowStatus`: `'HELD_IN_ESCROW' | 'IN_TRANSIT' | 'DELIVERY_PIN_READY' | 'RELEASED' | 'DISPUTE_FROZEN'`.

### 4.3. Motor 3D, Audio y Háptica
- **WebGL & Accesibilidad (`webglSupport.ts`):** `probeWebGLCapabilities()` detecta WebGL/software GL (`SwiftShader`/`llvmpipe`) y libera el contexto de prueba; `useReducedMotionPreference()` fuerza fallback 2D si el usuario prefiere movimiento reducido.
- **Contenedores 3D:** `ThreeStageWrapper.tsx` (`src/components/three/`) y `Scene3DContainer.tsx` (`src/components/games3d/`) protegen el `<Canvas>` con `ErrorBoundary` y escucha de `webglcontextlost`/`webglcontextrestored`.
- **Audio & Háptica (`soundFx.ts` + `haptics.ts`):** Web Audio API procedural (`playTick`, `playDrop`, `playReward`, `playWheelPin`, `playCatchCombo`, `playPenalty`, `playBoxBreak`) coordinado con `navigator.vibrate`.

---

## 5. Historial Consolidado de Fases (0–27.3)

- **Fases 0–12:** Identidad editorial `#F5F1E8`, 8 categorías, 24–216 SKUs, `CompactHeader`, `CommandPaletteModal`, gamificación `ec_gamify_v1`, `Lenis`, `LazyMotion`, `ProductStage3D`, `TryOnModal` (MediaPipe), búsqueda visual CLIP en Worker, `Dexie.js` + `DashboardView` + PWA, negociación con DLP + `PriceLockToken`, Escrow PIN/QR, lupa `2.2×`, Bundles `SET12`, Publicador *Snap-to-List*, Watchlist, Snapshot JSON, `ActionButton`, Tiendas Oficiales, Checkout 2 pasos y `HelpConciergeDrawer`.
- **Fases 13–18:** Contadores animados, `EditorialToast`, españolización integral, `SlimRail` Bento, publicador multi-vista `2.5D`, vista posterior `rear` y upgrade 3D (`Three.js 0.187`, R3F `9`, Drei `10`, Rapier `2`) con chunks `vendor-3d` / `vendor-physics`.
- **Fases 19–21:** Estudio Multi-Vista Fiel al SKU (`CameraCaptureOverlay`, `photoQualityGate.ts`, `autoCatalog.worker.ts`, `ai3dAdapter.ts`), Estudio Publicitario (`PromoStudioModal` con `mediabunny` + `promoVideo.worker.ts` + `promoFlyerCanvas.ts` + `promoAudioSynth.ts` + `aiVideoProviders.ts`) y deep-links `?sku=`.
- **Fases 22–26:** Showroom Editorial 2D (`EditorialProductShowroom`, `ProductTruthComparator`), recoloreado Canvas 2D (`recolorProductCanvas`, `variantRecolorEngine`), ambientación fotográfica IA (`aiProductStagingAdapter`), `games3d/` con `StreakPet3D`, `KineticRewardButton`, SEO (`public/robots.txt`, `sitemap.xml`, `404.html`) y cierre de auditoría de producción (`phase24`, `phase25`, `phase26`).
- **Fase 27.1 (COMPLETADA):** Esquema `WecomVelozaDB` v5 (5 nuevas tablas: `users`, `stores`, `promotions`, `conversations`, `messages`), autenticación dual cliente/comerciante (`AuthPortalModal`, `useAuthSession`, `authService`) y pruebas `phase27_1_auth_db.test.ts`.
- **Fase 27.3 (COMPLETADA):** Espacio Operativo del Comerciante (`MerchantWorkspaceView` + `merchantOps.ts` con `Resumen`, `Productos` + editar/pausar, `Pedidos` + simulación + PIN Escrow, `Reportes` + CSV seguro, `Promociones` conectadas al carrito y `Perfil Tienda`), Mensajería Directa con filtro DLP (`MessagesCenterModal` + `merchantChat.ts`), Recogida en local `$0 COP` y Comprobante HTML escapado con QR/PIN (`CheckoutFlowModal` + `receiptExport.ts`), más suite `phase27_3_merchant_chat.test.ts` (`27/27` archivos · `117/117` pruebas en verde).
