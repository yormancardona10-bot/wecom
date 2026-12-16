import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Box,
  Camera,
  ChevronLeft,
  ChevronRight,
  Flame,
  Heart,
  Layers,
  Lock,
  Megaphone,
  MessageSquare,
  Minus,
  Moon,
  Plus,
  ScanEye,
  ScanFace,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Truck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { m } from 'motion/react';
import { CATEGORIES, formatCOP, PRODUCTS } from '../data/catalog';
import { getOfficialStoreForProduct } from '../data/officialStores';
import type {
  CategoryId,
  PriceLockToken,
  Product,
  ProductDerivedView,
} from '../types/store';
import { trackEvent } from '../utils/analytics';
import {
  getAiVideoModel,
  isPlayableVideoUrl,
} from '../utils/aiVideoProviders';
import { formatEditorialTitle } from '../utils/catalogFormatters';
import { haptics } from '../utils/haptics';
import {
  buildFallbackMultiViews,
  generateMultiViewsFromImage,
  hasVerifiedRealRear,
  PRODUCT_TRUTH_REAR_HINT,
} from '../utils/multiViewGenerator';
import { recolorProductCanvas } from '../utils/recolorProductCanvas';
import { formatRemainingCountdown, isPriceLockValid } from '../utils/negotiation';
import { recordProductInteraction } from '../utils/recommender';
import { EditorialProductShowroom } from './EditorialProductShowroom';
import { InteractiveDepth25DView } from './InteractiveDepth25DView';
import { OpticalLoupe } from './OpticalLoupe';
import { ProductReviewsSection } from './ProductReviewsSection';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';
import { pushEditorialToast } from './ui/EditorialToast';

const ProductStage3D = lazy(() => import('./ProductStage3D'));
const TryOnModal = lazy(() => import('./TryOnModal'));
const NegotiationDrawer = lazy(() =>
  import('./NegotiationDrawer').then((mod) => ({
    default: mod.NegotiationDrawer,
  }))
);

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
  onOpenPromoStudio?: (product: Product) => void;
  onBack: () => void;
  onAddToCart: (productId: string, variantId: string, quantity: number) => void;
  onToggleWishlist: (product: Product) => void;
  onOpenCart: () => void;
}

