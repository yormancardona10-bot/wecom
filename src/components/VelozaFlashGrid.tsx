import {
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Flame,
  Heart,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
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
import { recolorProductCanvas } from '../utils/recolorProductCanvas';
import { getRecommendedProducts } from '../utils/recommender';
import {
  applySubfilterAndSort,
  buildDynamicSubfilters,
  type PriceRangeId,
  type SortOptionId,
  type SubfilterId,
} from '../utils/subcategoryFilters';
import { runViewTransition } from '../utils/viewTransition';
import { QuickViewModal } from './QuickViewModal';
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
  activeSubfilter?: SubfilterId;
  sortBy?: SortOptionId;
  priceRange?: PriceRangeId;
  hideEmbeddedSubcategoryBar?: boolean;
  onChangeSubfilter?: (id: SubfilterId) => void;
  onChangeSort?: (sort: SortOptionId) => void;
  onClearStoreFilter?: () => void;
  onOpenOfficialStores?: () => void;
  onToggleCompare?: (productId: string) => void;
  onToggleWishlist?: (product: Product) => void;
  onSelectProduct: (
    categoryId: CategoryId,
    productId: string,
    variantId?: string
  ) => void;
  onQuickAdd: (productId: string, variantId: string) => void;
  onAddToCart?: (productId: string, variantId: string, quantity: number) => void;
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
  activeSubfilter: controlledSubfilter,
  sortBy: controlledSortBy,
  priceRange = 'all',
  hideEmbeddedSubcategoryBar = false,
  onChangeSubfilter,
  onChangeSort,
  onClearStoreFilter,
  onToggleCompare,
  onToggleWishlist,
  onSelectProduct,
  onQuickAdd,
  onAddToCart,
  onResetToEditorial,
}: VelozaFlashGridProps) {
  const [addedId, setAddedId] = useState<string | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const addedTimerRef = useRef<number | null>(null);
  const [page, setPage] = useState(1);
  const [internalSubfilter, setInternalSubfilter] = useState<SubfilterId>('all');
  const [internalSortBy, setInternalSortBy] = useState<SortOptionId>('curated');
  const [selectedVariantByProduct, setSelectedVariantByProduct] = useState<
    Record<string, string>
  >({});
  const [recoloredPreviews, setRecoloredPreviews] = useState<
    Record<string, string>
  >({});

  const canHoverDesktop = useMemo(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return false;
    }
    return window.matchMedia('(hover: hover)').matches;
  }, []);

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

  const refinedProducts = useMemo(
    () => applySubfilterAndSort(products, effectiveSubfilter, sortBy, priceRange),
    [products, effectiveSubfilter, sortBy, priceRange]
  );

  const totalPages = Math.max(
    1,
    Math.ceil(refinedProducts.length / ITEMS_PER_PAGE)
  );

  useEffect(() => {
    setPage(1);
    if (controlledSubfilter === undefined) {
      setInternalSubfilter('all');
    }
  }, [activeLabel, products.length, controlledSubfilter]);

  useEffect(() => {
    setPage(1);
  }, [effectiveSubfilter, sortBy]);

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

  const handleSelectSwatch = (product: Product, variantId: string) => {
    haptics.tick();
    setSelectedVariantByProduct((prev) => ({
      ...prev,
      [product.id]: variantId,
    }));

    const targetVar = product.variants.find((v) => v.id === variantId);
    const primaryHex = product.variants[0]?.colorHex;
    const previewKey = `${product.id}:${variantId}`;
    if (
      targetVar?.colorHex &&
      primaryHex &&
      targetVar.colorHex.toLowerCase() !== primaryHex.toLowerCase() &&
      !recoloredPreviews[previewKey]
    ) {
      void recolorProductCanvas(product.image, targetVar.colorHex)
        .then((recolored) => {
          if (recolored && recolored !== product.image) {
            setRecoloredPreviews((prev) => ({
              ...prev,
              [previewKey]: recolored,
            }));
          }
        })
        .catch(() => {
          // Mantener imagen base si canvas no recolora
        });
    }
  };

  const handleQuickAdd = (product: Product, chosenVariantId?: string) => {
    const targetVar =
      product.variants.find((v) => v.id === chosenVariantId) ??
      product.variants[0];
    if (!targetVar) return;
    haptics.success();
    onQuickAdd(product.id, targetVar.id);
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

  return (
    <div className="px-4 sm:px-8 py-4 sm:py-6 space-y-5 max-w-[1440px] mx-auto w-full bg-[#FFFFFF]">
      {/* Cabecera Compacta sin banners redundantes para mostrar productos desde el primer pantallazo */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={onResetToEditorial}
              className="px-1 -ml-1"
            >
              <span>← Vista 4 Columnas</span>
            </ActionButton>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#111827] truncate">
              {activeLabel}{' '}
              <span className="font-mono text-sm sm:text-base font-medium text-[#525252] tabular-nums">
                ({refinedProducts.length})
              </span>
            </h1>
          </div>

          <div className="flex items-center gap-2">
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

            {totalPages > 1 && (
              <nav
                aria-label="Paginación de catálogo"
                className="inline-flex items-center gap-1.5 self-start sm:self-auto bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-1.5 shadow-[0_6px_18px_-8px_rgba(17,24,39,0.10)]"
              >
                <ActionButton
                  variant="ghost"
                  size="icon"
                  disabled={page <= 1}
                  onClick={() => changePage(page - 1)}
                  aria-label="Página anterior"
                  className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl text-[#111827] hover:bg-[#111827] hover:text-[#FFFFFF] hover:no-underline disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#111827]"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </ActionButton>
                <div className="flex items-center gap-2.5 px-3.5 min-h-[38px] rounded-xl bg-[#F7F7F7] border border-[#E5E7EB]">
                  <span className="font-mono text-xs font-bold tracking-[0.1em] text-[#111827] tabular-nums">
                    {String(page).padStart(2, '0')}
                    <span className="mx-1 text-[#525252]/50 font-normal">/</span>
                    <span className="text-[#525252] font-medium">
                      {String(totalPages).padStart(2, '0')}
                    </span>
                  </span>
                  <div className="hidden sm:flex items-center gap-1" aria-hidden="true">
                    {Array.from(
                      { length: Math.min(totalPages, 5) },
                      (_, idx) => {
                        const dotPage = idx + 1;
                        const active = dotPage === page;
                        return (
                          <span
                            key={dotPage}
                            className={`h-1.5 rounded-full transition-all duration-200 ${
                              active
                                ? 'w-5 bg-[#C49A45]'
                                : 'w-1.5 bg-[#111827]/20'
                            }`}
                          />
                        );
                      }
                    )}
                  </div>
                </div>
                <ActionButton
                  variant="ghost"
                  size="icon"
                  disabled={page >= totalPages}
                  onClick={() => changePage(page + 1)}
                  aria-label="Página siguiente"
                  className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl text-[#111827] hover:bg-[#111827] hover:text-[#FFFFFF] hover:no-underline disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#111827]"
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
      </div>

      {/* Grilla Paginada de Productos */}
      {refinedProducts.length === 0 ? (
        <div className="py-16 px-6 text-center bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl space-y-3">
          <p className="text-lg font-semibold text-[#111827]">
            No encontramos productos para esa búsqueda
          </p>
          <p className="text-sm text-[#525252]">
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
              const chosenVariantId =
                selectedVariantByProduct[product.id] ??
                product.variants[0]?.id ??
                '';
              const activeVariant =
                product.variants.find((v) => v.id === chosenVariantId) ??
                product.variants[0];
              const previewSrc =
                recoloredPreviews[`${product.id}:${chosenVariantId}`] ??
                product.image;
              const secondaryHoverSrc = canHoverDesktop
                ? product.galleryViews?.find(
                    (v) => v.image && v.image !== previewSrc
                  )?.image ?? null
                : null;
              const unitPrice =
                product.price + (activeVariant?.priceDelta ?? 0);
              const unitOriginal =
                product.originalPrice + (activeVariant?.priceDelta ?? 0);
              const isAdded = addedId === product.id;
              const isCompared = compareIds.includes(product.id);
              const isSaved = wishlist.includes(product.id);

              return (
                <article
                  key={product.id}
                  onMouseEnter={() => prefetchProductImage(product.image)}
                  onClick={(e) => {
                    const target = e.target as HTMLElement | null;
                    if (
                      target?.closest(
                        'button, a, input, select, textarea, [role="group"]'
                      )
                    ) {
                      return;
                    }
                    haptics.tap();
                    onSelectProduct(
                      product.categoryId,
                      product.id,
                      chosenVariantId || undefined
                    );
                  }}
                  className="bg-[#FFFFFF] border border-[#E5E7EB] hover:border-[#111827]/35 hover:shadow-md rounded-2xl overflow-hidden flex flex-col justify-between group hover:-translate-y-0.5 transition-all duration-150 cursor-pointer"
                >
                  <m.div
                    layoutId={`product-card-${product.id}`}
                    transition={{
                      type: 'spring',
                      stiffness: 320,
                      damping: 30,
                      mass: 0.8,
                    }}
                    className="aspect-square bg-[#F7F7F7] relative overflow-hidden"
                  >
                    {/* Shimmer placeholder suave para CLS ~ 0 */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-r from-[#F7F7F7] via-[#EFEFEF] to-[#F7F7F7] animate-pulse motion-reduce:animate-none"
                    />

                    <ResilientImage
                      src={previewSrc}
                      alt={product.imageAlt}
                      fallbackTitle={cleanTitle}
                      loading="lazy"
                      decoding="async"
                      className="relative z-[1] w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />

                    {secondaryHoverSrc && (
                      <img
                        src={secondaryHoverSrc}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 z-[2] w-full h-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
                      />
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        haptics.tap();
                        setQuickViewProduct(product);
                      }}
                      aria-label={`Vista rápida de ${product.shortLabel}`}
                      className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1.5 rounded-full bg-[#FFFFFF]/95 hover:bg-[#111827] text-[#111827] hover:text-[#FFFFFF] border border-[#E5E7EB] shadow-sm text-[11px] font-semibold inline-flex items-center gap-1.5 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100 transition-opacity duration-150 cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Vista rápida</span>
                    </button>

                    <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 pointer-events-none">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#C84B28] text-[#FFFFFF] text-[11px] font-bold tabular-nums">
                        -{product.discountPercent}%
                      </span>
                      {product.isFlashDeal && (
                        <span className="px-2 py-0.5 rounded-full bg-[#111827] text-[#FDBA74] text-[10px] font-semibold inline-flex items-center gap-1">
                          <Flame className="w-3 h-3" aria-hidden="true" />
                          Relámpago
                        </span>
                      )}
                    </div>

                    {(onToggleWishlist || onToggleCompare) && (
                      <div
                        className="absolute top-2.5 right-2.5 flex items-center gap-1.5 z-10"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {onToggleCompare && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              haptics.tick();
                              onToggleCompare(product.id);
                            }}
                            aria-pressed={isCompared}
                            aria-label={`Comparar ${product.shortLabel}`}
                            title={
                              isCompared ? 'En comparador' : 'Comparar producto'
                            }
                            className={`h-8 px-2.5 rounded-full backdrop-blur-sm border text-[10px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                              isCompared
                                ? 'bg-[#111827] text-[#FFFFFF] border-[#111827]'
                                : 'bg-[#FFFFFF]/92 text-[#111827] border-[#E5E7EB] hover:border-[#111827]'
                            }`}
                          >
                            <ArrowLeftRight
                              className="w-3 h-3 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="hidden sm:inline">
                              {isCompared ? 'En comparador' : 'Comparar'}
                            </span>
                          </button>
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
                            className={`w-8 h-8 rounded-full backdrop-blur-sm border ${
                              isSaved
                                ? 'bg-[#111827] text-[#FB7185] border-[#111827] hover:bg-[#111827]'
                                : 'bg-[#FFFFFF]/92 text-[#111827] border-[#E5E7EB] hover:bg-[#FFFFFF] hover:border-[#111827]'
                            }`}
                          >
                            <Heart
                              className={`w-3.5 h-3.5 ${isSaved ? 'fill-[#FB7185]' : ''}`}
                              aria-hidden="true"
                            />
                          </ActionButton>
                        )}
                      </div>
                    )}
                  </m.div>

                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-medium text-[#525252] flex items-center justify-between gap-2">
                        <span className="truncate">
                          {cat?.number} · {officialStore.name}
                        </span>
                        <span className="font-mono text-[10px] text-[#045743] inline-flex items-center gap-0.5 shrink-0 font-semibold">
                          <Truck className="w-3 h-3" aria-hidden="true" />
                          <span>
                            {officialStore.dispatchSla === '24-48h'
                              ? 'Retira hoy · Llega mañana'
                              : officialStore.dispatchSla}
                          </span>
                        </span>
                      </p>

                      <h3 className="text-sm font-semibold text-[#111827] leading-snug line-clamp-2 min-h-[2.5rem] group-hover:underline">
                        {cleanTitle}
                      </h3>

                      {/* Swatches compactos interactivos de variante / color */}
                      {product.variants.length > 0 && (
                        <div
                          className="flex items-center gap-1.5 pt-0.5"
                          role="group"
                          aria-label={`Opciones de color o variante para ${product.shortLabel}`}
                        >
                          {product.variants.slice(0, 4).map((variant) => {
                            const selected = variant.id === activeVariant?.id;
                            return (
                              <button
                                key={variant.id}
                                type="button"
                                aria-pressed={selected}
                                aria-label={`Seleccionar variante ${variant.label} de ${product.shortLabel}`}
                                title={variant.label}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectSwatch(product, variant.id);
                                }}
                                className={`w-6 h-6 rounded-full flex items-center justify-center border transition-all cursor-pointer ${
                                  selected
                                    ? 'border-[#111827] ring-1 ring-[#111827] ring-offset-1'
                                    : 'border-[#E5E7EB] hover:border-[#111827]/60'
                                }`}
                              >
                                <span
                                  aria-hidden="true"
                                  className="w-4 h-4 rounded-full border border-black/10"
                                  style={{
                                    backgroundColor:
                                      variant.colorHex ?? '#D1D5DB',
                                  }}
                                />
                              </button>
                            );
                          })}
                          {product.variants.length > 4 && (
                            <span className="font-mono text-[10px] text-[#525252] tabular-nums">
                              +{product.variants.length - 4}
                            </span>
                          )}
                          {activeVariant && (
                            <span className="text-[11px] text-[#525252] truncate ml-0.5">
                              {activeVariant.label}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="flex items-center gap-2 text-[11px] text-[#525252] tabular-nums">
                        {statusBadge.kind === 'rating' ? (
                          <>
                            <span className="inline-flex items-center gap-1 font-semibold text-[#111827]">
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
                                  : 'bg-[#F3F4F6] text-[#111827] border-[#E5E7EB]'
                            }`}
                          >
                            {statusBadge.label}
                          </span>
                        )}

                        {statusBadge.kind === 'rating' &&
                          unitPrice < 50000 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#FDECE8] text-[#C84B28] font-mono text-[10px] font-bold">
                              &lt; $50K
                            </span>
                          )}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#E5E7EB] space-y-2.5">
                      <div className="flex items-baseline gap-2 tabular-nums">
                        <span className="text-lg font-bold text-[#111827]">
                          {formatCOP(unitPrice)}
                        </span>
                        <span className="text-xs text-[#525252] line-through">
                          {formatCOP(unitOriginal)}
                        </span>
                      </div>

                      <ActionButton
                        variant="primary"
                        size="md"
                        fullWidth
                        onClick={(e) => {
                          e.stopPropagation();
                          handleQuickAdd(product, chosenVariantId);
                        }}
                        className={`min-h-[44px] ${
                          isAdded
                            ? 'bg-[#045743] border-[#045743] hover:bg-[#045743]'
                            : ''
                        }`}
                      >
                        {isAdded ? (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>✓ Agregado</span>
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

      {/* Recomendaciones curadas debajo de la grilla principal */}
      {recommended.length > 0 && (
        <div className="space-y-2.5 pt-4 border-t border-[#E5E7EB]">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#525252] inline-flex items-center gap-1.5">
              <Sparkles
                className="w-3.5 h-3.5 text-[#C84B28]"
                aria-hidden="true"
              />
              <span>Curado para tu mirada</span>
            </p>
            <span className="font-mono text-[10px] text-[#525252]">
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
                className="p-2.5 min-h-[64px] rounded-xl bg-[#FFFFFF] hover:bg-[#F7F7F7] border border-[#E5E7EB] flex items-center gap-3 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
              >
                <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#F7F7F7] shrink-0">
                  <ResilientImage
                    src={product.image}
                    alt={product.name}
                    fallbackTitle={product.shortLabel}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[10px] text-[#045743] truncate">
                    {reason}
                  </p>
                  <p className="text-xs font-semibold text-[#111827] truncate">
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

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddToCart={(prodId, varId, qty) => {
          if (onAddToCart) {
            onAddToCart(prodId, varId, qty);
          } else {
            for (let i = 0; i < qty; i += 1) {
              onQuickAdd(prodId, varId);
            }
          }
        }}
        onInspectFull={onSelectProduct}
      />
    </div>
  );
}
