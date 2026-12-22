import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { useCatalogProducts } from './hooks/useCatalogProducts';
import { useAuthSession } from './hooks/useAuthSession';
import { filterCatalogProducts, useStore } from './hooks/useStore';
import { useGamificationStore } from './hooks/useGamificationStore';
import { formatCOP } from './data/catalog';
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
import { runViewTransition } from './utils/viewTransition';
import { haptics } from './utils/haptics';
import { tabSyncBus } from './utils/tabSyncBus';
import {
  loadRecentlyViewedIds,
  RECENTLY_VIEWED_EVENT,
  RECENTLY_VIEWED_STORAGE_KEY,
} from './utils/recentlyViewed';
import { toggleFavoriteInDb } from './utils/watchlist';
import { SlimRail } from './components/SlimRail';
import { CompactHeader } from './components/CompactHeader';
import { AnnouncementMarquee } from './components/AnnouncementMarquee';
import { useTabTitleReengagement } from './hooks/useTabTitleReengagement';
import { EditorialColumnsGrid } from './components/EditorialColumnsGrid';
import { OfflineStatusBanner } from './components/PWAInstallButton';
import {
  EditorialToastViewport,
  pushEditorialToast,
} from './components/ui/EditorialToast';
import type { HelpConciergeTab } from './components/HelpConciergeDrawer';

