# Resumen del Repositorio — WECOM · Veloza

> Exportación consolidada para uso como fuente de contexto del proyecto.
> Stack 100% frontend: React + TypeScript + Vite + Tailwind CSS + Framer Motion + Lucide Icons + Dexie.js + localStorage.
> Tokens y reglas clave: fondo editorial cálido `#F5F1E8`, precios en COP (`$XX.XXX`), gamificación en `ec_gamify_v1`, contenedores scroll con `data-lenis-prevent`.

## 1. Estructura de `src/`

```text
src/
├── __tests__/
│   ├── negotiation.test.ts
│   ├── phase7-8.test.ts
│   ├── pricing-gamification.test.ts
│   ├── recommender.test.ts
│   └── wecomDb.test.ts
├── assets/
│   └── images/
│       ├── hero_editorial_lookbook_1797260515050.jpg
│       ├── product_bolso_cuero_1797260515646.jpg
│       ├── product_camisa_lino_1797260516885.jpg
│       ├── product_gafas_acetato_1797260514334.jpg
│       ├── product_kit_ceramica_1797260517149.jpg
│       ├── product_reloj_minimal_1797260518244.jpg
│       ├── wecom_botanic_planter_1797261054765.jpg
│       ├── wecom_carry_duffel_1797261056099.jpg
│       ├── wecom_electro_espresso_1797261052623.jpg
│       ├── wecom_footwear_sneaker_1797261054407.jpg
│       ├── wecom_tech_headphones_1797261052023.jpg
│       └── wecom_tech_smartphone_1797261056032.jpg
├── components/
│   ├── ui/
│   │   └── ActionButton.tsx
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
│   ├── GamificationHubModal.tsx
│   ├── HelpConciergeDrawer.tsx
│   ├── LiveSocialProofToast.tsx
│   ├── MysteryBoxModal.tsx
│   ├── NegotiationDrawer.tsx
│   ├── OfficialStoresModal.tsx
│   ├── OpticalLoupe.tsx
│   ├── OrderEscrowTracker.tsx
│   ├── PerfDiagnosticsOverlay.tsx
│   ├── ProductReviewsSection.tsx
│   ├── ProductStage3D.tsx
│   ├── PWAInstallButton.tsx
│   ├── ResilientImage.tsx
│   ├── ScratchCardModal.tsx
│   ├── SellerPublishModal.tsx
│   ├── SlimRail.tsx
│   ├── SmoothScrollProvider.tsx
│   ├── SubcategoryBar.tsx
│   ├── TieredRewardBar.tsx
│   ├── TrustFooterStrip.tsx
│   ├── TryOnModal.tsx
│   ├── VelozaFlashGrid.tsx
│   ├── WatchlistModal.tsx
│   └── WelcomeModal.tsx
├── data/
│   ├── catalog.ts
│   └── officialStores.ts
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
│   ├── __tests__/
│   │   ├── catalogFormatters.test.ts
│   │   └── phases11-12.test.ts
│   ├── analytics.ts
│   ├── bundle.ts
│   ├── catalogFormatters.ts
│   ├── checkout.ts
│   ├── haptics.ts
│   ├── helpFaq.ts
│   ├── imageProcessor.ts
│   ├── mediapipeConsoleGuard.ts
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
│   └── watchlist.ts
├── workers/
│   └── visualSearch.worker.ts
├── App.tsx
├── index.css
└── main.tsx
```

## 2. `package.json`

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
    "@google/genai": "^2.4.0",
    "@google/model-viewer": "^4.4.0",
    "@huggingface/transformers": "^4.3.2",
    "@mediapipe/tasks-vision": "^1.4.0",
    "@tailwindcss/vite": "^4.3.3",
    "@types/canvas-confetti": "^1.9.0",
    "@vitejs/plugin-react": "^6.1.1",
    "canvas-confetti": "^1.9.4",
    "dexie": "^4.4.7",
    "dexie-react-hooks": "^4.4.0",
    "dotenv": "^17.2.3",
    "express": "^4.21.2",
    "lenis": "^1.3.30",
    "lucide-react": "^0.546.0",
    "motion": "^12.23.24",
    "react": "^19.0.1",
    "react-dom": "^19.0.1",
    "vite": "^8.3.0"
  },
  "devDependencies": {
    "@types/express": "^4.17.21",
    "@types/node": "^22.14.0",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
    "autoprefixer": "^10.4.21",
    "esbuild": "^0.25.0",
    "fake-indexeddb": "^6.2.9",
    "jsdom": "^31.3.0",
    "tailwindcss": "^4.3.3",
    "tsx": "^4.21.0",
    "typescript": "^7.0.2",
    "vite-plugin-pwa": "^2.0.0",
    "vitest": "^5.1.2"
  }
}
```

## 3. Pantallas Principales y Componentes Base

### Enrutamiento y Contenedor Principal

#### `src/App.tsx`

```tsx
import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { registerSW } from 'virtual:pwa-register';
import { useCatalogProducts } from './hooks/useCatalogProducts';
import { filterCatalogProducts, useStore } from './hooks/useStore';
import { useGamificationStore } from './hooks/useGamificationStore';
import { getOfficialStoreById } from './data/officialStores';
import { ensureCatalogSeeded, wecomDb } from './db/wecomDb';
import type {
  CategoryId,
  OfficialStoreId,
  Product,
  QuickFilterType,
} from './types/store';
import { SmoothScrollProvider } from './components/SmoothScrollProvider';
import { runViewTransition } from './utils/viewTransition';
import { haptics } from './utils/haptics';
import { toggleFavoriteInDb } from './utils/watchlist';
import { SlimRail } from './components/SlimRail';
import { CompactHeader } from './components/CompactHeader';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { EditorialColumnsGrid } from './components/EditorialColumnsGrid';
import { VelozaFlashGrid } from './components/VelozaFlashGrid';
import { CategoryImmersionView } from './components/CategoryImmersionView';
import { CartDrawer } from './components/CartDrawer';
import { WelcomeModal } from './components/WelcomeModal';
import { DashboardView } from './components/DashboardView';
import { GamificationHubModal } from './components/GamificationHubModal';
import { MysteryBoxModal } from './components/MysteryBoxModal';
import { OfflineStatusBanner } from './components/PWAInstallButton';
import { LiveSocialProofToast } from './components/LiveSocialProofToast';
import { CompareTray } from './components/CompareTray';
import { CompareModal } from './components/CompareModal';
import { PerfDiagnosticsOverlay } from './components/PerfDiagnosticsOverlay';
import { BundleBuilderModal } from './components/BundleBuilderModal';
import { SellerPublishModal } from './components/SellerPublishModal';
import { WatchlistModal } from './components/WatchlistModal';
import { OfficialStoresModal } from './components/OfficialStoresModal';
import { CheckoutFlowModal } from './components/CheckoutFlowModal';
import {
  HelpConciergeDrawer,
  type HelpConciergeTab,
} from './components/HelpConciergeDrawer';
import { TrustFooterStrip } from './components/TrustFooterStrip';

type ViewMode =
  | { kind: 'store' }
  | { kind: 'immersion'; categoryId: CategoryId; productId?: string }
  | { kind: 'dashboard' };

const FILTER_TITLES: Record<QuickFilterType, string> = {
  all: 'Colección Completa',
  flash: 'Ofertas Relámpago ⚡',
  top: 'Top Ventas 🔥',
  tech: 'Tech & Electro Lab',
  living: 'Hogar Inteligente & Botánica',
  under49: 'Esenciales por menos de $49.900',
};

