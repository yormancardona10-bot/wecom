# CONTRATO STUDIO ↔ ANTIGRAVITY (`WECOM · Veloza`)

Documento de coordinación para integración limpia entre el frente **AI Studio (Vitrina Retail Blanca, Búsqueda, PDP y Conversión)** y el frente paralelo de **Antigravity** sin colisión de archivos ni esquemas.

---

## 1. Contrato `tabSyncBus` (`BroadcastChannel: wecom_veloza_sync_v1`)

### Regla de Anti-Eco Obligatoria
En `src/utils/tabSyncBus.ts`, `TabSyncBus.handleIncoming(raw)` descarta estrictamente todo mensaje cuyo `senderId === this.tabId`. Ninguna pestaña procesa sus propios eventos emitidos (validado para carrito, cupones PDP y gamificación).

### Eventos `CACHE_UPDATED` Emitidos en Territorio Permitido

| Emisor | Evento `type` | `meta` Payload Exacto | Uso / Suscriptor |
| :--- | :--- | :--- | :--- |
| `src/App.tsx` (cambio en `store.totalItems`) | `CACHE_UPDATED` | `{ domain: 'cart', cartCount: number }` | Sincroniza contadores/re-engagement entre pestañas sin escribir a Dexie. |
| `src/components/CategoryImmersionView.tsx` (`handleApplyPdpCoupon`) | `CACHE_UPDATED` | `{ domain: 'coupon', couponCode: string }` | Notifica a otras pestañas cuando el comprador activa un cupón desde el Buy Box PDP. |
| `src/hooks/useGamificationStore.ts` | `CACHE_UPDATED` | `{ domain: 'gamification' }` | Rehidrata saldo de puntos, cupones y racha entre pestañas. |

### Otros Eventos Existentes en el Bus
- `DB_MUTATION`, `ORDER_CREATED`, `INVENTORY_CHANGED`, `VAULT_RESTORED`, `PING`, `PONG` (consumidos por `useTabTitleReengagement` y `dbSyncBridge`).
- Nota: Los nuevos flujos de Fase 43 (`SearchCommandOverlay`, `RecentlyViewedRail`, `QuickCompareBar`) operan exclusivamente con `localStorage` (`wecom_recent_searches_v1`, `wecom_recently_viewed_v1`) y estado local React, **sin modificar `src/db/wecomDb.ts`**.

---

## 2. Cambios Exactos en `src/App.tsx` (Cableado Mínimo)

Para facilitar un merge limpio sobre cualquier cambio paralelo en `src/App.tsx`:

1. **Imports modificados / añadidos:**
   - Reemplazado lazy `CommandPaletteModal` por lazy `SearchCommandOverlay` (`./components/SearchCommandOverlay`).
   - Añadidos `QuickCompareBar` (`./components/QuickCompareBar`) y `RecentlyViewedRail` (`./components/RecentlyViewedRail`).
2. **Tipo `ViewMode` y navegación PDP (`openCategoryImmersion`):**
   - `ViewMode` para `'immersion'` añade `variantId?: string` opcional.
   - `openCategoryImmersion(categoryId, productId?, variantId?)` propaga `variantId` al estado `view`.
3. **Props conectadas en componentes de vitrina:**
   - `<CompactHeader>`: añadidos `catalogProducts={catalogProducts}` y `onSelectFeaturedProduct={(catId, prodId) => openCategoryImmersion(catId, prodId)}` para las 2 tarjetas destacadas dinámicas del Mega-Menú.
   - `<CategoryImmersionView>`: añadido `initialVariantId={view.variantId}` para respetar la variante/color elegida desde tarjeta o landing.
   - `<VelozaFlashGrid>` y `<EditorialColumnsGrid>`: propagan el 3.º parámetro opcional `variantId` hacia `openCategoryImmersion`.
   - `<RecentlyViewedRail>`: renderizado debajo de `<VelozaFlashGrid>` y `<EditorialColumnsGrid>` cuando `view.kind === 'store'` (y también dentro de `CategoryImmersionView` antes de `#wecom-pdp-opiniones`).
   - `<SearchCommandOverlay>`: conectado a `isSearchPaletteOpen` en reemplazo del modal anterior (`Ctrl+K` / botón de búsqueda), preservando `trackSearchLog` en `wecomDb.searchLogs`.
   - `<QuickCompareBar>`: conectado junto a `<CompareTray>` dentro de `view.kind !== 'merchant'` (`CompareTray` cuando hay `1` pieza seleccionada y `QuickCompareBar` blanca cuando hay `2–3` piezas).

---

