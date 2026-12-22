import {
  useEffect,
  useRef,
  useState,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Footprints,
  Glasses,
  Headphones,
  Heart,
  Lamp,
  Leaf,
  Luggage,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Watch,
} from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { CATEGORIES, PRODUCTS } from '../data/catalog';
import type { CategoryId, Product } from '../types/store';
import { haptics } from '../utils/haptics';
import { prefetchProductImage } from '../utils/prefetch';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';
import { GeometricBrandMark } from './ui/GeometricBrandMark';

const PAGE_1_WECOM_OBJECTS = [
  { id: 'phone', Icon: Smartphone, label: 'Tech Core · Titan X1' },
  { id: 'audio', Icon: Headphones, label: 'Audio Studio ANC' },
  { id: 'watch', Icon: Watch, label: 'Chrono Watch WECOM' },
  { id: 'shirt', Icon: Shirt, label: 'Moda Atelier · Lino' },
  { id: 'coffee', Icon: Coffee, label: 'Electro Lab · Barista' },
  { id: 'lamp', Icon: Lamp, label: 'Living Objects · Diseño' },
  { id: 'bag', Icon: ShoppingBag, label: 'Selección WECOM' },
] as const;

const PAGE_2_WECOM_OBJECTS = [
  { id: 'shoes', Icon: Footprints, label: 'Footwear Studio · Tenis' },
  { id: 'optics', Icon: Glasses, label: 'Optics & Film · Acetato' },
  { id: 'travel', Icon: Luggage, label: 'Carry & Travel · Ruta' },
  { id: 'botanic', Icon: Leaf, label: 'Botanic Lab · Ritual' },
  { id: 'escrow', Icon: ShieldCheck, label: 'Compra Protegida WECOM' },
  { id: 'club', Icon: Sparkles, label: 'Club & Premios WECOM' },
] as const;

