import { useRef, useState, type WheelEvent as ReactWheelEvent } from 'react';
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
  const wheelLockRef = useRef(0);

  const visibleCategories = CATEGORIES.filter((cat) => cat.page === page);

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    const dominantDelta =
      Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(dominantDelta) < 24) return;

    const now = Date.now();
    if (now - wheelLockRef.current < 520) return;

    // En pantallas compactas donde las tarjetas apiladas generan scroll vertical,
    // permitir bajar/subir hasta los bordes antes de cambiar de sección.
    const docEl = document.documentElement;
    const hasVerticalOverflow = docEl.scrollHeight > window.innerHeight + 24;
    if (hasVerticalOverflow) {
      const atBottom =
        window.scrollY + window.innerHeight >= docEl.scrollHeight - 24;
      const atTop = window.scrollY <= 24;
      if (dominantDelta > 0 && !atBottom) return;
      if (dominantDelta < 0 && !atTop) return;
    }

    if (dominantDelta > 0 && page === 1) {
      wheelLockRef.current = now;
      haptics.tick();
      onPageChange(2);
      if (hasVerticalOverflow) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else if (dominantDelta < 0 && page === 2) {
      wheelLockRef.current = now;
      haptics.tick();
      onPageChange(1);
    }
  };

  return (
    <div onWheel={handleWheel} className="relative flex-1 flex flex-col">
      <div className="relative flex-1 min-h-[calc(100vh-156px)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#1C1917]/[0.08]">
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
              data-active={isHovered ? 'true' : 'false'}
              onMouseEnter={() => {
                setHoveredId(cat.id);
                prefetchProductImage(heroProduct?.image ?? cat.heroImage);
              }}
              onMouseLeave={() => setHoveredId(null)}
              onFocusCapture={() => {
                setHoveredId(cat.id);
                prefetchProductImage(heroProduct?.image ?? cat.heroImage);
              }}
              onBlurCapture={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) {
                  setHoveredId(null);
                }
              }}
              style={{
                backgroundColor: isHovered ? cat.bgColor : '#FFFFFF',
              }}
              className="editorial-column relative flex flex-col justify-between p-6 sm:p-8 min-h-[380px] lg:min-h-[calc(100vh-156px)] transition-colors duration-300 ease-out motion-reduce:transition-none overflow-hidden group select-none"
            >
              {/* Cabecera superior de columna: Watermark + máx 2 micro-acciones hermanas en z-10 (sin anidamiento) */}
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
                  <div className="flex items-center gap-2.5 shrink-0">
                    {onToggleWishlist && (
                      <ActionButton
                        variant="ghost"
                        size="icon"
                        surface={isHovered ? 'dark' : 'light'}
                        onClick={() => {
                          haptics.tick();
                          onToggleWishlist(heroProduct);
                        }}
                        aria-pressed={isSaved}
                        aria-label={`Guardar ${heroProduct.shortLabel} en Favoritos`}
                        title="Guardar en Favoritos"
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
                        onClick={() => {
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
                              : 'bg-[#1C1917] text-[#FFFFFF]'
                            : ''
                        }
                      >
                        <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                      </ActionButton>
                    )}
                  </div>
                )}
              </div>

              {/* Tarjeta flotante cuadrada con vista previa difuminada en reposo y nitidez total en hover/focus */}
              <div className="my-auto flex items-center justify-center py-4 pointer-events-none">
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
                    loading="eager"
                    className="w-full h-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className={`absolute inset-0 bg-[#FFFFFF]/35 transition-opacity duration-300 motion-reduce:transition-none ${
                      isHovered ? 'opacity-0' : 'opacity-100'
                    }`}
                  />
                </m.div>
              </div>

              {/* Bloque inferior: Número, Título, Subtítulo, Descuento y Explorar (stretched link real) */}
              <div className="space-y-4 pt-4">
                <div className="relative z-10 pointer-events-none flex items-center justify-between gap-2">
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

                <div className="relative z-10 pointer-events-none space-y-1">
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
                  <ActionButton
                    variant="secondary"
                    surface={isHovered ? 'dark' : 'light'}
                    size="md"
                    onClick={() => {
                      haptics.tap();
                      onExploreCategory(cat.id, heroProduct?.id);
                    }}
                    aria-label={`Explorar ${cat.number} ${cat.name}: ${cat.subtitle}`}
                    className={`static after:content-[''] after:absolute after:inset-0 after:z-0 ${
                      isHovered
                        ? 'bg-white text-[#1A1816] border-white hover:bg-[#F6F6F6] hover:border-[#F6F6F6]'
                        : ''
                    }`}
                  >
                    <span>Explorar</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </ActionButton>

                  {categoryItems.length > 3 && (
                    <span
                      className={`relative z-10 pointer-events-none font-mono text-[10px] tabular-nums ${
                        isHovered ? 'text-white/85' : 'text-[#57534E]'
                      }`}
                    >
                      {categoryItems.length} piezas
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}

      </div>

      {/* Paginador flotante vertical luxury boutique */}
      <aside
        aria-label="Paginación editorial vertical"
        className="fixed right-4 sm:right-6 top-1/2 -translate-y-1/2 z-30 pointer-events-auto"
      >
        <div className="flex flex-col items-center justify-between p-1.5 w-12 h-[132px] rounded-[28px] bg-[#FCFBF9]/95 backdrop-blur-md border border-[#1A1816]/8 shadow-[0_4px_16px_rgba(26,24,22,0.06)]">
          <button 
            type="button"
            onClick={() => {
              if (page === 2) {
                haptics.tick();
                onPageChange(1);
              }
            }}
            disabled={page === 1}
            aria-label="Página anterior"
            className="w-9 h-9 rounded-[16px] bg-[#F4F1EC]/60 hover:bg-[#F0EBE3] active:scale-95 disabled:opacity-40 disabled:hover:bg-transparent flex items-center justify-center transition-all duration-200 cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" className="w-4 h-4 text-[#1A1816] stroke-[1.8]">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
            </svg>
          </button>

          <div className="flex flex-col items-center leading-none select-none py-1">
            <span className="text-[13px] font-semibold text-[#1A1816] tracking-wider tabular-nums">{page === 1 ? '01' : '02'}</span>
            <span className="text-[9px] text-[#A39E96] font-light my-0.5">/</span>
            <span className="text-[12px] font-medium text-[#827E78] tracking-wider tabular-nums">02</span>
          </div>

          <button 
            type="button"
            onClick={() => {
              if (page === 1) {
                haptics.tick();
                onPageChange(2);
              }
            }}
            disabled={page === 2}
            aria-label="Página siguiente"
            className="w-9 h-9 rounded-[16px] bg-[#F4F1EC]/60 hover:bg-[#F0EBE3] active:scale-95 disabled:opacity-40 disabled:hover:bg-transparent flex items-center justify-center transition-all duration-200 cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" className="w-4 h-4 text-[#1A1816] stroke-[1.8]">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
            </svg>
          </button>
        </div>
      </aside>

      {page === 2 && (
        <div className="flex justify-center py-6">
          <button
            type="button"
            onClick={() => {
              haptics.tick();
              onPageChange(1);
            }}
            className="inline-flex items-center gap-2 rounded-full border border-[#1C1917]/15 px-5 py-3 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#1C1917]/5"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Volver a colecciones 01–04
          </button>
        </div>
      )}
    </div>
  );
}
