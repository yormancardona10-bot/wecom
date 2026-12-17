import {
  useRef,
  useState,
  type TouchEvent as ReactTouchEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Heart,
} from 'lucide-react';
import { m, useReducedMotion } from 'motion/react';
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
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const prefersReducedMotion = useReducedMotion();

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

  const handleTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const touch = e.touches[0];
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
    };
  };

  const handleTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || e.changedTouches.length !== 1) return;

    const touch = e.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    const elapsed = Date.now() - start.time;

    if (elapsed > 600) return;
    if (Math.abs(dx) < 56 || Math.abs(dx) <= Math.abs(dy) * 1.4) return;

    if (dx < 0 && page === 1) {
      haptics.tick();
      onPageChange(2);
    } else if (dx > 0 && page === 2) {
      haptics.tick();
      onPageChange(1);
    }
  };

  return (
    <div
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative flex-1 flex flex-col touch-pan-y"
    >
      <div className="relative flex-1 min-h-[calc(100vh-156px)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E6E6E2]">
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
                  <div
                    className="relative z-25 flex items-center gap-2.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                  >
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
                              : 'bg-[#1C1917] text-white'
                            : ''
                        }
                      >
                        <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                      </ActionButton>
                    )}
                  </div>
                )}
              </div>

              {/* Tarjeta flotante cuadrada nítida sobre pedestal blanco */}
              <div className="my-auto flex items-center justify-center py-4 pointer-events-none">
                <div
                  className={`editorial-preview-card relative w-48 h-48 sm:w-56 sm:h-56 rounded-2xl overflow-hidden border bg-[#F5F5F2] pointer-events-none transition-transform duration-300 ${
                    isHovered
                      ? 'shadow-2xl border-white/35 scale-[1.03]'
                      : 'shadow-sm border-[#E6E6E2]'
                  }`}
                >
                  <ResilientImage
                    src={cat.heroImage}
                    alt={cat.name}
                    fallbackTitle={cat.name}
                    fallbackBrand={heroProduct?.brand}
                    loading="eager"
                    className="w-full h-full object-cover"
                  />
                </div>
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
                        ? 'bg-white text-[#1A1816] border-white hover:bg-[#F8F9FA] hover:border-[#F8F9FA]'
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

      {/* Paginador editorial vertical centrado en el borde derecho (horizontal en móvil) */}
      <nav
        aria-label="Paginación de colecciones"
        className={`fixed left-1/2 -translate-x-1/2 z-30 inline-flex flex-row items-center justify-center gap-1.5 sm:bottom-auto sm:left-auto sm:right-5 sm:top-[calc(50%+28px)] sm:-translate-x-0 sm:-translate-y-1/2 sm:flex-col sm:gap-2 sm:w-[70px] bg-[#FFFFFF]/95 backdrop-blur-xl border border-[#E6E6E2] ring-1 ring-white/80 rounded-2xl p-1.5 sm:p-2 shadow-[0_14px_34px_-12px_rgba(26,24,22,0.18)] ${
          compareIds.length > 0 ? 'bottom-20' : 'bottom-16'
        }`}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <ActionButton
          variant="ghost"
          size="icon"
          disabled={page === 1}
          onClick={() => {
            haptics.tick();
            onPageChange(1);
          }}
          aria-label="Página anterior (Colecciones 01 a 04)"
          title="Ir a página 01"
          className="min-w-[44px] min-h-[44px] sm:w-full sm:min-w-0 sm:h-9 sm:min-h-[36px] sm:p-0 rounded-xl text-[#1A1816] hover:bg-[#1A1816] hover:text-white hover:no-underline disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#1A1816]"
        >
          <ChevronLeft className="w-4 h-4 sm:hidden" aria-hidden="true" />
          <ChevronUp className="w-4 h-4 hidden sm:block" aria-hidden="true" />
        </ActionButton>

        <div className="flex flex-row sm:flex-col sm:w-full items-center justify-center gap-1 sm:gap-1.5 bg-white/95 border border-[#1A1816]/10 rounded-xl p-1 sm:p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
          {([1, 2] as const).map((pNum) => {
            const isCurrent = page === pNum;
            const rangeLabel = pNum === 1 ? '01 a 04' : '05 a 08';
            return (
              <div
                key={pNum}
                className="flex flex-row sm:flex-col sm:w-full items-center justify-center gap-1 sm:gap-1.5"
              >
                {pNum === 2 && (
                  <>
                    <span
                      aria-hidden="true"
                      className="sm:hidden font-mono text-[11px] font-semibold text-[#1A1816]/30 select-none px-0.5"
                    >
                      /
                    </span>
                    <span
                      aria-hidden="true"
                      className="hidden sm:block w-6 h-px bg-[#1A1816]/12"
                    />
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (pNum === page) return;
                    haptics.tick();
                    onPageChange(pNum);
                  }}
                  aria-current={isCurrent ? 'page' : undefined}
                  aria-label={`Página ${pNum} (Colecciones ${rangeLabel})`}
                  title={`Página 0${pNum} · Colecciones ${rangeLabel}`}
                  className={`relative overflow-hidden min-h-[40px] sm:min-h-[36px] min-w-[46px] sm:min-w-0 sm:w-full px-3 sm:px-0 rounded-lg font-mono text-xs font-bold tabular-nums text-center transition-colors duration-200 cursor-pointer flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                    isCurrent
                      ? 'text-white'
                      : 'text-[#57534E] hover:text-[#1A1816] hover:bg-[#F8F9FA]'
                  }`}
                >
                  {isCurrent && (
                    <m.span
                      layoutId="editorial-page-active"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 460, damping: 34 }
                      }
                      aria-hidden="true"
                      className="absolute inset-0 bg-[#1A1816] rounded-lg"
                    >
                      <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-4 h-[2px] rounded-full bg-[#C49A45]" />
                    </m.span>
                  )}
                  <span className="relative z-10 leading-none">0{pNum}</span>
                </button>
              </div>
            );
          })}

          <span className="hidden sm:flex items-center justify-center text-center w-full pt-1.5 pb-0.5 border-t border-[#1A1816]/10 font-mono text-[10px] font-semibold text-[#57534E] whitespace-nowrap tabular-nums leading-none">
            {page === 1 ? '01–04' : '05–08'}
          </span>
        </div>

        <ActionButton
          variant="ghost"
          size="icon"
          disabled={page === 2}
          onClick={() => {
            haptics.tick();
            onPageChange(2);
          }}
          aria-label="Página siguiente (Colecciones 05 a 08)"
          title="Ir a página 02"
          className="min-w-[44px] min-h-[44px] sm:w-full sm:min-w-0 sm:h-9 sm:min-h-[36px] sm:p-0 rounded-xl text-[#1A1816] hover:bg-[#1A1816] hover:text-white hover:no-underline disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#1A1816]"
        >
          <ChevronRight className="w-4 h-4 sm:hidden" aria-hidden="true" />
          <ChevronDown className="w-4 h-4 hidden sm:block" aria-hidden="true" />
        </ActionButton>
      </nav>

      {/* Pie editorial 1px para cambiar de colecciones de forma intencional (sin secuestrar scroll) */}
      <div className="border-t border-[#E6E6E2] bg-[#F7F6F3] px-5 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-[11px] text-[#57534E] tabular-nums">
          {page === 1
            ? 'Mostrando colecciones 01–04 de 08'
            : 'Mostrando colecciones 05–08 de 08'}
        </p>

        <ActionButton
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(page === 1 ? 2 : 1)}
          aria-label={
            page === 1
              ? 'Ver colecciones 05 a 08'
              : 'Volver a colecciones 01 a 04'
          }
        >
          {page === 1 ? (
            <>
              <span>Ver colecciones 05–08</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </>
          ) : (
            <>
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Volver a colecciones 01–04</span>
            </>
          )}
        </ActionButton>
      </div>
    </div>
  );
}
