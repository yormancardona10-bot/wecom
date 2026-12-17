import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { registerSW } from 'virtual:pwa-register';
import { useAuthSession } from './hooks/useAuthSession';
import { useCatalogProducts } from './hooks/useCatalogProducts';
import { useRecentlyViewed } from './hooks/useRecentlyViewed';
import { filterCatalogProducts, useStore } from './hooks/useStore';
import { useGamificationStore } from './hooks/useGamificationStore';
import { CATEGORIES, DEPARTMENTS, formatCOP } from './data/catalog';
import { getOfficialStoreById } from './data/officialStores';
import { ensureCatalogSeeded, wecomDb } from './db/wecomDb';
import type {
  CategoryId,
  DepartmentId,
  MarketplaceFilterState,
  OfficialStoreId,
  PriceLockToken,
  Product,
  QuickFilterType,
} from './types/store';
import { SmoothScrollProvider } from './components/SmoothScrollProvider';
import {
  buildMarketplaceBreadcrumbs,
  DEFAULT_MARKETPLACE_FILTERS,
  filterByMarketplaceState,
} from './utils/catalogFiltering';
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
  DashboardSkeleton,
  ImmersionProductSkeleton,
  MerchantSkeleton,
  StoreGridSkeleton,
} from './components/EditorialSkeletons';
import {
  EditorialToastViewport,
  pushEditorialToast,
} from './components/ui/EditorialToast';
import type { PriceRangeFilterId } from './components/ActiveFilterChips';
import type { HelpConciergeTab } from './components/HelpConciergeDrawer';
import type { MessagesModalTarget } from './components/MessagesCenterModal';

