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
  onSelectProduct: (categoryId: CategoryId, productId: string) => void;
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

  const totalPages = Math.max(1, Math.ceil(refinedProducts.length / ITEMS_PER_PAGE));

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

  return (
    <div className="px-4 sm:px-8 py-4 sm:py-6 space-y-5 max-w-[1440px] mx-auto w-full">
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
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#1A1816] truncate">
              {activeLabel}{' '}
              <span className="font-mono text-sm sm:text-base font-medium text-[#1A1816]/55 tabular-nums">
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
                className="inline-flex items-center gap-1.5 self-start sm:self-auto bg-[#FFFFFF] border border-[#1A1816]/15 rounded-2xl p-1.5 shadow-[0_6px_18px_-8px_rgba(26,24,22,0.12)]"
              >
                <ActionButton
                  variant="ghost"
                  size="icon"
                  disabled={page <= 1}
                  onClick={() => changePage(page - 1)}
                  aria-label="Página anterior"
                  className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl text-[#1A1816] hover:bg-[#1A1816] hover:text-[#FFFFFF] hover:no-underline disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#1A1816]"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </ActionButton>
                <div className="flex items-center gap-2.5 px-3.5 min-h-[38px] rounded-xl bg-white border border-[#1A1816]/10">
                  <span className="font-mono text-xs font-bold tracking-[0.1em] text-[#1A1816] tabular-nums">
                    {String(page).padStart(2, '0')}
                    <span className="mx-1 text-[#1A1816]/35 font-normal">/</span>
                    <span className="text-[#57534E] font-medium">
                      {String(totalPages).padStart(2, '0')}
                    </span>
                  </span>
                  <div className="hidden sm:flex items-center gap-1" aria-hidden="true">
                    {Array.from({ length: Math.min(totalPages, 5) }, (_, idx) => {
                      const dotPage = idx + 1;
                      const active = dotPage === page;
                      return (
                        <span
                          key={dotPage}
                          className={`h-1.5 rounded-full transition-all duration-200 ${
                            active
                              ? 'w-5 bg-[#C49A45]'
                              : 'w-1.5 bg-[#1A1816]/18'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
                <ActionButton
                  variant="ghost"
                  size="icon"
                  disabled={page >= totalPages}
                  onClick={() => changePage(page + 1)}
                  aria-label="Página siguiente"
                  className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-xl text-[#1A1816] hover:bg-[#1A1816] hover:text-[#FFFFFF] hover:no-underline disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#1A1816]"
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

      {/* Grilla Paginada de Productos (Directo en el primer pantallazo) */}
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
                  className="bg-[#FFFFFF] border border-[#E5E7EB] hover:border-[#111827]/30 hover:shadow-md rounded-2xl overflow-hidden flex flex-col justify-between group hover:-translate-y-0.5 transition-all duration-150"
                >
                  <m.div
                    layoutId={`product-card-${product.id}`}
                    transition={{ type: 'spring', stiffness: 320, damping: 30, mass: 0.8 }}
                    onClick={() => {
                      haptics.tap();
                      onSelectProduct(product.categoryId, product.id);
                    }}
                    className="aspect-square bg-[#F7F7F7] relative overflow-hidden cursor-pointer"
                  >
                    <ResilientImage
                      src={product.image}
                      alt={product.imageAlt}
                      fallbackTitle={cleanTitle}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />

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

                    <div className="absolute top-3 left-3 flex items-center gap-1.5 pointer-events-none">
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
                                ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816] hover:bg-[#1A1816]'
                                : 'bg-[#FFFFFF]/90 text-[#1A1816] border-[#1A1816]/12 hover:bg-[#FFFFFF] hover:border-[#1A1816]/35'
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
                            className={`rounded-full backdrop-blur-sm border ${
                              isSaved
                                ? 'bg-[#1A1816] text-[#FB7185] border-[#1A1816] hover:bg-[#1A1816]'
                                : 'bg-[#FFFFFF]/90 text-[#1A1816] border-[#1A1816]/12 hover:bg-[#FFFFFF] hover:border-[#1A1816]/35'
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

                      <h3
                        onClick={() =>
                          onSelectProduct(product.categoryId, product.id)
                        }
                        className="text-sm font-semibold text-[#111827] leading-snug line-clamp-2 min-h-[2.5rem] cursor-pointer hover:underline"
                      >
                        {cleanTitle}
                      </h3>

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

                        {statusBadge.kind === 'rating' && product.price < 50000 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#FDECE8] text-[#C84B28] font-mono text-[10px] font-bold">
                            &lt; $50K
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#E5E7EB] space-y-2.5">
                      <div className="flex items-baseline gap-2 tabular-nums">
                        <span className="text-lg font-bold text-[#111827]">
                          {formatCOP(product.price)}
                        </span>
                        <span className="text-xs text-[#525252] line-through">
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

      {/* Recomendaciones curadas debajo de la grilla principal */}
      {recommended.length > 0 && (
        <div className="space-y-2.5 pt-4 border-t border-[#1C1917]/10">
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
                className="p-2.5 min-h-[64px] rounded-xl bg-[#FFFFFF] hover:bg-[#F7F7F7] border border-[#E5E7EB] flex items-center gap-3 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
              >
                <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#F7F7F7] shrink-0">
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
