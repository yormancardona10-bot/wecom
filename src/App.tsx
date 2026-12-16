import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { registerSW } from 'virtual:pwa-register';
import { useAuthSession } from './hooks/useAuthSession';
import { useCatalogProducts } from './hooks/useCatalogProducts';
import { filterCatalogProducts, useStore } from './hooks/useStore';
import { useGamificationStore } from './hooks/useGamificationStore';
import { CATEGORIES, formatCOP } from './data/catalog';
import { getOfficialStoreById } from './data/officialStores';
import { ensureCatalogSeeded, wecomDb } from './db/wecomDb';
import type {
  CategoryId,
  OfficialStoreId,
  PriceLockToken,
  Product,
  QuickFilterType,
} from './types/store';
import { SmoothScrollProvider } from './components/SmoothScrollProvider';
import { resolveSkuDeepLink } from './utils/promoAudioSynth';
import {
  buildDynamicSubfilters,
  type SortOptionId,
  type SubfilterId,
} from './utils/subcategoryFilters';
import { runViewTransition } from './utils/viewTransition';
import { haptics } from './utils/haptics';
import { toggleFavoriteInDb } from './utils/watchlist';
import { SlimRail } from './components/SlimRail';
import { CompactHeader } from './components/CompactHeader';
import { EditorialColumnsGrid } from './components/EditorialColumnsGrid';
import { OfflineStatusBanner } from './components/PWAInstallButton';
import { LiveSocialProofToast } from './components/LiveSocialProofToast';
import { CompareTray } from './components/CompareTray';
import { PerfDiagnosticsOverlay } from './components/PerfDiagnosticsOverlay';
import {
  EditorialToastViewport,
  pushEditorialToast,
} from './components/ui/EditorialToast';
import type { HelpConciergeTab } from './components/HelpConciergeDrawer';
import type { MessagesModalTarget } from './components/MessagesCenterModal';

const VelozaFlashGrid = lazy(() =>
  import('./components/VelozaFlashGrid').then((m) => ({
    default: m.VelozaFlashGrid,
  }))
);
const CategoryImmersionView = lazy(() =>
  import('./components/CategoryImmersionView').then((m) => ({
    default: m.CategoryImmersionView,
  }))
);
const DashboardView = lazy(() =>
  import('./components/DashboardView').then((m) => ({
    default: m.DashboardView,
  }))
);
const CommandPaletteModal = lazy(() =>
  import('./components/CommandPaletteModal').then((m) => ({
    default: m.CommandPaletteModal,
  }))
);
const GamificationHubModal = lazy(() =>
  import('./components/GamificationHubModal').then((m) => ({
    default: m.GamificationHubModal,
  }))
);
const MysteryBoxModal = lazy(() =>
  import('./components/MysteryBoxModal').then((m) => ({
    default: m.MysteryBoxModal,
  }))
);
const CartDrawer = lazy(() =>
  import('./components/CartDrawer').then((m) => ({
    default: m.CartDrawer,
  }))
);
const CheckoutFlowModal = lazy(() =>
  import('./components/CheckoutFlowModal').then((m) => ({
    default: m.CheckoutFlowModal,
  }))
);
const HelpConciergeDrawer = lazy(() =>
  import('./components/HelpConciergeDrawer').then((m) => ({
    default: m.HelpConciergeDrawer,
  }))
);
const WelcomeModal = lazy(() =>
  import('./components/WelcomeModal').then((m) => ({
    default: m.WelcomeModal,
  }))
);
const CompareModal = lazy(() =>
  import('./components/CompareModal').then((m) => ({
    default: m.CompareModal,
  }))
);
const BundleBuilderModal = lazy(() =>
  import('./components/BundleBuilderModal').then((m) => ({
    default: m.BundleBuilderModal,
  }))
);
const SellerPublishModal = lazy(() =>
  import('./components/SellerPublishModal').then((m) => ({
    default: m.SellerPublishModal,
  }))
);
const WatchlistModal = lazy(() =>
  import('./components/WatchlistModal').then((m) => ({
    default: m.WatchlistModal,
  }))
);
const OfficialStoresModal = lazy(() =>
  import('./components/OfficialStoresModal').then((m) => ({
    default: m.OfficialStoresModal,
  }))
);
const PromoStudioModal = lazy(() =>
  import('./components/PromoStudioModal').then((m) => ({
    default: m.PromoStudioModal,
  }))
);
const AuthPortalModal = lazy(() =>
  import('./components/AuthPortalModal').then((m) => ({
    default: m.AuthPortalModal,
  }))
);
const MerchantWorkspaceView = lazy(() =>
  import('./components/MerchantWorkspaceView').then((m) => ({
    default: m.MerchantWorkspaceView,
  }))
);
const MessagesCenterModal = lazy(() =>
  import('./components/MessagesCenterModal').then((m) => ({
    default: m.MessagesCenterModal,
  }))
);

