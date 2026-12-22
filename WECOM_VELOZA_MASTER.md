# WECOM · Veloza — Documento Maestro del Proyecto (Por Dentro y Por Fuera)

> **Fuente única de verdad del repositorio** (`React 19.0.1 + TypeScript 7.0.2 + Vite 8.3.0 + Tailwind CSS v4.3.3`).  
> Aplicación **100% Frontend / Local-First** (cero backend o APIs externas obligatorias), actualizada al cierre de la **Fase 43 + Ciclo de Optimización de Rendimiento, Limpieza y Resiliencia de Vista Previa**.  
> **Verificación vigente (`npm run check`):** `tsc --noEmit` en `0` errores · `vitest run` (`43` archivos / `182` pruebas en verde) · `vite build` + PWA (`dist/sw.js` con `14` entradas precacheadas, `914.30 KiB`).

---

## Índice Rápido
0. [Estado Actual: Vitrina Editorial, Conversión Retail, Resiliencia y Rendimiento](#0-estado-actual-vitrina-editorial-conversión-retail-resiliencia-y-rendimiento)
1. [Visión por Fuera: Diseño Editorial, Experiencia de Usuario, Vistas y Controles](#1-visión-por-fuera-diseño-editorial-experiencia-de-usuario-vistas-y-controles)
2. [Arquitectura por Dentro: Árbol Real, Estado, Persistencia, Workers, Bundles y Pruebas](#2-arquitectura-por-dentro-árbol-real-estado-persistencia-workers-bundles-y-pruebas)
3. [Contratos Técnicos Reales (`package.json`, `src/types/store.ts`, `GamificationHubModal.tsx` y Escenas 3D)](#3-contratos-técnicos-reales-packagejson-srctypesstorets-gamificationhubmodaltxs-y-escenas-3d)
4. [Historial Consolidado de Fases (0–43) y Optimizaciones Recientes](#4-historial-consolidado-de-fases-043-y-optimizaciones-recientes)

---

## 0. Estado Actual: Vitrina Editorial, Conversión Retail, Resiliencia y Rendimiento

- **Pivote Visual Galería Blanca + Tema Dual (`src/index.css`, `src/components/CompactHeader.tsx`):** Lienzo principal blanco galería (`#FFFFFF`) con superficies neutras `#F7F7F7` / `#F3F4F6`, bordes `1px` (`#E5E7EB`) y tinta `#111827`. Soporta alternancia instantánea al modo arena cálida (`[data-theme="arena"]`, `#F5F1E8`) persistida en `wecom_surface_theme` con protección ante iframes restringidos.
- **Portada Editorial & Pie Arquitectónico (`src/components/EditorialColumnsGrid.tsx`):** Grilla `1 → 2 → 4` columnas full-height con tarjetas difuminadas en reposo (`blur(6px)`) y nítidas en hover/focus (`-3deg`). Su barra inferior integra el sello `GeometricBrandMark`, indicador `01 / 02` o `02 / 02` con pista segmentada interactiva, accesos directos a las 4 colecciones de la edición alterna (`xl`) y botón principal de alto contraste (`Ver colecciones 05–08` / `Volver a colecciones 01–04`), con margen inferior adaptado al paginador flotante en móvil.
- **Ecosistema Completo Comprador + Comerciante (`src/App.tsx`):** 6 vistas tipadas en `ViewMode` (`store`, `immersion`, `dashboard`, `merchant`, `storefront`, `orders`), además de `?view=diagnostics` (`DiagnosticsPanel`) y `?perf=1` (`PerfDiagnosticsOverlay`). Incluye custodia Escrow real en IndexedDB, entrega en el Valle de Aburrá o recogida en tienda, chat con filtro DLP anti-fuga de contactos y Studio Publicitario en navegador (Reels MP4 + Flyer QR).
- **Showroom 2D/2.5D/3D e IA Local (`EditorialProductShowroom.tsx`, `ProductStage3D.tsx`, `SellerPublishModal.tsx`):** 5 láminas editoriales (`front`, `params`, `lifestyle`, `rear`, `macro`), recoloreado Canvas 2D (`recolorProductCanvas.ts`), staging fotográfico IA con fallback local (`aiProductStagingAdapter.ts`), mapa de profundidad `depthMap.worker.ts` y comparador `ProductTruthComparator.tsx`.
- **Resiliencia de Arranque y Optimización de Carga:**
  - Shell inicial instantáneo (`#wecom-boot-shell`) y *watchdog* de carga en `index.html` (`window.__WECOM_MOUNTED__` en `src/main.tsx`) para evitar pantallas en blanco silenciosas si falla la red.
  - Compresión de las 12 fotografías de `src/assets/images/` (de `7.9 MB` a `1.1 MB`, `-86%`).
  - Eliminación del preload accidental de `~5.2 MB` de `Three.js` + `Rapier3D` en `dist/index.html` (`modulePreload.resolveDependencies` + consolidación en `vendor-core` en `vite.config.ts`).
  - Carga diferida de `lenis`, `canvas-confetti`, `RecentlyViewedRail` (montado solo cuando existen ítems recientes), `LiveSocialProofToast` (temporizador 2.2s) y vistas/modales vía `React.lazy`.
  - En modo preview con `DISABLE_HMR=true`, `dev-serve-fresh-dist` sirve el build comprimido (`gzip`) en lugar de ~81 módulos sueltos, reduciendo peticiones iniciales a `~19` y evitando cortes por rate-limit.

---

## 1. Visión por Fuera: Diseño Editorial, Experiencia de Usuario, Vistas y Controles

### 1.1. Sistema Visual, Tipografía y Reglas de Diseño
- **Identidad Dual:** Curaduría editorial minimalista (**WECOM**) combinada con urgencia comercial y descuentos relámpago para Colombia (**Edición Veloza**).
- **Paleta Editorial & Semántica (`src/index.css`):**
  - **Lienzo base:** `#FFFFFF` (por defecto) o `#F5F1E8` (tema `arena` opcional).
  - **Superficies estructurales:** `#F7F7F7`, `#F3F4F6`, `#EFEFEF`, bordes `1px` `#E5E7EB`.
  - **Tinta principal y secundaria:** `#111827` / `#1A1816` y `#525252` / `#57534E`.
  - **Acento comercial / urgencia:** `#C84B28` (terracota vivo) y `#E84A27`.
  - **Acento verificación / Escrow / éxito:** `#045743` / `#1E3528` / `#2F5E4E`.
  - **Acento premios / VIP:** `#C49A45` / `#D4AF37`.
- **Tipografía:** `Plus Jakarta Sans` (`--font-sans` / `--font-display`) + `JetBrains Mono` (`--font-mono`) con `tabular-nums` en precios `COP`, contadores, porcentajes y cronómetros.
- **Reglas Estrictas de UI/UX y Accesibilidad:**
  - Modales y drawers usan `useDialogA11y` (`role="dialog"`, `aria-modal="true"`, cierre con `Escape`, retorno de foco) y `data-lenis-prevent` para scroll independiente.
  - Botonería unificada en `src/components/ui/ActionButton.tsx` (`primary`, `secondary`, `ghost`, `danger`, `pill-filter`; superficies `light` y `dark`; tamaños `md`, `sm`, `icon` con mínimo táctil `44×44px`), además de `KineticRewardButton.tsx` y `AnimatedNumber.tsx`.
  - **100% español natural** en etiquetas, estados Escrow (`escrowLabels.ts`) y mensajes al usuario.
  - **Cero contadores `0 (0)`:** `catalogFormatters.ts` oculta métricas vacías y resalta `BAJÓ DE PRECIO`, `< $50K`, `ENVÍO 24H` o `NUEVO DROP`.

### 1.2. Pantallas y Navegación Principal (`ViewMode` en `src/App.tsx`)
El enrutamiento cliente opera mediante estado tipado `ViewMode` y lectura inicial de parámetros URL (`?view=merchant`, `?view=storefront&store=...`, `?view=orders`, `?view=diagnostics`, `?sku=<id>`, `?perf=1`):

1. **`{ kind: 'store' }` — Portada Editorial y Grilla Rápida:**
   - **Portada Editorial (`EditorialColumnsGrid.tsx`):** 4 columnas por página (`01–04` y `05–08`) con marca de agua, acciones rápidas (`Favoritos ♥`, `± Comparar`), paginador flotante con íconos rotativos de tienda, pie arquitectónico interactivo y soporte de rueda del ratón en los bordes de scroll.
   - **Grilla Rápida Filtrada (`VelozaFlashGrid.tsx`):** se activa con `searchQuery`, `quickFilter` (`all`, `flash`, `top`, `premium`, `rated`, `tech`, `living`, `under49`) o `selectedStoreId`. Incluye `SubcategoryBar.tsx`, `QuickViewModal.tsx` y selección de variantes con feedback directo a bolsa.
2. **`{ kind: 'immersion', categoryId, productId?, variantId? }` — Ficha Inmersiva PDP (`CategoryImmersionView.tsx`):**
   - Galería `EditorialProductShowroom.tsx` con 5 láminas, zoom/lupa integrada, comparador *Macro vs. Base* y modo `VISTA 3D / 360°` (`ProductStage3D.tsx` + `ModelViewerStage.tsx` diferido o showroom procedural con luz `Estudio Día / Luz Cálida / Noche` y hotspots `01–03`).
   - Recoloreado de variantes en vivo (`recolorProductCanvas.ts`), flujo guiado en 3 pasos (`1 · Color`, `2 · Kit`, `3 · Entrega` con cálculo de tiempos en el Valle de Aburrá vía `deliveryEstimator.ts`), negociación con filtro DLP (`NegotiationDrawer.tsx`), `PriceLockToken` (15 min), Armador de Set (`BundleBuilderModal.tsx`), Probador Virtual (`TryOnModal.tsx`) y reseñas (`ProductReviewsSection.tsx`).
3. **`{ kind: 'storefront', storeId }` — Escaparate Público de Tienda (`StorefrontView.tsx`):**
   - Perfil completo de la tienda oficial, catálogo curado, cupones activos de tienda, aplicación directa al carrito y apertura de mensajería con el comercio.
4. **`{ kind: 'orders' }` — Seguimiento de Pedidos del Comprador (`CustomerOrdersView.tsx`):**
   - Línea de tiempo Escrow en vivo (`OrderEscrowTracker.tsx`), PIN de 6 dígitos + QR SVG (`qrSvg.ts`), botón `Volver a pedir` con reposición en bolsa y contacto con tienda.
5. **`{ kind: 'dashboard' }` — Panel Operativo `WECOM STORE` (`DashboardView.tsx`):**
   - Métricas reactivas sobre IndexedDB (`useLiveQuery`): KPIs en COP, analítica semanal, top piezas, control Escrow, exportación/importación de bóveda (`dbBackup.ts` + `vaultCrypto.ts` + `snapshot.ts`), utilidades de catálogo (*24 / 216 SKUs*) y acceso a Studio Promocional / Centro del Comerciante.
6. **`{ kind: 'merchant' }` — Centro del Comerciante (`MerchantWorkspaceView.tsx`):**
   - Espacio dedicado (oculta `SlimRail`, `AnnouncementMarquee` y `CompactHeader`) con 5 módulos especializados en `src/components/merchant/`:
     - `MerchantProductsManager.tsx` (CRUD de catálogo y estado `Activo / Pausado`)
     - `MerchantOrdersBoard.tsx` (gestión de pedidos y liberación de Escrow por PIN)
     - `MerchantPromotionsManager.tsx` (cupones porcentuales/fijos por tienda)
     - `MerchantReportsView.tsx` (reportes de ventas y exportación `.csv`)
     - `MerchantStoreProfileForm.tsx` (perfil de comercio en Medellín/Envigado/Itagüí/Sabaneta/Bello)

### 1.3. Navegación Superior, Barra Lateral, Drawers y Modales
- **`AnnouncementMarquee.tsx`:** franja superior de `32px` descartable (`sessionStorage`) con acceso directo a Ofertas Relámpago, Garantía Escrow y Club de Recompensas.
- **`SlimRail.tsx`:** barra fija de `56px` en desktop + menú de herramientas Bento con acceso a Inicio, Categorías, Ofertas Relámpago, Tiendas Oficiales, Favoritos, Armar Set (`-12%`), Club WECOM, Publicar, Órdenes, Panel, Mi Comercio, Ayuda y Bolsa.
- **`CompactHeader.tsx`:** cabecera sticky de 2 niveles con *Smart Hide-on-Scroll* (`useScrollDirection.ts`), Mega-Menú de categorías con tarjetas destacadas al hover, buscador (`Ctrl+K` / `⌘+K`), conmutador de superficie (`Blanco` / `Arena`), botón de audio SFX, acceso a Cuenta/Perfil, Favoritos, Mensajes, Ayuda y Bolsa.
- **Compra y Confianza:**
  - `CartDrawer.tsx` (*Tu Selección*, barra escalonada `TieredRewardBar.tsx` en `$80k / $160k / $250k`, *add-ons*, `PriceLockToken` y cupones).
  - `CheckoutFlowModal.tsx` (flujo progresivo de 2 pasos: envío/recogida en Aburrá y pago `PSE`, `Nequi / Daviplata`, `Tarjeta` o `Contraentrega` + comprobante QR/PIN).
  - `HelpConciergeDrawer.tsx` (FAQ, seguimiento Escrow y garantías sin WhatsApp externo).
- **Búsqueda, Mensajería, Autenticación y Estudio:**
  - `SearchCommandOverlay.tsx` (búsqueda instantánea por texto, voz `useVoiceSearch.ts` `es-CO` y búsqueda visual CLIP).
  - `AuthPortalModal.tsx` (`useAuthSession.ts`, cuentas de Comprador y Comerciante + acceso Demo).
  - `MessagesCenterModal.tsx` (mensajería comprador ↔ tienda con filtro DLP `sanitizeDlpMessage`).
  - `PromoStudioModal.tsx` (generación de Reel MP4 en navegador con `mediabunny` + `promoAudioSynth.ts` y Flyer QR con `promoFlyerCanvas.ts`).
  - `SellerPublishModal.tsx` (*Snap-to-List* con `CameraCaptureOverlay.tsx`, `photoQualityGate.ts`, `autoCataloger.ts`, `multiViewGenerator.ts`, `productInfographicViews.ts` y `ProductTruthComparator.tsx`).
  - `CompareTray.tsx` / `QuickCompareBar.tsx` / `CompareModal.tsx` / `WatchlistModal.tsx` / `OfficialStoresModal.tsx` / `WelcomeModal.tsx` / `RecentlyViewedRail.tsx`.
- **Gamificación 3D:** `GamificationHubModal.tsx`, `games3d/SpinWheel3D.tsx`, `games3d/CouponCatch3D.tsx`, `games3d/ScratchCard3D.tsx`, `games3d/MysteryBox3D.tsx`, `games3d/StreakPet3D.tsx`, `DailyStreakWidget.tsx`, `MysteryBoxModal.tsx`, `EditorialWheel.tsx`.

### 1.4. Catálogo Base, Tiendas Oficiales, Cupones y Atajos
- **8 Categorías en 2 Páginas (`src/data/catalog.ts` — 24 SKUs base escalables a 216 SKUs):**
  - Página `01`: `tech-core` (`#0F1D3A`), `moda-atelier` (`#9E1B32`), `electro-lab` (`#C84B28`), `living-objects` (`#1E3528`).
  - Página `02`: `footwear-studio` (`#2C1E30`), `optics-film` (`#163038`), `carry-travel` (`#5C4028`), `botanic-lab` (`#283324`).
- **4 Tiendas Oficiales (`src/data/officialStores.ts`):** `atelier-bogota`, `studio-medellin`, `optics-lab-co`, `botanic-house`.
- **13 Códigos de Cupón Base (`COUPONS` en `src/data/catalog.ts`):**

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
| `SCRATCH10` | 10% extra | `$0` | `ScratchCard3D` |
| `SCRATCH15` | 15% extra | `$40.000` | `ScratchCard3D` |
| `FLASH25` | 25% extra | `$0` | `CouponCatch3D` (`>= 60 pts`) |
| `MYSTERY35` | 35% VIP | `$80.000` | `MysteryBoxModal` |

- **Atajos y Diagnóstico:** `Ctrl+K` / `⌘+K` (`SearchCommandOverlay`), `Escape` (cierra modales), rueda en portada (`01 ↔ 02`), `?perf=1` (`PerfDiagnosticsOverlay`), `?view=diagnostics` (`DiagnosticsPanel` con Web Vitals + salud PWA + sincronización multi-pestaña).

---

## 2. Arquitectura por Dentro: Árbol Real, Estado, Persistencia, Workers, Bundles y Pruebas

### 2.1. Estructura Exacta del Repositorio
```text
.
├── .github/workflows/
│   ├── ci.yml                  # Pipeline Node 22: npm ci + npm run check en PRs
│   └── static.yml              # Build con VITE_BASE_PATH dinámico y deploy a GitHub Pages
├── index.html                  # Metadatos SEO/OG, JSON-LD, shell #wecom-boot-shell y watchdog
├── metadata.json               # Nombre y permisos del proyecto
├── netlify.toml / vercel.json  # Reglas SPA y cabeceras Cache-Control para PWA
├── package.json                # Dependencias y scripts (ver Sección 3.1)
├── tsconfig.json
├── vite.config.ts              # dev-sw-cleanup, dev-serve-fresh-dist, dev-fast-deps, VitePWA, vendor-core
├── vitest.config.ts            # jsdom + stub virtual:pwa-register para pruebas
├── CONTRATO_STUDIO_A_GRAVITY.md
├── DOCUMENTO_IMPLEMENTACION_WECOM.md
├── README.md
├── REPORTE_PREVISTAS_PRODUCTO.md
├── STACK_TECNICO_WECOM.md
├── WECOM_VELOZA_MASTER.md      # Este documento maestro
├── public/                     # 404.html, apple-touch-icon.png, icon.svg, manifest.webmanifest,
│                               # og-cover.jpg, pwa-192/512/maskable.png, robots.txt, sitemap.xml
└── src/
    ├── App.tsx                 # Shell principal, ViewMode, lazy loading de vistas y modales
    ├── index.css               # @import "tailwindcss"; @theme, [data-theme="arena"], view transitions
    ├── main.tsx                # initRuntimeVitals(), bandera __WECOM_MOUNTED__ y DiagnosticsPanel
    ├── __tests__/              # 39 archivos de prueba (más 4 en utils/__tests__ = 43 suites totales)
    ├── assets/images/          # 12 JPG locales comprimidos (1.1 MB total)
    ├── components/
    │   ├── games3d/            # Escenas 3D unificadas y mascota 3D procedural
    │   │   ├── CouponCatch3D.tsx
    │   │   ├── MysteryBox3D.tsx
    │   │   ├── Scene3DContainer.tsx
    │   │   ├── ScratchCard3D.tsx
    │   │   ├── SpinWheel3D.tsx
    │   │   ├── StreakPet3D.tsx
    │   │   ├── pbrKit.ts
    │   │   ├── petGeometry.ts
    │   │   ├── petTextures.ts
    │   │   └── textTexture.ts
    │   ├── merchant/           # Vistas operativas del Centro del Comerciante
    │   │   ├── MerchantOrdersBoard.tsx
    │   │   ├── MerchantProductsManager.tsx
    │   │   ├── MerchantPromotionsManager.tsx
    │   │   ├── MerchantReportsView.tsx
    │   │   └── MerchantStoreProfileForm.tsx
    │   ├── three/              # Lienzos R3F/Rapier base, Stage 3D del publicador y materiales PBR
    │   │   ├── AssetLoader3D.tsx
    │   │   ├── CouponCatch3DCanvas.tsx
    │   │   ├── ScratchCard3DCanvas.tsx
    │   │   ├── SellerPublish3DStage.tsx
    │   │   ├── SpinWheel3DCanvas.tsx
    │   │   ├── ThreeStageWrapper.tsx
    │   │   └── studioMaterials.ts
    │   ├── ui/
    │   │   ├── ActionButton.tsx
    │   │   ├── AnimatedNumber.tsx
    │   │   ├── EditorialToast.tsx
    │   │   ├── GeometricBrandMark.tsx
    │   │   └── KineticRewardButton.tsx
    │   ├── AnnouncementMarquee.tsx
    │   ├── AuthPortalModal.tsx
    │   ├── BundleBuilderModal.tsx
    │   ├── CameraCaptureOverlay.tsx
    │   ├── CartDrawer.tsx
    │   ├── CategoryImmersionView.tsx
    │   ├── CheckoutFlowModal.tsx
    │   ├── CompactHeader.tsx
    │   ├── CompareModal.tsx
    │   ├── CompareTray.tsx
    │   ├── CouponCatchGame.tsx
    │   ├── CustomerOrdersView.tsx
    │   ├── DailyStreakWidget.tsx
    │   ├── DashboardView.tsx
    │   ├── DiagnosticsPanel.tsx
    │   ├── EditorialColumnsGrid.tsx
    │   ├── EditorialProductShowroom.tsx
    │   ├── EditorialWheel.tsx
    │   ├── GamificationHubModal.tsx
    │   ├── HelpConciergeDrawer.tsx
    │   ├── InteractiveDepth25DView.tsx
    │   ├── LiveSocialProofToast.tsx
    │   ├── MerchantWorkspaceView.tsx
    │   ├── MessagesCenterModal.tsx
    │   ├── MobileThumbIsland.tsx
    │   ├── ModelViewerStage.tsx
    │   ├── ModuleErrorBoundary.tsx
    │   ├── MysteryBoxModal.tsx
    │   ├── NegotiationDrawer.tsx
    │   ├── OfficialStoresModal.tsx
    │   ├── OrderEscrowTracker.tsx
    │   ├── PWAInstallButton.tsx
    │   ├── PerfDiagnosticsOverlay.tsx
    │   ├── ProductReviewsSection.tsx
    │   ├── ProductStage3D.tsx
    │   ├── ProductTruthComparator.tsx
    │   ├── PromoStudioModal.tsx
    │   ├── QuickCompareBar.tsx
    │   ├── QuickViewModal.tsx
    │   ├── RecentlyViewedRail.tsx
    │   ├── ResilientImage.tsx
    │   ├── ScratchCardModal.tsx
    │   ├── SearchCommandOverlay.tsx
    │   ├── SellerPublishModal.tsx
    │   ├── SlimRail.tsx
    │   ├── SmoothScrollProvider.tsx
    │   ├── SpinWheel3D.tsx
    │   ├── StorefrontView.tsx
    │   ├── SubcategoryBar.tsx
    │   ├── TieredRewardBar.tsx
    │   ├── TopMarqueeBanner.tsx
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
    │   ├── useAuthSession.ts
    │   ├── useCatalogProducts.ts
    │   ├── useDialogA11y.ts
    │   ├── useGamificationStore.ts
    │   ├── useMultiTabSync.ts
    │   ├── usePWAInstall.ts
    │   ├── usePwaDiagnostics.ts
    │   ├── useScrollDirection.ts
    │   ├── useStore.ts
    │   ├── useTabRetention.ts
    │   ├── useTabTitleReengagement.ts
    │   └── useVoiceSearch.ts
    ├── types/
    │   └── store.ts
    ├── utils/
    │   ├── __tests__/          # aiProductStagingAdapter, catalogFormatters, multiViewGenerator, phases11-12
    │   ├── ai3dAdapter.ts
    │   ├── aiProductStagingAdapter.ts
    │   ├── aiVideoProviders.ts
    │   ├── analytics.ts
    │   ├── autoCataloger.ts
    │   ├── bundle.ts
    │   ├── catalogFormatters.ts
    │   ├── checkout.ts
    │   ├── dbBackup.ts
    │   ├── dbSyncBridge.ts
    │   ├── deliveryEstimator.ts
    │   ├── escrowLabels.ts
    │   ├── haptics.ts
    │   ├── helpFaq.ts
    │   ├── imageProcessor.ts
    │   ├── mediapipeConsoleGuard.ts
    │   ├── multiViewGenerator.ts
    │   ├── negotiation.ts
    │   ├── pdpMetadata.ts
    │   ├── photoQualityGate.ts
    │   ├── prefetch.ts
    │   ├── pricing.ts
    │   ├── productInfographicViews.ts
    │   ├── promoAudioSynth.ts
    │   ├── promoFlyerCanvas.ts
    │   ├── qrSvg.ts
    │   ├── recentlyViewed.ts
    │   ├── recolorProductCanvas.ts
    │   ├── recommender.ts
    │   ├── reviews.ts
    │   ├── runtimeVitals.ts
    │   ├── securitySanitizer.ts
    │   ├── snapshot.ts
    │   ├── soundFx.ts
    │   ├── subcategoryFilters.ts
    │   ├── tabSyncBus.ts
    │   ├── vaultCrypto.ts
    │   ├── viewTransition.ts
    │   ├── visualSearchUrl.ts
    │   ├── watchlist.ts
    │   └── webglSupport.ts
    └── workers/
        ├── autoCatalog.worker.ts
        ├── depthMap.worker.ts
        ├── promoVideo.worker.ts
        └── visualSearch.worker.ts
```

> **Limpieza aplicada:** Se eliminaron módulos obsoletos sin referencias en producción (`CommandPaletteModal.tsx`, `MysteryBox3DCanvas.tsx`, `variantRecolorEngine.ts`, `PetModelLoader.tsx`, `OpticalLoupe.tsx`) y reportes históricos redundantes de raíz.

### 2.2. Persistencia Híbrida (`localStorage` + `sessionStorage` + `IndexedDB` + Multi-Pestaña)
- **`localStorage` (con acceso protegido `try/catch` en arranque):**
  1. `wecom_veloza_store_v1` (`src/hooks/useStore.ts`): `cart`, `wishlist`, `couponCode`, `userName`, `userCity`, `priceLocks` (15 min), `compareIds` (máx. 3).
  2. `ec_gamify_v1` (`src/hooks/useGamificationStore.ts`): `points`, `streakCount`, fechas de racha/juegos, `catchBestScore`, `mysteryBoxClaimed`, `unlockedCoupons`, `recentSearches`, `celebratedTiers`.
  3. `wecom_auth_session_v1` (`src/hooks/useAuthSession.ts`): sesión local (`customer` | `merchant`).
  4. `wecom_surface_theme` (`src/App.tsx` / `CompactHeader.tsx`): `'arena'` o por defecto blanco `#FFFFFF`.
  5. `wecom_recently_viewed_v1` (`src/utils/recentlyViewed.ts`): últimos 10 IDs vistos.
  6. `wecom_behavior_v1` (`src/utils/recommender.ts`): pesos por categoría/producto.
  7. `wecom_aburra_municipality_v1` (`src/utils/pdpMetadata.ts`): municipio seleccionado para entrega en Aburrá.
  8. `wecom_sfx_enabled` (`src/utils/soundFx.ts`): estado del audio procedural.
  9. `wecom_pet_care_v1` / `wecom_pet_species` / `wecom_pet_name` (`src/components/DailyStreakWidget.tsx`): estado e identidad de la mascota 3D.
- **`sessionStorage`:** `wecom_announcement_marquee_dismissed_v1` (`AnnouncementMarquee.tsx`).
- **`IndexedDB` (`WecomVelozaDB` v6 en `src/db/wecomDb.ts` — 10 tablas):**
  - `products`: `'id, category, priceCop, page, isFlashDeal, promoVideoProvider, officialStoreId, isActive, updatedAt'`
  - `events`: `'++id, type, productId, category, amountCop, timestamp'` (12 tipos de `AnalyticsEventType`)
  - `orders`: `'id, paymentMethod, escrowStatus, officialStoreId, createdAt, totalCop'`
  - `searchLogs`: `'++id, query, mode, resultsCount, timestamp'`
  - `favorites`: `'productId, priceAtSaveCop, savedAt'`
  - `stores`: `'id, municipality, updatedAt'`
  - `promotions`: `'id, storeId, code, active, createdAt'`
  - `conversations`: `'id, storeId, orderId, productId, updatedAt'`
  - `messages`: `'++id, conversationId, sender, createdAt'`
  - `users`: `'id, email, role, storeId, createdAt'`
- **Sincronización y Respaldo:**
  - `tabSyncBus.ts` (`BroadcastChannel('wecom_veloza_sync_v1')`) + `dbSyncBridge.ts` + `useMultiTabSync.ts` + `useTabTitleReengagement.ts` (badge dinámico en pestaña/título).
  - Bóveda portátil `wecom.vault.v1` vía `dbBackup.ts` + cifrado opcional `vaultCrypto.ts` + `snapshot.ts`.

### 2.3. Code-Splitting (`vite.config.ts`), Web Workers, Preview y PWA
- **Estrategia de Chunks (`vite.config.ts`):**
  - **`vendor-core`** (`611.92 kB` / `191.20 kB` gzip): consolida `react`, `react-dom`, `scheduler`, `motion`, `framer-motion` y `dexie`.
  - **`index`** (`199.98 kB` / `50.31 kB` gzip) + CSS (`140.3 KB` gzip en dev / bundle mínimo en build): arranque principal de la vitrina.
  - **Preload limpio (`modulePreload.resolveDependencies`):** excluye explícitamente `three`, `rapier`, `model-viewer`, `transformers`, `onnxruntime` y `vision_bundle`, evitando la descarga anticipada de `>5 MB` de 3D/Física/IA en la portada.
  - Chunks pesados bajo demanda (`React.lazy`): `react-three-rapier` (`2,258.65 kB` / `849.74 kB` gzip), `three.module` (`715.85 kB` / `182.62 kB` gzip), `ModelViewerStage` (`457.23 kB` / `147.80 kB` gzip), `Scene3DContainer` (`308.48 kB` / `94.44 kB` gzip), `vision_bundle` (`154.61 kB` / `46.13 kB` gzip).
- **Middlewares de Desarrollo / Preview (`vite.config.ts`):**
  - `dev-sw-cleanup`: intercepta `/sw.js` y `/dev-sw.js` en `serve` para desregistrar Service Workers residuales y limpiar cachés en desarrollo.
  - `dev-serve-fresh-dist`: cuando `DISABLE_HMR=true` y `dist/` está actualizado, sirve directamente los artefactos comprimidos (`gzip`) con caché inmutable en `/assets/*` (reduce la carga inicial a `~19` peticiones en lugar de ~81 módulos sueltos).
  - `dev-fast-deps`: respaldo con compresión `gzip` para `/node_modules/.vite/deps/*.js`.
  - `copy-unbundled-src-assets`: copia `src/assets` dentro de `dist/src/assets` al compilar.
- **4 Web Workers (`worker.format: 'es'`):**
  - `src/workers/depthMap.worker.ts` (Depth Anything v2 Small + fallback heurístico)
  - `src/workers/visualSearch.worker.ts` (CLIP + fallback cromático offline)
  - `src/workers/autoCatalog.worker.ts` (`vit-gpt2-image-captioning` + fallback local)
  - `src/workers/promoVideo.worker.ts` (`mediabunny` + `WebCodecs` + `OffscreenCanvas`)
- **PWA (`vite-plugin-pwa` v2.0.0):**
  - Genera `dist/sw.js` (`14` entradas precacheadas, `914.30 KiB`), `dist/manifest.webmanifest` y configura `navigateFallbackDenylist: [/^\/__/]` para no interceptar rutas internas del control plane.
  - Registro en `src/App.tsx` ejecutado exclusivamente en `import.meta.env.PROD` y omitido en hosts `ais-dev-*`.

### 2.4. Estado Actual de Pruebas (`npm run check`)
- **`tsc --noEmit`:** `0` errores.
- **`vitest run` (`jsdom` + `fake-indexeddb`):** **`43` archivos de prueba / `182` tests aprobados** cubriendo:
  - Arranque completo de `<App />` (`app_mount_smoke.test.ts`).
  - Fases 7–43 (`phase7-8.test.ts` hasta `phase43_storefront_conversion_polish.test.ts`).
  - Motor de precios, negociación DLP, Escrow, Dexie v6, recomendador, showroom 2D, staging IA, multi-vista 2.5D, mascota 3D y entornos WebGL (`scene3d_environment.test.ts`, `pet_geometry.test.ts`).
- **`vite build`:** compilación limpia en `~4.4s` con generación PWA completa.

---

## 3. Contratos Técnicos Reales (`package.json`, `src/types/store.ts`, `GamificationHubModal.tsx` y Escenas 3D)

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
    "@types/three": "^0.183.0",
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
    "three": "0.183.2",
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

### 3.2. `src/types/store.ts` (Contratos Vigentes)
- **Categorías (`CategoryId`):** `'tech-core' | 'moda-atelier' | 'electro-lab' | 'living-objects' | 'footwear-studio' | 'optics-film' | 'carry-travel' | 'botanic-lab'`.
- **Tiendas Oficiales (`OfficialStoreId`):** `'atelier-bogota' | 'studio-medellin' | 'optics-lab-co' | 'botanic-house'`.
- **Vistas de Producto (`ProductViewAngleId`):** `'front' | 'params' | 'lifestyle' | 'rear' | 'macro' | 'left-34' | 'right-34' | 'scene-marble' | 'scene-terracotta' | 'scene-obsidian' | 'scene-botanic'` con `sourceBadge` (`'Vista 3D · 1 Foto' | 'Foto Real Verificada' | 'Escena IA · Fondo'`).
- **Producto (`Product`):** incorpora metadatos técnicos (`dimensionsLabel`, `weightLabel`, `materialLabel`), `promoHooks`, `promoBadge`, `variants` (con `customImage` y `discountPercent`), `galleryViews`, `depthMap`, `promoVideoUrl` y `promoVideoProvider` (`'kling-3.0' | 'veo-3.1' | 'seedance-2.0'`).
- **Checkout & Escrow (`CheckoutPaymentMethod`, `DeliveryMode`, `EscrowStatus`, `ConfirmedOrder`):** soporta `'urban_aburra' | 'store_pickup'`, `aburraMunicipality` (`'Medellín' | 'Itagüí' | 'Envigado' | 'Sabaneta' | 'Bello'`), `deliveryPin`, `escrowStatus` (`HELD_IN_ESCROW`, `IN_TRANSIT`, `DELIVERY_PIN_READY`, `RELEASED`, `DISPUTE_FROZEN`) e historial `EscrowHistoryEntry[]`.
- **Filtros (`QuickFilterType`):** `'all' | 'flash' | 'top' | 'premium' | 'rated' | 'tech' | 'living' | 'under49'`.
- **Ecosistema Comercio (`StoreProfileRecord`, `StorePromotionRecord`, `ConversationRecord`, `ChatMessageRecord`, `AuthUserRecord`):** modelos tipados para tiendas, cupones por comercio, chat con bandera `censored` y cuentas `'customer' | 'merchant'`.

### 3.3. `src/components/GamificationHubModal.tsx` y Arquitectura WebGL
- **Tabs (`HubTab`):** `'wheel' | 'flash' | 'scratch' | 'streak' | 'prizes'` (`Gira & Gana`, `Atrapa Cupones`, `Raspa y Gana`, `Racha 7 Días`, `Mis Premios`).
- **Regla de Contexto Único WebGL:** solo monta el juego 3D activo (`SpinWheel3D`, `CouponCatch3D`, `ScratchCard3D` desde `src/components/games3d/` y `StreakPet3D` dentro de `DailyStreakWidget.tsx` con `MysteryBox3D` en `MysteryBoxModal.tsx`), garantizando como máximo **1 `<Canvas>` WebGL** activo simultáneamente.
- **Infraestructura WebGL Dual:**
  - `src/components/games3d/Scene3DContainer.tsx` + `pbrKit.ts` + `textTexture.ts` + `petGeometry.ts` + `petTextures.ts`: gestionan el entorno PBR procedural, `ErrorBoundary`, `prefersReducedMotion`, limpieza explícita de materiales/texturas y renders `games3d/` con fallbacks 2D accesibles.
  - `src/components/three/ThreeStageWrapper.tsx` + `webglSupport.ts` (`probeWebGLCapabilities`): añaden `EffectComposer`/`UnrealBloomPass` selectivo, `ContactShadows`, detección de renderizado por software (`SwiftShader`/`llvmpipe`), `webglcontextlost`/`restored` y etapa 3D para `SellerPublish3DStage.tsx`.
- **Audio & Háptica:** `soundFx.ts` (`Web Audio API` con `playTick`, `playDrop`, `playReward`, `playWheelPin`, `playCatchCombo`, `playPenalty`, `playBoxBreak`) y `haptics.ts` (`navigator.vibrate` respetando `prefers-reduced-motion`).

---

## 4. Historial Consolidado de Fases (0–43) y Optimizaciones Recientes

- **Fases 0–18:** Identidad editorial WECOM · Veloza, 8 colecciones (24 → 216 SKUs), `CompactHeader`, `SlimRail`, Showroom 3D/2.5D, Probador Virtual MediaPipe, búsqueda CLIP y mapa de profundidad en Workers, `Dexie.js`, negociación DLP + `PriceLockToken`, Escrow con PIN/QR SVG, `ActionButton` y juegos 3D iniciales (`Three.js` + `R3F` + `Rapier`).
- **Fases 19–24:** Estudio Multi-Vista fiel al SKU (`ProductTruthComparator`), Studio Promocional (`PromoStudioModal` con `mediabunny` + `WebCodecs` + Flyer QR), Showroom Editorial 2D de 5 láminas (`EditorialProductShowroom`), staging fotográfico IA local (`aiProductStagingAdapter`), recoloreado en vivo (`recolorProductCanvas`) y auditoría de despliegue.
- **Fases 25–33:** Botón cinético (`KineticRewardButton`), fusión UX en ficha guiada 3 pasos, mercado Valle de Aburrá completo (`StorefrontView`, `CustomerOrdersView`, `MerchantWorkspaceView` con sus 5 módulos de gestión, `AuthPortalModal`, `MessagesCenterModal` con filtro DLP), `CheckoutFlowModal` en 2 pasos y cabecera compacta enlazada al comercio.
- **Fases 34–40:** Pivote visual a **Galería Blanca `#FFFFFF`** con tema dual `arena` opcional, `AnnouncementMarquee` descartable, sincronización multi-pestaña (`tabSyncBus`, `dbSyncBridge`, `useTabTitleReengagement`), diagnóstico runtime (`DiagnosticsPanel`, `runtimeVitals`, `ModuleErrorBoundary`), mejora móvil de minijuegos 3D (`StreakPet3D` y `games3d/`) y flujo PDP estructurado (`pdpMetadata`, `RecentlyViewedRail`).
- **Fase 43:** Cierre de vitrina y conversión retail (Mega-Menú con conteo y tarjetas destacadas, variantes en `EditorialColumnsGrid` / `VelozaFlashGrid`, bóveda cifrada `dbBackup` + `vaultCrypto`).
- **Optimización, Limpieza y Resiliencia Post-43 (Estado Actual):**
  1. Compresión de los 12 JPG de catálogo (`7.9 MB → 1.1 MB`).
  2. Eliminación de preloads 3D/Física/IA en `index.html`, consolidación en `vendor-core` y lazy-load de `lenis`, `canvas-confetti`, `RecentlyViewedRail` (solo cuando hay vistos recientes) y `LiveSocialProofToast`.
  3. Limpieza de 5 archivos muertos (`CommandPaletteModal.tsx`, `MysteryBox3DCanvas.tsx`, `variantRecolorEngine.ts`, `PetModelLoader.tsx`, `OpticalLoupe.tsx`).
  4. Rediseño arquitectónico de la barra inferior de colecciones en `EditorialColumnsGrid.tsx`.
  5. Protección contra pantallas en blanco en preview (`#wecom-boot-shell` + watchdog en `index.html`, `try/catch` en `localStorage` de `CompactHeader`, desactivación de SW en `ais-dev-*`, `navigateFallbackDenylist: [/^\/__/]` y middleware `dev-serve-fresh-dist` con caché `gzip`).
