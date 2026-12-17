import {
  ArrowLeftRight,
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Flame,
  Heart,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { m } from 'motion/react';
import { formatCOP, PRODUCTS } from '../data/catalog';
import {
  getOfficialStoreById,
  getOfficialStoreForProduct,
} from '../data/officialStores';
import type {
  CategoryId,
  MarketplaceFilterState,
  OfficialStoreId,
  Product,
  QuickFilterType,
} from '../types/store';
import {
  countActiveMarketplaceFilters,
  DEFAULT_MARKETPLACE_FILTERS,
  getEffectiveProductPrice,
  type MarketplaceBreadcrumbStep,
} from '../utils/catalogFiltering';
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
import {
  ActiveFilterChips,
  type PriceRangeFilterId,
} from './ActiveFilterChips';
import { CatalogBreadcrumbs } from './CatalogBreadcrumbs';
import {
  CatalogFiltersDrawer,
  CatalogFiltersPanel,
  WholesalePricingToggle,
} from './CatalogFiltersPanel';
import { RecentlyViewedSection } from './RecentlyViewedSection';
import { ResilientImage } from './ResilientImage';
import { SubcategoryBar } from './SubcategoryBar';
import { ActionButton } from './ui/ActionButton';

interface CatalogFlashGridProps {
  products: Product[];
  catalogProducts?: Product[];
  activeLabel: string;
  selectedStoreId?: OfficialStoreId | null;
  compareIds?: string[];
  wishlist?: string[];
  activeSubfilter?: SubfilterId;
  sortBy?: SortOptionId;
  hideEmbeddedSubcategoryBar?: boolean;
  marketplaceFilters?: MarketplaceFilterState;
  breadcrumbs?: MarketplaceBreadcrumbStep[];
  onChangeMarketplaceFilters?: (
    updater: (prev: MarketplaceFilterState) => MarketplaceFilterState
  ) => void;
  onSelectBrand?: (brand: string) => void;
  onChangeSubfilter?: (id: SubfilterId) => void;
  onChangeSort?: (sort: SortOptionId) => void;
  onClearStoreFilter?: () => void;
  onOpenOfficialStores?: () => void;
  onToggleCompare?: (productId: string) => void;
  onToggleWishlist?: (product: Product) => void;
  onSelectProduct: (categoryId: CategoryId, productId: string) => void;
  onQuickAdd: (productId: string, variantId: string) => void;
  onResetToEditorial: () => void;
  quickFilter?: QuickFilterType;
  searchQuery?: string;
  priceRange?: PriceRangeFilterId;
  onClearQuickFilter?: () => void;
  onClearSearchQuery?: () => void;
  onChangePriceRange?: (range: PriceRangeFilterId) => void;
  onClearAllFilters?: () => void;
  recentlyViewedProducts?: Product[];
  onClearRecentlyViewed?: () => void;
}

const ITEMS_PER_PAGE = 12;

export function CatalogFlashGrid({
  products,
  catalogProducts = PRODUCTS,
  activeLabel,
  selectedStoreId = null,
  compareIds = [],
  wishlist = [],
  activeSubfilter: controlledSubfilter,
  sortBy: controlledSortBy,
  hideEmbeddedSubcategoryBar = false,
  marketplaceFilters: controlledMarketplaceFilters,
  breadcrumbs,
  onChangeMarketplaceFilters,
  onSelectBrand,
  onChangeSubfilter,
  onChangeSort,
  onClearStoreFilter,
  onToggleCompare,
  onToggleWishlist,
  onSelectProduct,
  onQuickAdd,
  onResetToEditorial,
  quickFilter = 'all',
  searchQuery = '',
  priceRange = 'all',
  onClearQuickFilter,
  onClearSearchQuery,
  onChangePriceRange,
  onClearAllFilters,
  recentlyViewedProducts = [],
  onClearRecentlyViewed,
}: CatalogFlashGridProps) {
  const [addedId, setAddedId] = useState<string | null>(null);
  const addedTimerRef = useRef<number | null>(null);
  const [page, setPage] = useState(1);
  const [internalSubfilter, setInternalSubfilter] = useState<SubfilterId>('all');
  const [internalSortBy, setInternalSortBy] = useState<SortOptionId>('curated');
  const [internalFilters, setInternalFilters] = useState<MarketplaceFilterState>(
    DEFAULT_MARKETPLACE_FILTERS
  );
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  const activeFilters = controlledMarketplaceFilters ?? internalFilters;
  const updateFilters = (
    updater: (prev: MarketplaceFilterState) => MarketplaceFilterState
  ) => {
    if (onChangeMarketplaceFilters) {
      onChangeMarketplaceFilters(updater);
    } else {
      setInternalFilters(updater);
    }
  };

  const activeSubfilter = controlledSubfilter ?? internalSubfilter;
  const sortBy = controlledSortBy ?? internalSortBy;

  const setActiveSubfilter = (next: SubfilterId) => {
    setInternalSubfilter(next);
    onChangeSubfilter?.(next);
  };

  const setSortBy = (next: SortOptionId) => {
    setInternalSortBy(next);
    onChangeSort?.(next);
  };

  useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  const facets = useMemo(() => buildDynamicSubfilters(products), [products]);

  const effectiveSubfilter = useMemo<SubfilterId>(() => {
    return facets.some((f) => f.id === activeSubfilter) ? activeSubfilter : 'all';
  }, [facets, activeSubfilter]);

  const refinedProducts = useMemo(() => {
    const base = applySubfilterAndSort(products, effectiveSubfilter, sortBy);
    if (activeFilters.pricingMode === 'mayorista' && (sortBy === 'price_asc' || sortBy === 'price_desc')) {
      return [...base].sort((a, b) => {
        const pa = getEffectiveProductPrice(a, 'mayorista').unitPrice;
        const pb = getEffectiveProductPrice(b, 'mayorista').unitPrice;
        return sortBy === 'price_asc' ? pa - pb : pb - pa;
      });
    }
    return base;
  }, [products, effectiveSubfilter, sortBy, activeFilters.pricingMode]);

  const totalPages = Math.max(1, Math.ceil(refinedProducts.length / ITEMS_PER_PAGE));

  useEffect(() => {
    setPage(1);
    if (controlledSubfilter === undefined) {
      setInternalSubfilter('all');
    }
  }, [activeLabel, products.length, controlledSubfilter]);

  useEffect(() => {
    setPage(1);
  }, [effectiveSubfilter, sortBy, activeFilters]);

  const paginatedProducts = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return refinedProducts.slice(start, start + ITEMS_PER_PAGE);
  }, [refinedProducts, page, totalPages]);

  const recommended = useMemo(
    () => getRecommendedProducts(catalogProducts, [], 4),
    [catalogProducts, activeLabel, products.length]
  );

  const activeStore = getOfficialStoreById(selectedStoreId);
  const activeFilterCount = countActiveMarketplaceFilters(
    activeFilters,
    quickFilter,
    searchQuery,
    selectedStoreId,
    priceRange
  );

  const resolvedBreadcrumbs: MarketplaceBreadcrumbStep[] =
    breadcrumbs && breadcrumbs.length > 0
      ? breadcrumbs
      : [
          { id: 'home', label: 'Inicio', onClick: onResetToEditorial },
          { id: 'active', label: activeLabel },
        ];

  const handleQuickAdd = (product: Product) => {
    const firstVar = product.variants[0];
    if (!firstVar) return;
    haptics.success();
    onQuickAdd(product.id, firstVar.id);
    setAddedId(product.id);
    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current);
    }
    addedTimerRef.current = window.setTimeout(() => {
      setAddedId(null);
      addedTimerRef.current = null;
    }, 1100);
  };

  const changePage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    if (clamped === page) return;
    haptics.tick();
    runViewTransition(() => setPage(clamped));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetAllFilters = () => {
    if (onClearAllFilters) {
      onClearAllFilters();
    } else {
      setInternalFilters(DEFAULT_MARKETPLACE_FILTERS);
      setActiveSubfilter('all');
      setSortBy('curated');
      onResetToEditorial();
    }
  };

  return (
    <div className="px-4 sm:px-8 py-4 sm:py-6 space-y-5 max-w-[1440px] mx-auto w-full min-w-0 overflow-x-clip bg-[#FFFFFF]">
      {/* Breadcrumbs (máximo 3 niveles) */}
      <CatalogBreadcrumbs steps={resolvedBreadcrumbs} />

      {/* Cabecera de resultados + Toggle Detal/Mayorista + Gatillo Filtros Móvil */}
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={onResetToEditorial}
              className="px-1 -ml-1 text-[#57534E] hover:text-[#1A1816]"
            >
              <span>← Vista 8 Colecciones</span>
            </ActionButton>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#1A1816] max-w-full min-w-0 truncate">
              {activeLabel}{' '}
              <span className="font-mono text-sm sm:text-base font-medium text-[#57534E] tabular-nums">
                ({refinedProducts.length})
              </span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeStore && (
              <div className="flex items-center gap-2 text-xs text-[#045743] bg-[#E8F3ED] border border-[#045743]/20 rounded-xl px-2.5 py-1.5">
                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {activeStore.name} · Envío {activeStore.dispatchSla}
                  </span>
                </span>
                {onClearStoreFilter && (
                  <button
                    type="button"
                    onClick={onClearStoreFilter}
                    className="text-[11px] font-semibold underline cursor-pointer"
                  >
                    Quitar
                  </button>
                )}
              </div>
            )}

            <WholesalePricingToggle
              compact
              pricingMode={activeFilters.pricingMode}
              onChangeMode={(mode) =>
                updateFilters((prev) => ({ ...prev, pricingMode: mode }))
              }
            />

            <button
              type="button"
              data-testid="mobile-filters-trigger"
              onClick={() => setIsMobileFiltersOpen(true)}
              className="lg:hidden min-h-[40px] px-3.5 rounded-xl bg-[#FFFFFF] border border-[#E6E6E2] hover:border-[#1A1816] text-xs font-semibold text-[#1A1816] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                Filtros{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </span>
            </button>

            {totalPages > 1 && (
              <nav
                aria-label="Paginación de catálogo"
                className="inline-flex items-center gap-1.5 bg-[#FFFFFF] border border-[#E6E6E2] rounded-xl p-1"
              >
                <ActionButton
                  variant="ghost"
                  size="icon"
                  disabled={page <= 1}
                  onClick={() => changePage(page - 1)}
                  aria-label="Página anterior"
                  className="min-w-[36px] min-h-[36px] rounded-lg text-[#1A1816] hover:bg-[#F8F9FA] disabled:opacity-30"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </ActionButton>
                <span className="px-2 font-mono text-xs font-bold text-[#1A1816] tabular-nums">
                  {String(page).padStart(2, '0')} / {String(totalPages).padStart(2, '0')}
                </span>
                <ActionButton
                  variant="ghost"
                  size="icon"
                  disabled={page >= totalPages}
                  onClick={() => changePage(page + 1)}
                  aria-label="Página siguiente"
                  className="min-w-[36px] min-h-[36px] rounded-lg text-[#1A1816] hover:bg-[#F8F9FA] disabled:opacity-30"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </ActionButton>
              </nav>
            )}
          </div>
        </div>

        {!hideEmbeddedSubcategoryBar && products.length > 0 && (
          <SubcategoryBar
            facets={facets}
            activeSubfilter={effectiveSubfilter}
            sortBy={sortBy}
            onSelectSubfilter={setActiveSubfilter}
            onChangeSort={setSortBy}
          />
        )}

        <ActiveFilterChips
          quickFilter={quickFilter}
          searchQuery={searchQuery}
          selectedStoreId={selectedStoreId}
          activeSubfilter={effectiveSubfilter}
          subfilterFacets={facets}
          priceRange={priceRange}
          sortBy={sortBy}
          marketplaceFilters={activeFilters}
          onChangeMarketplaceFilters={updateFilters}
          onClearQuickFilter={() => onClearQuickFilter?.()}
          onClearSearchQuery={() => onClearSearchQuery?.()}
          onClearStoreFilter={() => onClearStoreFilter?.()}
          onClearSubfilter={() => setActiveSubfilter('all')}
          onChangePriceRange={onChangePriceRange}
          onClearSort={() => setSortBy('curated')}
          onClearAll={resetAllFilters}
        />
      </div>

      {/* Layout de 2 bloques: Sidebar Izquierdo de Filtros (Desktop) + Grilla de Productos */}
      <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] gap-6 items-start">
        <div className="hidden lg:block lg:sticky lg:top-24">
          <CatalogFiltersPanel
            filters={activeFilters}
            catalogProducts={catalogProducts}
            filteredProducts={refinedProducts}
            onChangeFilters={updateFilters}
            onResetFilters={resetAllFilters}
          />
        </div>

        <div className="min-w-0 space-y-6">
          {refinedProducts.length === 0 ? (
            <div className="space-y-5">
              <div className="py-12 px-6 text-center bg-[#F8F9FA] border border-[#E6E6E2] rounded-2xl space-y-3.5">
                <p className="text-lg font-semibold text-[#1A1816]">
                  No encontramos piezas con esta combinación de filtros
                </p>
                <p className="text-sm text-[#57534E] max-w-md mx-auto">
                  Ajusta tu búsqueda, quita alguno de los filtros activos o regresa a las 8 colecciones editoriales.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <ActionButton variant="primary" onClick={resetAllFilters}>
                    Limpiar filtros
                  </ActionButton>
                  <ActionButton variant="secondary" onClick={onResetToEditorial}>
                    Ver todas las colecciones
                  </ActionButton>
                </div>
              </div>

              {recentlyViewedProducts.length > 0 && (
                <RecentlyViewedSection
                  products={recentlyViewedProducts}
                  variant="band"
                  onSelectProduct={onSelectProduct}
                  onQuickAdd={(prodId, varId) => {
                    const prod = catalogProducts.find((p) => p.id === prodId);
                    const targetVar = varId ?? prod?.variants[0]?.id;
                    if (targetVar) onQuickAdd(prodId, targetVar);
                  }}
                  onClear={onClearRecentlyViewed}
                />
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {paginatedProducts.map((product, index) => {
                  const officialStore = getOfficialStoreForProduct(product);
                  const { cleanTitle } = formatEditorialTitle(product.name);
                  const statusBadge = getCardStatusBadge(product, {
                    isOfficialFastDispatch: officialStore.dispatchSla === '24-48h',
                  });
                  const priceSummary = getEffectiveProductPrice(
                    product,
                    activeFilters.pricingMode
                  );
                  const isAdded = addedId === product.id;
                  const isCompared = compareIds.includes(product.id);
                  const isSaved = wishlist.includes(product.id);
                  const cardExcerpt = product.specs[0] ?? product.description;

                  return (
                    <article
                      key={product.id}
                      data-testid={`catalog-product-card-${product.id}`}
                      onMouseEnter={() => prefetchProductImage(product.image)}
                      className="min-w-0 bg-[#FFFFFF] border border-[#E6E6E2] rounded-2xl overflow-hidden flex flex-col justify-between group hover:-translate-y-0.5 hover:border-[#1A1816]/30 hover:shadow-[0_12px_32px_-16px_rgba(26,24,22,0.16)] transition-all duration-200"
                    >
                      <div
                        onClick={() => {
                          haptics.tap();
                          onSelectProduct(product.categoryId, product.id);
                        }}
                        className="aspect-square bg-[#F5F5F2] relative overflow-hidden cursor-pointer border-b border-[#E6E6E2]/80"
                      >
                        <ResilientImage
                          src={product.image}
                          alt={product.imageAlt}
                          fallbackTitle={cleanTitle}
                          fallbackBrand={product.brand}
                          loading={index < 6 ? 'eager' : 'lazy'}
                          className="w-full h-full object-cover opacity-100 filter-none transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                        />

                        {/* Máximo 2 badges compactos arriba-izquierda */}
                        {(priceSummary.savingsPct > 0 ||
                          activeFilters.pricingMode === 'mayorista' ||
                          product.deliveryOptions?.arrivesTomorrow) && (
                          <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 pointer-events-none">
                            {priceSummary.savingsPct > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-[#C84B28] text-white text-[11px] font-bold tabular-nums shadow-xs">
                                -{priceSummary.savingsPct}%
                              </span>
                            )}
                            {activeFilters.pricingMode === 'mayorista' ? (
                              <span className="px-2 py-0.5 rounded-full bg-[#045743] text-white text-[10px] font-semibold shadow-xs">
                                Mayorista
                              </span>
                            ) : product.deliveryOptions?.arrivesTomorrow ? (
                              <span className="px-2 py-0.5 rounded-full bg-[#045743] text-white text-[10px] font-semibold shadow-xs">
                                Llega mañana
                              </span>
                            ) : null}
                          </div>
                        )}

                        {(onToggleWishlist || onToggleCompare) && (
                          <div
                            className="absolute top-2.5 right-2.5 flex items-center gap-1.5 z-10"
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
                                title={
                                  isCompared ? 'En tabla comparadora' : '± Comparar'
                                }
                                className={`rounded-full border shadow-xs ${
                                  isCompared
                                    ? 'bg-[#1A1816] text-white border-[#1A1816] hover:bg-[#1A1816]'
                                    : 'bg-[#FFFFFF]/95 text-[#1A1816] border-[#E6E6E2] hover:bg-[#FFFFFF]'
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
                                aria-label={`Guardar ${product.shortLabel} en Favoritos`}
                                title="Guardar en Favoritos"
                                className={`rounded-full border shadow-xs ${
                                  isSaved
                                    ? 'bg-[#1A1816] text-[#C84B28] border-[#1A1816] hover:bg-[#1A1816]'
                                    : 'bg-[#FFFFFF]/95 text-[#1A1816] border-[#E6E6E2] hover:bg-[#FFFFFF]'
                                }`}
                              >
                                <Heart
                                  className={`w-4 h-4 ${
                                    isSaved ? 'fill-[#C84B28] text-[#C84B28]' : ''
                                  }`}
                                  aria-hidden="true"
                                />
                              </ActionButton>
                            )}
                          </div>
                        )}

                        {/* Acciones discretas al pasar el cursor sin tapar el centro */}
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="hidden sm:flex items-center gap-1.5 absolute inset-x-2.5 bottom-2.5 z-10 pointer-events-none opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-200"
                        >
                          <button
                            type="button"
                            onClick={() => handleQuickAdd(product)}
                            aria-label={`Añadir rápido ${cleanTitle} al carrito`}
                            className={`pointer-events-auto flex-1 h-8 px-3 rounded-xl text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-md backdrop-blur-xs cursor-pointer transition-colors ${
                              isAdded
                                ? 'bg-[#045743] text-white'
                                : 'bg-[#1A1816]/95 hover:bg-[#C84B28] text-white'
                            }`}
                          >
                            {isAdded ? (
                              <>
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>En tu bolsa</span>
                              </>
                            ) : (
                              <>
                                <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Añadir rápido</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              haptics.tap();
                              onSelectProduct(product.categoryId, product.id);
                            }}
                            aria-label={`Vista rápida de ${cleanTitle}`}
                            title="Vista rápida"
                            className="pointer-events-auto h-8 w-8 rounded-xl bg-[#FFFFFF]/95 hover:bg-[#1A1816] hover:text-white text-[#1A1816] border border-[#E6E6E2] inline-flex items-center justify-center shadow-md backdrop-blur-xs cursor-pointer transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="p-4 space-y-3 flex-1 flex flex-col justify-between bg-[#FFFFFF]">
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-medium text-[#57534E] flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {product.brand ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (onSelectBrand) {
                                      onSelectBrand(product.brand!);
                                    } else {
                                      updateFilters((prev) => ({
                                        ...prev,
                                        selectedBrand: product.brand ?? null,
                                      }));
                                    }
                                  }}
                                  className="text-[11px] uppercase tracking-wider font-semibold text-[#57534E] hover:text-[#1A1816] hover:underline truncate cursor-pointer"
                                >
                                  {product.brand}
                                </button>
                              ) : (
                                <span className="text-[11px] uppercase tracking-wider font-semibold text-[#57534E] truncate">
                                  {officialStore.name}
                                </span>
                              )}
                              {product.isBestBrand && (
                                <Award
                                  className="w-3.5 h-3.5 text-[#C49A45] shrink-0"
                                  aria-label="Marca destacada"
                                />
                              )}
                              {product.isFlashDeal && (
                                <Flame
                                  className="w-3.5 h-3.5 text-[#C84B28] shrink-0"
                                  aria-label="Oferta Relámpago"
                                />
                              )}
                            </div>

                            <span className="font-mono text-[10px] text-[#045743] inline-flex items-center gap-0.5 shrink-0">
                              <Truck className="w-3 h-3" aria-hidden="true" />
                              <span>
                                {product.deliveryOptions?.arrivesTomorrow
                                  ? '24h'
                                  : officialStore.dispatchSla}
                              </span>
                            </span>
                          </div>

                          <h3
                            onClick={() =>
                              onSelectProduct(product.categoryId, product.id)
                            }
                            className="text-[15px] font-semibold text-[#1A1816] leading-snug line-clamp-2 min-h-[2.5rem] break-words cursor-pointer group-hover:text-[#C84B28] transition-colors"
                          >
                            {cleanTitle}
                          </h3>

                          <p className="text-xs text-[#57534E] leading-snug line-clamp-1">
                            {cardExcerpt}
                          </p>

                          <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] text-[#57534E] tabular-nums">
                            {product.rating > 0 ? (
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="inline-flex items-center gap-1 font-semibold text-[#1A1816]">
                                  <Star
                                    className="w-3 h-3 fill-[#C49A45] text-[#C49A45]"
                                    aria-hidden="true"
                                  />
                                  <span>{product.rating.toFixed(1)}</span>
                                </span>
                                <span className="text-[#57534E]">
                                  ({product.reviewCount})
                                </span>
                                {product.soldCount > 0 && (
                                  <span className="truncate">
                                    · {product.soldCount} vendidos
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span
                                className={`font-mono text-[10px] font-semibold ${
                                  statusBadge.tone === 'under50k'
                                    ? 'text-[#C84B28]'
                                    : statusBadge.tone === 'fast'
                                      ? 'text-[#045743]'
                                      : 'text-[#57534E]'
                                }`}
                              >
                                {statusBadge.label}
                              </span>
                            )}

                            {product.variants.length > 1 && (
                              <div
                                className="flex items-center gap-1 shrink-0"
                                title={`${product.variants.length} opciones disponibles`}
                              >
                                {product.variants.slice(0, 4).map((v) => (
                                  <span
                                    key={v.id}
                                    className="w-3 h-3 rounded-full border border-[#1A1816]/20 ring-1 ring-white"
                                    style={{ backgroundColor: v.colorHex }}
                                    aria-hidden="true"
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="pt-2.5 border-t border-[#E6E6E2] space-y-2.5">
                          <div className="space-y-0.5 tabular-nums">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <span
                                data-testid={`card-price-${product.id}`}
                                className={`text-lg font-bold ${
                                  activeFilters.pricingMode === 'mayorista'
                                    ? 'text-[#045743]'
                                    : 'text-[#1A1816]'
                                }`}
                              >
                                {formatCOP(priceSummary.unitPrice)}
                              </span>
                              <span className="text-xs text-[#57534E] line-through">
                                {formatCOP(priceSummary.originalUnitPrice)}
                              </span>
                            </div>
                            {activeFilters.pricingMode === 'mayorista' && (
                              <p className="text-[11px] font-semibold text-[#045743] inline-flex items-center gap-1">
                                <Package className="w-3 h-3" aria-hidden="true" />
                                <span>
                                  Mayorista {priceSummary.minWholesaleQty ?? 6}+ uds / desde 6 uds
                                </span>
                              </p>
                            )}
                          </div>

                          <ActionButton
                            variant="primary"
                            size="md"
                            fullWidth
                            onClick={() => handleQuickAdd(product)}
                            className={
                              isAdded
                                ? 'bg-[#045743] border-[#045743] hover:bg-[#045743]'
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
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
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
      </div>

      {/* Recomendaciones curadas debajo de la grilla principal */}
      {recommended.length > 0 && (
        <div className="rounded-2xl bg-[#F7F6F3] border border-[#E6E6E2] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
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
                className="p-2.5 min-h-[64px] rounded-xl bg-[#FFFFFF] hover:border-[#1A1816]/30 border border-[#E6E6E2] flex items-center gap-3 text-left transition-all cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#C84B28]"
              >
                <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#F5F5F2] border border-[#E6E6E2] shrink-0">
                  <ResilientImage
                    src={product.image}
                    alt={product.name}
                    fallbackTitle={product.shortLabel}
                    fallbackBrand={product.brand}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[10px] text-[#045743] truncate">
                    {reason}
                  </p>
                  <p className="text-xs font-semibold text-[#1A1816] truncate">
                    {product.shortLabel}
                  </p>
                  <p className="text-xs font-bold text-[#C84B28] tabular-nums">
                    {formatCOP(
                      getEffectiveProductPrice(product, activeFilters.pricingMode)
                        .unitPrice
                    )}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Drawer móvil de Filtros */}
      <CatalogFiltersDrawer
        isOpen={isMobileFiltersOpen}
        onClose={() => setIsMobileFiltersOpen(false)}
        filters={activeFilters}
        catalogProducts={catalogProducts}
        filteredProducts={refinedProducts}
        onChangeFilters={updateFilters}
        onResetFilters={resetAllFilters}
      />
    </div>
  );
}