interface EditorialColumnsGridProps {
  page: 1 | 2;
  catalogProducts?: Product[];
  wishlist?: string[];
  compareIds?: string[];
  onToggleWishlist?: (product: Product) => void;
  onToggleCompare?: (productId: string) => void;
  onPageChange: (page: 1 | 2) => void;
  onExploreCategory: (
    categoryId: CategoryId,
    productId?: string,
    variantId?: string
  ) => void;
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
  const prevPageRef = useRef<1 | 2>(page);
  const hasChangedPage = prevPageRef.current !== page;
  const slideDirection = page >= prevPageRef.current ? 1 : -1;
  useEffect(() => {
    prevPageRef.current = page;
  }, [page]);
  const [objectTick, setObjectTick] = useState(0);
  const wheelLockRef = useRef(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    const timer = window.setInterval(() => {
      setObjectTick((prev) => prev + 1);
    }, 2200);
    return () => window.clearInterval(timer);
  }, []);

  const activeObj1 =
    PAGE_1_WECOM_OBJECTS[objectTick % PAGE_1_WECOM_OBJECTS.length];
  const activeObj2 =
    PAGE_2_WECOM_OBJECTS[objectTick % PAGE_2_WECOM_OBJECTS.length];
  const Obj1Icon = activeObj1.Icon;
  const Obj2Icon = activeObj2.Icon;

  const canHoverDesktop =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: hover)').matches;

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
    <div onWheel={handleWheel} className="relative flex-1 flex flex-col bg-[#FFFFFF]">
      <div className="relative flex-1 min-h-[calc(100vh-156px)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E7EB] overflow-hidden">
        {visibleCategories.map((cat, idx) => {
          const isHovered = hoveredId === cat.id;
          const categoryItems = catalogProducts.filter(
            (p) => p.categoryId === cat.id
          );
          const heroProduct =
            categoryItems.find((p) => p.image === cat.heroImage) ??
            categoryItems[0];
          const defaultHeroVariantId = heroProduct?.variants[0]?.id;
          const secondaryHeroImage =
            canHoverDesktop && heroProduct
              ? heroProduct.galleryViews?.find(
                  (v) => v.image && v.image !== (heroProduct.image || cat.heroImage)
                )?.image ?? null
              : null;
          const isSaved = heroProduct ? wishlist.includes(heroProduct.id) : false;
          const isCompared = heroProduct
            ? compareIds.includes(heroProduct.id)
            : false;

          return (
            <m.article
              key={cat.id}
              initial={
                hasChangedPage
                  ? { opacity: 0, y: slideDirection * 28, scale: 0.985 }
                  : false
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{
                duration: 0.44,
                delay: hasChangedPage ? idx * 0.055 : 0,
                ease: [0.22, 1, 0.36, 1],
              }}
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
                onExploreCategory(
                  cat.id,
                  heroProduct?.id,
                  defaultHeroVariantId
                );
              }}
              style={{
                backgroundColor: isHovered ? cat.bgColor : '#FFFFFF',
              }}
              className="editorial-column relative flex flex-col justify-between p-6 sm:p-8 min-h-[380px] lg:min-h-[calc(100vh-156px)] transition-colors duration-300 ease-out motion-reduce:transition-none overflow-hidden group select-none cursor-pointer"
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
                        onClick={(e) => {
                          e.stopPropagation();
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
                  className={`editorial-preview-card relative w-48 h-48 sm:w-56 sm:h-56 rounded-2xl overflow-hidden border bg-[#F7F7F7] pointer-events-none ${
                    isHovered
                      ? 'shadow-2xl border-white/25'
                      : 'shadow-md border-[#E5E7EB]'
                  }`}
                >
                  <ResilientImage
                    src={cat.heroImage}
                    alt={cat.name}
                    fallbackTitle={cat.name}
                    loading="eager"
                    fetchPriority={idx < 2 ? 'high' : 'auto'}
                    className="w-full h-full object-cover"
                  />
                  {secondaryHeroImage && isHovered && (
                    <img
                      src={secondaryHeroImage}
                      alt=""
                      aria-hidden="true"
                      loading="eager"
                      decoding="async"
                      className="absolute inset-0 w-full h-full object-cover transition-opacity duration-300 opacity-100"
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className={`absolute inset-0 bg-[#FFFFFF]/30 transition-opacity duration-300 motion-reduce:transition-none ${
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
                      isHovered ? 'text-white/90' : 'text-[#525252]'
                    }`}
                  >
                    {cat.number}
                  </span>

                  <span
                    className={`text-[11px] font-bold tracking-wide px-2.5 py-0.5 rounded-full tabular-nums transition-colors duration-200 motion-reduce:transition-none ${
                      isHovered
                        ? 'bg-white/20 text-white'
                        : 'bg-[#FDECE8] text-[#C84B28]'
                    }`}
                  >
                    -{cat.maxDiscountPercent}% HOY
                  </span>
                </div>

                <div className="relative z-10 pointer-events-none space-y-1">
                  <h2
                    className={`text-2xl sm:text-[1.75rem] font-semibold tracking-tight leading-tight transition-colors duration-200 motion-reduce:transition-none ${
                      isHovered ? 'text-white' : 'text-[#111827]'
                    }`}
                  >
                    {cat.name}
                  </h2>
                  <p
                    className={`text-xs sm:text-sm transition-colors duration-200 motion-reduce:transition-none ${
                      isHovered ? 'text-white/85' : 'text-[#525252]'
                    }`}
                  >
                    {cat.subtitle}
                  </p>
                </div>

                <div className="pt-1 flex items-center justify-between gap-2">
                  <m.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      haptics.tap();
                      onExploreCategory(
                        cat.id,
                        heroProduct?.id,
                        defaultHeroVariantId
                      );
                    }}
                    aria-label={`Explorar ${cat.number} ${cat.name}: ${cat.subtitle}`}
                    className={`relative z-10 overflow-hidden min-h-[44px] px-5 py-2.5 rounded-full border text-[13px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                      isHovered
                        ? 'bg-[#FFFFFF] text-[#111827] border-[#FFFFFF] shadow-[0_10px_26px_rgba(0,0,0,0.26)] -translate-y-0.5 hover:bg-[#F5F1E8] focus-visible:outline-white'
                        : 'bg-[#FFFFFF] text-[#111827] border-[#E5E7EB] hover:border-[#111827] hover:bg-[#F7F7F7] focus-visible:outline-[#111827]'
                    }`}
                  >
                    {/* Destello sutil de luz al activar la columna */}
                    <m.span
                      aria-hidden="true"
                      initial={false}
                      animate={
                        isHovered
                          ? { x: ['-120%', '180%'], opacity: [0, 0.55, 0] }
                          : { x: '-120%', opacity: 0 }
                      }
                      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                      className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-[#C49A45]/25 to-transparent"
                    />

                    <m.span
                      aria-hidden="true"
                      initial={false}
                      animate={{
                        scale: isHovered ? 1 : 0,
                        width: isHovered ? 7 : 0,
                        marginRight: isHovered ? 0 : -6,
                      }}
                      transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                      style={{ backgroundColor: cat.bgColor }}
                      className="h-[7px] rounded-full shrink-0"
                    />

                    <span className="relative text-[#111827]">Explorar</span>

                    <m.span
                      aria-hidden="true"
                      initial={false}
                      animate={isHovered ? { x: 3 } : { x: 0 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                      className="relative inline-flex items-center text-[#111827]"
                    >
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </m.span>
                  </m.button>

                  {categoryItems.length > 3 && (
                    <span
                      className={`relative z-10 pointer-events-none font-mono text-[10px] tabular-nums ${
                        isHovered ? 'text-white/85' : 'text-[#525252]'
                      }`}
                    >
                      {categoryItems.length} piezas
                    </span>
                  )}
                </div>
              </div>
            </m.article>
          );
        })}

        {/* Paginador editorial WECOM con objetos dinámicos de la tienda */}
        <div
          role="navigation"
          aria-label="Paginación de colecciones"
          className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 inline-flex flex-row items-center gap-0.5 sm:bottom-auto sm:left-auto sm:right-4 sm:top-1/2 sm:-translate-x-0 sm:-translate-y-1/2 sm:flex-col p-1 rounded-full bg-[#FFFFFF]/92 backdrop-blur-md border border-[#E5E7EB] shadow-[0_8px_24px_rgba(17,24,39,0.08)]"
        >
          <button
            type="button"
            onClick={() => onPageChange(1)}
            disabled={page === 1}
            aria-label="Página 1 (Colecciones 01 a 04)"
            title="Página 01"
            className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[#111827] hover:bg-[#111827] hover:text-[#FFFFFF] disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#111827] transition-colors cursor-pointer disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827]"
          >
            <ChevronLeft
              className="w-3.5 h-3.5 sm:rotate-90 transition-transform"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onPageChange(1)}
            aria-pressed={page === 1}
            aria-label={`Colecciones 01 a 04: ${activeObj1.label}`}
            title={`01 · ${activeObj1.label}`}
            className={`relative w-8 h-8 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827] ${
              page === 1
                ? 'bg-[#111827] text-[#FFFFFF] shadow-xs'
                : 'text-[#525252] hover:bg-[#F3F4F6] hover:text-[#111827]'
            }`}
          >
            <AnimatePresence mode="wait" initial={false}>
              <m.span
                key={`p1-${activeObj1.id}`}
                initial={{ opacity: 0, scale: 0.65, rotate: -10 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.65, rotate: 10 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="inline-flex items-center justify-center"
              >
                <Obj1Icon className="w-3.5 h-3.5" aria-hidden="true" />
              </m.span>
            </AnimatePresence>
          </button>

          <button
            type="button"
            onClick={() => onPageChange(page === 1 ? 2 : 1)}
            title="Alternar mundo WECOM 01 / 02"
            aria-label="Alternar página 01 o 02"
            className="h-7 px-1 sm:h-auto sm:w-8 sm:px-0 sm:py-1 rounded-full inline-flex flex-row sm:flex-col items-center justify-center gap-0.5 hover:bg-[#F3F4F6] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827]"
          >
            <GeometricBrandMark variant="W" size={13} />
            <span className="font-mono text-[9px] font-bold tracking-tight text-[#111827] leading-none tabular-nums">
              {page === 1 ? '01' : '02'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onPageChange(2)}
            aria-pressed={page === 2}
            aria-label={`Colecciones 05 a 08: ${activeObj2.label}`}
            title={`02 · ${activeObj2.label}`}
            className={`relative w-8 h-8 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827] ${
              page === 2
                ? 'bg-[#111827] text-[#FFFFFF] shadow-xs'
                : 'text-[#525252] hover:bg-[#F3F4F6] hover:text-[#111827]'
            }`}
          >
            <AnimatePresence mode="wait" initial={false}>
              <m.span
                key={`p2-${activeObj2.id}`}
                initial={{ opacity: 0, scale: 0.65, rotate: -10 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.65, rotate: 10 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="inline-flex items-center justify-center"
              >
                <Obj2Icon className="w-3.5 h-3.5" aria-hidden="true" />
              </m.span>
            </AnimatePresence>
          </button>

          <button
            type="button"
            onClick={() => onPageChange(2)}
            disabled={page === 2}
            aria-label="Página 2 (Colecciones 05 a 08)"
            title="Página 02"
            className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[#111827] hover:bg-[#111827] hover:text-[#FFFFFF] disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#111827] transition-colors cursor-pointer disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827]"
          >
            <ChevronRight
              className="w-3.5 h-3.5 sm:rotate-90 transition-transform"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {/* Pie editorial arquitectónico para navegar entre colecciones 01–04 y 05–08 */}
      <div className="relative border-t border-[#E5E7EB] bg-[#F7F7F7] px-5 sm:px-8 py-4 sm:py-5 pb-16 sm:pb-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 lg:gap-6">
        {/* Bloque izquierdo: Índice de edición + barra de progreso interactiva */}
        <div className="flex items-center gap-4 min-w-0">
          <div
            aria-hidden="true"
            className="hidden sm:flex items-center justify-center w-10 h-10 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] shrink-0"
          >
            <GeometricBrandMark variant="W" size={16} />
          </div>

          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#525252]">
              <span className="font-medium text-[#111827] whitespace-nowrap">
                Catálogo editorial
              </span>
              <span aria-hidden="true" className="text-[#9CA3AF]">
                ·
              </span>
              <span className="font-mono text-[11px] font-semibold text-[#111827] tabular-nums whitespace-nowrap">
                {page === 1 ? '01 / 02' : '02 / 02'}
              </span>
            </div>

            <p className="text-xs text-[#525252] tabular-nums">
              {page === 1
                ? 'Mostrando colecciones 01–04 de 08'
                : 'Mostrando colecciones 05–08 de 08'}
            </p>

            {/* Barra segmentada de progreso entre ediciones */}
            <div
              role="group"
              aria-label="Seleccionar edición del catálogo"
              className="flex items-center gap-1.5 pt-0.5"
            >
              <button
                type="button"
                onClick={() => {
                  if (page !== 1) {
                    haptics.tick();
                    onPageChange(1);
                  }
                }}
                aria-label="Ir a edición 1 (colecciones 01 a 04)"
                aria-pressed={page === 1}
                className="group py-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827]"
              >
                <span
                  className={`block h-[3px] rounded-full transition-all duration-200 ${
                    page === 1
                      ? 'w-14 bg-[#111827]'
                      : 'w-8 bg-[#D1D5DB] group-hover:bg-[#9CA3AF]'
                  }`}
                />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (page !== 2) {
                    haptics.tick();
                    onPageChange(2);
                  }
                }}
                aria-label="Ir a edición 2 (colecciones 05 a 08)"
                aria-pressed={page === 2}
                className="group py-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827]"
              >
                <span
                  className={`block h-[3px] rounded-full transition-all duration-200 ${
                    page === 2
                      ? 'w-14 bg-[#111827]'
                      : 'w-8 bg-[#D1D5DB] group-hover:bg-[#9CA3AF]'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Bloque central: Acceso directo a las 4 colecciones de la otra edición */}
        <div className="hidden xl:flex items-center gap-2 min-w-0 border-x border-[#E5E7EB] px-6">
          <span className="text-[11px] font-medium text-[#525252] whitespace-nowrap shrink-0 mr-1">
            {page === 1 ? 'En la siguiente edición' : 'En la primera edición'}
          </span>
          <div className="flex items-center gap-1">
            {CATEGORIES.filter((cat) => cat.page !== page).map((cat) => {
              const targetProduct =
                catalogProducts.find(
                  (p) => p.categoryId === cat.id && p.image === cat.heroImage
                ) ?? catalogProducts.find((p) => p.categoryId === cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    onExploreCategory(
                      cat.id,
                      targetProduct?.id,
                      targetProduct?.variants[0]?.id
                    );
                  }}
                  onMouseEnter={() =>
                    prefetchProductImage(targetProduct?.image ?? cat.heroImage)
                  }
                  className="group relative min-h-[38px] px-3 py-1.5 rounded-lg inline-flex items-center gap-2 text-xs text-[#374151] hover:text-[#111827] hover:bg-[#FFFFFF] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827]"
                >
                  <span className="font-mono text-[10px] font-semibold text-[#525252] group-hover:text-[#111827] tabular-nums transition-colors">
                    {cat.number}
                  </span>
                  <span className="font-medium">{cat.name}</span>
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: cat.bgColor }}
                    className="pointer-events-none absolute inset-x-3 bottom-1 h-[2px] rounded-full scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-200"
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Bloque derecho: CTA principal para alternar edición */}
        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <m.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              haptics.tick();
              onPageChange(page === 1 ? 2 : 1);
            }}
            aria-label={
              page === 1
                ? 'Ver colecciones 05 a 08'
                : 'Volver a colecciones 01 a 04'
            }
            className="group inline-flex items-center justify-center gap-2.5 min-h-[44px] sm:min-h-[42px] px-5 py-2.5 rounded-full bg-[#111827] text-[#FFFFFF] text-[13px] font-semibold tracking-tight hover:bg-[#C84B28] shadow-[0_6px_18px_rgba(17,24,39,0.12)] hover:shadow-[0_10px_24px_rgba(200,75,40,0.22)] transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827]"
          >
            {page === 1 ? (
              <>
                <span>Ver colecciones 05–08</span>
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-white/15 group-hover:translate-x-0.5 transition-transform duration-200">
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-white/15 group-hover:-translate-x-0.5 transition-transform duration-200">
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <span>Volver a colecciones 01–04</span>
              </>
            )}
          </m.button>
        </div>
      </div>
    </div>
  );
}