function EditorialViewFallback() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando vista WECOM"
      className="flex-1 min-h-[65vh] bg-[#F5F1E8] border-t border-[#1C1917]/[0.08] flex items-center justify-center px-6"
    >
      <div className="px-4 py-2 border border-[#1C1917]/15 rounded-md font-mono text-[11px] uppercase tracking-widest text-[#57534E]">
        Cargando vista editorial...
      </div>
    </div>
  );
}

type ViewMode =
  | { kind: 'store' }
  | { kind: 'immersion'; categoryId: CategoryId; productId?: string }
  | { kind: 'dashboard' }
  | { kind: 'merchant' };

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
  const auth = useAuthSession();

  const [view, setView] = useState<ViewMode>({ kind: 'store' });
  const [editorialPage, setEditorialPage] = useState<1 | 2>(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilterType>('all');
  const [catalogSubfilter, setCatalogSubfilter] = useState<SubfilterId>('all');
  const [catalogSortBy, setCatalogSortBy] = useState<SortOptionId>('curated');

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWelcomeOpen, setIsWelcomeOpen] = useState(false);
  const [isAuthPortalOpen, setIsAuthPortalOpen] = useState(false);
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
  const [isMessagesOpen, setIsMessagesOpen] = useState(false);
  const [messagesTarget, setMessagesTarget] =
    useState<MessagesModalTarget | null>(null);
  const [promoTargetProduct, setPromoTargetProduct] = useState<Product | null>(
    null
  );
  const [skuHandled, setSkuHandled] = useState(false);

  const dbFavorites = useLiveQuery(() => wecomDb.favorites.toArray(), [], []);
  const dbConversations = useLiveQuery(
    () => wecomDb.conversations.toArray(),
    [],
    []
  );
  const activeWishlistIds = useMemo(
    () => dbFavorites.map((f) => f.productId),
    [dbFavorites]
  );
  const unreadMessagesCount = useMemo(
    () =>
      dbConversations.reduce(
        (sum, conv) =>
          sum + (auth.isMerchant ? conv.unreadSeller : conv.unreadBuyer),
        0
      ),
    [dbConversations, auth.isMerchant]
  );

  const openMessagesCenter = (target?: MessagesModalTarget) => {
    setMessagesTarget(target ?? null);
    setIsMessagesOpen(true);
  };

  const handleToggleFavorite = (product: Product) => {
    void toggleFavoriteInDb(product).then(({ saved }) => {
      pushEditorialToast({
        title: saved ? 'Guardado en Favoritos' : 'Retirado de Favoritos',
        description: product.shortLabel,
        tone: saved ? 'success' : 'info',
        actionLabel: saved ? 'Ver Favoritos' : undefined,
        onAction: saved ? () => setIsWatchlistOpen(true) : undefined,
      });
    });
  };

  const handleApplyCoupon = (rawCode: string) => {
    const res = store.validateAndApplyCoupon(rawCode);
    pushEditorialToast({
      title: res.ok ? `Cupón ${rawCode.trim().toUpperCase()}` : 'Cupón no válido',
      description: res.message,
      tone: res.ok ? 'success' : 'warning',
    });
    return res;
  };

  const handleLockPrice = (token: PriceLockToken) => {
    store.lockPrice(token);
    pushEditorialToast({
      title: 'Precio protegido por 15 min',
      description: `${token.tokenId} · ${formatCOP(token.lockedUnitPriceCop)} (-${token.discountPct}%)`,
      tone: 'warning',
    });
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
    pushEditorialToast({
      title: `Set de ${selectedProducts.length} piezas agregado`,
      description: `Cupón ${couponCode} (-12% editorial) aplicado`,
      tone: 'success',
    });
    setIsCartOpen(true);
  };

  const handleLogout = () => {
    auth.logout();
    pushEditorialToast({
      title: 'Sesión cerrada',
      description: 'Puedes volver a ingresar cuando quieras.',
      tone: 'info',
    });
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

  // Deep-link automático por parámetro ?sku=<id> desde Flyers QR / Reels compartidos
  useEffect(() => {
    if (skuHandled || typeof window === 'undefined') return;
    const matched = resolveSkuDeepLink(window.location.search, catalogProducts);
    if (matched) {
      setView({
        kind: 'immersion',
        categoryId: matched.categoryId,
        productId: matched.id,
      });
      setSkuHandled(true);
    }
  }, [catalogProducts, skuHandled]);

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
    selectedStoreId !== null ||
    catalogSortBy !== 'curated';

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

  const catalogFacets = useMemo(
    () => buildDynamicSubfilters(filteredProducts),
    [filteredProducts]
  );

  const effectiveCatalogSubfilter = useMemo<SubfilterId>(() => {
    return catalogFacets.some((f) => f.id === catalogSubfilter)
      ? catalogSubfilter
      : 'all';
  }, [catalogFacets, catalogSubfilter]);

  const contextBreadcrumb = useMemo(() => {
    if (view.kind === 'immersion') {
      const cat = CATEGORIES.find((c) => c.id === view.categoryId);
      return cat ? `Inicio / ${cat.name}` : 'Inicio / Colección';
    }
    if (view.kind === 'merchant') return 'Inicio / Mi Comercio';
    if (view.kind === 'dashboard') return 'Inicio / Analítica';
    if (selectedStoreId) {
      return `Inicio / ${getOfficialStoreById(selectedStoreId)?.name ?? 'Tienda Oficial'}`;
    }
    if (searchQuery.trim()) return `Inicio / “${searchQuery.trim()}”`;
    if (quickFilter !== 'all') return `Inicio / ${FILTER_TITLES[quickFilter]}`;
    if (catalogSortBy !== 'curated') return 'Inicio / Catálogo WECOM';
    return 'Edición Veloza';
  }, [view, selectedStoreId, searchQuery, quickFilter, catalogSortBy]);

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
      setCatalogSubfilter('all');
      setCatalogSortBy('curated');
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
              points={gamify.points}
              unreadMessagesCount={unreadMessagesCount}
              authSession={auth.session}
              pendingRewardsCount={
                (!gamify.hasSpunWheelToday ? 1 : 0) +
                (!gamify.hasScratchedToday ? 1 : 0) +
                (!gamify.hasPlayedFlashToday ? 1 : 0) +
                (!gamify.hasCheckedInToday ? 1 : 0)
              }
              activeView={
                view.kind === 'merchant'
                  ? 'merchant'
                  : view.kind === 'dashboard'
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
              onOpenAuthPortal={() => setIsAuthPortalOpen(true)}
              onOpenMerchantWorkspace={() => {
                runViewTransition(() => setView({ kind: 'merchant' }));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenMessages={() => openMessagesCenter()}
              onLogout={handleLogout}
              onOpenCart={() => setIsCartOpen(true)}
              onOpenDashboard={() => setView({ kind: 'dashboard' })}
              onOpenPublish={() => setIsPublishOpen(true)}
              onOpenHelp={() => {
                setHelpInitialTab('faq');
                setIsHelpOpen(true);
              }}
            />

            {/* Cabecera Compacta de 2 Niveles (<= 104px, Smart Hide-on-Scroll) */}
            <CompactHeader
              query={searchQuery}
              quickFilter={quickFilter}
              selectedStoreId={selectedStoreId}
              isCategoryContext={view.kind === 'immersion' || isFilteredMode}
              contextBreadcrumb={contextBreadcrumb}
              points={gamify.points}
              pendingRewardsCount={
                (!gamify.hasSpunWheelToday ? 1 : 0) +
                (!gamify.hasScratchedToday ? 1 : 0) +
                (!gamify.hasPlayedFlashToday ? 1 : 0) +
                (!gamify.hasCheckedInToday ? 1 : 0)
              }
              favoritesCount={activeWishlistIds.length}
              cartCount={store.totalItems}
              subtotal={store.subtotal}
              authSession={auth.session}
              unreadMessagesCount={unreadMessagesCount}
              unifiedBar={{
                facets: isFilteredMode && view.kind === 'store' ? catalogFacets : [],
                activeSubfilter: effectiveCatalogSubfilter,
                sortBy: catalogSortBy,
                selectedCollectionId:
                  view.kind === 'immersion' ? view.categoryId : 'all',
                onSelectSubfilter: (subId) => {
                  setCatalogSubfilter(subId);
                  if (view.kind !== 'store') setView({ kind: 'store' });
                },
                onChangeSort: (nextSort) => {
                  setCatalogSortBy(nextSort);
                  if (view.kind !== 'store') setView({ kind: 'store' });
                },
                onSelectCollection: (catId) => {
                  if (catId === 'all') {
                    resetToEditorialHome();
                  } else {
                    openCategoryImmersion(catId);
                  }
                },
              }}
              onGoHome={resetToEditorialHome}
              onOpenToolsMenu={() => setIsToolsMenuOpen(true)}
              onOpenOfficialStores={() => setIsOfficialStoresOpen(true)}
              onOpenSearchPalette={() => setIsSearchPaletteOpen(true)}
              onOpenRewardsHub={() => setIsRewardsHubOpen(true)}
              onOpenWatchlist={() => setIsWatchlistOpen(true)}
              onOpenProfile={() => setIsWelcomeOpen(true)}
              onOpenAuthPortal={() => setIsAuthPortalOpen(true)}
              onOpenMessages={() => openMessagesCenter()}
              onOpenMerchantWorkspace={() => {
                runViewTransition(() => setView({ kind: 'merchant' }));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onLogout={handleLogout}
              onOpenCart={() => setIsCartOpen(true)}
              onFilterChange={(f) => {
                haptics.tick();
                runViewTransition(() => {
                  setSelectedStoreId(null);
                  setCatalogSubfilter('all');
                  setQuickFilter(f);
                  if (f === 'all') {
                    setSearchQuery('');
                    setCatalogSortBy('curated');
                  }
                  if (view.kind !== 'store') setView({ kind: 'store' });
                });
              }}
            />

            {/* Área Principal */}
            <main className="flex-1 flex flex-col">
              {view.kind === 'merchant' ? (
                <Suspense fallback={<EditorialViewFallback />}>
                  <MerchantWorkspaceView
                    authSession={auth.session}
                    unreadMessagesCount={unreadMessagesCount}
                    onBackToStore={resetToEditorialHome}
                    onOpenPublish={() => setIsPublishOpen(true)}
                    onOpenDashboardAnalytics={() => setView({ kind: 'dashboard' })}
                    onOpenMessages={(opts) => openMessagesCenter(opts)}
                  />
                </Suspense>
              ) : view.kind === 'dashboard' ? (
                <Suspense fallback={<EditorialViewFallback />}>
                  <DashboardView
                    onBackToStore={resetToEditorialHome}
                    onInspectProduct={(catId, prodId) =>
                      openCategoryImmersion(catId, prodId)
                    }
                    onOpenPublish={() => setIsPublishOpen(true)}
                    onOpenPromoStudio={(prod) => setPromoTargetProduct(prod)}
                  />
                </Suspense>
              ) : view.kind === 'immersion' ? (
                <Suspense fallback={<EditorialViewFallback />}>
                  <CategoryImmersionView
                    categoryId={view.categoryId}
                    initialProductId={view.productId}
                    catalogProducts={catalogProducts}
                    wishlist={activeWishlistIds}
                    compareIds={store.compareIds}
                    getRemainingStock={store.getRemainingStock}
                    getActivePriceLock={store.getActivePriceLock}
                    onLockPrice={handleLockPrice}
                    onToggleCompare={store.toggleCompare}
                    onOpenBundleBuilder={(prodId) => {
                      setBundleInitialProductId(prodId);
                      setIsBundleOpen(true);
                    }}
                    onOpenPromoStudio={(prod) => setPromoTargetProduct(prod)}
                    onBack={() => setView({ kind: 'store' })}
                    onAddToCart={store.addToCart}
                    onToggleWishlist={handleToggleFavorite}
                    onOpenCart={() => setIsCartOpen(true)}
                  />
                </Suspense>
              ) : isFilteredMode ? (
                <Suspense fallback={<EditorialViewFallback />}>
                    <VelozaFlashGrid
                      products={filteredProducts}
                      catalogProducts={catalogProducts}
                      selectedStoreId={selectedStoreId}
                      compareIds={store.compareIds}
                      wishlist={activeWishlistIds}
                      activeSubfilter={effectiveCatalogSubfilter}
                      sortBy={catalogSortBy}
                      hideEmbeddedSubcategoryBar
                      onChangeSubfilter={setCatalogSubfilter}
                      onChangeSort={setCatalogSortBy}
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
                      onQuickAdd={(prodId, varId) => {
                        store.addToCart(prodId, varId, 1);
                        const addedProd = productMap.get(prodId);
                        pushEditorialToast({
                          title: '¡Agregado a Tu Selección!',
                          description: addedProd?.shortLabel ?? 'Pieza añadida',
                          tone: 'success',
                          actionLabel: 'Ver bolsa',
                          onAction: () => setIsCartOpen(true),
                        });
                      }}
                      onResetToEditorial={resetToEditorialHome}
                    />
                  </Suspense>
              ) : (
                <EditorialColumnsGrid
                  page={editorialPage}
                  catalogProducts={catalogProducts}
                  onPageChange={(nextPage) => {
                    if (nextPage === editorialPage) return;
                    haptics.tick();
                    runViewTransition(() => setEditorialPage(nextPage));
                  }}
                  onExploreCategory={(catId, prodId) =>
                    openCategoryImmersion(catId, prodId)
                  }
                />
              )}
            </main>

            {/* Command Palette (Ctrl+K) */}
            {isSearchPaletteOpen && (
              <Suspense fallback={null}>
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
                    handleApplyCoupon(code);
                    setIsCartOpen(true);
                  }}
                />
              </Suspense>
            )}

            {/* Hub de Gamificación (Ruleta Veloza, Atrapa Cupones, Raspa y Gana, Racha 7 Días, Mis Premios) */}
            {isRewardsHubOpen && (
              <Suspense fallback={null}>
                <GamificationHubModal
                  isOpen={isRewardsHubOpen}
                  points={gamify.points}
                  streakCount={gamify.streakCount}
                  hasCheckedInToday={gamify.hasCheckedInToday}
                  hasScratchedToday={gamify.hasScratchedToday}
                  lastScratchPrize={gamify.lastScratchPrize}
                  hasPlayedFlashToday={gamify.hasPlayedFlashToday}
                  hasSpunWheelToday={gamify.hasSpunWheelToday}
                  lastWheelPrize={gamify.lastWheelPrize}
                  catchBestScore={gamify.catchBestScore}
                  cartSubtotal={store.subtotal}
                  unlockedCoupons={gamify.unlockedCoupons}
                  activeCouponCode={store.activeCoupon?.code ?? null}
                  onClose={() => setIsRewardsHubOpen(false)}
                  onClaimCheckIn={gamify.claimDailyCheckIn}
                  onCompleteScratch={gamify.completeScratch}
                  onFinishFlashGame={gamify.completeFlashGame}
                  onCompleteWheelSpin={gamify.completeWheelSpin}
                  onApplyCoupon={(code) => {
                    handleApplyCoupon(code);
                    setIsCartOpen(true);
                  }}
                />
              </Suspense>
            )}

            {/* Caja Misteriosa (Hito 3 >= $250.000 o Racha Día 3+) */}
            {isMysteryBoxOpen && (
              <Suspense fallback={null}>
                <MysteryBoxModal
                  isOpen={isMysteryBoxOpen}
                  alreadyClaimed={gamify.mysteryBoxClaimed}
                  claimedGiftName={gamify.mysteryGiftName}
                  onClose={() => setIsMysteryBoxOpen(false)}
                  onClaimBox={gamify.claimMysteryBox}
                  onApplyCoupon={(code) => {
                    handleApplyCoupon(code);
                    setIsCartOpen(true);
                  }}
                />
              </Suspense>
            )}

            {/* Drawer "Tu Selección" con Barra Escalonada */}
            {isCartOpen && (
              <Suspense fallback={null}>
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
                  onApplyCoupon={handleApplyCoupon}
                  onRemoveCoupon={store.removeCoupon}
                  onSubmitOrder={store.submitOrder}
                  onTierCrossed={gamify.markTierCelebrated}
                  onOpenMysteryBox={() => setIsMysteryBoxOpen(true)}
                  onOpenCheckout={() => setIsCheckoutOpen(true)}
                />
              </Suspense>
            )}

            {/* Checkout Progresivo en 2 Pasos (Baymard UX) */}
            {isCheckoutOpen && (
              <Suspense fallback={null}>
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
              </Suspense>
            )}

            {/* Concierge de Ayuda y Mediación In-App (Cero WhatsApp Externo) */}
            {isHelpOpen && (
              <Suspense fallback={null}>
                <HelpConciergeDrawer
                  isOpen={isHelpOpen}
                  initialTab={helpInitialTab}
                  onClose={() => setIsHelpOpen(false)}
                  onApplyCoupon={(code) => {
                    handleApplyCoupon(code);
                    setIsCartOpen(true);
                  }}
                  onContactStoreForOrder={(orderId) => {
                    openMessagesCenter({ orderNumber: orderId });
                  }}
                />
              </Suspense>
            )}

            {/* Modal "Bienvenido a WECOM" */}
            {isWelcomeOpen && (
              <Suspense fallback={null}>
                <WelcomeModal
                  isOpen={isWelcomeOpen}
                  userName={store.userName}
                  userCity={store.userCity}
                  onClose={() => setIsWelcomeOpen(false)}
                  onUpdateProfile={store.updateProfile}
                  onOpenDashboard={() => setView({ kind: 'dashboard' })}
                />
              </Suspense>
            )}

            {/* Portal Dual de Acceso Comprador / Comerciante (React.lazy) */}
            {isAuthPortalOpen && (
              <Suspense fallback={null}>
                <AuthPortalModal
                  isOpen={isAuthPortalOpen}
                  session={auth.session}
                  loading={auth.loading}
                  onClose={() => setIsAuthPortalOpen(false)}
                  onLoginWithEmail={auth.loginWithEmail}
                  onRegisterCustomer={auth.registerCustomer}
                  onRegisterMerchant={auth.registerMerchant}
                  onLoginAsDemo={auth.loginAsDemo}
                  onLogout={handleLogout}
                  onAuthSuccess={(nextSession) => {
                    store.updateProfile(nextSession.fullName, nextSession.city);
                    pushEditorialToast({
                      title:
                        nextSession.role === 'comerciante'
                          ? `Bienvenido, ${nextSession.storeName ?? nextSession.fullName}`
                          : `Hola, ${nextSession.fullName}`,
                      description:
                        nextSession.role === 'comerciante'
                          ? `Sesión de Comerciante activa · ${nextSession.city}`
                          : `Sesión de Comprador activa · ${nextSession.city}`,
                      tone: 'success',
                      actionLabel:
                        nextSession.role === 'comerciante'
                          ? 'Abrir Mi Comercio'
                          : undefined,
                      onAction:
                        nextSession.role === 'comerciante'
                          ? () => {
                              runViewTransition(() => setView({ kind: 'merchant' }));
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }
                          : undefined,
                    });
                  }}
                />
              </Suspense>
            )}

            {/* Bandeja + Tabla Comparadora Editorial 1px */}
            <CompareTray
              products={compareProducts}
              onOpenCompare={() => setIsCompareOpen(true)}
              onRemoveProduct={store.toggleCompare}
              onClear={store.clearCompare}
            />

            {isCompareOpen && (
              <Suspense fallback={null}>
                <CompareModal
                  isOpen={isCompareOpen}
                  products={compareProducts}
                  onClose={() => setIsCompareOpen(false)}
                  onRemoveProduct={store.toggleCompare}
                  onDropInBasket={(prodId, varId) => {
                    store.addToCart(prodId, varId, 1);
                    const prod = productMap.get(prodId);
                    pushEditorialToast({
                      title: '¡Agregado desde Comparador!',
                      description: prod?.shortLabel ?? 'Pieza añadida',
                      tone: 'success',
                    });
                    setIsCompareOpen(false);
                    setIsCartOpen(true);
                  }}
                />
              </Suspense>
            )}

            {/* Armador de Bundles Editorial (-12%) */}
            {isBundleOpen && (
              <Suspense fallback={null}>
                <BundleBuilderModal
                  isOpen={isBundleOpen}
                  catalogProducts={catalogProducts}
                  initialProductId={bundleInitialProductId}
                  getRemainingStock={store.getRemainingStock}
                  onAddBundleToCart={handleAddBundleToCart}
                  onClose={() => setIsBundleOpen(false)}
                />
              </Suspense>
            )}

            {/* Publicador Local Snap-to-List */}
            {isPublishOpen && (
              <Suspense fallback={null}>
                <SellerPublishModal
                  isOpen={isPublishOpen}
                  catalogProducts={catalogProducts}
                  onPublished={(newProd) => {
                    pushEditorialToast({
                      title: 'Pieza publicada en catálogo',
                      description: `${newProd.shortLabel} · ${formatCOP(newProd.price)}`,
                      tone: 'success',
                    });
                    openCategoryImmersion(newProd.categoryId, newProd.id);
                  }}
                  onOpenPromoStudio={(prod) => setPromoTargetProduct(prod)}
                  onClose={() => setIsPublishOpen(false)}
                />
              </Suspense>
            )}

            {/* Estudio Publicitario en 1 Clic (Reel MP4 8s + Flyer QR) */}
            {promoTargetProduct && (
              <Suspense fallback={null}>
                <PromoStudioModal
                  isOpen={Boolean(promoTargetProduct)}
                  product={promoTargetProduct}
                  onClose={() => setPromoTargetProduct(null)}
                />
              </Suspense>
            )}

            {/* Watchlist de Favoritos con Alertas de Bajada de Precio */}
            {isWatchlistOpen && (
              <Suspense fallback={null}>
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
                    const prod = productMap.get(prodId);
                    pushEditorialToast({
                      title: '¡Agregado desde Favoritos!',
                      description: prod?.shortLabel ?? 'Pieza añadida',
                      tone: 'success',
                    });
                    setIsCartOpen(true);
                  }}
                  onClose={() => setIsWatchlistOpen(false)}
                />
              </Suspense>
            )}

            {/* Directorio de Tiendas Oficiales Verificadas (Envío 24-48h) */}
            {isOfficialStoresOpen && (
              <Suspense fallback={null}>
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
                  onMessageStore={(storeId, storeName) => {
                    openMessagesCenter({ storeId, storeName });
                  }}
                  onClose={() => setIsOfficialStoresOpen(false)}
                />
              </Suspense>
            )}

            {/* Centro de Mensajería Directa con filtro DLP (React.lazy) */}
            {isMessagesOpen && (
              <Suspense fallback={null}>
                <MessagesCenterModal
                  isOpen={isMessagesOpen}
                  authSession={auth.session}
                  catalogProducts={catalogProducts}
                  initialTarget={messagesTarget}
                  onClose={() => setIsMessagesOpen(false)}
                />
              </Suspense>
            )}

            {/* Prueba Social Discreta (oculta en móvil dentro de la ficha de producto) */}
            <LiveSocialProofToast
              hideOnMobile={view.kind === 'immersion'}
              onSelectEvent={(catId, prodId) =>
                openCategoryImmersion(catId, prodId)
              }
            />

            {/* Bus Unificado de Notificaciones Editoriales */}
            <EditorialToastViewport />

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