const CatalogFlashGrid = lazy(() =>
  import('./components/CatalogFlashGrid').then((m) => ({
    default: m.CatalogFlashGrid,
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

const EditorialViewFallback = StoreGridSkeleton;

type ViewMode =
  | { kind: 'store' }
  | { kind: 'immersion'; categoryId: CategoryId; productId?: string }
  | { kind: 'dashboard' }
  | { kind: 'merchant' };

type WecomOverlayId =
  | 'none'
  | 'promoStudio'
  | 'authPortal'
  | 'checkout'
  | 'cart'
  | 'searchPalette'
  | 'rewardsHub'
  | 'mysteryBox'
  | 'compare'
  | 'bundle'
  | 'publish'
  | 'watchlist'
  | 'officialStores'
  | 'messages'
  | 'help'
  | 'welcome'
  | 'toolsMenu';

interface WecomHistorySnapshot {
  view: ViewMode;
  editorialPage: 1 | 2;
  activeOverlay: WecomOverlayId;
  marketplaceFilters?: MarketplaceFilterState;
  quickFilter?: QuickFilterType;
  searchQuery?: string;
}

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
  const {
    recentlyViewedProducts,
    clearRecentlyViewed,
  } = useRecentlyViewed(catalogProducts);

  const [view, setView] = useState<ViewMode>({ kind: 'store' });
  const [editorialPage, setEditorialPage] = useState<1 | 2>(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilterType>('all');
  const [catalogSubfilter, setCatalogSubfilter] = useState<SubfilterId>('all');
  const [catalogSortBy, setCatalogSortBy] = useState<SortOptionId>('curated');
  const [priceRange, setPriceRange] = useState<PriceRangeFilterId>('all');
  const [marketplaceFilters, setMarketplaceFilters] =
    useState<MarketplaceFilterState>(DEFAULT_MARKETPLACE_FILTERS);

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

  const activeOverlay = useMemo<WecomOverlayId>(() => {
    if (promoTargetProduct) return 'promoStudio';
    if (isAuthPortalOpen) return 'authPortal';
    if (isCheckoutOpen) return 'checkout';
    if (isCartOpen) return 'cart';
    if (isSearchPaletteOpen) return 'searchPalette';
    if (isRewardsHubOpen) return 'rewardsHub';
    if (isMysteryBoxOpen) return 'mysteryBox';
    if (isCompareOpen) return 'compare';
    if (isBundleOpen) return 'bundle';
    if (isPublishOpen) return 'publish';
    if (isWatchlistOpen) return 'watchlist';
    if (isOfficialStoresOpen) return 'officialStores';
    if (isMessagesOpen) return 'messages';
    if (isHelpOpen) return 'help';
    if (isWelcomeOpen) return 'welcome';
    if (isToolsMenuOpen) return 'toolsMenu';
    return 'none';
  }, [
    promoTargetProduct,
    isAuthPortalOpen,
    isCheckoutOpen,
    isCartOpen,
    isSearchPaletteOpen,
    isRewardsHubOpen,
    isMysteryBoxOpen,
    isCompareOpen,
    isBundleOpen,
    isPublishOpen,
    isWatchlistOpen,
    isOfficialStoresOpen,
    isMessagesOpen,
    isHelpOpen,
    isWelcomeOpen,
    isToolsMenuOpen,
  ]);

  const applyOverlayState = useCallback((target: WecomOverlayId) => {
    setPromoTargetProduct((prev) => (target === 'promoStudio' ? prev : null));
    setIsAuthPortalOpen(target === 'authPortal');
    setIsCheckoutOpen(target === 'checkout');
    setIsCartOpen(target === 'cart');
    setIsSearchPaletteOpen(target === 'searchPalette');
    setIsRewardsHubOpen(target === 'rewardsHub');
    setIsMysteryBoxOpen(target === 'mysteryBox');
    setIsCompareOpen(target === 'compare');
    setIsBundleOpen(target === 'bundle');
    setIsPublishOpen(target === 'publish');
    setIsWatchlistOpen(target === 'watchlist');
    setIsOfficialStoresOpen(target === 'officialStores');
    setIsMessagesOpen(target === 'messages');
    setIsHelpOpen(target === 'help');
    setIsWelcomeOpen(target === 'welcome');
    setIsToolsMenuOpen(target === 'toolsMenu');
  }, []);

  const historyReadyRef = useRef(false);
  const isApplyingPopstateRef = useRef(false);
  const lastHistoryKeyRef = useRef<string>('');
  const latestNavigationRef = useRef<{
    view: ViewMode;
    editorialPage: 1 | 2;
    activeOverlay: WecomOverlayId;
    marketplaceFilters: MarketplaceFilterState;
    quickFilter: QuickFilterType;
    searchQuery: string;
  }>({
    view,
    editorialPage,
    activeOverlay,
    marketplaceFilters,
    quickFilter,
    searchQuery,
  });
  latestNavigationRef.current = {
    view,
    editorialPage,
    activeOverlay,
    marketplaceFilters,
    quickFilter,
    searchQuery,
  };

  // Sincronización bidireccional con Browser History API (botón Atrás real en móvil y escritorio)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.history?.replaceState) return;

    const initialSnapshot: WecomHistorySnapshot = {
      view,
      editorialPage,
      activeOverlay,
      marketplaceFilters,
      quickFilter,
      searchQuery,
    };
    const initialKey = JSON.stringify(initialSnapshot);
    lastHistoryKeyRef.current = initialKey;
    historyReadyRef.current = true;
    try {
      window.history.replaceState(
        { ...(window.history.state ?? {}), __wecom: initialSnapshot },
        ''
      );
    } catch {
      // Ignorar restricciones de sandbox iframe
    }

    const handlePopState = (event: PopStateEvent) => {
      const state = event.state as { __wecom?: WecomHistorySnapshot } | null;
      const incoming = state?.__wecom;

      isApplyingPopstateRef.current = true;
      if (incoming) {
        lastHistoryKeyRef.current = JSON.stringify(incoming);
        setView(incoming.view);
        setEditorialPage(incoming.editorialPage);
        applyOverlayState(incoming.activeOverlay);
        if (incoming.marketplaceFilters) {
          setMarketplaceFilters(incoming.marketplaceFilters);
        }
        if (incoming.quickFilter !== undefined) {
          setQuickFilter(incoming.quickFilter);
        }
        if (incoming.searchQuery !== undefined) {
          setSearchQuery(incoming.searchQuery);
        }
        return;
      }

      // Fallback seguro si el navegador vuelve a un historial sin __wecom
      const current = latestNavigationRef.current;
      if (current.activeOverlay !== 'none') {
        const fallbackSnap: WecomHistorySnapshot = {
          view: current.view,
          editorialPage: current.editorialPage,
          activeOverlay: 'none',
          marketplaceFilters: current.marketplaceFilters,
          quickFilter: current.quickFilter,
          searchQuery: current.searchQuery,
        };
        lastHistoryKeyRef.current = JSON.stringify(fallbackSnap);
        applyOverlayState('none');
      } else if (current.view.kind !== 'store') {
        const fallbackSnap: WecomHistorySnapshot = {
          view: { kind: 'store' },
          editorialPage: current.editorialPage,
          activeOverlay: 'none',
          marketplaceFilters: current.marketplaceFilters,
          quickFilter: current.quickFilter,
          searchQuery: current.searchQuery,
        };
        lastHistoryKeyRef.current = JSON.stringify(fallbackSnap);
        setView({ kind: 'store' });
      } else if (current.editorialPage !== 1) {
        const fallbackSnap: WecomHistorySnapshot = {
          view: { kind: 'store' },
          editorialPage: 1,
          activeOverlay: 'none',
          marketplaceFilters: DEFAULT_MARKETPLACE_FILTERS,
          quickFilter: 'all',
          searchQuery: '',
        };
        lastHistoryKeyRef.current = JSON.stringify(fallbackSnap);
        setEditorialPage(1);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applyOverlayState]);

  useEffect(() => {
    if (!historyReadyRef.current || typeof window === 'undefined' || !window.history?.pushState) {
      return;
    }
    if (isApplyingPopstateRef.current) {
      isApplyingPopstateRef.current = false;
      return;
    }
    const nextSnapshot: WecomHistorySnapshot = {
      view,
      editorialPage,
      activeOverlay,
      marketplaceFilters,
      quickFilter,
      searchQuery,
    };
    const nextKey = JSON.stringify(nextSnapshot);
    if (nextKey === lastHistoryKeyRef.current) return;

    lastHistoryKeyRef.current = nextKey;
    try {
      window.history.pushState({ __wecom: nextSnapshot }, '');
    } catch {
      // Ignorar restricciones de sandbox iframe
    }
  }, [view, editorialPage, activeOverlay, marketplaceFilters, quickFilter, searchQuery]);

  const isFilteredMode =
    quickFilter !== 'all' ||
    searchQuery.trim().length > 0 ||
    selectedStoreId !== null ||
    catalogSortBy !== 'curated' ||
    priceRange !== 'all' ||
    marketplaceFilters.department !== 'all' ||
    marketplaceFilters.bestBrandsOnly ||
    marketplaceFilters.officialStoresOnly ||
    marketplaceFilters.selectedBrand !== null ||
    marketplaceFilters.arrivesTomorrow ||
    marketplaceFilters.pickupToday ||
    marketplaceFilters.homeDelivery ||
    marketplaceFilters.inStoreStock ||
    marketplaceFilters.minPriceCop !== null ||
    marketplaceFilters.maxPriceCop !== null ||
    marketplaceFilters.activeCouponsOnly ||
    marketplaceFilters.minRating > 0 ||
    marketplaceFilters.pricingMode === 'mayorista' ||
    Object.keys(marketplaceFilters.dynamicAttrs).length > 0;

  const filteredProducts = useMemo(() => {
    const base = filterCatalogProducts(
      searchQuery,
      quickFilter,
      catalogProducts,
      selectedStoreId,
      priceRange
    );
    return filterByMarketplaceState(base, marketplaceFilters);
  }, [
    searchQuery,
    quickFilter,
    catalogProducts,
    selectedStoreId,
    priceRange,
    marketplaceFilters,
  ]);

  const catalogFacets = useMemo(
    () => buildDynamicSubfilters(filteredProducts),
    [filteredProducts]
  );

  const effectiveCatalogSubfilter = useMemo<SubfilterId>(() => {
    return catalogFacets.some((f) => f.id === catalogSubfilter)
      ? catalogSubfilter
      : 'all';
  }, [catalogFacets, catalogSubfilter]);

  const activeImmersionProduct = useMemo(() => {
    if (view.kind !== 'immersion') return undefined;
    return (
      (view.productId ? productMap.get(view.productId) : undefined) ??
      catalogProducts.find((p) => p.categoryId === view.categoryId)
    );
  }, [view, productMap, catalogProducts]);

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
    if (marketplaceFilters.selectedBrand) {
      return `Inicio / ${marketplaceFilters.selectedBrand}`;
    }
    if (marketplaceFilters.department !== 'all') {
      const dept = DEPARTMENTS.find((d) => d.id === marketplaceFilters.department);
      return `Inicio / ${dept?.label ?? 'Departamento'}`;
    }
    if (marketplaceFilters.bestBrandsOnly) return 'Inicio / Mejores Marcas';
    if (searchQuery.trim()) return `Inicio / “${searchQuery.trim()}”`;
    if (quickFilter !== 'all') return `Inicio / ${FILTER_TITLES[quickFilter]}`;
    if (catalogSortBy !== 'curated') return 'Inicio / Catálogo WECOM';
    return 'Edición Oficial';
  }, [
    view,
    selectedStoreId,
    searchQuery,
    quickFilter,
    catalogSortBy,
    marketplaceFilters.selectedBrand,
    marketplaceFilters.department,
    marketplaceFilters.bestBrandsOnly,
  ]);

  const compareProducts = useMemo<Product[]>(
    () =>
      store.compareIds
        .map((id) => productMap.get(id))
        .filter((p): p is Product => p !== undefined),
    [store.compareIds, productMap]
  );

  const openCategoryImmersion = useCallback(
    (categoryId: CategoryId, productId?: string) => {
      setView({ kind: 'immersion', categoryId, productId });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const resetToEditorialHome = useCallback(() => {
    runViewTransition(() => {
      setSearchQuery('');
      setQuickFilter('all');
      setSelectedStoreId(null);
      setCatalogSubfilter('all');
      setCatalogSortBy('curated');
      setPriceRange('all');
      setMarketplaceFilters(DEFAULT_MARKETPLACE_FILTERS);
      setView({ kind: 'store' });
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectDepartment = useCallback((dept: DepartmentId) => {
    haptics.tick();
    runViewTransition(() => {
      setSelectedStoreId(null);
      setQuickFilter('all');
      setCatalogSubfilter('all');
      setMarketplaceFilters((prev) => ({
        ...prev,
        department: dept,
        dynamicAttrs: {},
      }));
      setView({ kind: 'store' });
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectBrand = useCallback((brand: string) => {
    haptics.tick();
    runViewTransition(() => {
      setSelectedStoreId(null);
      setQuickFilter('all');
      setCatalogSubfilter('all');
      setMarketplaceFilters((prev) => ({
        ...prev,
        selectedBrand: brand,
      }));
      setView({ kind: 'store' });
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const marketplaceBreadcrumbs = useMemo(
    () =>
      buildMarketplaceBreadcrumbs({
        viewKind: view.kind,
        filters: marketplaceFilters,
        quickFilter,
        selectedStoreId,
        searchQuery,
        activeCategoryId: view.kind === 'immersion' ? view.categoryId : undefined,
        activeProduct: activeImmersionProduct,
        onGoHome: resetToEditorialHome,
        onSelectDepartment: handleSelectDepartment,
        onSelectCategory: (catId) => openCategoryImmersion(catId),
      }),
    [
      view,
      marketplaceFilters,
      quickFilter,
      selectedStoreId,
      searchQuery,
      activeImmersionProduct,
      resetToEditorialHome,
      handleSelectDepartment,
      openCategoryImmersion,
    ]
  );

  const activeGridLabel = useMemo(() => {
    if (searchQuery.trim()) return `Resultados para “${searchQuery.trim()}”`;
    if (selectedStoreId) {
      return getOfficialStoreById(selectedStoreId)?.name ?? 'Tienda Oficial';
    }
    if (marketplaceFilters.selectedBrand) {
      return `Marca: ${marketplaceFilters.selectedBrand}`;
    }
    if (marketplaceFilters.department !== 'all') {
      return (
        DEPARTMENTS.find((d) => d.id === marketplaceFilters.department)?.label ??
        'Departamento'
      );
    }
    if (marketplaceFilters.bestBrandsOnly) return 'Mejores Marcas';
    if (marketplaceFilters.officialStoresOnly) return 'Tiendas Oficiales Verificadas';
    if (marketplaceFilters.pricingMode === 'mayorista') return 'Catálogo Mayorista';
    return FILTER_TITLES[quickFilter];
  }, [searchQuery, selectedStoreId, marketplaceFilters, quickFilter]);

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <SmoothScrollProvider>
          <div className="min-h-screen bg-[#FFFFFF] text-[#1A1816] md:pl-14 flex flex-col overflow-x-clip min-w-0">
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

            {/* Cabecera Compacta (Superficie blanca luminosa + buscador instantáneo + 8 departamentos) */}
            <CompactHeader
              query={searchQuery}
              quickFilter={quickFilter}
              selectedStoreId={selectedStoreId}
              activeDepartment={marketplaceFilters.department}
              bestBrandsOnly={marketplaceFilters.bestBrandsOnly}
              pricingMode={marketplaceFilters.pricingMode}
              catalogProducts={catalogProducts}
              recentlyViewedProducts={recentlyViewedProducts}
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
              onQueryChange={(nextQuery) => {
                setSearchQuery(nextQuery);
                if (nextQuery.trim() && view.kind !== 'store') {
                  setView({ kind: 'store' });
                }
              }}
              onSelectDepartment={handleSelectDepartment}
              onToggleBestBrands={() => {
                haptics.tick();
                runViewTransition(() => {
                  setMarketplaceFilters((prev) => ({
                    ...prev,
                    bestBrandsOnly: !prev.bestBrandsOnly,
                  }));
                  if (view.kind !== 'store') setView({ kind: 'store' });
                });
              }}
              onSelectBrand={handleSelectBrand}
              onSelectProduct={(catId, prodId) =>
                openCategoryImmersion(catId, prodId)
              }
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
                    setPriceRange('all');
                    setMarketplaceFilters(DEFAULT_MARKETPLACE_FILTERS);
                  }
                  if (view.kind !== 'store') setView({ kind: 'store' });
                });
              }}
            />

            {/* Área Principal */}
            <main className="flex-1 flex flex-col min-w-0">
              {view.kind === 'merchant' ? (
                <Suspense fallback={<MerchantSkeleton />}>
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
                <Suspense fallback={<DashboardSkeleton />}>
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
                <Suspense fallback={<ImmersionProductSkeleton />}>
                  <CategoryImmersionView
                    categoryId={view.categoryId}
                    initialProductId={view.productId}
                    catalogProducts={catalogProducts}
                    wishlist={activeWishlistIds}
                    compareIds={store.compareIds}
                    breadcrumbs={marketplaceBreadcrumbs}
                    pricingMode={marketplaceFilters.pricingMode}
                    onChangePricingMode={(nextMode) =>
                      setMarketplaceFilters((prev) => ({
                        ...prev,
                        pricingMode: nextMode,
                      }))
                    }
                    onSelectBrand={handleSelectBrand}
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
                    recentlyViewedProducts={recentlyViewedProducts}
                    onSelectExternalProduct={(catId, prodId) =>
                      openCategoryImmersion(catId, prodId)
                    }
                    onClearRecentlyViewed={clearRecentlyViewed}
                  />
                </Suspense>
              ) : isFilteredMode ? (
                <Suspense fallback={<EditorialViewFallback />}>
                    <CatalogFlashGrid
                      products={filteredProducts}
                      catalogProducts={catalogProducts}
                      selectedStoreId={selectedStoreId}
                      compareIds={store.compareIds}
                      wishlist={activeWishlistIds}
                      activeSubfilter={effectiveCatalogSubfilter}
                      sortBy={catalogSortBy}
                      quickFilter={quickFilter}
                      searchQuery={searchQuery}
                      priceRange={priceRange}
                      marketplaceFilters={marketplaceFilters}
                      breadcrumbs={marketplaceBreadcrumbs}
                      onChangeMarketplaceFilters={setMarketplaceFilters}
                      onSelectBrand={handleSelectBrand}
                      hideEmbeddedSubcategoryBar
                      onChangeSubfilter={setCatalogSubfilter}
                      onChangeSort={setCatalogSortBy}
                      onClearQuickFilter={() =>
                        runViewTransition(() => setQuickFilter('all'))
                      }
                      onClearSearchQuery={() =>
                        runViewTransition(() => setSearchQuery(''))
                      }
                      onChangePriceRange={(nextRange) =>
                        runViewTransition(() => setPriceRange(nextRange))
                      }
                      onClearStoreFilter={() =>
                        runViewTransition(() => setSelectedStoreId(null))
                      }
                      onClearAllFilters={resetToEditorialHome}
                      recentlyViewedProducts={recentlyViewedProducts}
                      onClearRecentlyViewed={clearRecentlyViewed}
                      onOpenOfficialStores={() => setIsOfficialStoresOpen(true)}
                      onToggleCompare={store.toggleCompare}
                      onToggleWishlist={handleToggleFavorite}
                      activeLabel={activeGridLabel}
                      onSelectProduct={(catId, prodId) =>
                        openCategoryImmersion(catId, prodId || undefined)
                      }
                      onQuickAdd={(prodId, varId) => {
                        store.addToCart(prodId, varId, 1);
                        const addedProd = productMap.get(prodId);
                        pushEditorialToast({
                          title: '¡Agregado al carrito!',
                          description: addedProd?.shortLabel ?? 'Pieza añadida',
                          tone: 'success',
                          actionLabel: 'Ver carrito',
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

            {/* Hub de Gamificación (Ruleta WECOM, Atrapa Cupones, Raspa y Gana, Racha 7 Días, Mis Premios) */}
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
                  recentlyViewedProducts={recentlyViewedProducts}
                  onSelectProduct={(catId, prodId) =>
                    openCategoryImmersion(catId, prodId)
                  }
                  onClearRecentlyViewed={clearRecentlyViewed}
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

            {/* Prueba Social Discreta (oculta en PDP, carrito o modales) */}
            <LiveSocialProofToast
              hideOnMobile={view.kind === 'immersion'}
              suppressed={
                view.kind === 'immersion' ||
                isCartOpen ||
                isRewardsHubOpen ||
                isCompareOpen ||
                isAuthPortalOpen ||
                isWatchlistOpen ||
                isMessagesOpen ||
                isOfficialStoresOpen ||
                isSearchPaletteOpen ||
                isToolsMenuOpen
              }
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