export default function App() {
  const { products: catalogProducts, productMap } = useCatalogProducts();
  const store = useStore(catalogProducts);
  const gamify = useGamificationStore();

  const [view, setView] = useState<ViewMode>({ kind: 'store' });
  const [editorialPage, setEditorialPage] = useState<1 | 2>(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilterType>('all');

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWelcomeOpen, setIsWelcomeOpen] = useState(false);
  const [isSearchPaletteOpen, setIsSearchPaletteOpen] = useState(false);
  const [isRewardsHubOpen, setIsRewardsHubOpen] = useState(false);
  const [isMysteryBoxOpen, setIsMysteryBoxOpen] = useState(false);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [isBundleOpen, setIsBundleOpen] = useState(false);
  const [bundleInitialProductId, setBundleInitialProductId] = useState<
    string | undefined
  >(undefined);
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [isWatchlistOpen, setIsWatchlistOpen] = useState(false);
  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState(false);
  const [isOfficialStoresOpen, setIsOfficialStoresOpen] = useState(false);
  const [selectedStoreId, setSelectedStoreId] = useState<OfficialStoreId | null>(
    null
  );
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [helpInitialTab, setHelpInitialTab] = useState<HelpConciergeTab>('faq');

  const dbFavorites = useLiveQuery(() => wecomDb.favorites.toArray(), [], []);
  const activeWishlistIds = useMemo(
    () => dbFavorites.map((f) => f.productId),
    [dbFavorites]
  );

  const handleToggleFavorite = (product: Product) => {
    void toggleFavoriteInDb(product);
  };

  const handleAddBundleToCart = (
    selectedProducts: Product[],
    couponCode: string
  ) => {
    for (const prod of selectedProducts) {
      const availableVar =
        prod.variants.find((v) => store.getRemainingStock(prod.id, v.id) > 0) ??
        prod.variants[0];
      if (availableVar) {
        store.addToCart(prod.id, availableVar.id, 1);
      }
    }
    store.validateAndApplyCoupon(couponCode);
    setIsCartOpen(true);
  };

  // Seed IndexedDB local y registrar Service Worker PWA
  useEffect(() => {
    void ensureCatalogSeeded();
    try {
      registerSW({ immediate: true });
    } catch {
      // Ignorar si el navegador bloquea Service Workers en modo privado
    }
  }, []);

  // Atajo global Ctrl+K / Cmd+K para abrir Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const isFilteredMode =
    quickFilter !== 'all' ||
    searchQuery.trim().length > 0 ||
    selectedStoreId !== null;

  const filteredProducts = useMemo(
    () =>
      filterCatalogProducts(
        searchQuery,
        quickFilter,
        catalogProducts,
        selectedStoreId
      ),
    [searchQuery, quickFilter, catalogProducts, selectedStoreId]
  );

  const compareProducts = useMemo<Product[]>(
    () =>
      store.compareIds
        .map((id) => productMap.get(id))
        .filter((p): p is Product => p !== undefined),
    [store.compareIds, productMap]
  );

  const openCategoryImmersion = (
    categoryId: CategoryId,
    productId?: string
  ) => {
    setView({ kind: 'immersion', categoryId, productId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetToEditorialHome = () => {
    runViewTransition(() => {
      setSearchQuery('');
      setQuickFilter('all');
      setSelectedStoreId(null);
      setView({ kind: 'store' });
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <SmoothScrollProvider>
          <div className="min-h-screen bg-[#F5F1E8] text-[#1A1816] md:pl-14 flex flex-col">
            {/* Barra Lateral Izquierda Fija 56px (Desktop) + Menú de Herramientas */}
            <SlimRail
              cartCount={store.totalItems}
              favoritesCount={activeWishlistIds.length}
              activeView={
                view.kind === 'dashboard'
                  ? 'dashboard'
                  : view.kind === 'immersion'
                    ? 'immersion'
                    : 'store'
              }
              isToolsOpen={isToolsMenuOpen}
              onToolsOpenChange={setIsToolsMenuOpen}
              onGoHome={resetToEditorialHome}
              onSelectCategory={(catId) => openCategoryImmersion(catId)}
              onOpenFlashDeals={() => {
                setView({ kind: 'store' });
                setSelectedStoreId(null);
                setQuickFilter('flash');
                setSearchQuery('');
              }}
              onOpenOfficialStores={() => setIsOfficialStoresOpen(true)}
              onOpenWatchlist={() => setIsWatchlistOpen(true)}
              onOpenBundleBuilder={() => {
                setBundleInitialProductId(undefined);
                setIsBundleOpen(true);
              }}
              onOpenRewardsHub={() => setIsRewardsHubOpen(true)}
              onOpenWelcomeModal={() => setIsWelcomeOpen(true)}
              onOpenCart={() => setIsCartOpen(true)}
              onOpenDashboard={() => setView({ kind: 'dashboard' })}
              onOpenPublish={() => setIsPublishOpen(true)}
              onOpenHelp={() => {
                setHelpInitialTab('faq');
                setIsHelpOpen(true);
              }}
            />

            {/* Cabecera Compacta de 2 Niveles (<= 98px, Smart Hide-on-Scroll) */}
            <CompactHeader
              query={searchQuery}
              quickFilter={quickFilter}
              selectedStoreId={selectedStoreId}
              isCategoryContext={view.kind === 'immersion' || isFilteredMode}
              points={gamify.points}
              cartCount={store.totalItems}
              subtotal={store.subtotal}
              onGoHome={resetToEditorialHome}
              onOpenToolsMenu={() => setIsToolsMenuOpen(true)}
              onOpenOfficialStores={() => setIsOfficialStoresOpen(true)}
              onOpenSearchPalette={() => setIsSearchPaletteOpen(true)}
              onOpenRewardsHub={() => setIsRewardsHubOpen(true)}
              onOpenProfile={() => setIsWelcomeOpen(true)}
              onOpenCart={() => setIsCartOpen(true)}
              onFilterChange={(f) => {
                haptics.tick();
                runViewTransition(() => {
                  setSelectedStoreId(null);
                  setQuickFilter(f);
                  if (f === 'all') setSearchQuery('');
                  if (view.kind !== 'store') setView({ kind: 'store' });
                });
              }}
            />

            {/* Área Principal */}
            <main className="flex-1 flex flex-col">
              {view.kind === 'dashboard' ? (
                <DashboardView
                  orders={store.orders}
                  onBackToStore={resetToEditorialHome}
                  onInspectProduct={(catId, prodId) =>
                    openCategoryImmersion(catId, prodId)
                  }
                  onOpenPublish={() => setIsPublishOpen(true)}
                />
              ) : view.kind === 'immersion' ? (
                <CategoryImmersionView
                  categoryId={view.categoryId}
                  initialProductId={view.productId}
                  catalogProducts={catalogProducts}
                  wishlist={activeWishlistIds}
                  compareIds={store.compareIds}
                  getRemainingStock={store.getRemainingStock}
                  getActivePriceLock={store.getActivePriceLock}
                  onLockPrice={store.lockPrice}
                  onToggleCompare={store.toggleCompare}
                  onOpenBundleBuilder={(prodId) => {
                    setBundleInitialProductId(prodId);
                    setIsBundleOpen(true);
                  }}
                  onBack={() => setView({ kind: 'store' })}
                  onAddToCart={store.addToCart}
                  onToggleWishlist={handleToggleFavorite}
                  onOpenCart={() => setIsCartOpen(true)}
                />
              ) : isFilteredMode ? (
                <>
                  <VelozaFlashGrid
                    products={filteredProducts}
                    catalogProducts={catalogProducts}
                    selectedStoreId={selectedStoreId}
                    compareIds={store.compareIds}
                    wishlist={activeWishlistIds}
                    onClearStoreFilter={() =>
                      runViewTransition(() => setSelectedStoreId(null))
                    }
                    onOpenOfficialStores={() => setIsOfficialStoresOpen(true)}
                    onToggleCompare={store.toggleCompare}
                    onToggleWishlist={handleToggleFavorite}
                    activeLabel={
                      searchQuery.trim()
                        ? `Resultados para “${searchQuery.trim()}”`
                        : selectedStoreId
                          ? (getOfficialStoreById(selectedStoreId)?.name ?? 'Tienda Oficial')
                          : FILTER_TITLES[quickFilter]
                    }
                    onSelectProduct={(catId, prodId) =>
                      openCategoryImmersion(catId, prodId || undefined)
                    }
                    onQuickAdd={(prodId, varId) =>
                      store.addToCart(prodId, varId, 1)
                    }
                    onResetToEditorial={resetToEditorialHome}
                  />
                  <TrustFooterStrip
                    onOpenHelp={() => {
                      setHelpInitialTab('faq');
                      setIsHelpOpen(true);
                    }}
                  />
                </>
              ) : (
                <>
                  <EditorialColumnsGrid
                    page={editorialPage}
                    catalogProducts={catalogProducts}
                    wishlist={activeWishlistIds}
                    compareIds={store.compareIds}
                    onToggleWishlist={handleToggleFavorite}
                    onToggleCompare={store.toggleCompare}
                    onPageChange={(nextPage) => {
                      if (nextPage === editorialPage) return;
                      haptics.tick();
                      runViewTransition(() => setEditorialPage(nextPage));
                    }}
                    onExploreCategory={(catId, prodId) =>
                      openCategoryImmersion(catId, prodId)
                    }
                  />
                  <TrustFooterStrip
                    onOpenHelp={() => {
                      setHelpInitialTab('faq');
                      setIsHelpOpen(true);
                    }}
                  />
                </>
              )}
            </main>

            {/* Command Palette (Ctrl+K) */}
            <CommandPaletteModal
              isOpen={isSearchPaletteOpen}
              catalogProducts={catalogProducts}
              recentSearches={gamify.recentSearches}
              unlockedCoupons={gamify.unlockedCoupons}
              onClose={() => setIsSearchPaletteOpen(false)}
              onSelectSearch={(term) => {
                gamify.addRecentSearch(term);
                setSearchQuery(term);
                setView({ kind: 'store' });
              }}
              onSelectProduct={(catId, prodId) =>
                openCategoryImmersion(catId, prodId)
              }
              onSelectCategory={(catId) => openCategoryImmersion(catId)}
              onOpenOfficialStores={() => setIsOfficialStoresOpen(true)}
              onApplyCoupon={(code) => {
                store.validateAndApplyCoupon(code);
                setIsCartOpen(true);
              }}
            />

            {/* Hub de Gamificación (Racha Diaria, Raspa y Gana, Flash 5s, Cupones) */}
            <GamificationHubModal
              isOpen={isRewardsHubOpen}
              points={gamify.points}
              streakCount={gamify.streakCount}
              hasCheckedInToday={gamify.hasCheckedInToday}
              hasScratchedToday={gamify.hasScratchedToday}
              lastScratchPrize={gamify.lastScratchPrize}
              hasPlayedFlashToday={gamify.hasPlayedFlashToday}
              unlockedCoupons={gamify.unlockedCoupons}
              activeCouponCode={store.activeCoupon?.code ?? null}
              onClose={() => setIsRewardsHubOpen(false)}
              onClaimCheckIn={gamify.claimDailyCheckIn}
              onCompleteScratch={gamify.completeScratch}
              onFinishFlashGame={gamify.completeFlashGame}
              onApplyCoupon={(code) => {
                store.validateAndApplyCoupon(code);
                setIsCartOpen(true);
              }}
            />

            {/* Caja Misteriosa (Hito 3 >= $250.000 o Racha Día 3+) */}
            <MysteryBoxModal
              isOpen={isMysteryBoxOpen}
              alreadyClaimed={gamify.mysteryBoxClaimed}
              claimedGiftName={gamify.mysteryGiftName}
              onClose={() => setIsMysteryBoxOpen(false)}
              onClaimBox={gamify.claimMysteryBox}
              onApplyCoupon={(code) => {
                store.validateAndApplyCoupon(code);
                setIsCartOpen(true);
              }}
            />

            {/* Drawer "Tu Selección" con Barra Escalonada */}
            <CartDrawer
              isOpen={isCartOpen}
              cart={store.cart}
              subtotal={store.subtotal}
              discountAmount={store.discountAmount}
              tier2DiscountAmount={store.tier2DiscountAmount}
              shippingCost={store.shippingCost}
              total={store.total}
              totalSavings={store.totalSavings}
              activeCoupon={store.activeCoupon}
              couponEligible={store.couponEligible}
              streakCount={gamify.streakCount}
              mysteryBoxClaimed={gamify.mysteryBoxClaimed}
              mysteryGiftName={gamify.mysteryGiftName}
              getRemainingStock={store.getRemainingStock}
              onClose={() => setIsCartOpen(false)}
              onUpdateQuantity={store.updateQuantity}
              onRemoveItem={store.removeFromCart}
              onQuickAddAddon={(prodId, varId) =>
                store.addToCart(prodId, varId, 1)
              }
              onApplyCoupon={store.validateAndApplyCoupon}
              onRemoveCoupon={store.removeCoupon}
              onSubmitOrder={store.submitOrder}
              onTierCrossed={gamify.markTierCelebrated}
              onOpenMysteryBox={() => setIsMysteryBoxOpen(true)}
              onOpenCheckout={() => setIsCheckoutOpen(true)}
            />

            {/* Checkout Progresivo en 2 Pasos (Baymard UX) */}
            <CheckoutFlowModal
              isOpen={isCheckoutOpen}
              cart={store.cart}
              subtotal={store.subtotal}
              discountAmount={store.discountAmount}
              tier2DiscountAmount={store.tier2DiscountAmount}
              activeCoupon={store.activeCoupon}
              couponEligible={store.couponEligible}
              mysteryBoxClaimed={gamify.mysteryBoxClaimed}
              mysteryGiftName={gamify.mysteryGiftName}
              defaultUserName={store.userName}
              defaultUserCity={store.userCity}
              onClose={() => setIsCheckoutOpen(false)}
              onBackToCart={() => setIsCartOpen(true)}
              onSubmitOrder={store.submitOrder}
              onOpenEscrowOrders={() => {
                setHelpInitialTab('orders');
                setIsHelpOpen(true);
              }}
            />

            {/* Concierge de Ayuda y Mediación In-App (Cero WhatsApp Externo) */}
            <HelpConciergeDrawer
              isOpen={isHelpOpen}
              initialTab={helpInitialTab}
              onClose={() => setIsHelpOpen(false)}
              onApplyCoupon={(code) => {
                store.validateAndApplyCoupon(code);
                setIsCartOpen(true);
              }}
            />

            {/* Modal "Bienvenido a WECOM" */}
            <WelcomeModal
              isOpen={isWelcomeOpen}
              userName={store.userName}
              userCity={store.userCity}
              orders={store.orders}
              onClose={() => setIsWelcomeOpen(false)}
              onUpdateProfile={store.updateProfile}
              onOpenDashboard={() => setView({ kind: 'dashboard' })}
            />

            {/* Bandeja + Tabla Comparadora Editorial 1px */}
            <CompareTray
              products={compareProducts}
              onOpenCompare={() => setIsCompareOpen(true)}
              onRemoveProduct={store.toggleCompare}
              onClear={store.clearCompare}
            />

            <CompareModal
              isOpen={isCompareOpen}
              products={compareProducts}
              onClose={() => setIsCompareOpen(false)}
              onRemoveProduct={store.toggleCompare}
              onDropInBasket={(prodId, varId) => {
                store.addToCart(prodId, varId, 1);
                setIsCompareOpen(false);
                setIsCartOpen(true);
              }}
            />

            {/* Armador de Bundles Editorial (-12%) */}
            <BundleBuilderModal
              isOpen={isBundleOpen}
              catalogProducts={catalogProducts}
              initialProductId={bundleInitialProductId}
              getRemainingStock={store.getRemainingStock}
              onAddBundleToCart={handleAddBundleToCart}
              onClose={() => setIsBundleOpen(false)}
            />

            {/* Publicador Local Snap-to-List */}
            <SellerPublishModal
              isOpen={isPublishOpen}
              catalogProducts={catalogProducts}
              onPublished={(newProd) =>
                openCategoryImmersion(newProd.categoryId, newProd.id)
              }
              onClose={() => setIsPublishOpen(false)}
            />

            {/* Watchlist de Favoritos con Alertas de Bajada de Precio */}
            <WatchlistModal
              isOpen={isWatchlistOpen}
              catalogProducts={catalogProducts}
              activeCouponCode={store.activeCoupon?.code ?? null}
              getActivePriceLock={store.getActivePriceLock}
              onInspectProduct={(catId, prodId) =>
                openCategoryImmersion(catId, prodId)
              }
              onDropInBasket={(prodId, varId) => {
                store.addToCart(prodId, varId, 1);
                setIsCartOpen(true);
              }}
              onClose={() => setIsWatchlistOpen(false)}
            />

            {/* Directorio de Tiendas Oficiales Verificadas (Envío 24-48h) */}
            <OfficialStoresModal
              isOpen={isOfficialStoresOpen}
              catalogProducts={catalogProducts}
              selectedStoreId={selectedStoreId}
              onSelectStore={(storeId) => {
                haptics.tick();
                runViewTransition(() => {
                  setSelectedStoreId(storeId);
                  setQuickFilter('all');
                  setSearchQuery('');
                  setView({ kind: 'store' });
                });
              }}
              onClose={() => setIsOfficialStoresOpen(false)}
            />

            {/* Prueba Social Discreta */}
            <LiveSocialProofToast
              onSelectEvent={(catId, prodId) =>
                openCategoryImmersion(catId, prodId)
              }
            />

            {/* Aviso discreto de modo offline */}
            <OfflineStatusBanner />

            {/* Diagnóstico ?perf=1 */}
            <PerfDiagnosticsOverlay />
          </div>
        </SmoothScrollProvider>
      </MotionConfig>
    </LazyMotion>
  );
}
```

### Sistema de Botones UI

#### `src/components/ui/ActionButton.tsx`

```tsx
import type { ReactNode } from 'react';
import { m, type HTMLMotionProps } from 'motion/react';

export type ActionButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'pill-filter';
export type ActionButtonSurface = 'light' | 'dark';
export type ActionButtonSize = 'md' | 'sm' | 'icon';

export interface ActionButtonProps
  extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ActionButtonVariant;
  surface?: ActionButtonSurface;
  size?: ActionButtonSize;
  active?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<
  ActionButtonSurface,
  Record<ActionButtonVariant, string>
> = {
  light: {
    primary:
      'rounded-md bg-[#1A1816] text-[#F5F1E8] border border-[#1A1816] hover:bg-[#C84B28] hover:border-[#C84B28] shadow-sm',
    secondary:
      'rounded-md bg-transparent text-[#1A1816] border border-[#1A1816]/20 hover:border-[#1A1816]/50 hover:bg-[#ECE6DA]',
    ghost:
      'rounded-md bg-transparent text-[#1A1816]/75 border border-transparent hover:text-[#1A1816] hover:bg-[#1A1816]/[0.06] hover:underline underline-offset-4 decoration-1',
    danger:
      'rounded-md bg-transparent text-[#D9381E] border border-[#D9381E]/35 hover:bg-[#D9381E] hover:border-[#D9381E] hover:text-white',
    'pill-filter':
      'rounded-full bg-[#E8E1D3] text-[#1A1816] border border-transparent hover:bg-[#DED5C3]',
  },
  dark: {
    primary:
      'rounded-md bg-white text-[#1C1917] border border-white hover:bg-[#F5F1E8] shadow-lg',
    secondary:
      'rounded-md bg-transparent text-white border border-white/25 hover:border-white/55 hover:bg-white/12',
    ghost:
      'rounded-md bg-transparent text-white/80 border border-transparent hover:text-white hover:bg-white/12',
    danger:
      'rounded-md bg-[#D9381E]/15 text-[#FCA5A5] border border-[#D9381E]/45 hover:bg-[#D9381E] hover:border-[#D9381E] hover:text-white',
    'pill-filter':
      'rounded-full bg-white/15 text-white border border-transparent hover:bg-white/25',
  },
};

const ACTIVE_PILL_CLASSES: Record<ActionButtonSurface, string> = {
  light:
    'rounded-full bg-[#1A1816] text-[#F5F1E8] border border-transparent hover:bg-[#1A1816]',
  dark: 'rounded-full bg-white text-[#1C1917] border border-transparent hover:bg-white',
};

const SIZE_CLASSES: Record<ActionButtonSize, string> = {
  md: 'min-h-[44px] px-5 py-2.5 text-[13px] font-semibold gap-2',
  sm: 'min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs font-medium gap-2',
  icon: 'min-h-[44px] min-w-[44px] p-2 justify-center gap-2',
};

export function ActionButton({
  variant = 'secondary',
  surface = 'light',
  size = 'md',
  active = false,
  loading = false,
  fullWidth = false,
  disabled = false,
  type = 'button',
  className = '',
  children,
  ...rest
}: ActionButtonProps) {
  const isDisabled = disabled || loading;
  const resolvedVariantClass =
    variant === 'pill-filter' && active
      ? ACTIVE_PILL_CLASSES[surface]
      : VARIANT_CLASSES[surface][variant];
  const resolvedSizeClass =
    variant === 'pill-filter' && size !== 'icon'
      ? 'min-h-[44px] sm:h-9 sm:min-h-[36px] px-4 text-xs font-medium gap-2'
      : SIZE_CLASSES[size];
  const focusRingClass =
    surface === 'dark'
      ? 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
      : 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]';

  return (
    <m.button
      type={type}
      disabled={isDisabled}
      whileTap={isDisabled ? undefined : { scale: 0.97 }}
      className={`inline-flex items-center justify-center transition-colors duration-150 whitespace-nowrap shrink-0 tabular-nums ${focusRingClass} disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${resolvedVariantClass} ${resolvedSizeClass} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...rest}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="w-3.5 h-3.5 rounded-full border border-current border-t-transparent animate-spin motion-reduce:animate-none shrink-0"
        />
      )}
      {children}
    </m.button>
  );
}
```

### Header y Subcategorías

#### `src/components/CompactHeader.tsx`

```tsx
import { useEffect, useState } from 'react';
import {
  Flame,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
} from 'lucide-react';
import { m } from 'motion/react';
import {
  FREE_SHIPPING_THRESHOLD,
  TIER_2_EXTRA_DISCOUNT_THRESHOLD,
  TIER_3_MYSTERY_BOX_THRESHOLD,
} from '../data/catalog';
import { getOfficialStoreById } from '../data/officialStores';
import { useScrollDirection } from '../hooks/useScrollDirection';
import type { OfficialStoreId, QuickFilterType } from '../types/store';
import { ActionButton } from './ui/ActionButton';

interface CompactHeaderProps {
  query: string;
  quickFilter: QuickFilterType;
  selectedStoreId?: OfficialStoreId | null;
  isCategoryContext?: boolean;
  points: number;
  cartCount: number;
  subtotal: number;
  onGoHome: () => void;
  onOpenToolsMenu: () => void;
  onOpenOfficialStores: () => void;
  onOpenSearchPalette: () => void;
  onOpenRewardsHub: () => void;
  onOpenProfile: () => void;
  onOpenCart: () => void;
  onFilterChange: (f: QuickFilterType) => void;
}

const FILTER_OPTIONS: Array<{
  id: QuickFilterType;
  label: string;
  hideInCategoryContext?: boolean;
}> = [
  { id: 'all', label: 'Todo WECOM' },
  { id: 'tech', label: 'Tech & Electro' },
  { id: 'living', label: 'Hogar & Botánica' },
  { id: 'top', label: 'Top Ventas' },
  { id: 'under49', label: '< $50.000', hideInCategoryContext: true },
  { id: 'flash', label: 'Relámpago', hideInCategoryContext: true },
];

export function CompactHeader({
  query,
  quickFilter,
  selectedStoreId = null,
  isCategoryContext = false,
  points,
  cartCount,
  subtotal,
  onGoHome,
  onOpenToolsMenu,
  onOpenOfficialStores,
  onOpenSearchPalette,
  onOpenRewardsHub,
  onOpenProfile,
  onOpenCart,
  onFilterChange,
}: CompactHeaderProps) {
  const [secondsLeft, setSecondsLeft] = useState(8049);
  const { isHidden } = useScrollDirection(8);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 8049));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const hours = String(Math.floor(secondsLeft / 3600)).padStart(2, '0');
  const mins = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const nextThreshold =
    subtotal < FREE_SHIPPING_THRESHOLD
      ? FREE_SHIPPING_THRESHOLD
      : subtotal < TIER_2_EXTRA_DISCOUNT_THRESHOLD
        ? TIER_2_EXTRA_DISCOUNT_THRESHOLD
        : TIER_3_MYSTERY_BOX_THRESHOLD;
  const progressPct = Math.min(
    100,
    Math.round((subtotal / nextThreshold) * 100)
  );
  const activeStore = getOfficialStoreById(selectedStoreId);

  const visibleFilterOptions = isCategoryContext
    ? FILTER_OPTIONS.filter((opt) => !opt.hideInCategoryContext)
    : FILTER_OPTIONS;

  return (
    <header className="sticky top-0 z-30 w-full">
      {/* NIVEL 1: Barra Principal Sticky (56px, <= 98px total con Nivel 2) */}
      <div className="relative z-20 h-[56px] bg-[#F5F1E8]/95 backdrop-blur-md border-b border-[#E2DBD0] px-2.5 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
        {/* Izquierda: Menú móvil + Wordmark editorial */}
        <div className="flex items-center gap-2 shrink-0">
          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onOpenToolsMenu}
            aria-label="Abrir índice y herramientas WECOM"
            className="md:hidden hover:no-underline"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </ActionButton>

          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[44px] px-1 flex items-center gap-2 shrink-0 cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
          >
            <span className="font-extrabold text-sm tracking-[0.2em] text-[#1A1816] uppercase">
              WECOM
            </span>
            <span className="hidden lg:inline text-[11px] font-medium text-[#78716C] border-l border-[#E2DBD0] pl-2">
              Edición Veloza
            </span>
          </button>
        </div>

        {/* Centro: Buscador integrado (Ctrl+K / Cmd+K) */}
        <button
          type="button"
          onClick={onOpenSearchPalette}
          className="flex-1 max-w-md min-h-[44px] sm:min-h-[38px] px-3.5 rounded-md bg-[#ECE6DA] hover:bg-[#E4DDD0] border border-[#1A1816]/12 flex items-center justify-between gap-2 text-left transition-colors duration-150 cursor-pointer min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Search
              className="w-3.5 h-3.5 text-[#57534E] shrink-0"
              aria-hidden="true"
            />
            <span className="text-xs text-[#57534E] truncate">
              {query.trim()
                ? query
                : 'Buscar piezas, marcas o categorías...'}
            </span>
          </div>
          <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded bg-[#F5F1E8] border border-[#E2DBD0] text-[10px] font-mono font-semibold text-[#57534E] shrink-0">
            Ctrl+K
          </kbd>
        </button>

        {/* Derecha limpia: Píldora Urgencia/Puntos + Perfil + Carrito (único primary) */}
        <div className="flex items-center gap-2 shrink-0">
          <ActionButton
            variant="pill-filter"
            size="sm"
            onClick={onOpenRewardsHub}
            title="Abrir Hub de Recompensas, Racha y Raspa y Gana"
            className="bg-[#FDECE8] hover:bg-[#FADAD2] text-[#E84A27] px-2.5 sm:px-3"
          >
            <Flame className="w-3.5 h-3.5 shrink-0 fill-[#E84A27]" aria-hidden="true" />
            <span className="font-mono tabular-nums">
              <span className="hidden sm:inline">{hours}:</span>
              {mins}:{secs}
            </span>
            <span className="hidden sm:inline text-[#E84A27]/40">·</span>
            <span className="hidden sm:inline tabular-nums">{points} pts</span>
          </ActionButton>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onOpenProfile}
            aria-label="Perfil y Dashboard WECOM"
            className="hover:no-underline"
          >
            <User className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
          </ActionButton>

          <ActionButton
            variant="primary"
            size="sm"
            onClick={onOpenCart}
            aria-label={`Abrir bolsa (${cartCount} artículos)`}
            className="px-3 sm:px-3.5"
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">{cartCount}</span>
            {subtotal > 0 && (
              <span
                className="hidden sm:inline-flex items-center text-[10px] font-mono text-[#D4AF37] tabular-nums"
                title="Progreso hacia siguiente beneficio"
              >
                · {progressPct}%
              </span>
            )}
          </ActionButton>
        </div>
      </div>

      {/* NIVEL 2: Categorías principales + único acceso a Tiendas Oficiales (42px, Smart Hide-on-Scroll) */}
      <div
        className={`relative z-10 h-[42px] bg-[#F5F1E8]/94 backdrop-blur-md border-b border-[#E2DBD0] px-3 sm:px-6 flex items-center transition-all duration-200 ease-out will-change-transform ${
          isHidden
            ? '-translate-y-full opacity-0 pointer-events-none'
            : 'translate-y-0 opacity-100'
        }`}
      >
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x w-full">
          {visibleFilterOptions.map((opt) => {
            const active =
              quickFilter === opt.id && !query.trim() && !selectedStoreId;
            return (
              <m.button
                key={opt.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => onFilterChange(opt.id)}
                className={`snap-start min-h-[44px] sm:h-8 sm:min-h-[32px] px-3.5 rounded-full text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer flex items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                  active
                    ? 'bg-[#1A1816] text-[#F5F1E8]'
                    : 'bg-[#E8E1D3] text-[#1A1816] hover:bg-[#DED5C3]'
                }`}
              >
                {opt.label}
              </m.button>
            );
          })}

          <button
            type="button"
            onClick={onOpenOfficialStores}
            className={`snap-start ml-auto min-h-[44px] sm:h-8 sm:min-h-[32px] px-3.5 rounded-full text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
              activeStore
                ? 'bg-[#045743] text-[#F5F1E8]'
                : 'bg-[#E8E1D3] text-[#1A1816] hover:bg-[#DED5C3] hover:text-[#045743]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {activeStore ? activeStore.name : 'Tiendas Oficiales'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
```

#### `src/components/SubcategoryBar.tsx`

```tsx
import { ArrowUpDown } from 'lucide-react';
import { m } from 'motion/react';
import {
  SORT_OPTIONS,
  type SortOptionId,
  type SubfilterFacet,
  type SubfilterId,
} from '../utils/subcategoryFilters';
import { haptics } from '../utils/haptics';

interface SubcategoryBarProps {
  facets: SubfilterFacet[];
  activeSubfilter: SubfilterId;
  sortBy: SortOptionId;
  onSelectSubfilter: (id: SubfilterId) => void;
  onChangeSort: (sort: SortOptionId) => void;
}

export function SubcategoryBar({
  facets,
  activeSubfilter,
  sortBy,
  onSelectSubfilter,
  onChangeSort,
}: SubcategoryBarProps) {
  return (
    <nav
      aria-label="Sub-filtros y ordenamiento contextual"
      className="w-full border-b border-[#1A1816]/12"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        {/* Franja editorial de pestañas planas (sin cápsulas ni bordes repetidos) */}
        <div
          role="tablist"
          aria-label="Filtrar resultados de la colección"
          className="flex items-center gap-5 overflow-x-auto no-scrollbar flex-1 min-w-0"
        >
          {facets.map((facet) => {
            const isActive = activeSubfilter === facet.id;
            return (
              <button
                key={facet.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  haptics.tick();
                  onSelectSubfilter(facet.id);
                }}
                className={`relative min-h-[44px] sm:min-h-[38px] py-2 text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                  isActive
                    ? 'text-[#1A1816] font-semibold'
                    : 'text-[#1A1816]/65 font-medium hover:text-[#1A1816]'
                }`}
              >
                <span>{facet.label}</span>
                <span className="font-mono text-[11px] tabular-nums opacity-60">
                  ({facet.count})
                </span>
                {isActive && (
                  <m.span
                    layoutId="active-filter-underline"
                    transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                    className="absolute bottom-0 inset-x-0 h-[2px] bg-[#1A1816]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Selector minimalista de ordenamiento estilo ghost a la derecha */}
        <div className="flex items-center gap-1.5 shrink-0 pb-1.5 sm:pb-0 sm:pl-4 sm:border-l sm:border-[#1A1816]/10">
          <ArrowUpDown
            className="w-3.5 h-3.5 text-[#1A1816]/60 shrink-0"
            aria-hidden="true"
          />
          <label
            htmlFor="subcategory-sort-select"
            className="text-[11px] font-medium text-[#1A1816]/65 whitespace-nowrap"
          >
            Ordenar:
          </label>
          <select
            id="subcategory-sort-select"
            value={sortBy}
            onChange={(e) => {
              haptics.tick();
              onChangeSort(e.target.value as SortOptionId);
            }}
            className="min-h-[44px] sm:min-h-[34px] bg-transparent pr-2 py-1 text-xs font-semibold text-[#1A1816] cursor-pointer hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] rounded-md"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </nav>
  );
}
```

### Grilla Principal (Editorial y Flash)

#### `src/components/EditorialColumnsGrid.tsx`

```tsx
import { useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
} from 'lucide-react';
import { m } from 'motion/react';
import { CATEGORIES, PRODUCTS } from '../data/catalog';
import type { CategoryId, Product } from '../types/store';
import { haptics } from '../utils/haptics';
import { prefetchProductImage } from '../utils/prefetch';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';

interface EditorialColumnsGridProps {
  page: 1 | 2;
  catalogProducts?: Product[];
  wishlist?: string[];
  compareIds?: string[];
  onToggleWishlist?: (product: Product) => void;
  onToggleCompare?: (productId: string) => void;
  onPageChange: (page: 1 | 2) => void;
  onExploreCategory: (categoryId: CategoryId, productId?: string) => void;
}

export function EditorialColumnsGrid({
  page,
  catalogProducts = PRODUCTS,
  wishlist = [],
  compareIds = [],
  onToggleWishlist,
  onToggleCompare,
  onPageChange,
  onExploreCategory,
}: EditorialColumnsGridProps) {
  const [hoveredId, setHoveredId] = useState<CategoryId | null>(null);

  const visibleCategories = CATEGORIES.filter((cat) => cat.page === page);

  const handleWheel = (e: React.WheelEvent) => {
    if (Math.abs(e.deltaY) < 40) return;
    if (e.deltaY > 0 && page === 1) onPageChange(2);
    if (e.deltaY < 0 && page === 2) onPageChange(1);
  };

  return (
    <div
      onWheel={handleWheel}
      className="relative flex-1 min-h-[calc(100vh-104px)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#1C1917]/[0.08]"
    >
      {visibleCategories.map((cat) => {
        const isHovered = hoveredId === cat.id;
        const categoryItems = catalogProducts.filter(
          (p) => p.categoryId === cat.id
        );
        const heroProduct =
          categoryItems.find((p) => p.image === cat.heroImage) ??
          categoryItems[0];
        const isSaved = heroProduct ? wishlist.includes(heroProduct.id) : false;
        const isCompared = heroProduct
          ? compareIds.includes(heroProduct.id)
          : false;

        return (
          <article
            key={cat.id}
            tabIndex={0}
            role="button"
            aria-label={`Explorar colección ${cat.number} ${cat.name}: ${cat.subtitle}`}
            data-active={isHovered ? 'true' : 'false'}
            onMouseEnter={() => {
              setHoveredId(cat.id);
              prefetchProductImage(heroProduct?.image ?? cat.heroImage);
            }}
            onMouseLeave={() => setHoveredId(null)}
            onFocus={() => {
              setHoveredId(cat.id);
              prefetchProductImage(heroProduct?.image ?? cat.heroImage);
            }}
            onBlur={() => setHoveredId(null)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                haptics.tap();
                onExploreCategory(cat.id, heroProduct?.id);
              }
            }}
            onClick={() => {
              haptics.tap();
              onExploreCategory(cat.id, heroProduct?.id);
            }}
            style={{
              backgroundColor: isHovered ? cat.bgColor : '#F5F1E8',
            }}
            className="editorial-column relative flex flex-col justify-between p-6 sm:p-8 min-h-[380px] lg:min-h-[calc(100vh-104px)] transition-colors duration-300 ease-out motion-reduce:transition-none cursor-pointer overflow-hidden group select-none"
          >
            {/* Cabecera superior de columna: Watermark + máx 2 micro-acciones discretas (44x44px, alejadas de la foto) */}
            <div className="relative z-10 flex items-start justify-between gap-2">
              <div
                className={`pointer-events-none select-none font-extrabold text-[4.5rem] leading-none tracking-tighter uppercase transition-opacity duration-300 motion-reduce:transition-none ${
                  isHovered ? 'opacity-[0.08] text-white' : 'opacity-0'
                }`}
                aria-hidden="true"
              >
                {cat.watermarkWord}
              </div>

              {heroProduct && (onToggleWishlist || onToggleCompare) && (
                <div
                  className="flex items-center gap-2.5 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                >
                  {onToggleWishlist && (
                    <ActionButton
                      variant="ghost"
                      size="icon"
                      surface={isHovered ? 'dark' : 'light'}
                      onClick={(e) => {
                        e.stopPropagation();
                        haptics.tick();
                        onToggleWishlist(heroProduct);
                      }}
                      aria-pressed={isSaved}
                      aria-label={`Guardar ${heroProduct.shortLabel} en Watchlist`}
                      title="Guardar en Watchlist"
                      className={
                        isSaved
                          ? isHovered
                            ? 'bg-white/20 text-[#FCA5A5]'
                            : 'bg-[#1C1917]/10 text-[#9E1B32]'
                          : ''
                      }
                    >
                      <Heart
                        className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                    </ActionButton>
                  )}

                  {onToggleCompare && (
                    <ActionButton
                      variant="ghost"
                      size="icon"
                      surface={isHovered ? 'dark' : 'light'}
                      onClick={(e) => {
                        e.stopPropagation();
                        haptics.tick();
                        onToggleCompare(heroProduct.id);
                      }}
                      aria-pressed={isCompared}
                      aria-label={`Comparar ${heroProduct.shortLabel}`}
                      title={isCompared ? 'Quitar de comparación' : '± Comparar'}
                      className={
                        isCompared
                          ? isHovered
                            ? 'bg-white text-[#1C1917]'
                            : 'bg-[#1C1917] text-[#F5F1E8]'
                          : ''
                      }
                    >
                      <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                    </ActionButton>
                  )}
                </div>
              )}
            </div>

            {/* Tarjeta flotante cuadrada con vista previa difuminada en reposo y nitidez total en hover/focus (cero botones encima) */}
            <div className="my-auto flex items-center justify-center py-4">
              <m.div
                layoutId={heroProduct ? `product-card-${heroProduct.id}` : undefined}
                transition={{ type: 'spring', stiffness: 320, damping: 30, mass: 0.8 }}
                className={`editorial-preview-card relative w-48 h-48 sm:w-56 sm:h-56 rounded-2xl overflow-hidden border bg-white/80 pointer-events-none ${
                  isHovered
                    ? 'shadow-2xl border-white/25'
                    : 'shadow-md border-[#1C1917]/10'
                }`}
              >
                <ResilientImage
                  src={cat.heroImage}
                  alt={cat.name}
                  fallbackTitle={cat.name}
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className={`absolute inset-0 bg-[#F5F1E8]/35 transition-opacity duration-300 motion-reduce:transition-none ${
                    isHovered ? 'opacity-0' : 'opacity-100'
                  }`}
                />
              </m.div>
            </div>

            {/* Bloque inferior: Número, Título, Subtítulo, Descuento y Explore */}
            <div className="relative z-10 space-y-4 pt-4">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-xs font-semibold tabular-nums transition-colors duration-200 motion-reduce:transition-none ${
                    isHovered ? 'text-white/85' : 'text-[#57534E]'
                  }`}
                >
                  {cat.number}
                </span>

                <span
                  className={`text-[11px] font-bold tracking-wide px-2.5 py-0.5 rounded-full tabular-nums transition-colors duration-200 motion-reduce:transition-none ${
                    isHovered
                      ? 'bg-white/20 text-white'
                      : 'bg-[#9E1B32]/10 text-[#9E1B32]'
                  }`}
                >
                  -{cat.maxDiscountPercent}% HOY
                </span>
              </div>

              <div className="space-y-1">
                <h2
                  className={`text-2xl sm:text-[1.75rem] font-semibold tracking-tight leading-tight transition-colors duration-200 motion-reduce:transition-none ${
                    isHovered ? 'text-white' : 'text-[#1C1917]'
                  }`}
                >
                  {cat.name}
                </h2>
                <p
                  className={`text-xs sm:text-sm transition-colors duration-200 motion-reduce:transition-none ${
                    isHovered ? 'text-white/85' : 'text-[#57534E]'
                  }`}
                >
                  {cat.subtitle}
                </p>
              </div>

              <div className="pt-1 flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-2 px-4 min-h-[44px] rounded-md text-[13px] font-medium transition-all duration-200 motion-reduce:transition-none ${
                    isHovered
                      ? 'bg-white text-[#1A1816] border border-white'
                      : 'bg-transparent border border-[#1A1816]/20 text-[#1A1816]'
                  }`}
                >
                  <span>Explore</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>

                {categoryItems.length > 3 && (
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      isHovered ? 'text-white/85' : 'text-[#57534E]'
                    }`}
                  >
                    {categoryItems.length} SKUs
                  </span>
                )}
              </div>
            </div>
          </article>
        );
      })}

      {/* Paginador minimalista 01 / 02 con área táctil 44x44px y gap-2 */}
      <div className="fixed right-3 sm:right-5 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-2 bg-[#F5F1E8]/92 backdrop-blur-sm border border-[#1C1917]/12 rounded-full p-1.5 shadow-md">
        <ActionButton
          variant={page === 1 ? 'primary' : 'ghost'}
          size="icon"
          onClick={() => onPageChange(1)}
          aria-label="Página 1 (Categorías 01 a 04)"
          title="Página 01"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        </ActionButton>

        <ActionButton
          variant="ghost"
          size="icon"
          onClick={() => onPageChange(page === 1 ? 2 : 1)}
          className="font-mono text-[11px] font-semibold text-[#1A1816] flex-col gap-0 hover:no-underline rounded-full"
          title="Alternar página 01 / 02"
          aria-label="Alternar página 01 o 02"
        >
          <span>{page === 1 ? '01' : '02'}</span>
          <span className="text-[#57534E] text-[9px] leading-none mt-0.5">
            /02
          </span>
        </ActionButton>

        <ActionButton
          variant={page === 2 ? 'primary' : 'ghost'}
          size="icon"
          onClick={() => onPageChange(2)}
          aria-label="Página 2 (Categorías 05 a 08)"
          title="Página 02"
          className="rounded-full"
        >
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </ActionButton>
      </div>
    </div>
  );
}
```

#### `src/components/VelozaFlashGrid.tsx`

```tsx
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Heart,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { m } from 'motion/react';
import { CATEGORIES, formatCOP, PRODUCTS } from '../data/catalog';
import {
  getOfficialStoreById,
  getOfficialStoreForProduct,
} from '../data/officialStores';
import type { CategoryId, OfficialStoreId, Product } from '../types/store';
import {
  formatEditorialTitle,
  getCardStatusBadge,
} from '../utils/catalogFormatters';
import { haptics } from '../utils/haptics';
import { prefetchProductImage } from '../utils/prefetch';
import { getRecommendedProducts } from '../utils/recommender';
import {
  applySubfilterAndSort,
  buildDynamicSubfilters,
  type SortOptionId,
  type SubfilterId,
} from '../utils/subcategoryFilters';
import { runViewTransition } from '../utils/viewTransition';
import { ResilientImage } from './ResilientImage';
import { SubcategoryBar } from './SubcategoryBar';
import { ActionButton } from './ui/ActionButton';

interface VelozaFlashGridProps {
  products: Product[];
  catalogProducts?: Product[];
  activeLabel: string;
  selectedStoreId?: OfficialStoreId | null;
  compareIds?: string[];
  wishlist?: string[];
  onClearStoreFilter?: () => void;
  onOpenOfficialStores?: () => void;
  onToggleCompare?: (productId: string) => void;
  onToggleWishlist?: (product: Product) => void;
  onSelectProduct: (categoryId: CategoryId, productId: string) => void;
  onQuickAdd: (productId: string, variantId: string) => void;
  onResetToEditorial: () => void;
}

const ITEMS_PER_PAGE = 12;

export function VelozaFlashGrid({
  products,
  catalogProducts = PRODUCTS,
  activeLabel,
  selectedStoreId = null,
  compareIds = [],
  wishlist = [],
  onClearStoreFilter,
  onToggleCompare,
  onToggleWishlist,
  onSelectProduct,
  onQuickAdd,
  onResetToEditorial,
}: VelozaFlashGridProps) {
  const [addedId, setAddedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [activeSubfilter, setActiveSubfilter] = useState<SubfilterId>('all');
  const [sortBy, setSortBy] = useState<SortOptionId>('curated');

  const facets = useMemo(() => buildDynamicSubfilters(products), [products]);

  const effectiveSubfilter = useMemo<SubfilterId>(() => {
    return facets.some((f) => f.id === activeSubfilter) ? activeSubfilter : 'all';
  }, [facets, activeSubfilter]);

  const refinedProducts = useMemo(
    () => applySubfilterAndSort(products, effectiveSubfilter, sortBy),
    [products, effectiveSubfilter, sortBy]
  );

  const totalPages = Math.max(1, Math.ceil(refinedProducts.length / ITEMS_PER_PAGE));

  useEffect(() => {
    setPage(1);
    setActiveSubfilter('all');
  }, [activeLabel, products.length]);

  useEffect(() => {
    setPage(1);
  }, [effectiveSubfilter, sortBy]);

  const paginatedProducts = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return refinedProducts.slice(start, start + ITEMS_PER_PAGE);
  }, [refinedProducts, page, totalPages]);

  const bentoHighlightCats = CATEGORIES.slice(0, 4);
  const recommended = useMemo(
    () => getRecommendedProducts(catalogProducts, [], 4),
    [catalogProducts, activeLabel, products.length]
  );

  const activeStore = getOfficialStoreById(selectedStoreId);

  const handleQuickAdd = (product: Product) => {
    const firstVar = product.variants[0];
    if (!firstVar) return;
    haptics.success();
    onQuickAdd(product.id, firstVar.id);
    setAddedId(product.id);
    window.setTimeout(() => setAddedId(null), 1100);
  };

  const changePage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    if (clamped === page) return;
    haptics.tick();
    runViewTransition(() => setPage(clamped));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="px-4 sm:px-8 py-6 sm:py-8 space-y-8 max-w-[1440px] mx-auto w-full">
      {/* Cabecera Editorial Limpia: Breadcrumb ghost + Título + Paginación 1px + Tabs de sub-filtro */}
      <div className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={onResetToEditorial}
              className="px-1 -ml-1"
            >
              <span>← Vista 4 Columnas</span>
            </ActionButton>

            {activeStore && (
              <div className="flex items-center gap-2 text-xs text-[#045743]">
                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {activeStore.name} · Envío {activeStore.dispatchSla}
                  </span>
                </span>
                {onClearStoreFilter && (
                  <ActionButton
                    variant="ghost"
                    size="sm"
                    onClick={onClearStoreFilter}
                    className="px-1.5"
                  >
                    Quitar tienda
                  </ActionButton>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#1A1816]">
              {activeLabel}{' '}
              <span className="font-mono text-base sm:text-lg font-medium text-[#1A1816]/55 tabular-nums">
                ({refinedProducts.length})
              </span>
            </h1>

            {totalPages > 1 && (
              <div className="inline-flex items-center gap-1 self-start sm:self-auto border border-[#1A1816]/18 rounded-md px-1 bg-transparent">
                <ActionButton
                  variant="ghost"
                  size="icon"
                  disabled={page <= 1}
                  onClick={() => changePage(page - 1)}
                  aria-label="Página anterior"
                  className="hover:no-underline"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </ActionButton>
                <span className="font-mono text-[11px] font-semibold px-2 text-[#1A1816] tabular-nums">
                  {String(page).padStart(2, '0')} / {String(totalPages).padStart(2, '0')}
                </span>
                <ActionButton
                  variant="ghost"
                  size="icon"
                  disabled={page >= totalPages}
                  onClick={() => changePage(page + 1)}
                  aria-label="Página siguiente"
                  className="hover:no-underline"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </ActionButton>
              </div>
            )}
          </div>
        </div>

        {products.length > 0 && (
          <SubcategoryBar
            facets={facets}
            activeSubfilter={effectiveSubfilter}
            sortBy={sortBy}
            onSelectSubfilter={setActiveSubfilter}
            onChangeSort={setSortBy}
          />
        )}
      </div>

      {/* Bento Grid Comercial de Colores Sólidos */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {bentoHighlightCats.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onMouseEnter={() => prefetchProductImage(cat.heroImage)}
            onClick={() => onSelectProduct(cat.id, '')}
            style={{ backgroundColor: cat.bgColor }}
            className="p-5 min-h-[88px] rounded-2xl text-left text-white flex items-center justify-between gap-4 hover:scale-[1.01] transition-transform duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
          >
            <div className="space-y-1.5">
              <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20">
                -{cat.maxDiscountPercent}% HOY
              </span>
              <p className="text-lg font-semibold leading-tight">{cat.name}</p>
              <p className="text-xs text-white/75 inline-flex items-center gap-1">
                <span>Explorar</span>
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </p>
            </div>
            <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-white/10 border border-white/15">
              <ResilientImage
                src={cat.heroImage}
                alt={cat.name}
                fallbackTitle={cat.name}
                className="w-full h-full object-cover"
              />
            </div>
          </button>
        ))}
      </div>

      {/* Bloque Sutil "Curado para tu mirada" (Recomendador Local) */}
      {recommended.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between border-b border-[#1C1917]/10 pb-2">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#57534E] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
              <span>Curado para tu mirada</span>
            </p>
            <span className="font-mono text-[10px] text-[#57534E]">
              100% local · COP
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {recommended.map(({ product, reason }) => (
              <button
                key={product.id}
                type="button"
                onMouseEnter={() => prefetchProductImage(product.image)}
                onClick={() => {
                  haptics.tap();
                  onSelectProduct(product.categoryId, product.id);
                }}
                className="p-2.5 min-h-[64px] rounded-xl bg-white/80 hover:bg-white border border-[#1C1917]/10 flex items-center gap-3 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
              >
                <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#EFECE4] shrink-0">
                  <ResilientImage
                    src={product.image}
                    alt={product.name}
                    fallbackTitle={product.shortLabel}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[10px] text-[#045743] truncate">
                    {reason}
                  </p>
                  <p className="text-xs font-semibold text-[#1C1917] truncate">
                    {product.shortLabel}
                  </p>
                  <p className="text-xs font-bold text-[#C84B28] tabular-nums">
                    {formatCOP(product.price)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Grilla Paginada de Productos */}
      {refinedProducts.length === 0 ? (
        <div className="py-16 px-6 text-center bg-white/70 border border-[#1C1917]/10 rounded-2xl space-y-3">
          <p className="text-lg font-semibold text-[#1C1917]">
            No encontramos productos para esa búsqueda
          </p>
          <p className="text-sm text-[#57534E]">
            Prueba con términos como &ldquo;Reloj&rdquo;, &ldquo;Audífonos&rdquo; o regresa a las 8 colecciones.
          </p>
          <ActionButton variant="primary" onClick={onResetToEditorial}>
            Ver todas las colecciones
          </ActionButton>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {paginatedProducts.map((product) => {
              const cat = CATEGORIES.find((c) => c.id === product.categoryId);
              const officialStore = getOfficialStoreForProduct(product);
              const { cleanTitle } = formatEditorialTitle(product.name);
              const statusBadge = getCardStatusBadge(product, {
                isOfficialFastDispatch: officialStore.dispatchSla === '24-48h',
              });
              const isAdded = addedId === product.id;
              const isCompared = compareIds.includes(product.id);
              const isSaved = wishlist.includes(product.id);

              return (
                <article
                  key={product.id}
                  onMouseEnter={() => prefetchProductImage(product.image)}
                  className="bg-white border border-[#1C1917]/[0.08] rounded-2xl overflow-hidden flex flex-col justify-between group hover:-translate-y-0.5 transition-transform duration-150"
                >
                  <m.div
                    layoutId={`product-card-${product.id}`}
                    transition={{ type: 'spring', stiffness: 320, damping: 30, mass: 0.8 }}
                    onClick={() => {
                      haptics.tap();
                      onSelectProduct(product.categoryId, product.id);
                    }}
                    className="aspect-square bg-[#EFECE4] relative overflow-hidden cursor-pointer"
                  >
                    <ResilientImage
                      src={product.image}
                      alt={product.imageAlt}
                      fallbackTitle={cleanTitle}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />

                    <div className="absolute top-3 left-3 flex items-center gap-1.5 pointer-events-none">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#9E1B32] text-white text-[11px] font-bold tabular-nums">
                        -{product.discountPercent}%
                      </span>
                      {product.isFlashDeal && (
                        <span className="px-2 py-0.5 rounded-full bg-[#1C1917] text-[#FDBA74] text-[10px] font-semibold inline-flex items-center gap-1">
                          <Flame className="w-3 h-3" aria-hidden="true" />
                          Relámpago
                        </span>
                      )}
                    </div>

                    {/* Máximo 2 micro-acciones discretas en esquina superior derecha (44x44px, gap-2.5) */}
                    {(onToggleWishlist || onToggleCompare) && (
                      <div
                        className="absolute top-2.5 right-2.5 flex items-center gap-2.5 z-10"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {onToggleCompare && (
                          <ActionButton
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              haptics.tick();
                              onToggleCompare(product.id);
                            }}
                            aria-pressed={isCompared}
                            aria-label={`Comparar ${product.shortLabel}`}
                            title={isCompared ? 'En tabla comparadora' : '± Comparar'}
                            className={`rounded-full backdrop-blur-sm border ${
                              isCompared
                                ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816] hover:bg-[#1A1816]'
                                : 'bg-[#F5F1E8]/85 text-[#1A1816] border-[#1A1816]/12 hover:bg-[#F5F1E8] hover:border-[#1A1816]/35'
                            }`}
                          >
                            <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                          </ActionButton>
                        )}

                        {onToggleWishlist && (
                          <ActionButton
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              haptics.tick();
                              onToggleWishlist(product);
                            }}
                            aria-pressed={isSaved}
                            aria-label={`Guardar ${product.shortLabel} en Watchlist`}
                            title="Guardar en Watchlist"
                            className={`rounded-full backdrop-blur-sm border ${
                              isSaved
                                ? 'bg-[#1A1816] text-[#FB7185] border-[#1A1816] hover:bg-[#1A1816]'
                                : 'bg-[#F5F1E8]/85 text-[#1A1816] border-[#1A1816]/12 hover:bg-[#F5F1E8] hover:border-[#1A1816]/35'
                            }`}
                          >
                            <Heart
                              className={`w-4 h-4 ${isSaved ? 'fill-[#FB7185]' : ''}`}
                              aria-hidden="true"
                            />
                          </ActionButton>
                        )}
                      </div>
                    )}
                  </m.div>

                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-medium text-[#57534E] flex items-center justify-between gap-2">
                        <span className="truncate">
                          {cat?.number} · {officialStore.name}
                        </span>
                        <span className="font-mono text-[10px] text-[#045743] inline-flex items-center gap-0.5 shrink-0">
                          <Truck className="w-3 h-3" aria-hidden="true" />
                          <span>{officialStore.dispatchSla}</span>
                        </span>
                      </p>

                      <h3
                        onClick={() =>
                          onSelectProduct(product.categoryId, product.id)
                        }
                        className="text-sm font-semibold text-[#1C1917] leading-snug cursor-pointer hover:underline"
                      >
                        {cleanTitle}
                      </h3>

                      {/* Regla Cero 0 (0): muestra calificación real o máximo 1 badge editorial */}
                      <div className="flex items-center gap-2 text-[11px] text-[#57534E] tabular-nums">
                        {statusBadge.kind === 'rating' ? (
                          <>
                            <span className="inline-flex items-center gap-1 font-semibold text-[#1C1917]">
                              <Star
                                className="w-3 h-3 fill-[#C84B28] text-[#C84B28]"
                                aria-hidden="true"
                              />
                              <span>{statusBadge.label.replace(/^★\s*/, '')}</span>
                            </span>
                            {product.soldCount > 0 && (
                              <span>· {product.soldCount} vendidos</span>
                            )}
                          </>
                        ) : (
                          <span
                            className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold border ${
                              statusBadge.tone === 'under50k'
                                ? 'bg-[#FDECE8] text-[#C84B28] border-[#C84B28]/25'
                                : statusBadge.tone === 'fast'
                                  ? 'bg-[#E8F3ED] text-[#045743] border-[#045743]/25'
                                  : 'bg-[#F5F1E8] text-[#1C1917] border-[#1C1917]/15'
                            }`}
                          >
                            {statusBadge.label}
                          </span>
                        )}

                        {statusBadge.kind === 'rating' && product.price < 50000 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#FDECE8] text-[#C84B28] font-mono text-[10px] font-bold">
                            &lt; $50K
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 1 único botón primario por tarjeta (el clic en la foto/título abre la ficha inmersiva) */}
                    <div className="pt-2 border-t border-[#1C1917]/[0.06] space-y-2.5">
                      <div className="flex items-baseline gap-2 tabular-nums">
                        <span className="text-lg font-bold text-[#1C1917]">
                          {formatCOP(product.price)}
                        </span>
                        <span className="text-xs text-[#57534E] line-through">
                          {formatCOP(product.originalPrice)}
                        </span>
                      </div>

                      <ActionButton
                        variant="primary"
                        size="md"
                        fullWidth
                        onClick={() => handleQuickAdd(product)}
                        className={
                          isAdded
                            ? 'bg-[#1E3528] border-[#1E3528] hover:bg-[#1E3528]'
                            : ''
                        }
                      >
                        {isAdded ? (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Listo en tu bolsa</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Agregar</span>
                          </>
                        )}
                      </ActionButton>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2.5 pt-2">
              {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                .slice(Math.max(0, page - 4), Math.min(totalPages, page + 3))
                .map((pNum) => (
                  <ActionButton
                    key={pNum}
                    variant={pNum === page ? 'primary' : 'secondary'}
                    size="icon"
                    onClick={() => changePage(pNum)}
                    className="font-mono text-xs"
                  >
                    {String(pNum).padStart(2, '0')}
                  </ActionButton>
                ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
```

### Ficha de Producto e Inmersión

#### `src/components/CategoryImmersionView.tsx`

```tsx
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Box,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Heart,
  Layers,
  Lock,
  MessageSquare,
  Minus,
  Moon,
  Plus,
  ScanFace,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Truck,
  X,
} from 'lucide-react';
import { m } from 'motion/react';
import { CATEGORIES, formatCOP, PRODUCTS } from '../data/catalog';
import { getOfficialStoreForProduct } from '../data/officialStores';
import type { CategoryId, PriceLockToken, Product } from '../types/store';
import { trackEvent } from '../utils/analytics';
import { formatEditorialTitle } from '../utils/catalogFormatters';
import { haptics } from '../utils/haptics';
import { formatRemainingCountdown, isPriceLockValid } from '../utils/negotiation';
import { recordProductInteraction } from '../utils/recommender';
import { NegotiationDrawer } from './NegotiationDrawer';
import { OpticalLoupe } from './OpticalLoupe';
import { ProductReviewsSection } from './ProductReviewsSection';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';

const ProductStage3D = lazy(() => import('./ProductStage3D'));
const TryOnModal = lazy(() => import('./TryOnModal'));

interface CategoryImmersionViewProps {
  categoryId: CategoryId;
  initialProductId?: string;
  catalogProducts?: Product[];
  wishlist: string[];
  compareIds?: string[];
  getRemainingStock: (productId: string, variantId: string) => number;
  getActivePriceLock?: (
    productId: string,
    variantId: string
  ) => PriceLockToken | null;
  onLockPrice?: (token: PriceLockToken) => void;
  onToggleCompare?: (productId: string) => void;
  onOpenBundleBuilder?: (productId: string) => void;
  onBack: () => void;
  onAddToCart: (productId: string, variantId: string, quantity: number) => void;
  onToggleWishlist: (product: Product) => void;
  onOpenCart: () => void;
}

const ANGLE_FRAMES = [
  { id: 'front', label: 'Vista frontal', imgClass: 'object-center scale-100' },
  { id: 'detail', label: 'Detalle macro', imgClass: 'object-center scale-125' },
  { id: 'profile', label: 'Perfil editorial', imgClass: 'object-top scale-110 -rotate-2' },
];

const SELECTOR_PAGE_SIZE = 5;

export function CategoryImmersionView({
  categoryId,
  initialProductId,
  catalogProducts = PRODUCTS,
  wishlist,
  compareIds = [],
  getRemainingStock,
  getActivePriceLock,
  onLockPrice,
  onToggleCompare,
  onOpenBundleBuilder,
  onBack,
  onAddToCart,
  onToggleWishlist,
  onOpenCart,
}: CategoryImmersionViewProps) {
  const category =
    CATEGORIES.find((c) => c.id === categoryId) ?? CATEGORIES[0];
  const categoryProducts = useMemo(
    () => catalogProducts.filter((p) => p.categoryId === category.id),
    [catalogProducts, category.id]
  );

  const [selectedProductId, setSelectedProductId] = useState<string>(() => {
    if (
      initialProductId &&
      categoryProducts.some((p) => p.id === initialProductId)
    ) {
      return initialProductId;
    }
    return categoryProducts[2]?.id ?? categoryProducts[0]?.id ?? '';
  });

  const activeProduct =
    categoryProducts.find((p) => p.id === selectedProductId) ??
    categoryProducts[0];

  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [angleIndex, setAngleIndex] = useState(0);
  const [stageMode, setStageMode] = useState<'photos' | '3d'>('photos');
  const [lightingMode, setLightingMode] = useState<'day' | 'night'>('day');
  const [loupeActive, setLoupeActive] = useState(false);
  const [isTryOnOpen, setIsTryOnOpen] = useState(false);
  const [isNegotiationOpen, setIsNegotiationOpen] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [selectorPage, setSelectorPage] = useState(0);

  useEffect(() => {
    if (
      initialProductId &&
      categoryProducts.some((p) => p.id === initialProductId)
    ) {
      setSelectedProductId(initialProductId);
    }
  }, [initialProductId, categoryId, categoryProducts]);

  useEffect(() => {
    const idx = categoryProducts.findIndex((p) => p.id === activeProduct?.id);
    if (idx >= 0) {
      setSelectorPage(Math.floor(idx / SELECTOR_PAGE_SIZE));
    }
  }, [activeProduct?.id, categoryProducts.length]);

  useEffect(() => {
    if (!activeProduct) return;
    const available =
      activeProduct.variants.find(
        (v) => getRemainingStock(activeProduct.id, v.id) > 0
      ) ?? activeProduct.variants[0];
    setSelectedVariantId(available?.id ?? '');
    setQuantity(1);
    setAngleIndex(0);
    setLoupeActive(false);
    setLightingMode(activeProduct.lightingPreset === 'night' ? 'night' : 'day');
    setIsTryOnOpen(false);
    setIsNegotiationOpen(false);

    trackEvent({
      type: 'view_product',
      productId: activeProduct.id,
      category: activeProduct.categoryId,
      amountCop: activeProduct.price,
    });

    const openedAt = performance.now();
    return () => {
      const dwellMs = Math.max(500, Math.round(performance.now() - openedAt));
      recordProductInteraction(activeProduct, dwellMs);
    };
  }, [activeProduct?.id]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Cierre limpio con Escape en la ficha cuando no hay sub-modales abiertos
  useEffect(() => {
    if (isTryOnOpen || isNegotiationOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isTryOnOpen, isNegotiationOpen, onBack]);

  if (!activeProduct) return null;

  const activeVariant =
    activeProduct.variants.find((v) => v.id === selectedVariantId) ??
    activeProduct.variants[0];

  const remaining = activeVariant
    ? getRemainingStock(activeProduct.id, activeVariant.id)
    : 0;
  const clampedQty = Math.min(Math.max(1, quantity), Math.max(1, remaining));
  const listUnitPrice = activeProduct.price + (activeVariant?.priceDelta ?? 0);
  const activeLock =
    activeVariant && getActivePriceLock
      ? getActivePriceLock(activeProduct.id, activeVariant.id)
      : null;
  const validLock = isPriceLockValid(activeLock, nowMs) ? activeLock : null;
  const unitPrice = validLock ? validLock.lockedUnitPriceCop : listUnitPrice;
  const unitOriginal =
    activeProduct.originalPrice + (activeVariant?.priceDelta ?? 0);
  const dynamicTotal = unitPrice * clampedQty;

  const variantIdx = activeProduct.variants.findIndex(
    (v) => v.id === activeVariant?.id
  );
  const sizeScaleClass =
    variantIdx === 1
      ? 'scale-[1.03]'
      : variantIdx >= 2
        ? 'scale-[1.06]'
        : 'scale-100';

  const isWishlisted = wishlist.includes(activeProduct.id);
  const isCompared = compareIds.includes(activeProduct.id);
  const officialStore = getOfficialStoreForProduct(activeProduct);
  const { cleanTitle, internalRef } = formatEditorialTitle(activeProduct.name);
  const supportsTryOn =
    (activeProduct.categoryId === 'optics-film' &&
      !activeProduct.id.includes('estuche')) ||
    activeProduct.id.startsWith('tech-studio-anc');

  const selectorTotalPages = Math.max(
    1,
    Math.ceil(categoryProducts.length / SELECTOR_PAGE_SIZE)
  );
  const safeSelectorPage = Math.min(selectorPage, selectorTotalPages - 1);
  const visibleCategoryProducts = categoryProducts.slice(
    safeSelectorPage * SELECTOR_PAGE_SIZE,
    safeSelectorPage * SELECTOR_PAGE_SIZE + SELECTOR_PAGE_SIZE
  );

  const handleDropInBasket = () => {
    if (!activeVariant || remaining <= 0) return;
    haptics.success();
    onAddToCart(activeProduct.id, activeVariant.id, clampedQty);
    trackEvent({
      type: 'add_to_cart',
      productId: activeProduct.id,
      category: activeProduct.categoryId,
      amountCop: unitPrice * clampedQty,
    });
    setShowToast(true);
    window.setTimeout(() => setShowToast(false), 2400);
  };

  return (
    <section
      style={{ backgroundColor: category.bgColor }}
      className="relative min-h-[calc(100vh-88px)] text-white px-5 sm:px-10 lg:px-14 pt-5 pb-24 md:py-8 flex flex-col justify-between overflow-x-clip transition-colors duration-500"
    >
      {/* Filtro ambiental sutil cuando el modo de luz está en NOCHE */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
          lightingMode === 'night'
            ? 'bg-[radial-gradient(circle_at_50%_45%,rgba(0,0,0,0.08)_0%,rgba(0,0,0,0.46)_100%)] opacity-100'
            : 'opacity-0'
        }`}
      />

      {/* Marca de agua gigante de fondo */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-x-0 top-12 text-center font-extrabold text-[15vw] lg:text-[13rem] leading-none tracking-tight text-white/[0.08] uppercase whitespace-nowrap overflow-hidden"
      >
        {category.watermarkWord}
      </div>

      {/* ZONA 1: Cabecera de Utilidades (Watchlist, ± Comparar, Cerrar Esc) */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <ActionButton
          variant="ghost"
          surface="dark"
          size="sm"
          onClick={onBack}
          aria-label="Volver a WECOM"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Volver a WECOM</span>
          <span className="sm:hidden">Volver</span>
        </ActionButton>

        <div className="hidden md:flex items-center gap-2.5 text-xs text-white/80">
          <span className="font-mono">{category.number}</span>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-white">{category.name}</span>
          {categoryProducts.length > 3 && (
            <span className="font-mono text-[10px] text-white/75 tabular-nums">
              · {categoryProducts.length} SKUs
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <ActionButton
            variant="ghost"
            surface="dark"
            size="icon"
            onClick={() => onToggleWishlist(activeProduct)}
            aria-label={
              isWishlisted ? 'Quitar de Watchlist' : 'Guardar en Watchlist'
            }
            aria-pressed={isWishlisted}
            title={isWishlisted ? 'En tu Watchlist' : 'Guardar en Watchlist'}
          >
            <Heart
              className={`w-4 h-4 ${
                isWishlisted ? 'fill-[#FB7185] text-[#FB7185]' : 'text-white'
              }`}
              aria-hidden="true"
            />
          </ActionButton>

          {onToggleCompare && (
            <ActionButton
              variant="ghost"
              surface="dark"
              size="icon"
              onClick={() => {
                haptics.tick();
                onToggleCompare(activeProduct.id);
              }}
              aria-pressed={isCompared}
              aria-label={
                isCompared
                  ? 'Quitar de comparación'
                  : `Comparar ${activeProduct.shortLabel}`
              }
              title={isCompared ? 'En tabla comparadora' : '± Comparar'}
              className={isCompared ? 'bg-white text-[#1C1917] border-white' : ''}
            >
              <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
            </ActionButton>
          )}

          <ActionButton
            variant="ghost"
            surface="dark"
            size="icon"
            onClick={onBack}
            aria-label="Cerrar ficha (Esc)"
            title="Cerrar ficha (Esc)"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>
      </div>

      {/* Contenido Principal de 3 Columnas */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center my-auto py-6 sm:py-8">
        {/* Columna Izquierda: Info Técnica + Precio + Urgencia */}
        <div className="lg:col-span-4 space-y-4 sm:space-y-5 order-2 lg:order-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-xs font-semibold text-white/75">
              {activeProduct.code}
            </span>
            <span className="font-mono text-[11px] font-bold text-[#FDBA74] inline-flex items-center gap-1">
              <Flame className="w-3 h-3" aria-hidden="true" />
              {remaining > 0
                ? `¡Solo quedan ${remaining} unidades!`
                : 'Variante agotada'}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight leading-[1.12] text-white">
            {cleanTitle}
          </h1>

          <div className="flex flex-wrap items-baseline gap-3 tabular-nums">
            <span className="text-3xl font-bold text-white">
              {formatCOP(unitPrice)}
            </span>
            <span className="text-sm text-white/55 line-through">
              {formatCOP(validLock ? listUnitPrice : unitOriginal)}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#C84B28] text-white text-xs font-bold">
              {validLock
                ? `LOCK -${validLock.discountPct}%`
                : `-${activeProduct.discountPercent}% HOY`}
            </span>
          </div>

          {/* Línea de confianza compacta: Tienda Oficial Verificada + Envío 24-48h + Escrow */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-white/90 bg-white/10 border border-white/15 rounded-xl px-3 py-2">
            <ShieldCheck className="w-3.5 h-3.5 text-[#86EFAC] shrink-0" aria-hidden="true" />
            <span>
              <strong>{officialStore.name}</strong> · Tienda Oficial Verificada ·{' '}
              <span className="inline-flex items-center gap-1">
                <Truck className="w-3 h-3 inline" aria-hidden="true" />
                Envío {officialStore.dispatchSla}
              </span>{' '}
              · Garantía Escrow WECOM
            </span>
          </div>

          {validLock && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1E3528] border border-white/20 text-[11px] font-mono text-[#A7F3D0]">
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>
                {validLock.tokenId} · expira en{' '}
                {formatRemainingCountdown(validLock.expiresAt, nowMs)}
              </span>
            </div>
          )}

          <p className="text-sm leading-relaxed text-white/80 max-w-[44ch]">
            {activeProduct.description}
          </p>

          <ul className="space-y-1.5 text-xs text-white/75 pt-1">
            {activeProduct.specs.map((spec) => (
              <li key={spec} className="flex items-start gap-2">
                <span aria-hidden="true">—</span>
                <span>{spec}</span>
              </li>
            ))}
            {internalRef && (
              <li className="flex items-start gap-2 font-mono text-[11px] text-white/65">
                <span aria-hidden="true">—</span>
                <span>Ref. técnica bodega: {internalRef}</span>
              </li>
            )}
          </ul>

          <ProductReviewsSection
            product={activeProduct}
            onOpenQuestion={() => {
              haptics.tap();
              setIsNegotiationOpen(true);
            }}
          />
        </div>

        {/* ZONA 2: Visor + Barra de Inspección Contextual (Progressive Disclosure) */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center order-1 lg:order-2 gap-4">
          {stageMode === '3d' ? (
            <Suspense
              fallback={
                <div
                  className={`relative w-64 h-64 sm:w-80 sm:h-80 lg:w-[376px] lg:h-[376px] rounded-3xl overflow-hidden bg-white/10 border border-white/20 shadow-2xl ${sizeScaleClass}`}
                >
                  <ResilientImage
                    src={activeProduct.image}
                    alt={activeProduct.imageAlt}
                    fallbackTitle={activeProduct.name}
                    className="w-full h-full object-cover opacity-80"
                  />
                  <div className="absolute inset-x-0 bottom-3 flex justify-center">
                    <span className="font-mono text-[10px] uppercase tracking-wider px-3 py-1 rounded-full bg-black/55 text-white border border-white/20">
                      Cargando visor 3D...
                    </span>
                  </div>
                </div>
              }
            >
              <ProductStage3D
                product={activeProduct}
                activeVariant={activeVariant}
                lightingMode={lightingMode}
                sizeScaleClass={sizeScaleClass}
              />
            </Suspense>
          ) : (
            <m.div
              layoutId={`product-card-${activeProduct.id}`}
              transition={{ type: 'spring', stiffness: 320, damping: 30, mass: 0.8 }}
              className={`relative w-64 h-64 sm:w-80 sm:h-80 lg:w-[360px] lg:h-[360px] rounded-3xl overflow-hidden bg-white/10 border border-white/20 shadow-2xl transition-transform duration-300 ${sizeScaleClass}`}
            >
              <OpticalLoupe
                src={activeProduct.image}
                active={stageMode === 'photos' && loupeActive}
                nightMode={lightingMode === 'night'}
              >
                <ResilientImage
                  src={activeProduct.image}
                  alt={activeProduct.imageAlt}
                  fallbackTitle={activeProduct.name}
                  className={`w-full h-full object-cover transition-all duration-300 ${
                    ANGLE_FRAMES[angleIndex]?.imgClass ?? 'object-center'
                  } ${lightingMode === 'night' ? 'brightness-[0.82] contrast-[1.08]' : ''}`}
                />
              </OpticalLoupe>
            </m.div>
          )}

          {/* Segmented Control (Fotos | Vista 3D / 360°) + Utilidades Ghost Suaves */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <div
              role="group"
              aria-label="Modo de visualización"
              className="inline-flex items-center rounded-md bg-black/20 backdrop-blur-md p-1 gap-1"
            >
              <ActionButton
                variant="ghost"
                surface="dark"
                size="sm"
                aria-pressed={stageMode === 'photos'}
                onClick={() => {
                  haptics.tick();
                  setStageMode('photos');
                }}
                className={`hover:no-underline ${
                  stageMode === 'photos'
                    ? 'bg-[#F5F1E8] text-[#1A1816] hover:bg-[#F5F1E8] hover:text-[#1A1816]'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Fotos</span>
              </ActionButton>

              <ActionButton
                variant="ghost"
                surface="dark"
                size="sm"
                aria-pressed={stageMode === '3d'}
                onClick={() => {
                  haptics.tap();
                  setLoupeActive(false);
                  setStageMode('3d');
                }}
                className={`hover:no-underline ${
                  stageMode === '3d'
                    ? 'bg-[#F5F1E8] text-[#1A1816] hover:bg-[#F5F1E8] hover:text-[#1A1816]'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                <Box className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Vista 3D / 360°</span>
              </ActionButton>
            </div>

            {/* Progressive Disclosure: Lupa 2.2x SOLO en Fotos */}
            {stageMode === 'photos' && (
              <ActionButton
                variant="ghost"
                surface="dark"
                size="sm"
                aria-pressed={loupeActive}
                onClick={() => {
                  haptics.tick();
                  setLoupeActive((prev) => !prev);
                }}
                className={
                  loupeActive
                    ? 'bg-[#F5F1E8] text-[#1A1816] hover:bg-[#F5F1E8] hover:text-[#1A1816] hover:no-underline'
                    : ''
                }
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lupa 2.2×</span>
              </ActionButton>
            )}

            {/* Progressive Disclosure: Luz Día/Noche SOLO en Vista 3D / 360° */}
            {stageMode === '3d' && (
              <ActionButton
                variant="ghost"
                surface="dark"
                size="sm"
                onClick={() => {
                  haptics.tick();
                  setLightingMode((mode) => (mode === 'day' ? 'night' : 'day'));
                }}
                aria-label="Alternar iluminación Día o Noche"
              >
                {lightingMode === 'day' ? (
                  <Sun className="w-3.5 h-3.5 text-[#FDBA74]" aria-hidden="true" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-[#93C5FD]" aria-hidden="true" />
                )}
                <span>Luz: {lightingMode === 'day' ? 'Día' : 'Noche'}</span>
              </ActionButton>
            )}

            {/* Progressive Disclosure: Probar en vivo SOLO en categorías compatibles */}
            {supportsTryOn && (
              <ActionButton
                variant="ghost"
                surface="dark"
                size="sm"
                onClick={() => {
                  haptics.tap();
                  setIsTryOnOpen(true);
                  trackEvent({
                    type: 'tryon_used',
                    productId: activeProduct.id,
                    category: activeProduct.categoryId,
                  });
                }}
              >
                <ScanFace className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Probar en vivo</span>
              </ActionButton>
            )}
          </div>
        </div>

        {/* ZONA 3: Bloque de Decisión / Compra (Desktop + Ángulos + Cantidad) */}
        <div className="lg:col-span-3 flex flex-col items-start lg:items-end gap-5 order-3">
          {/* Miniaturas de ángulo (solo en modo FOTOS) */}
          {stageMode === 'photos' && (
            <div className="space-y-2 w-full lg:w-auto">
              <p className="text-[11px] font-medium text-white/75 lg:text-right">
                Ángulos del producto
              </p>
              <div className="flex items-center lg:justify-end gap-2">
                {ANGLE_FRAMES.map((frame, idx) => (
                  <m.button
                    key={frame.id}
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      haptics.tick();
                      setAngleIndex(idx);
                    }}
                    aria-label={frame.label}
                    className={`w-12 h-12 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                      angleIndex === idx
                        ? 'border-white scale-105 shadow-lg'
                        : 'border-white/20 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <ResilientImage
                      src={activeProduct.image}
                      alt={frame.label}
                      fallbackTitle={frame.label}
                      className={`w-full h-full object-cover ${frame.imgClass}`}
                    />
                  </m.button>
                ))}
              </div>
            </div>
          )}

          {/* Selector numérico de cantidad (targets >= 44x44px) */}
          <div className="flex items-center gap-3 w-full lg:w-auto lg:justify-end">
            <span className="text-xs text-white/75">Cantidad:</span>
            <div className="inline-flex items-center rounded-full bg-white/10 border border-white/20 p-0.5 gap-1">
              <ActionButton
                variant="ghost"
                surface="dark"
                size="icon"
                disabled={clampedQty <= 1 || remaining <= 0}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Restar cantidad"
                className="rounded-full hover:no-underline"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </ActionButton>
              <span className="w-7 text-center text-sm font-bold tabular-nums">
                {remaining > 0 ? clampedQty : 0}
              </span>
              <ActionButton
                variant="ghost"
                surface="dark"
                size="icon"
                disabled={clampedQty >= remaining || remaining <= 0}
                onClick={() => setQuantity((q) => Math.min(remaining, q + 1))}
                aria-label="Aumentar cantidad"
                className="rounded-full hover:no-underline"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </ActionButton>
            </div>
          </div>

          {/* Precio Total + Exactamente 2 botones juntos en Desktop (Primary + Secondary suave) */}
          <div className="hidden md:block w-full lg:w-80 space-y-3 lg:text-right">
            <div>
              <p className="text-[11px] text-white/70">Total seleccionado</p>
              <p className="text-2xl font-bold tabular-nums text-white">
                {formatCOP(dynamicTotal)}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <ActionButton
                variant="primary"
                surface="dark"
                size="md"
                disabled={remaining <= 0}
                onClick={handleDropInBasket}
                className="flex-1"
              >
                <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {remaining <= 0 ? 'Sin stock' : 'Drop in the basket'}
                </span>
              </ActionButton>

              <ActionButton
                variant="secondary"
                surface="dark"
                size="md"
                onClick={() => {
                  haptics.tap();
                  setIsNegotiationOpen(true);
                }}
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{validLock ? 'Oferta activa' : 'Hacer oferta'}</span>
              </ActionButton>
            </div>

            {onOpenBundleBuilder && (
              <ActionButton
                variant="ghost"
                surface="dark"
                size="sm"
                fullWidth
                onClick={() => {
                  haptics.tick();
                  onOpenBundleBuilder(activeProduct.id);
                }}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Combinar en Set (-12%)</span>
              </ActionButton>
            )}
          </div>

          {/* En móvil: acceso discreto a Combinar en Set arriba de la barra sticky */}
          {onOpenBundleBuilder && (
            <div className="w-full md:hidden">
              <ActionButton
                variant="ghost"
                surface="dark"
                size="sm"
                fullWidth
                onClick={() => {
                  haptics.tick();
                  onOpenBundleBuilder(activeProduct.id);
                }}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Combinar en Set (-12%)</span>
              </ActionButton>
            </div>
          )}
        </div>
      </div>

      {/* Controles Inferiores: Selector Paginado de Productos + Variantes */}
      <div className="relative z-10 flex flex-col items-center gap-3 pt-2">
        <div className="flex flex-wrap items-center justify-center gap-2 p-1.5 rounded-full bg-black/20 backdrop-blur-md border border-white/15">
          {selectorTotalPages > 1 && (
            <ActionButton
              variant="ghost"
              surface="dark"
              size="icon"
              disabled={safeSelectorPage <= 0}
              onClick={() => setSelectorPage((p) => Math.max(0, p - 1))}
              aria-label="Productos anteriores de la categoría"
              className="rounded-full hover:no-underline"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </ActionButton>
          )}

          {visibleCategoryProducts.map((prod) => {
            const active = prod.id === activeProduct.id;
            return (
              <ActionButton
                key={prod.id}
                variant="pill-filter"
                surface="dark"
                active={active}
                onClick={() => {
                  haptics.tick();
                  setSelectedProductId(prod.id);
                }}
                className={!active ? 'bg-transparent hover:bg-white/12' : ''}
              >
                {prod.shortLabel}
              </ActionButton>
            );
          })}

          {selectorTotalPages > 1 && (
            <ActionButton
              variant="ghost"
              surface="dark"
              size="icon"
              disabled={safeSelectorPage >= selectorTotalPages - 1}
              onClick={() =>
                setSelectorPage((p) => Math.min(selectorTotalPages - 1, p + 1))
              }
              aria-label="Siguientes productos de la categoría"
              className="rounded-full hover:no-underline"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </ActionButton>
          )}
        </div>

        {/* Selector de variantes */}
        <div className="flex flex-wrap items-center justify-center gap-2 p-1.5 rounded-full bg-black/20 backdrop-blur-md border border-white/10">
          {activeProduct.variants.map((variant) => {
            const active = variant.id === activeVariant?.id;
            const vStock = getRemainingStock(activeProduct.id, variant.id);
            return (
              <ActionButton
                key={variant.id}
                variant="pill-filter"
                surface="dark"
                active={active}
                onClick={() => {
                  haptics.tick();
                  setSelectedVariantId(variant.id);
                  setQuantity(1);
                }}
                className={!active ? 'bg-transparent hover:bg-white/12' : ''}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/40"
                  style={{ backgroundColor: variant.colorHex }}
                  aria-hidden="true"
                />
                <span>{variant.label}</span>
                <span className="opacity-70 tabular-nums">({vStock})</span>
              </ActionButton>
            );
          })}
        </div>
      </div>

      {/* ZONA 3 MÓVIL: Barra Sticky en Zona del Pulgar con aire/padding cómodo */}
      <div className="md:hidden sticky bottom-0 z-30 -mx-5 mt-5 px-5 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] bg-[#F5F1E8]/95 backdrop-blur-sm border-t border-[#1A1816]/12 text-[#1A1816] shadow-[0_-8px_24px_rgba(28,25,23,0.12)]">
        <div className="flex items-center gap-2.5">
          <div className="pr-1 shrink-0 tabular-nums">
            <p className="text-[10px] font-mono text-[#57534E]">Total</p>
            <p className="text-sm font-bold text-[#1A1816]">
              {formatCOP(dynamicTotal)}
            </p>
          </div>

          <ActionButton
            variant="primary"
            surface="light"
            size="md"
            disabled={remaining <= 0}
            onClick={handleDropInBasket}
            className="flex-1"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{remaining <= 0 ? 'Sin stock' : 'Drop in the basket'}</span>
          </ActionButton>

          <ActionButton
            variant="secondary"
            surface="light"
            size="md"
            onClick={() => {
              haptics.tap();
              setIsNegotiationOpen(true);
            }}
          >
            <span>{validLock ? 'Oferta' : 'Ofertar'}</span>
          </ActionButton>
        </div>
      </div>

      {/* Toast al agregar */}
      {showToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 md:bottom-6 right-4 sm:right-6 z-50 bg-[#F5F1E8] text-[#1C1917] border border-[#1C1917]/15 rounded-2xl shadow-2xl px-4 py-3 flex items-center gap-3"
        >
          <span className="w-8 h-8 rounded-full bg-[#1E3528] text-white flex items-center justify-center shrink-0">
            <Check className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="text-xs">
            <p className="font-bold">¡Agregado a Tu Selección!</p>
            <p className="text-[#57534E]">
              {clampedQty}× {activeProduct.shortLabel} ({activeVariant?.label})
            </p>
          </div>
          <ActionButton
            variant="primary"
            surface="light"
            size="sm"
            onClick={onOpenCart}
          >
            Ver bolsa
          </ActionButton>
        </div>
      )}

      {/* Drawer de Negociación Escrow */}
      {activeVariant && (
        <NegotiationDrawer
          isOpen={isNegotiationOpen}
          product={activeProduct}
          variant={activeVariant}
          unitPriceCop={listUnitPrice}
          activeToken={validLock}
          onLockPrice={(token) => onLockPrice?.(token)}
          onAcceptAndAdd={(token) => {
            onLockPrice?.(token);
            setIsNegotiationOpen(false);
            if (remaining > 0) {
              onAddToCart(activeProduct.id, activeVariant.id, clampedQty);
              setShowToast(true);
              window.setTimeout(() => setShowToast(false), 2400);
            }
          }}
          onClose={() => setIsNegotiationOpen(false)}
        />
      )}

      {/* Modal Probador Virtual 2.5D (Lazy-loaded) */}
      {isTryOnOpen && (
        <Suspense fallback={null}>
          <TryOnModal
            isOpen={isTryOnOpen}
            product={activeProduct}
            activeVariant={activeVariant}
            remainingStock={remaining}
            onSelectVariant={(variantId) => {
              setSelectedVariantId(variantId);
              setQuantity(1);
            }}
            onDropInBasket={handleDropInBasket}
            onClose={() => setIsTryOnOpen(false)}
          />
        </Suspense>
      )}
    </section>
  );
}
```

### Carrito y Barra de Recompensas

#### `src/components/CartDrawer.tsx`

```tsx
import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  X,
} from 'lucide-react';
import { m, type PanInfo } from 'motion/react';
import { formatCOP } from '../data/catalog';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type {
  CheckoutFormData,
  ConfirmedOrder,
  CouponDefinition,
  PriceLockToken,
  Product,
  ProductVariant,
} from '../types/store';
import { haptics } from '../utils/haptics';
import { ResilientImage } from './ResilientImage';
import { TieredRewardBar } from './TieredRewardBar';
import { ActionButton } from './ui/ActionButton';

interface EnrichedCartItem {
  productId: string;
  variantId: string;
  quantity: number;
  product: Product;
  variant: ProductVariant;
  unitPrice: number;
  lineTotal: number;
  priceLock?: PriceLockToken | null;
}

interface CartDrawerProps {
  isOpen: boolean;
  cart: EnrichedCartItem[];
  subtotal: number;
  discountAmount: number;
  tier2DiscountAmount: number;
  shippingCost: number;
  total: number;
  totalSavings: number;
  activeCoupon: CouponDefinition | null;
  couponEligible: boolean;
  streakCount: number;
  mysteryBoxClaimed: boolean;
  mysteryGiftName: string | null;
  getRemainingStock: (productId: string, variantId: string) => number;
  onClose: () => void;
  onUpdateQuantity: (productId: string, variantId: string, delta: number) => void;
  onRemoveItem: (productId: string, variantId: string) => void;
  onQuickAddAddon: (productId: string, variantId: string) => void;
  onApplyCoupon: (code: string) => { ok: boolean; message: string };
  onRemoveCoupon: () => void;
  onSubmitOrder: (customer: CheckoutFormData) => ConfirmedOrder;
  onTierCrossed: (tier: number) => void;
  onOpenMysteryBox: () => void;
  onOpenCheckout?: () => void;
}

const INITIAL_FORM: CheckoutFormData = {
  fullName: '',
  phone: '',
  city: '',
  address: '',
  paymentMethod: 'contraentrega',
};

export function CartDrawer({
  isOpen,
  cart,
  subtotal,
  discountAmount,
  tier2DiscountAmount,
  shippingCost,
  total,
  totalSavings,
  activeCoupon,
  couponEligible,
  streakCount,
  mysteryBoxClaimed,
  mysteryGiftName,
  getRemainingStock,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onQuickAddAddon,
  onApplyCoupon,
  onRemoveCoupon,
  onSubmitOrder,
  onTierCrossed,
  onOpenMysteryBox,
  onOpenCheckout,
}: CartDrawerProps) {
  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [step, setStep] = useState<'cart' | 'checkout' | 'receipt'>('cart');
  const [form, setForm] = useState<CheckoutFormData>(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrder | null>(
    null
  );

  useDialogA11y(isOpen, onClose);

  useEffect(() => {
    if (isOpen && cart.length > 0 && step === 'receipt') {
      setStep('cart');
    }
  }, [isOpen, cart.length, step]);

  if (!isOpen) return null;

  const handleCouponSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onApplyCoupon(couponInput);
    setCouponMsg(res);
    if (res.ok) {
      haptics.success();
      setCouponInput('');
    } else {
      haptics.tick();
    }
  };

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !form.fullName.trim() ||
      form.phone.trim().length < 7 ||
      !form.city.trim() ||
      !form.address.trim()
    ) {
      setFormError('Completa nombre, celular, ciudad y dirección de entrega.');
      return;
    }
    setFormError('');
    const order = onSubmitOrder(form);
    haptics.reward();
    setConfirmedOrder(order);
    setForm(INITIAL_FORM);
    setStep('receipt');
  };

  const handleDrawerDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.x > 110 || info.velocity.x > 500) {
      haptics.tap();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      onClick={onClose}
    >
      <m.aside
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: 0, right: 320 }}
        dragElastic={{ left: 0, right: 0.18 }}
        onDragEnd={handleDrawerDragEnd}
        initial={{ x: 40, opacity: 0.92 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 32, mass: 0.8 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-[#F5F1E8] border-l border-[#1C1917]/15 flex flex-col justify-between text-[#1C1917] touch-pan-y"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#1C1917]/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-4 h-4 text-[#C84B28]" aria-hidden="true" />
            <h2 id="cart-drawer-title" className="text-lg font-semibold tracking-tight">
              {step === 'cart' && 'Tu Selección'}
              {step === 'checkout' && 'Finalizar Compra'}
              {step === 'receipt' && 'Orden Confirmada'}
            </h2>
          </div>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar Tu Selección"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>

        {/* Body */}
        <div
          data-lenis-prevent
          className="flex-1 overflow-y-auto px-6 py-5 space-y-5"
        >
          {step === 'receipt' && confirmedOrder ? (
            <div className="space-y-5">
              <div className="p-5 bg-white rounded-2xl border border-[#1C1917]/10 space-y-3">
                <div className="flex items-center gap-2 text-[#1E3528]">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span className="text-sm font-bold">
                    Orden {confirmedOrder.orderNumber} confirmada
                  </span>
                </div>
                <p className="text-xs text-[#44403C] leading-relaxed">
                  Despacho programado para{' '}
                  <strong>{confirmedOrder.customer.fullName}</strong> en{' '}
                  {confirmedOrder.customer.city} ({confirmedOrder.customer.address}).
                </p>
                <p className="text-xs text-[#57534E]">
                  Pago:{' '}
                  {confirmedOrder.customer.paymentMethod === 'contraentrega'
                    ? 'Contraentrega al recibir'
                    : 'PSE / Tarjeta en línea'}
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-[#1C1917]/10 p-4 space-y-2.5">
                <p className="text-xs font-bold">Detalle del pedido</p>
                {confirmedOrder.items.map((item, idx) => (
                  <div
                    key={`${item.productName}-${idx}`}
                    className="flex justify-between text-xs text-[#44403C] gap-2"
                  >
                    <span>
                      {item.quantity}× {item.productName} ({item.variantLabel})
                    </span>
                    <span className="font-semibold text-[#1C1917] tabular-nums shrink-0">
                      {formatCOP(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
                <div className="pt-2.5 border-t border-[#1C1917]/10 flex justify-between text-sm font-bold tabular-nums">
                  <span>Total</span>
                  <span>{formatCOP(confirmedOrder.total)}</span>
                </div>
              </div>

              <ActionButton
                variant="primary"
                fullWidth
                onClick={() => {
                  setStep('cart');
                  onClose();
                }}
              >
                Seguir explorando WECOM
              </ActionButton>
            </div>
          ) : cart.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <ShoppingBag
                className="w-10 h-10 mx-auto text-[#78716C] stroke-[1.5]"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-base font-semibold">Tu selección está vacía</p>
                <p className="text-xs text-[#57534E] max-w-[26ch] mx-auto">
                  Explora nuestras 8 colecciones editoriales y aprovecha el cupón{' '}
                  <strong className="font-mono">WECOM30</strong>.
                </p>
              </div>
              <ActionButton variant="primary" onClick={onClose}>
                Explorar tienda
              </ActionButton>
            </div>
          ) : step === 'checkout' ? (
            <form
              id="wecom-checkout-form"
              onSubmit={handleCheckoutSubmit}
              className="space-y-4"
            >
              <ActionButton
                variant="ghost"
                size="sm"
                onClick={() => setStep('cart')}
                className="px-2"
              >
                ← Volver a Tu Selección
              </ActionButton>

              {formError && (
                <p className="p-3 rounded-xl bg-[#9E1B32]/10 text-[#9E1B32] text-xs font-semibold">
                  {formError}
                </p>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">
                  Nombre completo
                </label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) =>
                    setForm({ ...form, fullName: e.target.value })
                  }
                  placeholder="Ej. Andrés Restrepo"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-xs bg-white border border-[#1C1917]/15 rounded-xl focus:outline-none focus:border-[#1C1917]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">Celular</label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    placeholder="300 456 7890"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-xs bg-white border border-[#1C1917]/15 rounded-xl focus:outline-none focus:border-[#1C1917]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">Ciudad</label>
                  <input
                    type="text"
                    required
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="Medellín / Bogotá"
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-xs bg-white border border-[#1C1917]/15 rounded-xl focus:outline-none focus:border-[#1C1917]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">
                  Dirección de entrega
                </label>
                <input
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                  placeholder="Calle 10 # 43A-20, Apto 301"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-xs bg-white border border-[#1C1917]/15 rounded-xl focus:outline-none focus:border-[#1C1917]"
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold">Método de pago</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <ActionButton
                    variant="pill-filter"
                    active={form.paymentMethod === 'contraentrega'}
                    onClick={() =>
                      setForm({ ...form, paymentMethod: 'contraentrega' })
                    }
                    className="w-full"
                  >
                    Contraentrega
                  </ActionButton>
                  <ActionButton
                    variant="pill-filter"
                    active={form.paymentMethod === 'pse'}
                    onClick={() => setForm({ ...form, paymentMethod: 'pse' })}
                    className="w-full"
                  >
                    PSE / Tarjeta
                  </ActionButton>
                </div>
              </div>
            </form>
          ) : (
            <>
              {/* Barra Escalonada de Regalos (Hito 1 $80k · Hito 2 $160k · Hito 3 $250k) */}
              <TieredRewardBar
                subtotal={subtotal}
                cartProductIds={cart.map((c) => c.productId)}
                streakCount={streakCount}
                mysteryBoxClaimed={mysteryBoxClaimed}
                onTierCrossed={onTierCrossed}
                onQuickAddAddon={onQuickAddAddon}
                onOpenMysteryBox={onOpenMysteryBox}
              />

              {/* Productos en bolsa */}
              <ul className="space-y-3">
                {cart.map((item) => {
                  const moreLeft = getRemainingStock(
                    item.productId,
                    item.variantId
                  );
                  return (
                    <li
                      key={`${item.productId}-${item.variantId}`}
                      className="p-3 bg-white rounded-2xl border border-[#1C1917]/[0.08] flex gap-3"
                    >
                      <div className="w-18 h-18 rounded-xl overflow-hidden bg-[#EFECE4] shrink-0">
                        <ResilientImage
                          src={item.product.image}
                          alt={item.product.imageAlt}
                          fallbackTitle={item.product.shortLabel}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">
                              {item.product.name}
                            </p>
                            <p className="text-[11px] text-[#57534E]">
                              {item.variant.label}
                            </p>
                            {item.priceLock && (
                              <span className="inline-block mt-0.5 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#E8F3ED] text-[#1E3528]">
                                {item.priceLock.tokenId} (-{item.priceLock.discountPct}%)
                              </span>
                            )}
                          </div>

                          <ActionButton
                            variant="ghost"
                            size="icon"
                            onClick={() =>
                              onRemoveItem(item.productId, item.variantId)
                            }
                            aria-label={`Eliminar ${item.product.name}`}
                            className="text-[#78716C] hover:bg-[#D9381E]/10 hover:text-[#D9381E]"
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                          </ActionButton>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2">
                          <div className="inline-flex items-center border border-[#1A1816]/20 rounded-full">
                            <ActionButton
                              variant="ghost"
                              size="icon"
                              onClick={() =>
                                onUpdateQuantity(
                                  item.productId,
                                  item.variantId,
                                  -1
                                )
                              }
                              aria-label="Restar"
                              className="rounded-l-full hover:no-underline"
                            >
                              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                            </ActionButton>
                            <span className="w-6 text-center text-xs font-bold tabular-nums">
                              {item.quantity}
                            </span>
                            <ActionButton
                              variant="ghost"
                              size="icon"
                              disabled={moreLeft <= 0}
                              onClick={() =>
                                onUpdateQuantity(
                                  item.productId,
                                  item.variantId,
                                  1
                                )
                              }
                              aria-label="Sumar"
                              className="rounded-r-full hover:no-underline"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            </ActionButton>
                          </div>

                          <span className="text-xs font-bold tabular-nums">
                            {formatCOP(item.lineTotal)}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Cupón WECOM30 (secondary + chips limpios #E8E1D3/#1A1816) */}
              <div className="space-y-2.5 pt-1">
                <form onSubmit={handleCouponSubmit} className="flex items-center gap-2.5">
                  <div className="relative flex-1">
                    <Tag
                      className="w-3.5 h-3.5 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Cupón (ej. WECOM30)"
                      className="w-full min-h-[44px] pl-9 pr-3 text-xs font-mono uppercase bg-white border border-[#1A1816]/18 rounded-full focus:outline-none focus:border-[#1A1816]"
                    />
                  </div>
                  <ActionButton type="submit" variant="secondary" size="sm">
                    Aplicar
                  </ActionButton>
                </form>

                <div className="flex flex-wrap items-center gap-2">
                  {(['WECOM30', 'VELOZA35', 'ENVIOGRATIS'] as const).map((code) => {
                    const isSelected = activeCoupon?.code === code;
                    return (
                      <ActionButton
                        key={code}
                        variant="pill-filter"
                        active={isSelected}
                        onClick={() => {
                          if (isSelected) {
                            haptics.tick();
                            onRemoveCoupon();
                            setCouponMsg(null);
                            return;
                          }
                          const res = onApplyCoupon(code);
                          setCouponMsg(res);
                          if (res.ok) haptics.success();
                          else haptics.tick();
                        }}
                        className="font-mono"
                      >
                        {code}
                      </ActionButton>
                    );
                  })}
                </div>

                {couponMsg && (
                  <p
                    className={`text-[11px] px-1 ${
                      couponMsg.ok ? 'text-[#1E3528]' : 'text-[#9E1B32]'
                    }`}
                  >
                    {couponMsg.message}
                  </p>
                )}

                {activeCoupon && (
                  <div className="flex items-center justify-between gap-2 px-3 py-1 rounded-xl bg-white border border-[#1C1917]/10 text-xs">
                    <span>
                      <strong className="font-mono">{activeCoupon.code}</strong>{' '}
                      {couponEligible ? 'activo' : 'pendiente'}
                    </span>
                    <ActionButton
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        onRemoveCoupon();
                        setCouponMsg(null);
                      }}
                      className="text-[#D9381E] hover:bg-[#D9381E]/10"
                    >
                      Quitar
                    </ActionButton>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Sticky Footer Totals: 1 único ActionButton variant="primary" */}
        {cart.length > 0 && step !== 'receipt' && (
          <div className="px-6 py-4 bg-white border-t border-[#1C1917]/10 space-y-3">
            <div className="space-y-1 text-xs tabular-nums">
              <div className="flex justify-between text-[#57534E]">
                <span>Subtotal</span>
                <span>{formatCOP(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#9E1B32] font-semibold">
                  <span>Descuento cupón</span>
                  <span>-{formatCOP(discountAmount)}</span>
                </div>
              )}
              {tier2DiscountAmount > 0 && (
                <div className="flex justify-between text-[#045743] font-semibold">
                  <span>10% Extra Hito 2 (&gt; $160.000)</span>
                  <span>-{formatCOP(tier2DiscountAmount)}</span>
                </div>
              )}
              {mysteryBoxClaimed && mysteryGiftName && (
                <div className="flex justify-between text-[#E84A27] font-semibold">
                  <span className="truncate pr-2">Regalo: {mysteryGiftName}</span>
                  <span>$0</span>
                </div>
              )}
              <div className="flex justify-between text-[#57534E]">
                <span>Envío nacional</span>
                <span>
                  {shippingCost === 0 ? 'Gratis' : formatCOP(shippingCost)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold pt-2 border-t border-[#1C1917]/10">
                <span>Total</span>
                <span>{formatCOP(total)}</span>
              </div>
              {totalSavings > 0 && (
                <div className="pt-1 flex justify-end">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#1E3528]/10 text-[11px] font-bold text-[#1E3528]">
                    ¡Estás ahorrando {formatCOP(totalSavings)}!
                  </span>
                </div>
              )}
            </div>

            {step === 'cart' ? (
              <ActionButton
                variant="primary"
                size="md"
                fullWidth
                onClick={() => {
                  haptics.tap();
                  if (onOpenCheckout) {
                    onClose();
                    onOpenCheckout();
                  } else {
                    setStep('checkout');
                  }
                }}
              >
                Finalizar compra · {formatCOP(total)}
              </ActionButton>
            ) : (
              <ActionButton
                type="submit"
                form="wecom-checkout-form"
                variant="primary"
                size="md"
                fullWidth
                className="bg-[#C84B28] border-[#C84B28] hover:bg-[#B13D1D] hover:border-[#B13D1D]"
              >
                Confirmar pedido · {formatCOP(total)}
              </ActionButton>
            )}
          </div>
        )}
      </m.aside>
    </div>
  );
}
```

#### `src/components/TieredRewardBar.tsx`

```tsx
import { useEffect, useMemo, useRef } from 'react';
import { Check, Gift, Plus, Sparkles, Truck } from 'lucide-react';
import { m } from 'motion/react';
import {
  FREE_SHIPPING_THRESHOLD,
  formatCOP,
  PRODUCTS,
  TIER_2_EXTRA_DISCOUNT_THRESHOLD,
  TIER_3_MYSTERY_BOX_THRESHOLD,
} from '../data/catalog';
import { haptics } from '../utils/haptics';
import { getSmartCartAddons } from '../utils/recommender';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';

interface TieredRewardBarProps {
  subtotal: number;
  cartProductIds: string[];
  streakCount: number;
  mysteryBoxClaimed: boolean;
  onTierCrossed: (tier: number) => void;
  onQuickAddAddon: (productId: string, variantId: string) => void;
  onOpenMysteryBox: () => void;
}

export function TieredRewardBar({
  subtotal,
  cartProductIds,
  streakCount,
  mysteryBoxClaimed,
  onTierCrossed,
  onQuickAddAddon,
  onOpenMysteryBox,
}: TieredRewardBarProps) {
  const tier1Unlocked = subtotal >= FREE_SHIPPING_THRESHOLD;
  const tier2Unlocked = subtotal >= TIER_2_EXTRA_DISCOUNT_THRESHOLD;
  const tier3BySubtotal = subtotal >= TIER_3_MYSTERY_BOX_THRESHOLD;
  const tier3Unlocked = tier3BySubtotal || streakCount >= 3;

  const prevTiersRef = useRef({
    t1: tier1Unlocked,
    t2: tier2Unlocked,
    t3: tier3BySubtotal,
  });

  useEffect(() => {
    if (tier1Unlocked) onTierCrossed(1);
    if (tier2Unlocked) onTierCrossed(2);
    if (tier3BySubtotal) onTierCrossed(3);

    const prev = prevTiersRef.current;
    if (
      (!prev.t1 && tier1Unlocked) ||
      (!prev.t2 && tier2Unlocked) ||
      (!prev.t3 && tier3BySubtotal)
    ) {
      haptics.reward();
    }
    prevTiersRef.current = {
      t1: tier1Unlocked,
      t2: tier2Unlocked,
      t3: tier3BySubtotal,
    };
  }, [tier1Unlocked, tier2Unlocked, tier3BySubtotal]);

  const progressPct = Math.min(
    100,
    Math.round((subtotal / TIER_3_MYSTERY_BOX_THRESHOLD) * 100)
  );

  let statusText = `Te faltan ${formatCOP(
    FREE_SHIPPING_THRESHOLD - subtotal
  )} para desbloquear Envío Gratis`;
  if (tier1Unlocked && !tier2Unlocked) {
    statusText = `Te faltan ${formatCOP(
      TIER_2_EXTRA_DISCOUNT_THRESHOLD - subtotal
    )} para desbloquear 10% Extra en el Carrito`;
  } else if (tier2Unlocked && subtotal < TIER_3_MYSTERY_BOX_THRESHOLD) {
    statusText = `Te faltan ${formatCOP(
      TIER_3_MYSTERY_BOX_THRESHOLD - subtotal
    )} para desbloquear tu Caja Misteriosa`;
  } else if (subtotal >= TIER_3_MYSTERY_BOX_THRESHOLD) {
    statusText = '¡Los 3 niveles desbloqueados! Envío Gratis + 10% Extra + Caja Misteriosa';
  }

  const addons = useMemo(
    () => getSmartCartAddons(PRODUCTS, cartProductIds, subtotal, 4),
    [cartProductIds, subtotal]
  );

  return (
    <div className="p-3.5 bg-white rounded-2xl border border-[#E2DBD0] space-y-3">
      <p
        aria-live="polite"
        className="text-xs font-semibold text-[#1A1816] tabular-nums"
      >
        {statusText}
      </p>

      {/* Barra Escalonada */}
      <div className="space-y-2">
        <div className="h-2 w-full bg-[#ECE6DA] rounded-full overflow-hidden">
          <m.div
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            className="h-full bg-[#045743] rounded-full"
          />
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-[10px]">
          <div
            className={`flex items-center gap-1 font-semibold ${
              tier1Unlocked ? 'text-[#045743]' : 'text-[#78716C]'
            }`}
          >
            {tier1Unlocked ? (
              <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
            ) : (
              <Truck className="w-3 h-3 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">Envío $80k</span>
          </div>

          <div
            className={`flex items-center justify-center gap-1 font-semibold ${
              tier2Unlocked ? 'text-[#045743]' : 'text-[#78716C]'
            }`}
          >
            {tier2Unlocked ? (
              <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">10% $160k</span>
          </div>

          <div
            className={`flex items-center justify-end gap-1 font-semibold ${
              tier3Unlocked ? 'text-[#E84A27]' : 'text-[#78716C]'
            }`}
          >
            <Gift className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="truncate">Caja $250k</span>
          </div>
        </div>
      </div>

      {/* Caja Misteriosa Activa (secondary para no competir con Finalizar compra) */}
      {tier3Unlocked && (
        <ActionButton
          variant="secondary"
          size="sm"
          fullWidth
          onClick={() => {
            haptics.tap();
            onOpenMysteryBox();
          }}
          className="justify-between bg-[#FDECE8] border-[#E84A27]/35 text-[#E84A27] hover:bg-[#FADAD2] hover:text-[#B13D1D] rounded-xl"
        >
          <span className="inline-flex items-center gap-1.5">
            <Gift className="w-4 h-4" aria-hidden="true" />
            <span>
              {mysteryBoxClaimed
                ? 'Caja Misteriosa abierta (ver regalo)'
                : '¡Caja Misteriosa lista! Toca para abrir'}
            </span>
          </span>
          <span>Abrir →</span>
        </ActionButton>
      )}

      {/* Carrusel de Add-ons rápidos para alcanzar el siguiente hito (>= 44px alto, gap-2) */}
      {subtotal < TIER_3_MYSTERY_BOX_THRESHOLD && (
        <div className="pt-2 border-t border-[#ECE6DA] space-y-2">
          <p className="text-[11px] font-semibold text-[#57534E]">
            Completa tu hito en 1 clic (&lt; $50.000 COP):
          </p>
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
            {addons.map((addon) => {
              const firstVar = addon.variants[0];
              if (!firstVar) return null;
              return (
                <ActionButton
                  key={addon.id}
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    haptics.tap();
                    onQuickAddAddon(addon.id, firstVar.id);
                  }}
                  className="shrink-0 min-h-[48px] px-3 py-1.5 rounded-xl bg-[#F5F1E8]/80 text-left justify-start"
                >
                  <div className="w-8 h-8 rounded-lg overflow-hidden bg-white shrink-0">
                    <ResilientImage
                      src={addon.image}
                      alt={addon.shortLabel}
                      fallbackTitle={addon.shortLabel}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#1A1816] truncate max-w-[92px]">
                      {addon.shortLabel}
                    </p>
                    <p className="text-[11px] font-semibold text-[#045743] tabular-nums">
                      {formatCOP(addon.price)}
                    </p>
                  </div>
                  <Plus className="w-3.5 h-3.5 text-[#1A1816] shrink-0" aria-hidden="true" />
                </ActionButton>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
```

### Checkout

#### `src/components/CheckoutFlowModal.tsx`

```tsx
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  MapPin,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { m } from 'motion/react';
import { FREE_SHIPPING_THRESHOLD, formatCOP } from '../data/catalog';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type {
  CheckoutFormData,
  ConfirmedOrder,
  CouponDefinition,
  PriceLockToken,
  Product,
  ProductVariant,
} from '../types/store';
import {
  COLOMBIA_CITIES,
  PAYMENT_METHOD_OPTIONS,
  calculateCheckoutShipping,
  formatPaymentMethodLabel,
  validateCheckoutField,
  validateCheckoutStep1,
  type CheckoutFieldErrors,
  type CheckoutFieldName,
} from '../utils/checkout';
import { haptics } from '../utils/haptics';
import { ActionButton } from './ui/ActionButton';

export interface CheckoutCartLine {
  productId: string;
  variantId: string;
  quantity: number;
  product: Product;
  variant: ProductVariant;
  unitPrice: number;
  lineTotal: number;
  priceLock?: PriceLockToken | null;
}

interface CheckoutFlowModalProps {
  isOpen: boolean;
  cart: CheckoutCartLine[];
  subtotal: number;
  discountAmount: number;
  tier2DiscountAmount: number;
  activeCoupon: CouponDefinition | null;
  couponEligible: boolean;
  mysteryBoxClaimed: boolean;
  mysteryGiftName: string | null;
  defaultUserName?: string;
  defaultUserCity?: string;
  onClose: () => void;
  onBackToCart: () => void;
  onSubmitOrder: (customer: CheckoutFormData) => ConfirmedOrder;
  onOpenEscrowOrders?: () => void;
}

export function CheckoutFlowModal({
  isOpen,
  cart,
  subtotal,
  discountAmount,
  tier2DiscountAmount,
  activeCoupon,
  couponEligible,
  mysteryBoxClaimed,
  mysteryGiftName,
  defaultUserName = '',
  defaultUserCity = 'Bogotá',
  onClose,
  onBackToCart,
  onSubmitOrder,
  onOpenEscrowOrders,
}: CheckoutFlowModalProps) {
  const [step, setStep] = useState<'shipping' | 'payment' | 'confirmed'>('shipping');
  const [selectedCityPreset, setSelectedCityPreset] = useState<string>(() => {
    const match = COLOMBIA_CITIES.find(
      (c) =>
        c.id !== 'Otra ciudad' &&
        c.id.toLowerCase() === defaultUserCity.trim().toLowerCase()
    );
    return match ? match.id : 'Bogotá';
  });
  const [form, setForm] = useState<CheckoutFormData>(() => ({
    fullName: defaultUserName,
    phone: '',
    city: defaultUserCity || 'Bogotá',
    address: '',
    paymentMethod: 'pse',
  }));
  const [touched, setTouched] = useState<Partial<Record<CheckoutFieldName, boolean>>>({});
  const [errors, setErrors] = useState<CheckoutFieldErrors>({});
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrder | null>(null);

  useDialogA11y(isOpen, onClose);

  useEffect(() => {
    if (isOpen && cart.length > 0 && step === 'confirmed') {
      setStep('shipping');
      setConfirmedOrder(null);
    }
  }, [isOpen, cart.length, step]);

  const effectiveCouponCode =
    couponEligible && activeCoupon ? activeCoupon.code : null;

  const shippingEstimate = useMemo(
    () => calculateCheckoutShipping(subtotal, effectiveCouponCode, form.city),
    [subtotal, effectiveCouponCode, form.city]
  );

  const hasPriceLockItems = useMemo(
    () => cart.some((line) => Boolean(line.priceLock)),
    [cart]
  );

  const finalTotal = Math.max(
    0,
    subtotal - discountAmount - tier2DiscountAmount + shippingEstimate.shippingCost
  );

  if (!isOpen) return null;

  const handleFieldChange = (field: CheckoutFieldName, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (touched[field]) {
      const nextErr = validateCheckoutField(field, value);
      setErrors((prev) => ({
        ...prev,
        [field]: nextErr ?? undefined,
      }));
    }
  };

  const handleFieldBlur = (field: CheckoutFieldName) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const err = validateCheckoutField(field, form[field]);
    setErrors((prev) => ({
      ...prev,
      [field]: err ?? undefined,
    }));
  };

  const handleSelectCityPreset = (presetId: string) => {
    haptics.tick();
    setSelectedCityPreset(presetId);
    if (presetId === 'Otra ciudad') {
      setForm((prev) => ({ ...prev, city: '' }));
      setTouched((prev) => ({ ...prev, city: false }));
      setErrors((prev) => ({ ...prev, city: undefined }));
    } else {
      setForm((prev) => ({ ...prev, city: presetId }));
      setTouched((prev) => ({ ...prev, city: true }));
      setErrors((prev) => ({ ...prev, city: undefined }));
    }
  };

  const handleContinueToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCheckoutStep1(form);
    setTouched({
      fullName: true,
      phone: true,
      city: true,
      address: true,
    });
    setErrors(validation.errors);
    if (!validation.valid) {
      haptics.tick();
      return;
    }
    haptics.tap();
    setStep('payment');
  };

  const handleConfirmOrder = () => {
    const order = onSubmitOrder(form);
    haptics.success();
    setConfirmedOrder(order);
    setStep('confirmed');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-flow-title"
      onClick={onClose}
    >
      <m.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl h-full sm:h-auto sm:max-h-[92vh] bg-[#F5F1E8] text-[#1C1917] sm:rounded-2xl border border-[#1C1917]/15 flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Encabezado libre de distracciones: solo pasos 01 -> 02 + cierre */}
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#1C1917]/12 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#C84B28]">
              WECOM · Checkout Seguro
            </p>
            <h2
              id="checkout-flow-title"
              className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] sm:text-xs font-bold tracking-wider uppercase"
            >
              <span
                className={
                  step === 'shipping'
                    ? 'text-[#1C1917] underline decoration-[#C84B28] decoration-2 underline-offset-4'
                    : 'text-[#045743]'
                }
              >
                01. ENVÍO Y CIUDAD
              </span>
              <span aria-hidden="true" className="text-[#78716C]">
                →
              </span>
              <span
                className={
                  step === 'payment'
                    ? 'text-[#1C1917] underline decoration-[#C84B28] decoration-2 underline-offset-4'
                    : step === 'confirmed'
                      ? 'text-[#045743]'
                      : 'text-[#78716C]'
                }
              >
                02. PAGO PROTEGIDO ESCROW
              </span>
            </h2>
          </div>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar checkout"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>

        {/* Cuerpo scrollable */}
        <div
          data-lenis-prevent
          className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5"
        >
          {step === 'confirmed' && confirmedOrder ? (
            <div className="space-y-4">
              <div className="p-5 rounded-xl bg-white border border-[#1E3528]/25 space-y-3">
                <div className="flex items-center gap-2 text-[#1E3528]">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span className="text-base font-bold">
                    Orden {confirmedOrder.orderNumber} protegida en Escrow
                  </span>
                </div>
                <p className="text-xs text-[#44403C] leading-relaxed">
                  Despacho programado para{' '}
                  <strong>{confirmedOrder.customer.fullName}</strong> en{' '}
                  <strong>{confirmedOrder.customer.city}</strong> (
                  {confirmedOrder.customer.address}). Promesa estimada:{' '}
                  <strong>{shippingEstimate.promiseWindow}</strong>.
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="font-mono text-xs px-3 py-1 rounded-full bg-[#E8F3ED] text-[#1E3528] border border-[#1E3528]/20 font-bold">
                    PIN Entrega Escrow: {confirmedOrder.deliveryPin}
                  </span>
                  <span className="font-mono text-xs px-3 py-1 rounded-full bg-[#F5F1E8] border border-[#1C1917]/15">
                    {formatPaymentMethodLabel(confirmedOrder.customer.paymentMethod)}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white border border-[#1C1917]/12 space-y-2 text-xs tabular-nums">
                <p className="font-semibold text-[#1C1917]">Resumen de orden</p>
                {confirmedOrder.items.map((item, idx) => (
                  <div
                    key={`${item.productName}-${idx}`}
                    className="flex justify-between gap-2 text-[#57534E]"
                  >
                    <span className="truncate">
                      {item.quantity}× {item.productName} ({item.variantLabel})
                    </span>
                    <span className="font-semibold text-[#1C1917] shrink-0">
                      {formatCOP(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
                <div className="pt-2 border-t border-[#1C1917]/10 flex justify-between font-bold text-sm text-[#1C1917]">
                  <span>Total pagado / retenido</span>
                  <span>{formatCOP(confirmedOrder.total)}</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                {onOpenEscrowOrders && (
                  <ActionButton
                    variant="secondary"
                    size="md"
                    onClick={() => {
                      onClose();
                      onOpenEscrowOrders();
                    }}
                    className="flex-1"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#045743]" aria-hidden="true" />
                    <span>Ver PIN / QR en Mis Órdenes</span>
                  </ActionButton>
                )}
                <ActionButton
                  variant="primary"
                  size="md"
                  onClick={onClose}
                  className="flex-1"
                >
                  Seguir explorando WECOM
                </ActionButton>
              </div>
            </div>
          ) : step === 'shipping' ? (
            <form
              id="checkout-step-1-form"
              onSubmit={handleContinueToPayment}
              noValidate
              className="space-y-5"
            >
              <div className="flex items-center justify-between gap-2">
                <ActionButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onBackToCart();
                  }}
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Volver a Tu Selección</span>
                </ActionButton>
                <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
                  {cart.reduce((sum, item) => sum + item.quantity, 0)} producto(s)
                </span>
              </div>

              {/* Selector rápido de ciudades principales de Colombia */}
              <div className="p-4 rounded-xl bg-white border border-[#1C1917]/12 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                    <span>Ciudad de entrega en Colombia</span>
                  </label>
                  <span className="font-mono text-[10px] text-[#045743] font-bold">
                    Promesa {shippingEstimate.promiseWindow}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {COLOMBIA_CITIES.map((cityOpt) => {
                    const isActive = selectedCityPreset === cityOpt.id;
                    return (
                      <ActionButton
                        key={cityOpt.id}
                        variant="pill-filter"
                        active={isActive}
                        onClick={() => handleSelectCityPreset(cityOpt.id)}
                        aria-pressed={isActive}
                      >
                        {cityOpt.label}
                      </ActionButton>
                    );
                  })}
                </div>

                {selectedCityPreset === 'Otra ciudad' && (
                  <div className="space-y-1.5 pt-1">
                    <label htmlFor="checkout-city-custom" className="block text-xs font-semibold">
                      Nombre de tu ciudad o municipio
                    </label>
                    <input
                      id="checkout-city-custom"
                      type="text"
                      value={form.city}
                      onChange={(e) => handleFieldChange('city', e.target.value)}
                      onBlur={() => handleFieldBlur('city')}
                      placeholder="Ej. Pereira, Manizales, Chía"
                      aria-invalid={Boolean(errors.city)}
                      className={`w-full min-h-[44px] px-3.5 py-2 text-xs bg-[#F5F1E8] border rounded-xl focus:outline-none ${
                        errors.city
                          ? 'border-[#9E1B32]'
                          : 'border-[#1C1917]/20 focus:border-[#1C1917]'
                      }`}
                    />
                    <p
                      aria-live="polite"
                      className="text-[11px] font-medium text-[#9E1B32] min-h-[16px]"
                    >
                      {errors.city ?? ''}
                    </p>
                  </div>
                )}

                {/* Tarjeta transparente de envío calculado ANTES del pago */}
                <div
                  aria-live="polite"
                  className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                    shippingEstimate.isFreeShipping
                      ? 'bg-[#E8F3ED] border-[#1E3528]/25 text-[#1E3528]'
                      : 'bg-[#F5F1E8] border-[#1C1917]/12 text-[#1C1917]'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    <Truck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{shippingEstimate.shippingStatusLabel}</span>
                  </div>
                  <span className="font-mono text-[10px]">
                    {shippingEstimate.isFreeShipping
                      ? shippingEstimate.unlockReason === 'coupon_enviogratis'
                        ? 'Cupón ENVIOGRATIS activo'
                        : `Superaste ${formatCOP(FREE_SHIPPING_THRESHOLD)}`
                      : `Faltan ${formatCOP(shippingEstimate.amountToFreeShipping)} para envío gratis`}
                  </span>
                </div>
              </div>

              {/* Campos de contacto y dirección con validación inline onBlur */}
              <div className="p-4 rounded-xl bg-white border border-[#1C1917]/12 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label htmlFor="checkout-full-name" className="block text-xs font-semibold">
                      Nombre completo
                    </label>
                    <input
                      id="checkout-full-name"
                      type="text"
                      autoComplete="name"
                      value={form.fullName}
                      onChange={(e) => handleFieldChange('fullName', e.target.value)}
                      onBlur={() => handleFieldBlur('fullName')}
                      placeholder="Ej. Camila Restrepo"
                      aria-invalid={Boolean(errors.fullName)}
                      className={`w-full min-h-[44px] px-3.5 py-2 text-xs bg-[#F5F1E8] border rounded-xl focus:outline-none ${
                        errors.fullName
                          ? 'border-[#9E1B32]'
                          : 'border-[#1C1917]/20 focus:border-[#1C1917]'
                      }`}
                    />
                    <p
                      aria-live="polite"
                      className="text-[11px] font-medium text-[#9E1B32] min-h-[16px]"
                    >
                      {errors.fullName ?? ''}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="checkout-phone" className="block text-xs font-semibold">
                      Celular colombiano (10 dígitos)
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      value={form.phone}
                      onChange={(e) => handleFieldChange('phone', e.target.value)}
                      onBlur={() => handleFieldBlur('phone')}
                      placeholder="300 456 7890"
                      aria-invalid={Boolean(errors.phone)}
                      className={`w-full min-h-[44px] px-3.5 py-2 text-xs font-mono bg-[#F5F1E8] border rounded-xl focus:outline-none ${
                        errors.phone
                          ? 'border-[#9E1B32]'
                          : 'border-[#1C1917]/20 focus:border-[#1C1917]'
                      }`}
                    />
                    <p
                      aria-live="polite"
                      className="text-[11px] font-medium text-[#9E1B32] min-h-[16px]"
                    >
                      {errors.phone ?? ''}
                    </p>
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="checkout-address" className="block text-xs font-semibold">
                    Dirección exacta de entrega
                  </label>
                  <input
                    id="checkout-address"
                    type="text"
                    autoComplete="street-address"
                    value={form.address}
                    onChange={(e) => handleFieldChange('address', e.target.value)}
                    onBlur={() => handleFieldBlur('address')}
                    placeholder="Calle 10 # 43A-20, Apto 301 · Barrio"
                    aria-invalid={Boolean(errors.address)}
                    className={`w-full min-h-[44px] px-3.5 py-2 text-xs bg-[#F5F1E8] border rounded-xl focus:outline-none ${
                      errors.address
                        ? 'border-[#9E1B32]'
                        : 'border-[#1C1917]/20 focus:border-[#1C1917]'
                    }`}
                  />
                  <p
                    aria-live="polite"
                    className="text-[11px] font-medium text-[#9E1B32] min-h-[16px]"
                  >
                    {errors.address ?? ''}
                  </p>
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Resumen compacto del destino */}
              <div className="p-3.5 rounded-xl bg-white border border-[#1C1917]/12 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[#1C1917] truncate">
                    {form.fullName} · {form.phone}
                  </p>
                  <p className="text-[#57534E] truncate">
                    {form.city} — {form.address} ({shippingEstimate.promiseWindow})
                  </p>
                </div>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setStep('shipping')}
                >
                  Editar envío
                </ActionButton>
              </div>

              {/* Tarjetas 1px de método de pago */}
              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#1C1917]">
                  Selecciona método de pago
                </p>
                <div
                  role="radiogroup"
                  aria-label="Métodos de pago en Colombia"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  {PAYMENT_METHOD_OPTIONS.map((opt) => {
                    const selected = form.paymentMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => {
                          haptics.tick();
                          setForm((prev) => ({ ...prev, paymentMethod: opt.id }));
                        }}
                        className={`min-h-[68px] p-4 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-1.5 focus-visible:outline-2 focus-visible:outline-[#1A1816] ${
                          selected
                            ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816]'
                            : 'bg-[#E8E1D3]/65 text-[#1A1816] border-[#1A1816]/15 hover:border-[#1A1816]/40 hover:bg-[#E8E1D3]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold">{opt.title}</span>
                          <span
                            className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${
                              selected
                                ? 'bg-white/15 border-white/25 text-[#F5F1E8]'
                                : 'bg-white/80 border-[#1A1816]/12 text-[#045743]'
                            }`}
                          >
                            {opt.badge}
                          </span>
                        </div>
                        <p
                          className={`text-[11px] leading-snug ${
                            selected ? 'text-[#F5F1E8]/80' : 'text-[#57534E]'
                          }`}
                        >
                          {opt.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Desglose transparente en COP + Sello Escrow */}
              <div className="p-4 rounded-xl bg-white border border-[#1C1917]/12 space-y-2.5 text-xs tabular-nums">
                <div className="flex justify-between text-[#57534E]">
                  <span>
                    Subtotal ({cart.reduce((s, l) => s + l.quantity, 0)} unidades)
                  </span>
                  <span>{formatCOP(subtotal)}</span>
                </div>

                {hasPriceLockItems && (
                  <div className="flex justify-between text-[#045743] font-semibold">
                    <span className="inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" aria-hidden="true" />
                      <span>Tarifa bloqueada PriceLockToken aplicada</span>
                    </span>
                    <span>Activa</span>
                  </div>
                )}

                {discountAmount > 0 && activeCoupon && (
                  <div className="flex justify-between text-[#9E1B32] font-semibold">
                    <span>Cupón {activeCoupon.code}</span>
                    <span>-{formatCOP(discountAmount)}</span>
                  </div>
                )}

                {tier2DiscountAmount > 0 && (
                  <div className="flex justify-between text-[#045743] font-semibold">
                    <span>10% Extra Hito 2 (&gt; $160.000 COP)</span>
                    <span>-{formatCOP(tier2DiscountAmount)}</span>
                  </div>
                )}

                {mysteryBoxClaimed && mysteryGiftName && (
                  <div className="flex justify-between text-[#C84B28] font-semibold">
                    <span>Regalo desbloqueado: {mysteryGiftName}</span>
                    <span>$0</span>
                  </div>
                )}

                <div className="flex justify-between text-[#57534E]">
                  <span>Envío asegurado ({form.city})</span>
                  <span className={shippingEstimate.isFreeShipping ? 'text-[#045743] font-bold' : ''}>
                    {shippingEstimate.isFreeShipping
                      ? '$0 COP — Envío Gratis desbloqueado'
                      : formatCOP(shippingEstimate.shippingCost)}
                  </span>
                </div>

                <div className="pt-2.5 border-t border-[#1C1917]/10 flex justify-between text-base font-bold text-[#1C1917]">
                  <span>Total final</span>
                  <span>{formatCOP(finalTotal)}</span>
                </div>

                <div className="pt-2 flex items-center gap-2 text-[11px] font-semibold text-[#1E3528] bg-[#E8F3ED] border border-[#1E3528]/20 rounded-xl px-3 py-2">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Custodia Escrow: el vendedor solo cobra cuando confirmas recepción
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Pie fijo con 1 único CTA primario por pantalla */}
        {step !== 'confirmed' && cart.length > 0 && (
          <div className="px-5 sm:px-6 py-4 bg-white border-t border-[#1C1917]/12 flex items-center justify-between gap-3">
            {step === 'shipping' ? (
              <>
                <div className="tabular-nums">
                  <p className="text-[10px] font-mono uppercase text-[#57534E]">
                    Total estimado
                  </p>
                  <p className="text-base font-bold text-[#1C1917]">
                    {formatCOP(finalTotal)}
                  </p>
                </div>
                <ActionButton
                  type="submit"
                  form="checkout-step-1-form"
                  variant="primary"
                  size="md"
                >
                  Continuar a Pago Protegido →
                </ActionButton>
              </>
            ) : (
              <>
                <ActionButton
                  variant="ghost"
                  size="md"
                  onClick={() => setStep('shipping')}
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Atrás</span>
                </ActionButton>
                <ActionButton
                  variant="primary"
                  size="md"
                  onClick={handleConfirmOrder}
                  className="flex-1 sm:flex-none bg-[#C84B28] border-[#C84B28] hover:bg-[#B13D1D] hover:border-[#B13D1D]"
                >
                  Confirmar y Proteger Pago · {formatCOP(finalTotal)} COP
                </ActionButton>
              </>
            )}
          </div>
        )}
      </m.div>
    </div>
  );
}
```

### Dashboard y Seguimiento de Pedidos

#### `src/components/DashboardView.tsx`

```tsx
import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Database,
  Download,
  Eye,
  Layers,
  PackageCheck,
  Plus,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { CATEGORIES, formatCOP, PRODUCTS } from '../data/catalog';
import {
  clearAnalyticsData,
  dbRecordToProduct,
  ensureCatalogSeeded,
  restoreBaseCatalog24,
  seedDemoAnalytics,
  seedScaledCatalog200,
  wecomDb,
} from '../db/wecomDb';
import type { CategoryId, ConfirmedOrder } from '../types/store';
import { formatPaymentMethodLabel } from '../utils/checkout';
import { haptics } from '../utils/haptics';
import { buildWecomSnapshot, restoreWecomSnapshot } from '../utils/snapshot';
import { OrderEscrowTracker } from './OrderEscrowTracker';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';

interface DashboardViewProps {
  orders: ConfirmedOrder[];
  onBackToStore: () => void;
  onInspectProduct: (categoryId: CategoryId, productId: string) => void;
  onOpenPublish: () => void;
}

const WEEK_DAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export function DashboardView({
  orders,
  onBackToStore,
  onInspectProduct,
  onOpenPublish,
}: DashboardViewProps) {
  const [busyAction, setBusyAction] = useState<
    'seed' | 'clear' | 'scale200' | 'restore24' | 'export' | 'import' | null
  >(null);
  const [pendingDangerAction, setPendingDangerAction] = useState<
    'clear' | 'restore24' | null
  >(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [snapshotStatus, setSnapshotStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    void ensureCatalogSeeded();
  }, []);

  const dbProducts = useLiveQuery(() => wecomDb.products.toArray(), [], []);
  const dbProductsCount = dbProducts.length;
  const dbEvents = useLiveQuery(() => wecomDb.events.toArray(), [], []);
  const dbOrders = useLiveQuery(
    () => wecomDb.orders.orderBy('createdAt').reverse().toArray(),
    [],
    []
  );
  const dbSearchLogs = useLiveQuery(() => wecomDb.searchLogs.toArray(), [], []);

  const hasAnalyticsData = dbOrders.length > 0 || dbEvents.length > 0;

  const metrics = useMemo(() => {
    const totalSalesCop = dbOrders.reduce((sum, o) => sum + o.totalCop, 0);
    const totalOrders = dbOrders.length;
    const avgTicketCop =
      totalOrders > 0 ? Math.round(totalSalesCop / totalOrders) : 0;

    const viewsCount = dbEvents.filter((e) => e.type === 'view_product').length;
    const checkoutsCount = dbEvents.filter(
      (e) => e.type === 'checkout_completed'
    ).length;
    const conversionPct =
      viewsCount > 0
        ? Math.min(100, Number(((checkoutsCount / viewsCount) * 100).toFixed(1)))
        : 0;

    const couponsApplied = dbEvents.filter(
      (e) => e.type === 'coupon_applied'
    ).length;
    const gamesPlayed = dbEvents.filter((e) => e.type === 'game_played').length;
    const aiInteractions = dbEvents.filter(
      (e) => e.type === 'tryon_used' || e.type === 'visual_search'
    ).length;

    const catCounter = new Map<CategoryId, number>();
    for (const ev of dbEvents) {
      if (ev.category) {
        catCounter.set(ev.category, (catCounter.get(ev.category) ?? 0) + 1);
      }
    }
    let topCategory = CATEGORIES[0];
    let maxCatHits = 0;
    for (const [catId, count] of catCounter.entries()) {
      if (count > maxCatHits) {
        const found = CATEGORIES.find((c) => c.id === catId);
        if (found) {
          topCategory = found;
          maxCatHits = count;
        }
      }
    }

    return {
      totalSalesCop,
      totalOrders,
      avgTicketCop,
      viewsCount,
      conversionPct,
      couponsApplied,
      gamesPlayed,
      aiInteractions,
      topCategory,
      maxCatHits,
    };
  }, [dbEvents, dbOrders]);

  const weeklyBars = useMemo(() => {
    const today = new Date();
    const buckets: Array<{
      key: string;
      day: string;
      amount: number;
      orders: number;
    }> = [];

    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(today);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - offset);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      buckets.push({
        key,
        day: WEEK_DAYS_ES[d.getDay()],
        amount: 0,
        orders: 0,
      });
    }

    const bucketMap = new Map(buckets.map((b) => [b.key, b]));
    for (const ord of dbOrders) {
      const d = new Date(ord.createdAt);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const bucket = bucketMap.get(key);
      if (bucket) {
        bucket.amount += ord.totalCop;
        bucket.orders += 1;
      }
    }

    const maxAmount = Math.max(1, ...buckets.map((b) => b.amount));
    return { buckets, maxAmount };
  }, [dbOrders]);

  const topProducts = useMemo(() => {
    const liveViews = new Map<string, number>();
    const liveAdds = new Map<string, number>();

    for (const ev of dbEvents) {
      if (!ev.productId) continue;
      if (ev.type === 'view_product') {
        liveViews.set(ev.productId, (liveViews.get(ev.productId) ?? 0) + 1);
      } else if (ev.type === 'add_to_cart') {
        liveAdds.set(ev.productId, (liveAdds.get(ev.productId) ?? 0) + 1);
      }
    }

    const sourceList =
      dbProducts.length > 0
        ? dbProducts.map(dbRecordToProduct)
        : PRODUCTS;

    return [...sourceList]
      .map((prod) => ({
        prod,
        views: liveViews.get(prod.id) ?? 0,
        adds: liveAdds.get(prod.id) ?? 0,
      }))
      .sort((a, b) => {
        const scoreA = a.adds * 3 + a.views;
        const scoreB = b.adds * 3 + b.views;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return b.prod.viewsCount - a.prod.viewsCount;
      })
      .slice(0, 5);
  }, [dbEvents, dbProducts]);

  const handleSeedDemo = async () => {
    haptics.tap();
    setBusyAction('seed');
    await seedDemoAnalytics();
    haptics.success();
    setBusyAction(null);
  };

  const handleClearAnalytics = async () => {
    haptics.tick();
    setBusyAction('clear');
    await clearAnalyticsData();
    setPendingDangerAction(null);
    setBusyAction(null);
  };

  const handleScale200 = async () => {
    haptics.tap();
    setBusyAction('scale200');
    await seedScaledCatalog200();
    haptics.success();
    setBusyAction(null);
  };

  const handleRestore24 = async () => {
    haptics.tick();
    setBusyAction('restore24');
    await restoreBaseCatalog24();
    setPendingDangerAction(null);
    setBusyAction(null);
  };

  const handleExportSnapshot = async () => {
    haptics.tap();
    setBusyAction('export');
    try {
      const payload = await buildWecomSnapshot();
      const jsonStr = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wecom-veloza-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setSnapshotStatus({
        ok: true,
        message: `Snapshot exportado (${payload.dexie.products.length} SKUs, ${payload.dexie.orders.length} órdenes).`,
      });
    } catch {
      setSnapshotStatus({
        ok: false,
        message: 'No pudimos generar el archivo Snapshot JSON.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportSnapshot = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusyAction('import');
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const result = await restoreWecomSnapshot(parsed);
      setSnapshotStatus({ ok: result.ok, message: result.message });
      if (result.ok) haptics.reward();
    } catch {
      setSnapshotStatus({
        ok: false,
        message: 'Archivo JSON corrupto o ilegible.',
      });
    } finally {
      setBusyAction(null);
      e.target.value = '';
    }
  };

  return (
    <section className="px-5 sm:px-10 py-8 max-w-[1440px] mx-auto space-y-8 w-full">
      {/* Header: 1 único primary CTA (Volver a la tienda), sin acciones destructivas aquí */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#1C1917]/10 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[#C84B28]">
              IndexedDB · Dexie useLiveQuery
            </p>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-full border border-[#1C1917]/15 text-[#57534E] inline-flex items-center gap-1">
              <Database className="w-3 h-3" aria-hidden="true" />
              <span>{dbProductsCount} SKUs indexados</span>
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-[#1C1917] mt-1">
            WECOM STORE
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={() => {
              haptics.tap();
              onOpenPublish();
            }}
          >
            <Plus className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
            <span>[ + PUBLICAR ]</span>
          </ActionButton>

          <ActionButton
            variant="ghost"
            size="sm"
            loading={busyAction === 'seed'}
            disabled={busyAction !== null}
            onClick={() => void handleSeedDemo()}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
            <span>
              {busyAction === 'seed' ? 'Sembrando...' : 'Sembrar demo'}
            </span>
          </ActionButton>

          <ActionButton variant="primary" size="md" onClick={onBackToStore}>
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Volver a la tienda</span>
          </ActionButton>
        </div>
      </div>

      {/* Tarjetas KPI Conectadas en Vivo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white rounded-2xl border border-[#1C1917]/[0.08] space-y-2">
          <div className="flex items-center justify-between text-xs text-[#57534E]">
            <span>Ventas acumuladas</span>
            <TrendingUp className="w-4 h-4 text-[#1E3528]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-[#1C1917] tabular-nums">
            {formatCOP(metrics.totalSalesCop)}
          </p>
          <p className="text-[11px] font-semibold text-[#1E3528] tabular-nums">
            Ticket promedio: {formatCOP(metrics.avgTicketCop)}
          </p>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-[#1C1917]/[0.08] space-y-2">
          <div className="flex items-center justify-between text-xs text-[#57534E]">
            <span>Órdenes &amp; Conversión</span>
            <PackageCheck className="w-4 h-4 text-[#0F1D3A]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-[#1C1917] tabular-nums">
            {metrics.totalOrders}{' '}
            <span className="text-sm font-semibold text-[#57534E]">
              ({metrics.conversionPct}% conv.)
            </span>
          </p>
          <p className="text-[11px] text-[#57534E] tabular-nums">
            {metrics.viewsCount} vistas de ficha · {orders.length} en sesión
          </p>
        </div>

        <div
          style={{ backgroundColor: metrics.topCategory.bgColor }}
          className="p-5 text-white rounded-2xl space-y-2 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-white/75">
            <span>Categoría líder</span>
            <span className="font-mono">{metrics.topCategory.number}</span>
          </div>
          <p className="text-2xl font-bold">{metrics.topCategory.name}</p>
          <p className="text-[11px] text-white/75 tabular-nums">
            {metrics.maxCatHits > 0
              ? `${metrics.maxCatHits} interacciones registradas`
              : 'Explora fichas para medir demanda'}
          </p>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-[#1C1917]/[0.08] space-y-2">
          <div className="flex items-center justify-between text-xs text-[#57534E]">
            <span>Cupones, Juegos &amp; IA</span>
            <Tag className="w-4 h-4 text-[#C84B28]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-[#1C1917] tabular-nums">
            {metrics.couponsApplied + metrics.gamesPlayed}
          </p>
          <p className="text-[11px] text-[#57534E] tabular-nums">
            {metrics.couponsApplied} cupones · {metrics.gamesPlayed} juegos ·{' '}
            {metrics.aiInteractions} IA ({dbSearchLogs.length} búsquedas)
          </p>
        </div>
      </div>

      {/* Gráfica Semanal + Top Productos */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 bg-white rounded-2xl border border-[#1C1917]/[0.08] flex flex-col justify-between gap-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#1C1917]">
                Ingresos reales últimos 7 días (COP)
              </h2>
              <p className="text-xs text-[#57534E]">
                Actualización automática desde IndexedDB al completar compras
              </p>
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#F5F1E8] text-[#1C1917] tabular-nums shrink-0">
              {formatCOP(metrics.totalSalesCop)}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-3 items-end h-56 pt-4">
            {weeklyBars.buckets.map((bar) => {
              const heightPct =
                bar.amount > 0
                  ? Math.max(10, Math.round((bar.amount / weeklyBars.maxAmount) * 100))
                  : 4;
              const isPeak =
                bar.amount > 0 && bar.amount === weeklyBars.maxAmount;
              return (
                <div
                  key={bar.key}
                  className="flex flex-col items-center justify-end h-full gap-2 group"
                >
                  <span className="text-[10px] font-mono text-[#57534E] opacity-0 group-hover:opacity-100 transition-opacity tabular-nums">
                    {bar.orders} ord
                  </span>
                  <div className="w-full max-w-[44px] h-40 bg-[#F5F1E8] rounded-xl flex items-end overflow-hidden p-1">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-lg transition-all duration-300 ${
                        isPeak
                          ? 'bg-[#C84B28]'
                          : bar.amount > 0
                            ? 'bg-[#1C1917]'
                            : 'bg-[#1C1917]/15'
                      }`}
                    />
                  </div>
                  <span className="text-xs font-semibold text-[#1C1917]">
                    {bar.day}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 p-6 bg-white rounded-2xl border border-[#1C1917]/[0.08] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1C1917]">
              Top Productos (Sesión + Catálogo)
            </h2>
            <Eye className="w-4 h-4 text-[#78716C]" aria-hidden="true" />
          </div>

          <ul className="divide-y divide-[#1C1917]/[0.06]">
            {topProducts.map(({ prod, views, adds }) => {
              const cat = CATEGORIES.find((c) => c.id === prod.categoryId);
              return (
                <li key={prod.id}>
                  <button
                    type="button"
                    onClick={() => onInspectProduct(prod.categoryId, prod.id)}
                    className="w-full min-h-[56px] py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#F5F1E8]/60 px-2 rounded-xl transition-colors cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#C84B28]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl overflow-hidden bg-[#EFECE4] shrink-0">
                        <ResilientImage
                          src={prod.image}
                          alt={prod.name}
                          fallbackTitle={prod.shortLabel}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#1C1917] truncate">
                          {prod.name}
                        </p>
                        <p className="text-[11px] text-[#57534E] tabular-nums">
                          {cat?.name} ·{' '}
                          {views > 0 || adds > 0
                            ? `${views} vistas · ${adds} bolsas`
                            : `${prod.viewsCount.toLocaleString('es-CO')} vistas base`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-bold tabular-nums text-[#1C1917]">
                        {formatCOP(prod.price)}
                      </span>
                      <ArrowUpRight
                        className="w-3.5 h-3.5 text-[#78716C] group-hover:text-[#C84B28]"
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Visor de Órdenes Recientes con Seguimiento Escrow y QR/PIN */}
      <div className="p-6 bg-white rounded-2xl border border-[#1C1917]/[0.08] space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#C84B28]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#1C1917]">
              Órdenes &amp; Custodia Escrow (IndexedDB)
            </h2>
          </div>
          <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
            {dbOrders.length} orden(es)
          </span>
        </div>

        {dbOrders.length === 0 ? (
          <div className="py-8 px-4 rounded-xl bg-[#F5F1E8]/70 border border-[#1C1917]/10 text-center space-y-3">
            <p className="text-xs text-[#57534E]">
              Aún no hay compras guardadas en IndexedDB. Completa una orden en el carrito o siembra datos de demostración.
            </p>
            <ActionButton
              variant="secondary"
              size="sm"
              loading={busyAction === 'seed'}
              onClick={() => void handleSeedDemo()}
            >
              Sembrar datos de demostración
            </ActionButton>
          </div>
        ) : (
          <div
            data-lenis-prevent
            className="max-h-[540px] overflow-y-auto divide-y divide-[#1C1917]/[0.08]"
          >
            {dbOrders.map((ord, idx) => {
              const isExpanded =
                expandedOrderId === ord.id ||
                (expandedOrderId === null && idx === 0);
              const escrowState = ord.escrowStatus ?? 'HELD_IN_ESCROW';
              return (
                <div key={ord.id} className="py-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[#1C1917]">
                          {ord.id}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#ECE6DA] text-[10px] font-semibold uppercase">
                          {formatPaymentMethodLabel(ord.paymentMethod)}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#E8F3ED] text-[#1E3528] font-mono text-[10px] font-bold inline-flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                          <span>{escrowState}</span>
                        </span>
                        {ord.couponCode && (
                          <span className="px-2 py-0.5 rounded-full bg-[#FDECE8] text-[#C84B28] font-mono text-[10px] font-bold">
                            {ord.couponCode}
                          </span>
                        )}
                        <span className="text-[#57534E]">
                          {ord.customerCity} · {ord.displayDate}
                        </span>
                      </div>
                      <p className="text-[#57534E] truncate">
                        {ord.items
                          .map((it) => `${it.quantity}× ${it.productName}`)
                          .join(' · ')}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 tabular-nums">
                      <div className="text-left sm:text-right">
                        <p className="font-bold text-sm text-[#1C1917]">
                          {formatCOP(ord.totalCop)}
                        </p>
                        {ord.discountCop > 0 && (
                          <p className="text-[11px] text-[#045743]">
                            Ahorro -{formatCOP(ord.discountCop)}
                          </p>
                        )}
                      </div>

                      <ActionButton
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          setExpandedOrderId(isExpanded ? '__none__' : ord.id)
                        }
                        aria-expanded={isExpanded}
                      >
                        <span>Escrow</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </ActionButton>
                    </div>
                  </div>

                  {isExpanded && <OrderEscrowTracker order={ord} />}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Portabilidad de Datos (Exportar / Importar Snapshot JSON) */}
      <div className="p-5 bg-white rounded-2xl border border-[#1C1917]/[0.08] space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743] flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Portabilidad de Datos · 100% Local</span>
            </p>
            <p className="text-sm font-semibold text-[#1C1917]">
              Respalda o restaura catálogo, favoritos, órdenes Escrow y gamificación
            </p>
            <p className="text-xs text-[#57534E]">
              Incluye Dexie (products, orders, events, favorites) y ec_gamify_v1 en un único archivo .json validado.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <ActionButton
              variant="secondary"
              size="sm"
              loading={busyAction === 'export'}
              disabled={busyAction !== null}
              onClick={() => void handleExportSnapshot()}
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Exportar Snapshot .json</span>
            </ActionButton>

            <label className="min-h-[44px] sm:min-h-[36px] px-4 py-2 rounded-md border border-[#1A1816]/20 bg-transparent hover:border-[#1A1816]/50 hover:bg-[#ECE6DA] text-[#1A1816] text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer focus-within:outline-2 focus-within:outline-[#1A1816]">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Importar Snapshot</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleImportSnapshot(e)}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {snapshotStatus && (
          <p
            role="status"
            aria-live="polite"
            className={`text-xs font-semibold px-3 py-2 rounded-xl border ${
              snapshotStatus.ok
                ? 'bg-[#E8F3ED] text-[#1E3528] border-[#1E3528]/20'
                : 'bg-[#9E1B32]/10 text-[#9E1B32] border-[#9E1B32]/25'
            }`}
          >
            {snapshotStatus.message}
          </p>
        )}
      </div>

      {/* Tarjeta inferior separada: Utilidades de Sistema y Acciones de Riesgo (confirmación simple) */}
      <div className="p-6 bg-white rounded-2xl border border-[#1C1917]/15 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#C84B28] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Utilidades de Sistema · Escala &amp; Mantenimiento</span>
            </p>
            <p className="text-sm font-semibold text-[#1C1917]">
              Catálogo activo: {dbProductsCount} SKUs indexados (
              {dbProductsCount > 24 ? 'Modo Escala 200+ SKUs' : 'Catálogo Base 24 SKUs'})
            </p>
            <p className="text-xs text-[#57534E]">
              Expande a 216 SKUs para pruebas de rendimiento o administra el reinicio controlado de IndexedDB.
            </p>
          </div>

          <ActionButton
            variant="secondary"
            size="sm"
            loading={busyAction === 'scale200'}
            disabled={busyAction !== null || dbProductsCount >= 200}
            onClick={() => void handleScale200()}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {busyAction === 'scale200'
                ? 'Poblando...'
                : 'Poblar catálogo a 200+ SKUs'}
            </span>
          </ActionButton>
        </div>

        {/* Zona de peligro separada >= 16px (pt-4 mt-4 border-t) */}
        <div className="pt-4 mt-4 border-t border-[#D9381E]/20 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-[#D9381E] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Zona de reinicio de datos locales</span>
              </p>
              <p className="text-[11px] text-[#57534E]">
                Estas acciones eliminan métricas o restauran el catálogo base de 24 piezas en tu navegador.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <ActionButton
                variant="danger"
                size="sm"
                loading={busyAction === 'restore24'}
                disabled={busyAction !== null || dbProductsCount <= 24}
                onClick={() => setPendingDangerAction('restore24')}
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Restaurar 24 SKUs</span>
              </ActionButton>

              <ActionButton
                variant="danger"
                size="sm"
                loading={busyAction === 'clear'}
                disabled={busyAction !== null || !hasAnalyticsData}
                onClick={() => setPendingDangerAction('clear')}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Limpiar analítica</span>
              </ActionButton>
            </div>
          </div>

          {pendingDangerAction && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-[#FDECE8] border border-[#D9381E]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <p className="text-xs font-semibold text-[#1C1917]">
                {pendingDangerAction === 'clear'
                  ? '¿Confirmas eliminar todas las órdenes, eventos y búsquedas guardadas en IndexedDB?'
                  : '¿Confirmas restaurar el catálogo a los 24 SKUs base (se eliminarán SKUs escalados/publicados)?'}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <ActionButton
                  variant="ghost"
                  size="sm"
                  disabled={busyAction !== null}
                  onClick={() => setPendingDangerAction(null)}
                >
                  Cancelar
                </ActionButton>
                <ActionButton
                  variant="danger"
                  size="sm"
                  loading={busyAction === pendingDangerAction}
                  onClick={() =>
                    void (pendingDangerAction === 'clear'
                      ? handleClearAnalytics()
                      : handleRestore24())
                  }
                >
                  Confirmar
                </ActionButton>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
```

#### `src/components/OrderEscrowTracker.tsx`

```tsx
import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {
  updateOrderEscrowStatus,
  verifyAndReleaseEscrow,
  type DbOrderRecord,
} from '../db/wecomDb';
import type { EscrowStatus } from '../types/store';
import { haptics } from '../utils/haptics';
import {
  buildDeterministicQrMatrix,
  generateDeterministicPin,
} from '../utils/qrSvg';
import { ActionButton } from './ui/ActionButton';

interface OrderEscrowTrackerProps {
  order: DbOrderRecord;
}

const TIMELINE_STEPS: Array<{ status: EscrowStatus; label: string }> = [
  { status: 'HELD_IN_ESCROW', label: 'Custodia Escrow' },
  { status: 'IN_TRANSIT', label: 'En Tránsito' },
  { status: 'DELIVERY_PIN_READY', label: 'PIN & QR Listos' },
  { status: 'RELEASED', label: 'Fondos Liberados' },
];

function getStepIndex(status: EscrowStatus): number {
  const idx = TIMELINE_STEPS.findIndex((s) => s.status === status);
  return idx >= 0 ? idx : 1;
}

export function OrderEscrowTracker({ order }: OrderEscrowTrackerProps) {
  const status: EscrowStatus = order.escrowStatus ?? 'HELD_IN_ESCROW';
  const pin = order.deliveryPin || generateDeterministicPin(order.id);
  const [pinInput, setPinInput] = useState('');
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const qrMatrix = useMemo(
    () => buildDeterministicQrMatrix(`${order.id}:${pin}:WECOM-ESCROW`),
    [order.id, pin]
  );

  const activeIdx = getStepIndex(status);
  const isDispute = status === 'DISPUTE_FROZEN';
  const isReleased = status === 'RELEASED';

  const handleSimulateArrival = async () => {
    setBusy(true);
    setFeedback(null);
    const nextStatus: EscrowStatus =
      status === 'HELD_IN_ESCROW' ? 'IN_TRANSIT' : 'DELIVERY_PIN_READY';
    await updateOrderEscrowStatus(order.id, nextStatus);
    haptics.tick();
    setFeedback({
      ok: true,
      message:
        nextStatus === 'IN_TRANSIT'
          ? 'Orden despachada en ruta nacional.'
          : 'Orden en destino. PIN y QR disponibles para liberar Escrow.',
    });
    setBusy(false);
  };

  const handleReleaseEscrow = async (candidatePin?: string) => {
    setBusy(true);
    setFeedback(null);
    const value = (candidatePin ?? pinInput).trim() || pin;
    const res = await verifyAndReleaseEscrow(order.id, value);
    if (res.ok) {
      haptics.success();
      setPinInput('');
    } else {
      haptics.tick();
    }
    setFeedback({ ok: res.ok, message: res.message });
    setBusy(false);
  };

  const handleToggleDispute = async () => {
    setBusy(true);
    setFeedback(null);
    const nextStatus: EscrowStatus = isDispute
      ? 'HELD_IN_ESCROW'
      : 'DISPUTE_FROZEN';
    await updateOrderEscrowStatus(order.id, nextStatus);
    haptics.tick();
    setFeedback({
      ok: nextStatus !== 'DISPUTE_FROZEN',
      message:
        nextStatus === 'DISPUTE_FROZEN'
          ? 'Disputa de prueba abierta: fondos congelados preventivamente.'
          : 'Disputa cerrada: custodia reanudada en HELD_IN_ESCROW.',
    });
    setBusy(false);
  };

  return (
    <div className="mt-3 p-4 rounded-xl bg-[#F5F1E8] border border-[#1C1917]/12 space-y-4 text-[#1C1917]">
      {/* Estado Actual */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isDispute ? (
            <AlertOctagon className="w-4 h-4 text-[#9E1B32]" aria-hidden="true" />
          ) : isReleased ? (
            <CheckCircle2 className="w-4 h-4 text-[#1E3528]" aria-hidden="true" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-[#C84B28]" aria-hidden="true" />
          )}
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider">
            Escrow · {status}
          </span>
        </div>

        <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-white border border-[#1C1917]/15">
          PIN: <strong>{pin}</strong>
        </span>
      </div>

      {/* Línea de Tiempo 1px */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {TIMELINE_STEPS.map((step, idx) => {
          const completed = !isDispute && idx <= activeIdx;
          return (
            <div
              key={step.status}
              className={`p-2 rounded-lg border text-[11px] transition-colors ${
                isDispute
                  ? 'border-[#9E1B32]/25 bg-white/60 text-[#57534E]'
                  : completed
                    ? 'border-[#1E3528]/35 bg-white text-[#1C1917] font-semibold'
                    : 'border-[#1C1917]/10 bg-white/40 text-[#57534E]'
              }`}
            >
              <span className="font-mono text-[9px] block opacity-70">
                0{idx + 1}
              </span>
              <span className="truncate block">{step.label}</span>
            </div>
          );
        })}
      </div>

      {/* QR SVG Determinístico + Validación de PIN */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3 rounded-xl bg-white border border-[#1C1917]/10">
        <div
          className="p-2 rounded-lg bg-white border border-[#1C1917]/15 shrink-0"
          aria-label={`Código QR de entrega Escrow para orden ${order.id}`}
        >
          <svg
            width={84}
            height={84}
            viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
            shapeRendering="crispEdges"
            role="img"
            aria-label={`QR PIN ${pin}`}
          >
            <rect
              width={qrMatrix.length}
              height={qrMatrix.length}
              fill="#FFFFFF"
            />
            {qrMatrix.map((row, r) =>
              row.map((cell, c) =>
                cell ? (
                  <rect
                    key={`${r}-${c}`}
                    x={c}
                    y={r}
                    width={1}
                    height={1}
                    fill="#1C1917"
                  />
                ) : null
              )
            )}
          </svg>
        </div>

        <div className="flex-1 space-y-2.5 min-w-0 w-full">
          <p className="text-[11px] text-[#57534E] leading-relaxed">
            Escanea este QR determinístico o ingresa el PIN de 6 dígitos al
            recibir para liberar los fondos retenidos en Escrow.
          </p>

          {!isReleased && (
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder={`PIN (${pin})`}
                aria-label="PIN de entrega de 6 dígitos"
                className="w-36 min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 text-xs font-mono bg-[#F5F1E8] border border-[#1A1816]/20 rounded-md focus:outline-none focus:border-[#1A1816]"
              />
              <ActionButton
                variant="primary"
                size="sm"
                disabled={busy}
                onClick={() => void handleReleaseEscrow()}
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Validar PIN y liberar Escrow</span>
              </ActionButton>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1A1816]/10">
            {!isReleased && !isDispute && status !== 'DELIVERY_PIN_READY' && (
              <ActionButton
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => void handleSimulateArrival()}
              >
                <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Simular llegada</span>
              </ActionButton>
            )}

            {!isReleased && (
              <ActionButton
                variant="danger"
                size="sm"
                disabled={busy}
                onClick={() => void handleToggleDispute()}
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {isDispute
                    ? 'Resolver disputa de prueba'
                    : 'Abrir disputa de prueba'}
                </span>
              </ActionButton>
            )}
          </div>

          {feedback && (
            <p
              role="status"
              aria-live="polite"
              className={`text-[11px] font-semibold ${
                feedback.ok ? 'text-[#1E3528]' : 'text-[#9E1B32]'
              }`}
            >
              {feedback.message}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
```