## 3. Territorio Intacto (Cero Modificaciones desde AI Studio)
No se tocaron archivos del frente paralelo de Antigravity:
- `src/db/wecomDb.ts`
- `src/components/games3d/*`, `GamificationHubModal.tsx`, `MysteryBoxModal.tsx`, `DailyStreakWidget.tsx`
- `src/components/MerchantWorkspaceView.tsx`, `src/components/merchant/*`
- `src/components/CartDrawer.tsx`, `CheckoutFlowModal.tsx`, `CustomerOrdersView.tsx`, `HelpConciergeDrawer.tsx`, `StorefrontView.tsx`, `OfficialStoresModal.tsx`, `AuthPortalModal.tsx`, `MessagesCenterModal.tsx`
- `vite.config.ts`, `PWAInstallButton.tsx`, `usePWAInstall.ts`, `usePwaDiagnostics.ts`, `PerfDiagnosticsOverlay.tsx`

---

## 4. Contrato Fase 38 · Pulido Integral de Minijuegos 3D y Responsive Móvil (`390px`)

### Archivos Modificados / Creados (Territorio Exclusivo Juegos 3D & Gamificación)
- `src/components/games3d/SpinWheel3D.tsx`: captura segura de puntero (`setPointerCapture` / `releasePointerCapture` / `onPointerCancel`) para giro táctil en `390px`, respeto a `prefers-reduced-motion` en LEDs y destellos, limpieza de `copiedTimerRef` al desmontar y botón `Ver en Mis Premios` con `min-h-[44px]`.
- `src/components/games3d/CouponCatch3D.tsx`: `bokehDummy` y `bokehColor` elevados a `useMemo` fuera de `useFrame` (cero asignaciones GC a 60fps), `reducedMotion` en `shakeRef` y `Sparkles`, HUD compacto `flex-wrap` en `390px`, controles móviles `← / →` de `min-h-[44px]` y armonización White Gallery (`#525252`).
- `src/components/games3d/ScratchCard3D.tsx` y `src/components/games3d/StreakPet3D.tsx`: soporte `usePrefersReducedMotion()` en rotación/barrido y reposo de mascota/aura, limpieza de `copiedTimerRef` y liberación de geometrías/materiales/texturas en unmount.
- `src/components/DailyStreakWidget.tsx` y `src/components/GamificationHubModal.tsx`: tokens unificados a White Gallery (`#FFFFFF`, `#F7F7F7`, `#F3F4F6`, `#E5E7EB`, `#111827`, `#525252`, acentos `#045743`, `#C49A45`, `#C84B28`), área táctil `>= 44px` en todos los botones e interruptores móviles, y limpieza de temporizadores de copiado.
- `src/__tests__/phase38_games_mobile_polish.test.ts`: suite automatizada de targets `>= 44px`, limpieza de timers, acciones 3D de mascota, flujo completo de juegos y `disposeThreeSceneResources`.

### Emisión `tabSyncBus` desde `GamificationHubModal.tsx`
- Al aplicar cualquier cupón en `GamificationHubModal.tsx` (`applySanitizedCoupon`), se emite:
  - `type`: `'CACHE_UPDATED'`
  - `meta`: `{ domain: 'gamification', action: 'apply', coupon: string }` (código sanitizado en mayúsculas).

### Confirmación de Aislamiento
- Cero modificaciones en territorio bloqueado (`src/App.tsx`, `src/db/wecomDb.ts`, `src/types/store.ts`, `src/components/StorefrontView.tsx`, `src/components/CartDrawer.tsx`, `src/components/MysteryBoxModal.tsx`, `src/components/merchant/*`, `vite.config.ts`, `public/404.html`, módulos PWA o pruebas fases 41–42).

---

## 5. Integración Unificada · Adaptación sobre Cambios de Fases 39/40/43

- `src/hooks/useStore.ts`: suscripción a `storage` (`wecom_veloza_store_v1`) y `tabSyncBus` (`CACHE_UPDATED` con `domain: 'cart'`, `domain: 'coupon'` o `domain: 'gamification'` + `action: 'apply'`) para sincronizar bolsa y cupones activos entre pestañas.
- `src/App.tsx`: `handleApplyCoupon` emite `CACHE_UPDATED` (`meta: { domain: 'coupon', couponCode }`) y `EditorialViewFallback` queda armonizado en Blanco Galería (`#E5E7EB`, `#525252`).
- `src/components/MysteryBoxModal.tsx` y `src/components/games3d/MysteryBox3D.tsx`: migración completa a Blanco Galería (`#FFFFFF`, `#F7F7F7`, `#E5E7EB`, `#111827`, `#525252`), `ModuleErrorBoundary`, emisión `tabSyncBus` (`MYSTERY35`) y soporte `usePrefersReducedMotion()`.
- `src/components/CompareTray.tsx`, `src/components/QuickCompareBar.tsx` y `src/components/CompactHeader.tsx`: transición visual continua entre `CompareTray` (1/3) y `QuickCompareBar` (2–3/3) en Blanco Galería con targets táctiles móviles `>= 44px` y popover de Preferencias alineado (preservando el selector opcional *Arena Editorial*).