const ANGLE_SHORT_LABELS: Record<ProductDerivedView['id'], string> = {
  front: 'Frontal',
  'left-34': '3/4 Izq',
  'right-34': '3/4 Der',
  rear: 'Atrás',
  macro: 'Macro',
  'scene-marble': 'Mármol',
  'scene-terracotta': 'Terracota',
  'scene-obsidian': 'Nocturno',
  'scene-botanic': 'Natural',
  params: 'Medidas',
  lifestyle: 'En uso',
};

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
  onOpenPromoStudio,
  onBack,
  onAddToCart,
  onToggleWishlist,
  onOpenCart,
}: CategoryImmersionViewProps) {
  const category =
    CATEGORIES.find((c) => c.id === categoryId) ?? CATEGORIES[0];
  const categoryAccentHex = category.bgColor;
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
  const [relief25D, setRelief25D] = useState(false);
  const [macroCompareActive, setMacroCompareActive] = useState(false);
  const [macroComparePos, setMacroComparePos] = useState(50);
  const [promoVideoMuted, setPromoVideoMuted] = useState(true);
  const promoVideoRef = useRef<HTMLVideoElement | null>(null);
  const [derivedViews, setDerivedViews] = useState<ProductDerivedView[]>(() => {
    if (!activeProduct) return [];
    const realRear = activeProduct.galleryViews?.find(
      (v) =>
        v.id === 'rear' &&
        v.image &&
        v.image !== activeProduct.image &&
        v.sourceBadge !== 'Vista 3D · 1 Foto'
    )?.image;
    if (activeProduct.galleryViews && activeProduct.galleryViews.length >= 5) {
      return activeProduct.galleryViews;
    }
    return buildFallbackMultiViews(activeProduct.image, realRear);
  });
  const [isTryOnOpen, setIsTryOnOpen] = useState(false);
  const [isNegotiationOpen, setIsNegotiationOpen] = useState(false);
  const [activeInfoTab, setActiveInfoTab] = useState<
    'specs' | 'reviews' | 'bundle'
  >('specs');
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
    const realRear = activeProduct.galleryViews?.find(
      (v) =>
        v.id === 'rear' &&
        v.image &&
        v.image !== activeProduct.image &&
        v.sourceBadge !== 'Vista 3D · 1 Foto'
    )?.image;

    if (activeProduct.galleryViews && activeProduct.galleryViews.length >= 5) {
      setDerivedViews(activeProduct.galleryViews);
      return;
    }

    setDerivedViews(buildFallbackMultiViews(activeProduct.image, realRear));
    let cancelled = false;
    const activeVar =
      activeProduct.variants.find((v) => v.id === selectedVariantId) ??
      activeProduct.variants[0];
    void generateMultiViewsFromImage(
      activeProduct.image,
      realRear,
      activeProduct.shortLabel,
      {
        categoryId: activeProduct.categoryId,
        activeVariantLabel: activeVar?.label,
        activeVariantHex: activeVar?.colorHex,
      }
    ).then((views) => {
      if (!cancelled && views.length > 0) {
        setDerivedViews(views);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    activeProduct?.id,
    activeProduct?.image,
    activeProduct?.galleryViews,
    activeProduct?.shortLabel,
    activeProduct?.categoryId,
    selectedVariantId,
  ]);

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
    setRelief25D(false);
    setMacroCompareActive(false);
    setMacroComparePos(50);
    setPromoVideoMuted(true);
    setLightingMode(activeProduct.lightingPreset === 'night' ? 'night' : 'day');
    setIsTryOnOpen(false);
    setIsNegotiationOpen(false);
    setActiveInfoTab('specs');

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

  const activeVariant =
    activeProduct?.variants.find((v) => v.id === selectedVariantId) ??
    activeProduct?.variants[0];

  const activeLock =
    activeProduct && activeVariant && getActivePriceLock
      ? getActivePriceLock(activeProduct.id, activeVariant.id)
      : null;

  useEffect(() => {
    if (!activeLock) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [activeLock]);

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

  const promoVideoUrl = activeProduct?.promoVideoUrl?.trim() ?? '';
  const hasPlayablePromoVideo = isPlayableVideoUrl(promoVideoUrl);

  useEffect(() => {
    if (promoVideoRef.current) {
      promoVideoRef.current.muted = promoVideoMuted;
    }
  }, [promoVideoMuted, promoVideoUrl]);

  const activeImage =
    derivedViews[angleIndex]?.image ?? activeProduct?.image ?? '';
  const originalColorHex = activeProduct?.variants[0]?.colorHex ?? '';
  const selectedColorHex = activeVariant?.colorHex ?? '';
  const variantColorDiffers =
    Boolean(activeImage) &&
    Boolean(originalColorHex) &&
    Boolean(selectedColorHex) &&
    selectedColorHex.toLowerCase() !== originalColorHex.toLowerCase();

  const [liveVariantImage, setLiveVariantImage] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    if (!variantColorDiffers || !activeImage || !selectedColorHex) {
      setLiveVariantImage(null);
      return;
    }

    setLiveVariantImage(null);
    recolorProductCanvas(activeImage, selectedColorHex)
      .then((recolored) => {
        if (stale) return;
        setLiveVariantImage(
          recolored && recolored !== activeImage ? recolored : null
        );
      })
      .catch(() => {
        if (!stale) setLiveVariantImage(null);
      });

    return () => {
      stale = true;
    };
  }, [variantColorDiffers, activeImage, selectedColorHex]);

  const displayedImage = liveVariantImage ?? activeImage;
  const macroView = derivedViews.find((v) => v.id === 'macro');
  const compareBaseImage =
    derivedViews.find((v) => v.id === 'front')?.image ??
    activeProduct?.image ??
    displayedImage;

  if (!activeProduct) return null;

  const remaining = activeVariant
    ? getRemainingStock(activeProduct.id, activeVariant.id)
    : 0;
  const clampedQty = Math.min(Math.max(1, quantity), Math.max(1, remaining));
  const listUnitPrice = activeProduct.price + (activeVariant?.priceDelta ?? 0);
  const validLock = isPriceLockValid(activeLock, nowMs) ? activeLock : null;
  const unitPrice = validLock ? validLock.lockedUnitPriceCop : listUnitPrice;
  const unitOriginal =
    activeProduct.originalPrice + (activeVariant?.priceDelta ?? 0);
  // Kit Completo (3+ uds): -15% EXTRA real sobre el total, igual que el badge.
  const dynamicTotal =
    clampedQty >= 3
      ? Math.round(unitPrice * clampedQty * 0.85)
      : unitPrice * clampedQty;

  const variantIdx = activeProduct.variants.findIndex(
    (v) => v.id === activeVariant?.id
  );
  const sizeScaleClass =
    variantIdx === 1
      ? 'scale-[1.02]'
      : variantIdx >= 2
        ? 'scale-[1.04]'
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

  const showroomSwatches = activeProduct.variants.map((v) => ({
    id: v.id,
    label: v.label,
    colorHex: v.colorHex,
  }));

  const handleDropInBasket = () => {
    if (!activeVariant || remaining <= 0) return;
    haptics.success();
    onAddToCart(activeProduct.id, activeVariant.id, clampedQty);
    trackEvent({
      type: 'add_to_cart',
      productId: activeProduct.id,
      category: activeProduct.categoryId,
      amountCop: dynamicTotal,
    });
    pushEditorialToast({
      title: '¡Agregado a Tu Selección!',
      description: `${clampedQty}× ${activeProduct.shortLabel} (${activeVariant.label})`,
      tone: 'success',
      actionLabel: 'Ver bolsa',
      onAction: onOpenCart,
    });
  };

  return (
    <section
      data-testid="category-immersion-studio"
      className="relative min-h-[calc(100vh-104px)] bg-[#F5F1E8] text-[#1A1816] px-4 sm:px-8 lg:px-12 pt-5 pb-24 md:py-7 flex flex-col justify-between overflow-x-clip transition-colors duration-300"
    >
      {/* Línea superior de acento de 3px con el color de la categoría */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 h-[3px] z-20"
        style={{ backgroundColor: categoryAccentHex }}
      />

      {/* Atmósfera radial sutil al 12% de opacidad detrás del producto */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 42%, ${categoryAccentHex}1F 0%, rgba(245, 241, 232, 0) 64%)`,
        }}
      />

      {/* Filtro ambiental sutil en modo NOCHE */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
          lightingMode === 'night'
            ? 'bg-[radial-gradient(circle_at_50%_42%,rgba(28,25,23,0.03)_0%,rgba(28,25,23,0.14)_100%)] opacity-100'
            : 'opacity-0'
        }`}
      />

      {/* Tipografía gigante de marca de agua muy sutil (4% en tinta #1A1816) */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-x-0 top-14 text-center font-extrabold text-[15vw] lg:text-[13rem] leading-none tracking-tight text-[#1A1816] opacity-[0.04] uppercase whitespace-nowrap overflow-hidden"
      >
        {category.watermarkWord}
      </div>

      {/* ZONA 1: Barra superior de utilidades de la ficha */}
      <div className="relative z-10 max-w-[1400px] mx-auto w-full flex items-center justify-between gap-3">
        <ActionButton
          variant="ghost"
          surface="light"
          size="sm"
          onClick={onBack}
          aria-label="Volver a WECOM"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Volver a WECOM</span>
          <span className="sm:hidden">Volver</span>
        </ActionButton>

        <div className="hidden md:flex items-center gap-2 text-xs text-[#57534E]">
          <span className="font-mono font-semibold text-[#1A1816]">
            {category.number}
          </span>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-[#1A1816]">{category.name}</span>
          {categoryProducts.length > 3 && (
            <span className="font-mono text-[10px] text-[#57534E] tabular-nums">
              · {categoryProducts.length} piezas
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <ActionButton
            variant="secondary"
            surface="light"
            size="icon"
            onClick={() => onToggleWishlist(activeProduct)}
            aria-label={
              isWishlisted ? 'Quitar de Favoritos' : 'Guardar en Favoritos'
            }
            aria-pressed={isWishlisted}
            title={isWishlisted ? 'En tus Favoritos' : 'Guardar en Favoritos'}
            className="bg-[#FFFFFF] border-[#1C1917]/12"
          >
            <Heart
              className={`w-4 h-4 ${
                isWishlisted ? 'fill-[#C84B28] text-[#C84B28]' : 'text-[#1A1816]'
              }`}
              aria-hidden="true"
            />
          </ActionButton>

          {onToggleCompare && (
            <ActionButton
              variant="secondary"
              surface="light"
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
              className={
                isCompared
                  ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816]'
                  : 'bg-[#FFFFFF] border-[#1C1917]/12'
              }
            >
              <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
            </ActionButton>
          )}

          <ActionButton
            variant="secondary"
            surface="light"
            size="icon"
            onClick={onBack}
            aria-label="Cerrar ficha (Esc)"
            title="Cerrar ficha (Esc)"
            className="bg-[#FFFFFF] border-[#1C1917]/12"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>
      </div>

      {/* Jerarquía Modular en 3 Columnas (lg:grid-cols-12) */}
      <div className="relative z-10 max-w-[1400px] mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start my-auto py-5 sm:py-6">
        {/* COLUMNA IZQUIERDA (lg:col-span-4): Narrativa, Precio, Confianza y Pestañas en Tarjeta */}
        <div className="lg:col-span-4 space-y-4 order-2 lg:order-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-xs font-semibold text-[#57534E] tabular-nums">
              Pieza {activeProduct.code}
            </span>
            <span className="font-mono text-[11px] font-bold text-[#C84B28] inline-flex items-center gap-1 tabular-nums">
              <Flame className="w-3 h-3" aria-hidden="true" />
              {remaining > 0
                ? `¡Solo quedan ${remaining} unidades!`
                : 'Variante agotada'}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight leading-[1.12] text-[#1A1816]">
            {cleanTitle}
          </h1>

          <div className="flex flex-wrap items-baseline gap-3 tabular-nums">
            <span className="text-3xl font-bold text-[#1A1816]">
              {formatCOP(unitPrice)}
            </span>
            <span className="text-sm text-[#57534E] line-through">
              {formatCOP(validLock ? listUnitPrice : unitOriginal)}
            </span>
            <span
              className="px-2.5 py-0.5 rounded-full text-white text-xs font-bold"
              style={{ backgroundColor: categoryAccentHex }}
            >
              {validLock
                ? `Precio protegido -${validLock.discountPct}%`
                : `-${activeProduct.discountPercent}% HOY`}
            </span>
          </div>

          {/* Sello 1px de Confianza y Envío */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-[#1A1816] bg-[#FFFFFF] border border-[#1C1917]/12 rounded-xl px-3 py-2">
            <ShieldCheck
              className="w-3.5 h-3.5 text-[#045743] shrink-0"
              aria-hidden="true"
            />
            <span>
              <strong>{officialStore.name}</strong> · Tienda Oficial ·{' '}
              <span className="inline-flex items-center gap-1">
                <Truck className="w-3 h-3 inline text-[#57534E]" aria-hidden="true" />
                Envío {officialStore.dispatchSla}
              </span>{' '}
              · Garantía WECOM · Escrow
            </span>
          </div>

          {validLock && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#045743]/10 border border-[#045743]/25 text-[11px] font-medium text-[#045743] tabular-nums">
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>
                Precio protegido · expira en{' '}
                {formatRemainingCountdown(validLock.expiresAt, nowMs)}
              </span>
            </div>
          )}

          <p className="text-sm leading-relaxed text-[#57534E] max-w-[44ch] line-clamp-3">
            {activeProduct.description}
          </p>

          {/* Tarjeta estructurada #FFFFFF con borde 1px para las 3 pestañas */}
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#1C1917]/12 p-4 space-y-3 shadow-xs">
            <div
              role="tablist"
              aria-label="Detalles del producto"
              className="grid grid-cols-3 border border-[#1C1917]/12 rounded-xl overflow-hidden bg-[#EFE9DC]/65 divide-x divide-[#1C1917]/12"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeInfoTab === 'specs'}
                onClick={() => {
                  haptics.tick();
                  setActiveInfoTab('specs');
                }}
                className={`min-h-[38px] px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer truncate ${
                  activeInfoTab === 'specs'
                    ? 'bg-[#1A1816] text-[#F5F1E8]'
                    : 'text-[#57534E] hover:bg-[#EFE9DC] hover:text-[#1A1816]'
                }`}
              >
                Especificaciones
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeInfoTab === 'reviews'}
                aria-label="Reseñas y Preguntas"
                onClick={() => {
                  haptics.tick();
                  setActiveInfoTab('reviews');
                }}
                className={`min-h-[38px] px-2 py-1.5 text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer whitespace-normal text-center leading-tight ${
                  activeInfoTab === 'reviews'
                    ? 'bg-[#1A1816] text-[#F5F1E8]'
                    : 'text-[#57534E] hover:bg-[#EFE9DC] hover:text-[#1A1816]'
                }`}
              >
                Reseñas y Preguntas
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeInfoTab === 'bundle'}
                onClick={() => {
                  haptics.tick();
                  setActiveInfoTab('bundle');
                }}
                className={`min-h-[38px] px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer truncate ${
                  activeInfoTab === 'bundle'
                    ? 'bg-[#1A1816] text-[#F5F1E8]'
                    : 'text-[#57534E] hover:bg-[#EFE9DC] hover:text-[#1A1816]'
                }`}
              >
                Armar Set (-12%)
              </button>
            </div>

            {activeInfoTab === 'specs' && (
              <div role="tabpanel" className="pt-1">
                <ul className="space-y-1.5 text-xs text-[#1A1816]">
                  {activeProduct.specs.map((spec) => (
                    <li key={spec} className="flex items-start gap-2">
                      <span aria-hidden="true" className="text-[#57534E]">
                        —
                      </span>
                      <span>{spec}</span>
                    </li>
                  ))}
                  {internalRef && (
                    <li className="flex items-start gap-2 font-mono text-[11px] text-[#57534E]">
                      <span aria-hidden="true">—</span>
                      <span>Ref. técnica bodega: {internalRef}</span>
                    </li>
                  )}
                </ul>
              </div>
            )}

            {activeInfoTab === 'reviews' && (
              <div role="tabpanel">
                <ProductReviewsSection
                  product={activeProduct}
                  surface="light"
                  onOpenQuestion={() => {
                    haptics.tap();
                    setIsNegotiationOpen(true);
                  }}
                />
              </div>
            )}

            {activeInfoTab === 'bundle' && (
              <div
                role="tabpanel"
                className="p-3.5 rounded-xl bg-[#EFE9DC]/70 border border-[#1C1917]/12 space-y-2.5"
              >
                <p className="text-xs font-semibold text-[#1A1816]">
                  Combina 2 o 3 piezas de distintas colecciones y ahorra 12% extra
                </p>
                <p className="text-[11px] text-[#57534E] leading-relaxed">
                  Preseleccionamos <strong>{activeProduct.shortLabel}</strong>{' '}
                  para que armes tu set curado con envío protegido.
                </p>
                {onOpenBundleBuilder && (
                  <ActionButton
                    variant="secondary"
                    surface="light"
                    size="sm"
                    onClick={() => {
                      haptics.tap();
                      onOpenBundleBuilder(activeProduct.id);
                    }}
                  >
                    <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Abrir Armador de Set (-12%)</span>
                  </ActionButton>
                )}
              </div>
            )}
          </div>
        </div>

        {/* COLUMNA CENTRAL (lg:col-span-5): Pedestal #EFE9DC + EditorialProductShowroom + Barra 1px */}
        <div className="lg:col-span-5 flex flex-col items-center justify-start order-1 lg:order-2 gap-3.5">
          <m.div
            layoutId={`product-card-${activeProduct.id}`}
            transition={{ type: 'spring', stiffness: 320, damping: 30, mass: 0.8 }}
            className="w-full rounded-3xl bg-[#EFE9DC] border border-[#1C1917]/12 shadow-sm p-3 sm:p-4"
          >
            {stageMode === '3d' ? (
              <div className="flex justify-center">
                <Suspense
                  fallback={
                    <div
                      className={`relative w-64 h-64 sm:w-80 sm:h-80 lg:w-[376px] lg:h-[376px] rounded-2xl overflow-hidden bg-[#F5F1E8] border border-[#1C1917]/12 ${sizeScaleClass}`}
                    >
                      <ResilientImage
                        src={activeProduct.image}
                        alt={activeProduct.imageAlt}
                        fallbackTitle={activeProduct.name}
                        className="w-full h-full object-cover opacity-85"
                      />
                      <div className="absolute inset-x-0 bottom-3 flex justify-center">
                        <span className="font-mono text-[10px] uppercase tracking-wider px-3 py-1 rounded-full bg-[#1A1816] text-[#F5F1E8]">
                          Cargando previo de imagen...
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
              </div>
            ) : relief25D ? (
              <div className="w-full flex justify-center">
                <InteractiveDepth25DView
                  imageSrc={displayedImage}
                  alt={activeProduct.imageAlt}
                  depthMap={activeProduct.depthMap}
                  surface="light"
                />
              </div>
            ) : macroCompareActive && macroView ? (
              <div
                data-testid="category-macro-comparator"
                className={`relative mx-auto w-64 h-64 sm:w-80 sm:h-80 lg:w-[380px] lg:h-[380px] rounded-2xl overflow-hidden bg-[#F5F1E8] border border-[#1C1917]/12 select-none ${sizeScaleClass}`}
              >
                <ResilientImage
                  src={compareBaseImage}
                  alt={`${activeProduct.name} vista base`}
                  fallbackTitle={activeProduct.name}
                  className="absolute inset-0 w-full h-full object-contain"
                />
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - macroComparePos}% 0 0)` }}
                  aria-hidden="true"
                >
                  <ResilientImage
                    src={macroView.image}
                    alt=""
                    fallbackTitle={activeProduct.name}
                    className="absolute inset-0 w-full h-full object-contain"
                  />
                </div>
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-[#1A1816]/80 pointer-events-none"
                  style={{ left: `${macroComparePos}%` }}
                  aria-hidden="true"
                >
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border border-[#1A1816]/70 bg-[#F5F1E8] shadow flex items-center justify-center">
                    <span className="w-px h-3 bg-[#1A1816]/70 mx-0.5" />
                    <span className="w-px h-3 bg-[#1A1816]/70 mx-0.5" />
                  </div>
                </div>
                <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-[#F5F1E8]/95 border border-[#1A1816]/15 text-[10px] font-mono uppercase text-[#1A1816]">
                  Macro 2.2×
                </span>
                <span className="absolute top-3 right-3 px-2 py-0.5 rounded bg-[#F5F1E8]/95 border border-[#1A1816]/15 text-[10px] font-mono uppercase text-[#1A1816]">
                  Base
                </span>
                <input
                  type="range"
                  min={5}
                  max={95}
                  value={macroComparePos}
                  onChange={(e) => setMacroComparePos(Number(e.target.value))}
                  aria-label="Deslizar comparador entre detalle Macro y vista Base"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                />
              </div>
            ) : loupeActive ? (
              <div
                className={`relative mx-auto w-64 h-64 sm:w-80 sm:h-80 lg:w-[380px] lg:h-[380px] rounded-2xl overflow-hidden bg-[#F5F1E8] border border-[#1C1917]/12 transition-transform duration-300 ${sizeScaleClass}`}
              >
                <OpticalLoupe
                  src={displayedImage}
                  active={true}
                  nightMode={lightingMode === 'night'}
                >
                  <ResilientImage
                    src={displayedImage}
                    alt={derivedViews[angleIndex]?.label ?? activeProduct.imageAlt}
                    fallbackTitle={activeProduct.name}
                    className={`w-full h-full object-contain transition-all duration-300 ${
                      lightingMode === 'night'
                        ? 'brightness-[0.86] contrast-[1.06]'
                        : ''
                    }`}
                  />
                </OpticalLoupe>
              </div>
            ) : (
              <EditorialProductShowroom
                views={derivedViews}
                activeViewId={derivedViews[angleIndex]?.id ?? 'front'}
                onSelectView={(viewId) => {
                  const idx = derivedViews.findIndex((v) => v.id === viewId);
                  if (idx >= 0) {
                    setAngleIndex(idx);
                  }
                }}
                productName={cleanTitle}
                activeImageUrl={displayedImage}
                compact
                swatches={showroomSwatches}
                activeSwatchId={activeVariant?.id}
                onSelectSwatch={(variantId) => {
                  setSelectedVariantId(variantId);
                  setQuantity(1);
                }}
              />
            )}
          </m.div>

          {/* Barra de herramientas 1px limpia en #FFFFFF / #EFE9DC */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div
              role="group"
              aria-label="Modo de visualización"
              className="inline-flex items-center rounded-xl bg-[#FFFFFF] border border-[#1C1917]/12 p-1 gap-1"
            >
              <ActionButton
                variant="ghost"
                surface="light"
                size="sm"
                aria-pressed={stageMode === 'photos'}
                onClick={() => {
                  haptics.tick();
                  setStageMode('photos');
                }}
                className={`hover:no-underline ${
                  stageMode === 'photos'
                    ? 'bg-[#1A1816] text-[#F5F1E8] hover:bg-[#1A1816] hover:text-[#F5F1E8]'
                    : 'text-[#57534E] hover:text-[#1A1816]'
                }`}
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Fotos</span>
              </ActionButton>

              <ActionButton
                variant="ghost"
                surface="light"
                size="sm"
                aria-pressed={stageMode === '3d'}
                onClick={() => {
                  haptics.tap();
                  setLoupeActive(false);
                  setMacroCompareActive(false);
                  setStageMode('3d');
                }}
                className={`hover:no-underline ${
                  stageMode === '3d'
                    ? 'bg-[#1A1816] text-[#F5F1E8] hover:bg-[#1A1816] hover:text-[#F5F1E8]'
                    : 'text-[#57534E] hover:text-[#1A1816]'
                }`}
              >
                <Box className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Previo de imagen</span>
              </ActionButton>
            </div>

            {stageMode === 'photos' && (
              <>
                <ActionButton
                  variant="secondary"
                  surface="light"
                  size="sm"
                  aria-pressed={loupeActive}
                  onClick={() => {
                    haptics.tick();
                    setRelief25D(false);
                    setMacroCompareActive(false);
                    setLoupeActive((prev) => !prev);
                  }}
                  className={
                    loupeActive
                      ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816] hover:bg-[#1A1816]'
                      : 'bg-[#FFFFFF] border-[#1C1917]/12 hover:bg-[#EFE9DC]'
                  }
                >
                  <Search className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Lupa 2.2×</span>
                </ActionButton>

                {macroView && (
                  <ActionButton
                    variant="secondary"
                    surface="light"
                    size="sm"
                    aria-pressed={macroCompareActive}
                    onClick={() => {
                      haptics.tick();
                      setLoupeActive(false);
                      setRelief25D(false);
                      setMacroCompareActive((prev) => !prev);
                    }}
                    className={
                      macroCompareActive
                        ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816] hover:bg-[#1A1816]'
                        : 'bg-[#FFFFFF] border-[#1C1917]/12 hover:bg-[#EFE9DC]'
                    }
                  >
                    <ScanEye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Comparar Macro</span>
                  </ActionButton>
                )}

                <ActionButton
                  variant="secondary"
                  surface="light"
                  size="sm"
                  aria-pressed={relief25D}
                  onClick={() => {
                    haptics.tap();
                    setLoupeActive(false);
                    setMacroCompareActive(false);
                    setRelief25D((prev) => !prev);
                  }}
                  className={
                    relief25D
                      ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816] hover:bg-[#1A1816]'
                      : 'bg-[#FFFFFF] border-[#1C1917]/12 hover:bg-[#EFE9DC]'
                  }
                >
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Relieve 2.5D</span>
                </ActionButton>
              </>
            )}

            {stageMode === '3d' && (
              <ActionButton
                variant="secondary"
                surface="light"
                size="sm"
                onClick={() => {
                  haptics.tick();
                  setLightingMode((mode) => (mode === 'day' ? 'night' : 'day'));
                }}
                aria-label="Alternar iluminación Día o Noche"
                className="bg-[#FFFFFF] border-[#1C1917]/12 hover:bg-[#EFE9DC]"
              >
                {lightingMode === 'day' ? (
                  <Sun className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-[#0F1D3A]" aria-hidden="true" />
                )}
                <span>Luz: {lightingMode === 'day' ? 'Día' : 'Noche'}</span>
              </ActionButton>
            )}

            {supportsTryOn && (
              <ActionButton
                variant="secondary"
                surface="light"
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
                className="bg-[#FFFFFF] border-[#1C1917]/12 hover:bg-[#EFE9DC]"
              >
                <ScanFace className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Probar en vivo</span>
              </ActionButton>
            )}
          </div>

          {/* Video IA Promocional publicado desde el Estudio */}
          {promoVideoUrl && (
            <div className="w-full max-w-[380px] rounded-2xl overflow-hidden bg-[#FFFFFF] border border-[#1C1917]/12 shadow-sm">
              <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#EFE9DC]/75 border-b border-[#1C1917]/12">
                <span className="text-[10px] font-mono font-bold text-[#1A1816] inline-flex items-center gap-1.5">
                  <Megaphone className="w-3 h-3 text-[#C84B28]" aria-hidden="true" />
                  Video IA ·{' '}
                  {activeProduct.promoVideoProvider
                    ? getAiVideoModel(activeProduct.promoVideoProvider).label
                    : 'Editorial'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    haptics.tick();
                    setPromoVideoMuted((prev) => !prev);
                  }}
                  aria-label={
                    promoVideoMuted
                      ? 'Activar sonido del video'
                      : 'Silenciar video'
                  }
                  aria-pressed={!promoVideoMuted}
                  className="min-h-[32px] min-w-[32px] px-2 rounded-lg bg-[#FFFFFF] border border-[#1C1917]/12 text-[#1A1816] hover:bg-[#EFE9DC] inline-flex items-center justify-center gap-1 text-[10px] font-semibold cursor-pointer"
                >
                  {promoVideoMuted ? (
                    <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{promoVideoMuted ? 'Sonido' : 'Silenciar'}</span>
                </button>
              </div>

              {hasPlayablePromoVideo ? (
                <video
                  ref={promoVideoRef}
                  data-testid="sku-promo-video"
                  src={promoVideoUrl}
                  poster={activeProduct.image}
                  autoPlay
                  loop
                  muted={promoVideoMuted}
                  playsInline
                  preload="metadata"
                  aria-label={`Video promocional de ${activeProduct.shortLabel}`}
                  className="w-full aspect-video object-cover bg-[#1A1816]"
                />
              ) : (
                <div
                  data-testid="sku-promo-animatic"
                  className="relative w-full aspect-video overflow-hidden bg-[#1A1816]"
                >
                  <img
                    src={promoVideoUrl}
                    alt={`Video promocional simulado de ${activeProduct.shortLabel}`}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-[#1A1816]/80 text-[9px] font-mono text-[#F5F1E8] border border-white/15">
                    Toma local offline
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* COLUMNA DERECHA (lg:col-span-3 lg:sticky lg:top-24): Tarjeta de Compra y Kits */}
        <div className="lg:col-span-3 lg:sticky lg:top-24 order-3">
          <div className="w-full rounded-2xl bg-[#FFFFFF] border border-[#1C1917]/12 p-5 shadow-sm space-y-4">
            {/* Miniaturas de las 5 vistas */}
            {stageMode === 'photos' && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-[#1A1816]">
                    Puntos de vista ({derivedViews.length})
                  </p>
                  <span
                    title={
                      hasVerifiedRealRear(activeProduct)
                        ? 'Fotografía trasera real verificada'
                        : PRODUCT_TRUTH_REAR_HINT
                    }
                    className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border border-[#1C1917]/12 bg-[#EFE9DC] text-[#1A1816]"
                  >
                    {hasVerifiedRealRear(activeProduct)
                      ? 'Foto Real Verificada'
                      : 'Previo de imagen · 1 Foto'}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {derivedViews.map((frame, idx) => {
                    const isActive =
                      !relief25D && !macroCompareActive && angleIndex === idx;
                    return (
                      <m.button
                        key={frame.id}
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          haptics.tick();
                          setRelief25D(false);
                          setMacroCompareActive(false);
                          setAngleIndex(idx);
                        }}
                        aria-pressed={isActive}
                        aria-label={frame.label}
                        title={frame.label}
                        className={`rounded-xl overflow-hidden border transition-all cursor-pointer bg-[#EFE9DC] ${
                          isActive
                            ? 'border-[#1A1816] ring-1 ring-[#1A1816]'
                            : 'border-[#1C1917]/12 opacity-80 hover:opacity-100'
                        }`}
                      >
                        <div className="w-full h-10 overflow-hidden">
                          <ResilientImage
                            src={frame.image}
                            alt={frame.label}
                            fallbackTitle={frame.label}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span className="block text-[9px] font-medium text-[#1A1816] py-0.5 text-center truncate px-0.5">
                          {ANGLE_SHORT_LABELS[frame.id]}
                        </span>
                      </m.button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Variantes de color (recolorProductCanvas) */}
            <div className="space-y-2 pt-3 border-t border-[#1C1917]/12">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#57534E] font-medium">Acabado / Color</span>
                <span className="font-semibold text-[#1A1816] truncate">
                  {activeVariant?.label}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {activeProduct.variants.map((variant) => {
                  const active = variant.id === activeVariant?.id;
                  const vStock = getRemainingStock(activeProduct.id, variant.id);
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        haptics.tick();
                        setSelectedVariantId(variant.id);
                        setQuantity(1);
                      }}
                      aria-pressed={active}
                      aria-label={`${variant.label} (${vStock} disponibles)`}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816]'
                          : 'bg-[#EFE9DC]/65 text-[#1A1816] border-[#1C1917]/12 hover:bg-[#EFE9DC]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-[#1C1917]/25 shrink-0"
                        style={{ backgroundColor: variant.colorHex }}
                        aria-hidden="true"
                      />
                      <span className="truncate max-w-[110px]">{variant.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selector numérico de cantidad */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#1C1917]/12">
              <span className="text-xs font-medium text-[#57534E]">Cantidad</span>
              <div className="inline-flex items-center rounded-full bg-[#EFE9DC] border border-[#1C1917]/12 p-0.5 gap-1">
                <ActionButton
                  variant="ghost"
                  surface="light"
                  size="icon"
                  disabled={clampedQty <= 1 || remaining <= 0}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Restar cantidad"
                  className="rounded-full hover:no-underline min-h-[36px] min-w-[36px]"
                >
                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                </ActionButton>
                <span className="w-7 text-center text-sm font-bold text-[#1A1816] tabular-nums">
                  {remaining > 0 ? clampedQty : 0}
                </span>
                <ActionButton
                  variant="ghost"
                  surface="light"
                  size="icon"
                  disabled={clampedQty >= remaining || remaining <= 0}
                  onClick={() => setQuantity((q) => Math.min(remaining, q + 1))}
                  aria-label="Aumentar cantidad"
                  className="rounded-full hover:no-underline min-h-[36px] min-w-[36px]"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </ActionButton>
              </div>
            </div>

            {/* Tarjetas de Kit (1 Unidad, Dúo Ahorro, Kit Completo -15% EXTRA) */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { qty: 1, title: '1 Unidad', badge: null, badgeBg: '' },
                {
                  qty: 2,
                  title: 'Dúo Ahorro (2 uds)',
                  badge: 'MÁS ELEGIDO',
                  badgeBg: 'bg-[#C84B28] text-white',
                },
                {
                  qty: 3,
                  title: 'Kit Completo (3 uds)',
                  badge: '-15% EXTRA',
                  badgeBg: 'bg-[#045743] text-white',
                },
              ].map((kit) => {
                const active = clampedQty === kit.qty;
                const disabled = kit.qty > remaining;
                return (
                  <button
                    key={kit.qty}
                    type="button"
                    disabled={disabled}
                    onClick={() => setQuantity(kit.qty)}
                    style={
                      active
                        ? {
                            borderColor: categoryAccentHex,
                            backgroundColor: `${categoryAccentHex}14`,
                          }
                        : undefined
                    }
                    className={`relative min-w-0 text-left px-2 py-2 rounded-xl border transition-colors ${
                      active
                        ? 'text-[#1A1816] font-semibold'
                        : 'border-[#1C1917]/12 bg-[#EFE9DC]/55 text-[#57534E] hover:border-[#1C1917]/30 hover:text-[#1A1816]'
                    } ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    {kit.badge && (
                      <span
                        className={`inline-block text-[8px] font-bold px-1.5 py-0.5 rounded mb-1 ${kit.badgeBg}`}
                      >
                        {kit.badge}
                      </span>
                    )}
                    <p className="text-[11px] font-semibold leading-tight text-[#1A1816]">
                      {kit.title}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Total COP + único botón primary (Agregar a tu bolsa) + secundario (Hacer oferta) */}
            <div className="hidden md:block pt-3 border-t border-[#1C1917]/12 space-y-3">
              <div className="flex items-baseline justify-between gap-2 tabular-nums">
                <p className="text-xs text-[#57534E]">Total seleccionado</p>
                <p className="text-2xl font-bold text-[#1A1816]">
                  {formatCOP(dynamicTotal)}
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <ActionButton
                  variant="primary"
                  surface="light"
                  size="md"
                  fullWidth
                  disabled={remaining <= 0}
                  onClick={handleDropInBasket}
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {remaining <= 0 ? 'Sin stock' : 'Agregar a tu bolsa'}
                  </span>
                </ActionButton>

                <ActionButton
                  variant="secondary"
                  surface="light"
                  size="md"
                  fullWidth
                  onClick={() => {
                    haptics.tap();
                    setIsNegotiationOpen(true);
                  }}
                  className="bg-[#EFE9DC]/55 border-[#1C1917]/15"
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{validLock ? 'Oferta activa' : 'Hacer oferta'}</span>
                </ActionButton>
              </div>

              {(onOpenBundleBuilder || onOpenPromoStudio) && (
                <div className="pt-1 space-y-1 border-t border-[#1C1917]/10">
                  {onOpenBundleBuilder && (
                    <ActionButton
                      variant="ghost"
                      surface="light"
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

                  {onOpenPromoStudio && (
                    <ActionButton
                      variant="ghost"
                      surface="light"
                      size="sm"
                      fullWidth
                      onClick={() => {
                        haptics.tap();
                        onOpenPromoStudio(activeProduct);
                      }}
                    >
                      <Megaphone className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                      <span>Crear Publicidad (Reel + Flyer QR)</span>
                    </ActionButton>
                  )}
                </div>
              )}
            </div>

            {/* En móvil: acceso discreto a Combinar en Set y Crear Publicidad arriba de la barra sticky */}
            {(onOpenBundleBuilder || onOpenPromoStudio) && (
              <div className="w-full md:hidden space-y-1.5 pt-2 border-t border-[#1C1917]/10">
                {onOpenBundleBuilder && (
                  <ActionButton
                    variant="ghost"
                    surface="light"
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
                {onOpenPromoStudio && (
                  <ActionButton
                    variant="ghost"
                    surface="light"
                    size="sm"
                    fullWidth
                    onClick={() => {
                      haptics.tap();
                      onOpenPromoStudio(activeProduct);
                    }}
                  >
                    <Megaphone className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                    <span>Crear Publicidad (Reel + Flyer QR)</span>
                  </ActionButton>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* BANDEJA INFERIOR #EFE9DC: Productos Relacionados y Selectores de Edición */}
      <div className="relative z-10 max-w-[1400px] mx-auto w-full mt-2 rounded-2xl bg-[#EFE9DC] border border-[#1C1917]/12 p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: categoryAccentHex }}
              aria-hidden="true"
            />
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
              Colección {category.name} · Piezas y Ediciones
            </p>
          </div>
          <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
            Mostrando {visibleCategoryProducts.length} de {categoryProducts.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Selector paginado de piezas relacionadas */}
          <div className="flex flex-wrap items-center gap-1.5">
            {selectorTotalPages > 1 && (
              <ActionButton
                variant="secondary"
                surface="light"
                size="icon"
                disabled={safeSelectorPage <= 0}
                onClick={() => setSelectorPage((p) => Math.max(0, p - 1))}
                aria-label="Productos anteriores de la categoría"
                className="rounded-full bg-[#FFFFFF] border-[#1C1917]/12 min-h-[36px] min-w-[36px]"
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
                  surface="light"
                  active={active}
                  onClick={() => {
                    haptics.tick();
                    setSelectedProductId(prod.id);
                  }}
                  className={
                    active
                      ? 'bg-[#1A1816] text-[#F5F1E8]'
                      : 'bg-[#FFFFFF] text-[#1A1816] border border-[#1C1917]/12 hover:bg-[#F5F1E8]'
                  }
                >
                  {prod.shortLabel}
                </ActionButton>
              );
            })}

            {selectorTotalPages > 1 && (
              <ActionButton
                variant="secondary"
                surface="light"
                size="icon"
                disabled={safeSelectorPage >= selectorTotalPages - 1}
                onClick={() =>
                  setSelectorPage((p) => Math.min(selectorTotalPages - 1, p + 1))
                }
                aria-label="Siguientes productos de la categoría"
                className="rounded-full bg-[#FFFFFF] border-[#1C1917]/12 min-h-[36px] min-w-[36px]"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </ActionButton>
            )}
          </div>

          {/* Selectores de edición / variante */}
          <div className="flex flex-wrap items-center gap-1.5">
            {activeProduct.variants.map((variant) => {
              const active = variant.id === activeVariant?.id;
              const vStock = getRemainingStock(activeProduct.id, variant.id);
              return (
                <ActionButton
                  key={variant.id}
                  variant="pill-filter"
                  surface="light"
                  active={active}
                  onClick={() => {
                    haptics.tick();
                    setSelectedVariantId(variant.id);
                    setQuantity(1);
                  }}
                  className={
                    active
                      ? 'bg-[#1A1816] text-[#F5F1E8]'
                      : 'bg-[#FFFFFF] text-[#1A1816] border border-[#1C1917]/12 hover:bg-[#F5F1E8]'
                  }
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-[#1C1917]/25"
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
      </div>

      {/* ZONA 3 MÓVIL: Barra Sticky en Zona del Pulgar */}
      <div className="md:hidden sticky bottom-0 z-30 -mx-4 mt-5 px-4 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] bg-[#F5F1E8]/95 backdrop-blur-sm border-t border-[#1C1917]/12 text-[#1A1816] shadow-[0_-8px_24px_rgba(28,25,23,0.12)]">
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
            <span>{remaining <= 0 ? 'Sin stock' : 'Agregar a tu bolsa'}</span>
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

      {/* Drawer de Negociación Escrow (Lazy-loaded) */}
      {isNegotiationOpen && activeVariant && (
        <Suspense fallback={null}>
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
                pushEditorialToast({
                  title: '¡Oferta bloqueada y agregada!',
                  description: `${clampedQty}× ${activeProduct.shortLabel} · ${formatCOP(token.lockedUnitPriceCop)}`,
                  tone: 'success',
                  actionLabel: 'Ver bolsa',
                  onAction: onOpenCart,
                });
              }
            }}
            onClose={() => setIsNegotiationOpen(false)}
          />
        </Suspense>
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