const CompareTray = lazy(() =>
  import('./components/CompareTray').then((m) => ({
    default: m.CompareTray,
  }))
);
const QuickCompareBar = lazy(() =>
  import('./components/QuickCompareBar').then((m) => ({
    default: m.QuickCompareBar,
  }))
);
const RecentlyViewedRail = lazy(() =>
  import('./components/RecentlyViewedRail').then((m) => ({
    default: m.RecentlyViewedRail,
  }))
);
const LiveSocialProofToast = lazy(() =>
  import('./components/LiveSocialProofToast').then((m) => ({
    default: m.LiveSocialProofToast,
  }))
);
const PerfDiagnosticsOverlay = lazy(() =>
  import('./components/PerfDiagnosticsOverlay').then((m) => ({
    default: m.PerfDiagnosticsOverlay,
  }))
);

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
const SearchCommandOverlay = lazy(() =>
  import('./components/SearchCommandOverlay').then((m) => ({
    default: m.SearchCommandOverlay,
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
const AuthPortalModal = lazy(() =>
  import('./components/AuthPortalModal').then((m) => ({
    default: m.AuthPortalModal,
  }))
);
const StorefrontView = lazy(() =>
  import('./components/StorefrontView').then((m) => ({
    default: m.StorefrontView,
  }))
);
const CustomerOrdersView = lazy(() =>
  import('./components/CustomerOrdersView').then((m) => ({
    default: m.CustomerOrdersView,
  }))
);

function EditorialViewFallback() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando vista WECOM"
      className="flex-1 min-h-[65vh] bg-[#FFFFFF] border-t border-[#E5E7EB] flex items-center justify-center px-6"
    >
      <div className="px-4 py-2 border border-[#E5E7EB] rounded-md font-mono text-[11px] uppercase tracking-widest text-[#525252]">
        Cargando vista editorial...
      </div>
    </div>
  );
}

type ViewMode =
  | { kind: 'store' }
  | {
      kind: 'immersion';
      categoryId: CategoryId;
      productId?: string;
      variantId?: string;
    }
  | { kind: 'dashboard' }
  | { kind: 'merchant' }
  | { kind: 'storefront'; storeId: OfficialStoreId | string }
  | { kind: 'orders' };

const FILTER_TITLES: Record<QuickFilterType, string> = {
  all: 'Colección Completa',
  flash: 'Ofertas Relámpago ⚡',
  top: 'Top Ventas 🔥',
  premium: 'Piezas Premium 💎',
  rated: 'Preferidos por Clientes ★',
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
  const [isMessagesOpen, setIsMessagesOpen] = useState(false);
  const [isAuthPortalOpen, setIsAuthPortalOpen] = useState(false);
  const [messagesStoreId, setMessagesStoreId] = useState<OfficialStoreId | undefined>(undefined);
  const [helpInitialTab, setHelpInitialTab] = useState<HelpConciergeTab>('faq');
  const [promoTargetProduct, setPromoTargetProduct] = useState<Product | null>(
    null
  );
  const [skuHandled, setSkuHandled] = useState(false);
  const [socialProofReady, setSocialProofReady] = useState(false);
  const [hasRecentlyViewed, setHasRecentlyViewed] = useState<boolean>(
    () => loadRecentlyViewedIds().length > 0
  );

  useEffect(() => {
    const syncRecent = () =>
      setHasRecentlyViewed(loadRecentlyViewedIds().length > 0);
    const onStorage = (e: StorageEvent) => {
      if (e.key === RECENTLY_VIEWED_STORAGE_KEY) syncRecent();
    };
    window.addEventListener(RECENTLY_VIEWED_EVENT, syncRecent);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(RECENTLY_VIEWED_EVENT, syncRecent);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const dbFavorites = useLiveQuery(() => wecomDb.favorites.toArray(), [], []);
  const dbOrders = useLiveQuery(() => wecomDb.orders.toArray(), [], []);
  const activeEscrowCount = useMemo(
    () =>
      dbOrders.filter(
        (o) =>
          o.escrowStatus === 'HELD_IN_ESCROW' ||
          o.escrowStatus === 'IN_TRANSIT' ||
          o.escrowStatus === 'DELIVERY_PIN_READY'
      ).length,
    [dbOrders]
  );

  const activeProductName = useMemo(() => {
    if (view.kind !== 'immersion') return null;
    if (view.productId) {
      return productMap.get(view.productId)?.shortLabel ?? null;
    }
    return (
      catalogProducts.find((p) => p.categoryId === view.categoryId)?.shortLabel ??
      null
    );
  }, [view, productMap, catalogProducts]);

  /**
   * Fase 39: Reemplaza la implementación previa (TopMarqueeBanner y useTabRetention)
   * con sincronización multi-pestaña vía tabSyncBus y badge Canvas 32×32.
   */
  useTabTitleReengagement({
    cartCount: store.totalItems,
    activeProductName,
    activeEscrowUpdates: activeEscrowCount,
    disabled: view.kind === 'merchant',
  });

  const prevCartItemsRef = useRef(store.totalItems);
  useEffect(() => {
    if (prevCartItemsRef.current === store.totalItems) return;
    prevCartItemsRef.current = store.totalItems;
    tabSyncBus.emit('CACHE_UPDATED', {
      meta: { domain: 'cart', cartCount: store.totalItems },
    });
  }, [store.totalItems]);

  const activeWishlistIds = useMemo(
    () => dbFavorites.map((f) => f.productId),
    [dbFavorites]
  );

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
    const normalized = rawCode.trim().toUpperCase();
    const res = store.validateAndApplyCoupon(rawCode);
    if (res.ok && normalized) {
      tabSyncBus.emit('CACHE_UPDATED', {
        meta: { domain: 'coupon', couponCode: normalized },
      });
    }
    pushEditorialToast({
      title: res.ok ? `Cupón ${normalized}` : 'Cupón no válido',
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

  // Seed IndexedDB local diferido tras el primer pintado, restaurar tema visual y registrar Service Worker PWA solo en producción
  useEffect(() => {
    try {
      if (window.localStorage.getItem('wecom_surface_theme') === 'arena') {
        document.documentElement.setAttribute('data-theme', 'arena');
      } else {
        document.documentElement.removeAttribute('data-theme');
      }
    } catch {
      // Ignorar si localStorage no está disponible
    }

    const isDevPreviewHost =
      typeof window !== 'undefined' &&
      window.location.hostname.startsWith('ais-dev-');

    if (import.meta.env.PROD && !isDevPreviewHost) {
      void import('virtual:pwa-register')
        .then(({ registerSW }) => {
          registerSW({ immediate: true });
        })
        .catch(() => {
          // Ignorar si el navegador bloquea Service Workers en modo privado
        });
    } else if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {
          // Ignorar errores de limpieza en modo privado
        });
    }

    let idleHandle: number | null = null;
    let timerHandle: number | null = null;
    const runSeed = () => {
      void ensureCatalogSeeded();
    };
    const winWithIdle = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof winWithIdle.requestIdleCallback === 'function') {
      idleHandle = winWithIdle.requestIdleCallback(runSeed, { timeout: 900 });
    } else {
      timerHandle = window.setTimeout(runSeed, 120);
    }

    const socialTimer = window.setTimeout(() => {
      setSocialProofReady(true);
    }, 2200);

    return () => {
      window.clearTimeout(socialTimer);
      if (idleHandle !== null && typeof winWithIdle.cancelIdleCallback === 'function') {
        winWithIdle.cancelIdleCallback(idleHandle);
      }
      if (timerHandle !== null) {
        window.clearTimeout(timerHandle);
      }
    };
  }, []);

  // Deep-link automático por parámetro ?sku=<id> desde Flyers QR / Reels compartidos
  useEffect(() => {
    if (skuHandled || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    if (viewParam === 'merchant') {
      setView({ kind: 'merchant' });
      setSkuHandled(true);
      return;
    }
    if (viewParam === 'storefront') {
      setView({
        kind: 'storefront',
        storeId: params.get('store') || 'studio-medellin',
      });
      setSkuHandled(true);
      return;
    }
    if (viewParam === 'orders') {
      setView({ kind: 'orders' });
      setSkuHandled(true);
      return;
    }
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
    productId?: string,
    variantId?: string
  ) => {
    runViewTransition(() => {
      setView({ kind: 'immersion', categoryId, productId, variantId });
    });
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
          <div
            className={`wecom-theme-canvas min-h-screen bg-[#FFFFFF] text-[#111827] ${
              view.kind === 'merchant' ? '' : 'md:pl-14'
            } flex flex-col`}
          >
            {/* Barra Lateral Izquierda Fija 56px (Desktop) + Menú de Herramientas (oculta en Mi Comercio) */}
            {view.kind !== 'merchant' && (
              <SlimRail
                cartCount={store.totalItems}
                favoritesCount={activeWishlistIds.length}
                points={gamify.points}
                pendingRewardsCount={
                  (!gamify.hasSpunWheelToday ? 1 : 0) +
                  (!gamify.hasScratchedToday ? 1 : 0) +
                  (!gamify.hasPlayedFlashToday ? 1 : 0) +
                  (!gamify.hasCheckedInToday ? 1 : 0)
                }
                activeView={view.kind}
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
                onOpenWelcomeModal={() => setIsAuthPortalOpen(true)}
                onOpenCart={() => setIsCartOpen(true)}
                onOpenDashboard={() => setView({ kind: 'dashboard' })}
                onOpenOrders={() => setView({ kind: 'orders' })}
                onOpenMerchant={() => setView({ kind: 'merchant' })}
                onOpenPublish={() => setIsPublishOpen(true)}
                onOpenHelp={() => {
                  setHelpInitialTab('faq');
                  setIsHelpOpen(true);
                }}
              />
            )}

            {/* Franja superior continua (32px), oculta en Centro del Comerciante */}
            <AnnouncementMarquee
              hidden={view.kind === 'merchant'}
              onOpenFlashDeals={() => {
                haptics.tick();
                runViewTransition(() => {
                  setView({ kind: 'store' });
                  setSelectedStoreId(null);
                  setQuickFilter('flash');
                  setSearchQuery('');
                });
              }}
              onOpenEscrowGuarantee={() => {
                haptics.tap();
                setHelpInitialTab('orders');
                setIsHelpOpen(true);
              }}
              onOpenRewardsHub={() => {
                haptics.tap();
                setIsRewardsHubOpen(true);
              }}
            />

            {/* Cabecera Compacta de 2 Niveles (Smart Hide-on-Scroll, oculta en Centro del Comerciante) */}
            {view.kind !== 'merchant' && (
              <CompactHeader
                query={searchQuery}
                quickFilter={quickFilter}
                selectedStoreId={selectedStoreId}
                isCategoryContext={view.kind === 'immersion' || isFilteredMode}
                catalogProducts={catalogProducts}
                points={gamify.points}
                pendingRewardsCount={
                  (!gamify.hasSpunWheelToday ? 1 : 0) +
                  (!gamify.hasScratchedToday ? 1 : 0) +
                  (!gamify.hasPlayedFlashToday ? 1 : 0) +
                  (!gamify.hasCheckedInToday ? 1 : 0)
                }
                cartCount={store.totalItems}
                subtotal={store.subtotal}
                authLabel={auth.session?.name}
                isMerchant={auth.isMerchant}
                isRailOpen={isToolsMenuOpen}
                activeEscrowCount={activeEscrowCount}
                recentSearches={gamify.recentSearches}
                favoritesCount={activeWishlistIds.length}
                onGoHome={resetToEditorialHome}
                onOpenToolsMenu={() => setIsToolsMenuOpen((prev) => !prev)}
                onSelectCategory={(catId) => openCategoryImmersion(catId)}
                onSelectFeaturedProduct={(catId, prodId) =>
                  openCategoryImmersion(catId, prodId)
                }
                onOpenOfficialStores={() => setIsOfficialStoresOpen(true)}
                onOpenSearchPalette={() => setIsSearchPaletteOpen(true)}
                onSelectSearchTerm={(term) => {
                  gamify.addRecentSearch(term);
                  runViewTransition(() => {
                    setSelectedStoreId(null);
                    setQuickFilter('all');
                    setSearchQuery(term);
                    setView({ kind: 'store' });
                  });
                }}
                onOpenRewardsHub={() => setIsRewardsHubOpen(true)}
                onOpenProfile={() => setIsAuthPortalOpen(true)}
                onOpenWatchlist={() => setIsWatchlistOpen(true)}
                onOpenMessages={() => {
                  setMessagesStoreId('studio-medellin');
                  setIsMessagesOpen(true);
                }}
                onOpenOrders={() => setView({ kind: 'orders' })}
                onOpenSellerPublish={() => setIsPublishOpen(true)}
                onOpenMerchant={() => {
                  if (auth.isMerchant) {
                    setView({ kind: 'merchant' });
                  } else {
                    setIsAuthPortalOpen(true);
                  }
                }}
                onOpenHelp={() => {
                  setHelpInitialTab('faq');
                  setIsHelpOpen(true);
                }}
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
            )}

            {/* Área Principal */}
            <main className="flex-1 flex flex-col">
              {view.kind === 'dashboard' ? (
                <Suspense fallback={<EditorialViewFallback />}>
                  <DashboardView
                    onBackToStore={resetToEditorialHome}
                    onInspectProduct={(catId, prodId) =>
                      openCategoryImmersion(catId, prodId)
                    }
                    onOpenPublish={() => setIsPublishOpen(true)}
                    onOpenPromoStudio={(prod) => setPromoTargetProduct(prod)}
                    onOpenMerchantWorkspace={() => setView({ kind: 'merchant' })}
                    onOpenMessages={() => {
                      setMessagesStoreId('studio-medellin');
                      setIsMessagesOpen(true);
                    }}
                  />
                </Suspense>
              ) : view.kind === 'merchant' ? (
                <Suspense fallback={<EditorialViewFallback />}>
                  <MerchantWorkspaceView
                    onBackToStore={resetToEditorialHome}
                    onOpenNewProduct={() => setIsPublishOpen(true)}
                    onOpenMessages={(storeId) => {
                      setMessagesStoreId(storeId);
                      setIsMessagesOpen(true);
                    }}
                  />
                </Suspense>
              ) : view.kind === 'storefront' ? (
                <Suspense fallback={<EditorialViewFallback />}>
                  <StorefrontView
                    storeId={view.storeId}
                    onBackToStore={resetToEditorialHome}
                    onInspectProduct={(catId, prodId) =>
                      openCategoryImmersion(catId, prodId)
                    }
                    onAddToCart={(prodId, varId, qty) => {
                      store.addToCart(prodId, varId, qty);
                      const prod = productMap.get(prodId);
                      pushEditorialToast({
                        title: '¡Agregado desde escaparate!',
                        description: prod?.shortLabel ?? 'Pieza añadida',
                        tone: 'success',
                        actionLabel: 'Ver bolsa',
                        onAction: () => setIsCartOpen(true),
                      });
                    }}
                    onOpenMessages={(storeId) => {
                      setMessagesStoreId(storeId);
                      setIsMessagesOpen(true);
                    }}
                    onApplyCoupon={(code) => {
                      handleApplyCoupon(code);
                    }}
                  />
                </Suspense>
              ) : view.kind === 'orders' ? (
                <Suspense fallback={<EditorialViewFallback />}>
                  <CustomerOrdersView
                    onBackToStore={resetToEditorialHome}
                    onReorder={(items) => {
                      let addedCount = 0;
                      for (const item of items) {
                        const match = catalogProducts.find(
                          (p) =>
                            p.name.toLowerCase() === item.productName.toLowerCase() ||
                            p.shortLabel.toLowerCase() === item.productName.toLowerCase()
                        );
                        if (match && match.variants[0]) {
                          const variant =
                            match.variants.find((v) => v.label === item.variantLabel) ??
                            match.variants[0];
                          store.addToCart(match.id, variant.id, item.quantity);
                          addedCount += item.quantity;
                        }
                      }
                      pushEditorialToast({
                        title: 'Artículos añadidos a tu bolsa',
                        description:
                          addedCount > 0
                            ? `${addedCount} unidad(es) listas para confirmar`
                            : 'Revisa los artículos disponibles en tu bolsa',
                        tone: 'success',
                      });
                      setIsCartOpen(true);
                    }}
                    onOpenMessages={() => {
                      setMessagesStoreId('studio-medellin');
                      setIsMessagesOpen(true);
                    }}
                  />
                </Suspense>
              ) : view.kind === 'immersion' ? (
                <Suspense fallback={<EditorialViewFallback />}>
                  <CategoryImmersionView
                    categoryId={view.categoryId}
                    initialProductId={view.productId}
                    initialVariantId={view.variantId}
                    catalogProducts={catalogProducts}
                    wishlist={activeWishlistIds}
                    compareIds={store.compareIds}
                    activeCouponCode={store.activeCoupon?.code ?? null}
                    getRemainingStock={store.getRemainingStock}
                    getActivePriceLock={store.getActivePriceLock}
                    onLockPrice={handleLockPrice}
                    onToggleCompare={store.toggleCompare}
                    onOpenBundleBuilder={(prodId) => {
                      setBundleInitialProductId(prodId);
                      setIsBundleOpen(true);
                    }}
                    onOpenPromoStudio={(prod) => setPromoTargetProduct(prod)}
                    onMessageStore={(storeId) => {
                      setMessagesStoreId(storeId);
                      setIsMessagesOpen(true);
                    }}
                    onOpenStorefront={(storeId) =>
                      runViewTransition(() =>
                        setView({ kind: 'storefront', storeId })
                      )
                    }
                    onOpenRewardsHub={() => setIsRewardsHubOpen(true)}
                    onApplyCoupon={handleApplyCoupon}
                    onBack={() =>
                      runViewTransition(() => setView({ kind: 'store' }))
                    }
                    onAddToCart={store.addToCart}
                    onToggleWishlist={handleToggleFavorite}
                    onOpenCart={() => setIsCartOpen(true)}
                  />
                </Suspense>
              ) : isFilteredMode ? (
                <>
                  <Suspense fallback={<EditorialViewFallback />}>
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
                      onSelectProduct={(catId, prodId, varId) =>
                        openCategoryImmersion(catId, prodId || undefined, varId)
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
                      onAddToCart={(prodId, varId, qty) => {
                        store.addToCart(prodId, varId, qty);
                        const addedProd = productMap.get(prodId);
                        pushEditorialToast({
                          title: '¡Agregado desde Vista rápida!',
                          description: `${qty}× ${addedProd?.shortLabel ?? 'Pieza'}`,
                          tone: 'success',
                          actionLabel: 'Ver bolsa',
                          onAction: () => setIsCartOpen(true),
                        });
                      }}
                      onResetToEditorial={resetToEditorialHome}
                    />
                  </Suspense>
                  {hasRecentlyViewed && (
                    <Suspense fallback={null}>
                      <RecentlyViewedRail
                        catalogProducts={catalogProducts}
                        onSelectProduct={(catId, prodId) =>
                          openCategoryImmersion(catId, prodId)
                        }
                      />
                    </Suspense>
                  )}
                </>
              ) : (
                <>
                  <EditorialColumnsGrid
                    page={editorialPage}
                    catalogProducts={catalogProducts}
                    onPageChange={(nextPage) => {
                      if (nextPage === editorialPage) return;
                      haptics.tick();
                      setEditorialPage(nextPage);
                    }}
                    onExploreCategory={(catId, prodId, varId) =>
                      openCategoryImmersion(catId, prodId, varId)
                    }
                  />
                  {hasRecentlyViewed && (
                    <Suspense fallback={null}>
                      <RecentlyViewedRail
                        catalogProducts={catalogProducts}
                        onSelectProduct={(catId, prodId) =>
                          openCategoryImmersion(catId, prodId)
                        }
                      />
                    </Suspense>
                  )}
                </>
              )}
            </main>

            {/* Buscador Predictivo Instantáneo + Voz es-CO (Ctrl+K) */}
            {isSearchPaletteOpen && (
              <Suspense fallback={null}>
                <SearchCommandOverlay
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

            {/* Bandeja (1 pieza) + Barra Flotante Blanca Comparador Rápido (2–3 piezas) */}
            {view.kind !== 'merchant' && compareProducts.length > 0 && (
              <Suspense fallback={null}>
                {compareProducts.length === 1 && (
                  <CompareTray
                    products={compareProducts}
                    onOpenCompare={() => setIsCompareOpen(true)}
                    onRemoveProduct={store.toggleCompare}
                    onClear={store.clearCompare}
                  />
                )}
                <QuickCompareBar
                  products={compareProducts}
                  onOpenCompare={() => setIsCompareOpen(true)}
                  onRemoveProduct={store.toggleCompare}
                  onClear={store.clearCompare}
                />
              </Suspense>
            )}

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
                  onVisitStorefront={(storeId) => {
                    haptics.tap();
                    runViewTransition(() => {
                      setView({ kind: 'storefront', storeId });
                    });
                  }}
                  onClose={() => setIsOfficialStoresOpen(false)}
                />
              </Suspense>
            )}

            {/* Prueba Social Discreta */}
            {view.kind !== 'merchant' && socialProofReady && (
              <Suspense fallback={null}>
                <LiveSocialProofToast
                  paused={view.kind === 'immersion'}
                  onSelectEvent={(catId, prodId) =>
                    openCategoryImmersion(catId, prodId)
                  }
                />
              </Suspense>
            )}

            {/* Bus Unificado de Notificaciones Editoriales */}
            <EditorialToastViewport />

            {/* Aviso discreto de modo offline */}
            <OfflineStatusBanner />

            {/* Diagnóstico ?perf=1 */}
            {typeof window !== 'undefined' &&
              new URLSearchParams(window.location.search).get('perf') === '1' && (
                <Suspense fallback={null}>
                  <PerfDiagnosticsOverlay />
                </Suspense>
              )}

            {/* Centro de Mensajería Directa con Filtro DLP */}
            {isMessagesOpen && (
              <Suspense fallback={null}>
                <MessagesCenterModal
                  isOpen={isMessagesOpen}
                  storeId={messagesStoreId}
                  onClose={() => setIsMessagesOpen(false)}
                />
              </Suspense>
            )}

            {/* Portal Dual de Autenticación (Comprador y Comerciante) */}
            {isAuthPortalOpen && (
              <Suspense fallback={null}>
                <AuthPortalModal
                  isOpen={isAuthPortalOpen}
                  auth={auth}
                  onAuthSuccess={(nextRole) => {
                    if (nextRole === 'merchant') {
                      setView({ kind: 'merchant' });
                    }
                  }}
                  onClose={() => setIsAuthPortalOpen(false)}
                />
              </Suspense>
            )}
          </div>
        </SmoothScrollProvider>
      </MotionConfig>
    </LazyMotion>
  );
}
