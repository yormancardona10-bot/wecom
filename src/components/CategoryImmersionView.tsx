import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Box,
  Camera,
  Flame,
  Heart,
  Layers,
  Lock,
  Megaphone,
  MessageSquare,
  Minus,
  Moon,
  Plus,
  ScanFace,
  ShieldCheck,
  ShoppingBag,
  Store,
  Sun,
  Truck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CATEGORIES, formatCOP, PRODUCTS } from '../data/catalog';
import { getOfficialStoreForProduct } from '../data/officialStores';
import type {
  CategoryId,
  DeliveryMode,
  OfficialStoreId,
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
import { formatRemainingCountdown, isPriceLockValid } from '../utils/negotiation';
import { recolorProductCanvas } from '../utils/recolorProductCanvas';
import { recordProductInteraction } from '../utils/recommender';
import { EditorialProductShowroom } from './EditorialProductShowroom';
import { InteractiveDepth25DView } from './InteractiveDepth25DView';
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

export interface CategoryImmersionViewProps {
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
  onMessageStore?: (storeId: OfficialStoreId, product: Product) => void;
  onBack: () => void;
  onAddToCart: (productId: string, variantId: string, quantity: number) => void;
  onToggleWishlist: (product: Product) => void;
  onOpenCart: () => void;
}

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
  onMessageStore,
  onBack,
  onAddToCart,
  onToggleWishlist,
  onOpenCart,
}: CategoryImmersionViewProps) {
  const initialCategoryProducts = useMemo(
    () => catalogProducts.filter((p) => p.categoryId === categoryId),
    [catalogProducts, categoryId]
  );

  const [selectedProductId, setSelectedProductId] = useState<string>(() => {
    if (
      initialProductId &&
      catalogProducts.some((p) => p.id === initialProductId)
    ) {
      return initialProductId;
    }
    return (
      initialCategoryProducts[2]?.id ??
      initialCategoryProducts[0]?.id ??
      catalogProducts[0]?.id ??
      ''
    );
  });

  useEffect(() => {
    if (
      initialProductId &&
      catalogProducts.some((p) => p.id === initialProductId)
    ) {
      setSelectedProductId(initialProductId);
    } else if (initialCategoryProducts.length > 0) {
      setSelectedProductId(
        initialCategoryProducts[2]?.id ?? initialCategoryProducts[0]?.id ?? ''
      );
    }
  }, [initialProductId, categoryId, catalogProducts, initialCategoryProducts]);

  const activeProduct =
    catalogProducts.find((p) => p.id === selectedProductId) ??
    initialCategoryProducts[0] ??
    catalogProducts[0];

  const category =
    CATEGORIES.find((c) => c.id === (activeProduct?.categoryId ?? categoryId)) ??
    CATEGORIES[0];

  const categoryProducts = useMemo(
    () => catalogProducts.filter((p) => p.categoryId === category.id),
    [catalogProducts, category.id]
  );

  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [deliveryPreference, setDeliveryPreference] =
    useState<DeliveryMode>('urban_aburra');
  const [activeViewId, setActiveViewId] =
    useState<ProductDerivedView['id']>('front');
  const [stageMode, setStageMode] = useState<'photos' | '3d'>('photos');
  const [lightingMode, setLightingMode] = useState<'day' | 'night'>('day');
  const [relief25D, setRelief25D] = useState(false);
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
    setActiveViewId('front');
    setRelief25D(false);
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

  const activeViewObj =
    derivedViews.find((v) => v.id === activeViewId) ?? derivedViews[0];
  const activeImage = activeViewObj?.image ?? activeProduct?.image ?? '';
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

  const similarAndCollectionProducts = useMemo(() => {
    if (!activeProduct) return [];
    const sameCategory = catalogProducts.filter(
      (p) => p.categoryId === activeProduct.categoryId && p.id !== activeProduct.id
    );
    const otherCollections = catalogProducts.filter(
      (p) => p.categoryId !== activeProduct.categoryId && p.id !== activeProduct.id
    );
    return [...sameCategory, ...otherCollections];
  }, [catalogProducts, activeProduct]);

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
      ? 'scale-[1.03]'
      : variantIdx >= 2
        ? 'scale-[1.06]'
        : 'scale-100';

  const isWishlisted = wishlist.includes(activeProduct.id);
  const isCompared = compareIds.includes(activeProduct.id);
  const officialStore = getOfficialStoreForProduct(activeProduct);
  const { cleanTitle, internalRef } = formatEditorialTitle(activeProduct.name);
  const supportsTryOn =
    (activeProduct.categoryId === 'optics-film' &&
      !activeProduct.id.includes('estuche')) ||
    activeProduct.id.startsWith('tech-studio-anc');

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
      style={{
<<<<<<< HEAD
        backgroundColor: '#FFFFFF',
=======
        backgroundImage: `radial-gradient(circle at 22% 18%, ${category.bgColor}12 0%, transparent 52%)`,
>>>>>>> origin/main
      }}
      className="relative min-h-[calc(100vh-88px)] bg-[#F5F1E8] text-[#1A1816] border-t border-[#1C1917]/12 px-4 sm:px-8 lg:px-12 pt-5 pb-24 md:py-8 flex flex-col gap-10 overflow-x-clip transition-colors duration-500"
    >
      {/* Filtro ambiental sutil cuando el modo de luz está en NOCHE */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
          lightingMode === 'night'
            ? 'bg-[radial-gradient(circle_at_50%_45%,rgba(26,24,22,0.03)_0%,rgba(26,24,22,0.1)_100%)] opacity-100'
            : 'opacity-0'
        }`}
      />

      {/* Marca de agua editorial de fondo */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-x-0 top-12 text-center font-extrabold text-[15vw] lg:text-[13rem] leading-none tracking-tight text-[#1A1816]/[0.035] uppercase whitespace-nowrap overflow-hidden"
      >
        {category.watermarkWord}
      </div>

      {/* ZONA 1: Cabecera Editorial del Estudio */}
      <div className="relative z-10 flex items-center justify-between gap-3">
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

<<<<<<< HEAD
        <div className="hidden md:flex items-center gap-2.5 text-xs text-[#57534E] px-3 py-1 rounded-full border border-[#E5E5E5] bg-[#F7F7F7]">
=======
        <div className="hidden md:flex items-center gap-2.5 text-xs text-[#57534E] px-3.5 py-1 rounded-full border border-[#1C1917]/12 bg-[#FFFFFF]">
>>>>>>> origin/main
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: category.bgColor }}
            aria-hidden="true"
          />
          <span className="font-mono text-[#1A1816]">{category.number}</span>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-[#1A1816]">{category.name}</span>
          {categoryProducts.length > 0 && (
            <span className="font-mono text-[10px] text-[#57534E] tabular-nums">
              · {categoryProducts.length} piezas
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <ActionButton
            variant="ghost"
            surface="light"
            size="icon"
            onClick={() => onToggleWishlist(activeProduct)}
            aria-label={
              isWishlisted ? 'Quitar de Favoritos' : 'Guardar en Favoritos'
            }
            aria-pressed={isWishlisted}
            title={isWishlisted ? 'En tus Favoritos' : 'Guardar en Favoritos'}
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
              variant="ghost"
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
<<<<<<< HEAD
              className={isCompared ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816]' : ''}
=======
              className={
                isCompared ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816]' : ''
              }
>>>>>>> origin/main
            >
              <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
            </ActionButton>
          )}

          <ActionButton
            variant="ghost"
            surface="light"
            size="icon"
            onClick={onBack}
            aria-label="Cerrar ficha (Esc)"
            title="Cerrar ficha (Esc)"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>
      </div>

<<<<<<< HEAD
      {/* Contenido Principal de 3 Columnas */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center my-auto py-6 sm:py-8">
        {/* Columna Izquierda: Info Técnica + Precio + Urgencia */}
        <div className="lg:col-span-4 space-y-4 sm:space-y-5 order-2 lg:order-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-xs font-semibold text-[#57534E]">
              {activeProduct.code}
            </span>
            <span className="font-mono text-[11px] font-bold text-[#C84B28] inline-flex items-center gap-1">
              <Flame className="w-3 h-3" aria-hidden="true" />
              {remaining > 0
                ? `¡Solo quedan ${remaining} unidades!`
                : 'Variante agotada'}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight leading-[1.12] text-[#1A1816]">
            {cleanTitle}
          </h1>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-baseline gap-3 tabular-nums">
              <span className="text-3xl font-bold text-[#1A1816]">
                {formatCOP(unitPrice)}
              </span>
              <span className="text-sm text-[#78716C] line-through">
                {formatCOP(validLock ? listUnitPrice : unitOriginal)}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#C84B28] text-white text-xs font-bold">
                {validLock
                  ? `Precio protegido -${validLock.discountPct}%`
                  : `-${activeProduct.discountPercent}% HOY`}
              </span>
            </div>
            {(validLock ? listUnitPrice : unitOriginal) > unitPrice && (
              <p className="text-xs font-medium text-[#045743] tabular-nums">
                Ahorras {formatCOP((validLock ? listUnitPrice : unitOriginal) - unitPrice)} · Envío gratis desde $99.000
              </p>
            )}
          </div>

          {/* Píldora compacta de confianza */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-[#1A1816] bg-[#F7F7F7] border border-[#E5E5E5] rounded-xl px-3 py-2">
            <ShieldCheck className="w-3.5 h-3.5 text-[#045743] shrink-0" aria-hidden="true" />
            <span>
              <strong>{officialStore.name}</strong> · Tienda Oficial ·{' '}
              <span className="inline-flex items-center gap-1">
                <Truck className="w-3 h-3 inline" aria-hidden="true" />
                Envío {officialStore.dispatchSla}
              </span>{' '}
              · Garantía WECOM
            </span>
          </div>

          {validLock && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1E3528] border border-[#1C1917]/15 text-[11px] text-[#A7F3D0]">
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>
                Precio protegido · expira en{' '}
                {formatRemainingCountdown(validLock.expiresAt, nowMs)}
=======
      {/* ZONA 2: Galería 5 vistas (EditorialProductShowroom) + Ficha Técnica + Tarjeta Guiada 3 Pasos */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start max-w-[1440px] w-full mx-auto">
        {/* Columna Izquierda/Centro (7 cols): Showroom Editorial de 5 vistas + Modos + Info Técnica */}
        <div className="lg:col-span-7 space-y-6">
          {/* Cabecera contextual de vistas */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                title={
                  hasVerifiedRealRear(activeProduct)
                    ? 'Fotografía trasera real verificada'
                    : PRODUCT_TRUTH_REAR_HINT
                }
                className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold border border-[#1C1917]/15 bg-[#FFFFFF] text-[#045743]"
              >
                {hasVerifiedRealRear(activeProduct)
                  ? 'Foto Real Verificada'
                  : 'Previo de imagen · 1 Foto'}
              </span>
              <span className="text-[11px] font-medium text-[#57534E]">
                Puntos de vista ({derivedViews.length})
>>>>>>> origin/main
              </span>
            </div>

<<<<<<< HEAD
          <p className="text-sm leading-relaxed text-[#44403C] max-w-[44ch] line-clamp-3">
            {activeProduct.description}
          </p>

          {/* Divulgación Progresiva: 3 pestañas editoriales 1px (1 activa a la vez) */}
          <div className="pt-2 border-t border-[#1C1917]/12 space-y-3">
            <div
              role="tablist"
              aria-label="Detalles del producto"
              className="grid grid-cols-3 border border-[#E5E5E5] rounded-xl overflow-hidden bg-[#F7F7F7] divide-x divide-[#E5E5E5]"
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
                    ? 'bg-[#FFFFFF] text-[#1A1816]'
                    : 'text-[#57534E] hover:bg-[#F2F2F2] hover:text-[#1A1816]'
                }`}
              >
                Especificaciones
              </button>

              {/* Móvil: sin truncate — se envuelve (whitespace-normal) en vez de cortarse a "Reseñas y Preg…" */}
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
                    ? 'bg-[#FFFFFF] text-[#1A1816]'
                    : 'text-[#57534E] hover:bg-[#F2F2F2] hover:text-[#1A1816]'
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
                    ? 'bg-[#FFFFFF] text-[#1A1816]'
                    : 'text-[#57534E] hover:bg-[#F2F2F2] hover:text-[#1A1816]'
                }`}
              >
                Armar Set (-12%)
              </button>
            </div>

            {activeInfoTab === 'specs' && (
              <div role="tabpanel" className="pt-1">
                <ul className="space-y-1.5 text-xs text-[#57534E]">
                  {activeProduct.specs.map((spec) => (
                    <li key={spec} className="flex items-start gap-2">
                      <span aria-hidden="true">—</span>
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
                className="p-3.5 rounded-xl bg-[#F7F7F7] border border-[#E5E5E5] space-y-2.5"
              >
                <p className="text-xs font-semibold text-[#1A1816]">
                  Combina 2 o 3 piezas de distintas colecciones y ahorra 12% extra
                </p>
                <p className="text-[11px] text-[#57534E] leading-relaxed">
                  Preseleccionamos <strong>{activeProduct.shortLabel}</strong> para que armes tu set curado con envío protegido.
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

        {/* ZONA 2: Visor + Barra de Inspección Contextual (Progressive Disclosure) */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center order-1 lg:order-2 gap-4">
          {stageMode === '3d' ? (
            <Suspense
              fallback={
                <div
                  className={`relative w-64 h-64 sm:w-80 sm:h-80 lg:w-[376px] lg:h-[376px] rounded-3xl overflow-hidden bg-[#F8F8F8] border border-[#E5E5E5] shadow-xl ${sizeScaleClass}`}
                >
                  <ResilientImage
                    src={activeProduct.image}
                    alt={activeProduct.imageAlt}
                    fallbackTitle={activeProduct.name}
                    className="w-full h-full object-cover opacity-80"
                  />
                  <div className="absolute inset-x-0 bottom-3 flex justify-center">
                    <span className="font-mono text-[10px] uppercase tracking-wider px-3 py-1 rounded-full bg-black/55 text-white border border-[#1C1917]/15">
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
          ) : relief25D ? (
            <div className="w-full max-w-[360px] flex justify-center">
              <InteractiveDepth25DView
                imageSrc={activeProduct.image}
                alt={activeProduct.imageAlt}
                depthMap={activeProduct.depthMap}
                surface="light"
              />
            </div>
          ) : (
            <m.div
              layoutId={`product-card-${activeProduct.id}`}
              transition={{ type: 'spring', stiffness: 320, damping: 30, mass: 0.8 }}
              className={`relative w-64 h-64 sm:w-80 sm:h-80 lg:w-[360px] lg:h-[360px] rounded-3xl overflow-hidden bg-[#F8F8F8] border border-[#E5E5E5] shadow-xl transition-transform duration-300 ${sizeScaleClass}`}
            >
              <OpticalLoupe
                src={displayedImage}
                active={stageMode === 'photos' && loupeActive}
                nightMode={lightingMode === 'night'}
              >
                <ResilientImage
                  src={displayedImage}
                  alt={derivedViews[angleIndex]?.label ?? activeProduct.imageAlt}
                  fallbackTitle={activeProduct.name}
                  className={`w-full h-full object-cover transition-all duration-300 ${
                    lightingMode === 'night' ? 'brightness-[0.82] contrast-[1.08]' : ''
                  }`}
                />
              </OpticalLoupe>
            </m.div>
          )}

          {/* Segmented Control (Fotos | Vista 3D / 360°) + Utilidades Ghost Suaves */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <div
              role="group"
              aria-label="Modo de visualización"
              className="inline-flex items-center rounded-md bg-[#F6F6F6] border border-[#E5E5E5] p-1 gap-1"
=======
            <div
              role="group"
              aria-label="Modo de visualización"
              className="inline-flex items-center rounded-full bg-[#EFE9DC] border border-[#1C1917]/12 p-0.5 gap-1"
>>>>>>> origin/main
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
                className={`rounded-full hover:no-underline ${
                  stageMode === 'photos'
<<<<<<< HEAD
                    ? 'bg-[#FFFFFF] text-[#1A1816] shadow-xs hover:bg-[#FFFFFF] hover:text-[#1A1816]'
=======
                    ? 'bg-[#FFFFFF] text-[#1A1816] shadow-xs'
>>>>>>> origin/main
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
                  setRelief25D(false);
                  setStageMode('3d');
                }}
                className={`rounded-full hover:no-underline ${
                  stageMode === '3d'
<<<<<<< HEAD
                    ? 'bg-[#FFFFFF] text-[#1A1816] shadow-xs hover:bg-[#FFFFFF] hover:text-[#1A1816]'
=======
                    ? 'bg-[#FFFFFF] text-[#1A1816] shadow-xs'
>>>>>>> origin/main
                    : 'text-[#57534E] hover:text-[#1A1816]'
                }`}
              >
                <Box className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Previo de imagen</span>
              </ActionButton>
            </div>
          </div>

          {/* Escenario principal */}
          {stageMode === '3d' ? (
            <div className="flex flex-col items-center gap-3 p-6 rounded-2xl bg-[#EFE9DC]/60 border border-[#1C1917]/12">
              <Suspense
                fallback={
                  <div
                    className={`relative w-64 h-64 sm:w-80 sm:h-80 lg:w-[376px] lg:h-[376px] rounded-3xl overflow-hidden bg-[#FFFFFF] border border-[#1C1917]/15 ${sizeScaleClass}`}
                  >
                    <ResilientImage
                      src={activeProduct.image}
                      alt={activeProduct.imageAlt}
                      fallbackTitle={activeProduct.name}
                      className="w-full h-full object-cover opacity-80"
                    />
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
            <div className="flex justify-center p-4 rounded-2xl bg-[#EFE9DC]/60 border border-[#1C1917]/12">
              <InteractiveDepth25DView
                imageSrc={activeProduct.image}
                alt={activeProduct.imageAlt}
                depthMap={activeProduct.depthMap}
                surface="light"
              />
            </div>
          ) : (
            <EditorialProductShowroom
              views={derivedViews}
              activeViewId={activeViewId}
              onSelectView={(viewId) => setActiveViewId(viewId)}
              productName={cleanTitle}
              activeImageUrl={displayedImage}
              swatches={activeProduct.variants.map((v) => ({
                id: v.id,
                label: v.label,
                colorHex: v.colorHex,
              }))}
              activeSwatchId={activeVariant?.id}
              onSelectSwatch={(variantId) => {
                setSelectedVariantId(variantId);
                setQuantity(1);
              }}
            />
          )}

          {/* Utilidades de inspección contextual */}
          <div className="flex flex-wrap items-center gap-2">
            {stageMode === 'photos' && (
<<<<<<< HEAD
              <>
                <ActionButton
                  variant="ghost"
                  surface="light"
                  size="sm"
                  aria-pressed={loupeActive}
                  onClick={() => {
                    haptics.tick();
                    setRelief25D(false);
                    setLoupeActive((prev) => !prev);
                  }}
                  className={
                    loupeActive
                      ? 'bg-[#1A1816] text-[#FFFFFF] hover:bg-[#1A1816] hover:text-[#FFFFFF] hover:no-underline'
                      : ''
                  }
                >
                  <Search className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Lupa 2.2×</span>
                </ActionButton>

                <ActionButton
                  variant="ghost"
                  surface="light"
                  size="sm"
                  aria-pressed={relief25D}
                  onClick={() => {
                    haptics.tap();
                    setLoupeActive(false);
                    setRelief25D((prev) => !prev);
                  }}
                  className={
                    relief25D
                      ? 'bg-[#1A1816] text-[#FFFFFF] hover:bg-[#1A1816] hover:text-[#FFFFFF] hover:no-underline'
                      : ''
                  }
                >
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Relieve 2.5D</span>
                </ActionButton>
              </>
=======
              <ActionButton
                variant="secondary"
                surface="light"
                size="sm"
                aria-pressed={relief25D}
                onClick={() => {
                  haptics.tap();
                  setRelief25D((prev) => !prev);
                }}
                className={relief25D ? 'bg-[#1A1816] text-[#F5F1E8]' : ''}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Relieve 2.5D</span>
              </ActionButton>
>>>>>>> origin/main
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
              >
                {lightingMode === 'day' ? (
                  <Sun className="w-3.5 h-3.5 text-[#C49A45]" aria-hidden="true" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-[#1A1816]" aria-hidden="true" />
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
              >
                <ScanFace className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Probar en vivo</span>
              </ActionButton>
            )}
          </div>

          {/* Video IA Promocional si el SKU tiene video publicado */}
          {promoVideoUrl && (
<<<<<<< HEAD
            <div className="w-full max-w-[360px] rounded-2xl overflow-hidden bg-[#FFFFFF] border border-[#E5E5E5] shadow-xl">
              <div className="flex items-center justify-between gap-2 px-3 py-2 bg-black/30">
                <span className="text-[10px] font-mono font-bold text-[#8A6518] inline-flex items-center gap-1.5">
                  <Megaphone className="w-3 h-3" aria-hidden="true" />
=======
            <div className="w-full max-w-md rounded-2xl overflow-hidden bg-[#FFFFFF] border border-[#1C1917]/14 shadow-sm">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-[#EFE9DC] border-b border-[#1C1917]/10">
                <span className="text-[10px] font-mono font-bold text-[#1A1816] inline-flex items-center gap-1.5">
                  <Megaphone className="w-3 h-3 text-[#C84B28]" aria-hidden="true" />
>>>>>>> origin/main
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
<<<<<<< HEAD
                  className="min-h-[32px] min-w-[32px] px-2 rounded-lg bg-[#FFFFFF] border border-[#E5E5E5] text-[#1A1816] hover:bg-[#F6F6F6] inline-flex items-center justify-center gap-1 text-[10px] font-semibold cursor-pointer"
=======
                  className="min-h-[32px] min-w-[32px] px-2.5 rounded-lg bg-[#FFFFFF] border border-[#1C1917]/15 text-[#1A1816] hover:bg-[#F5F1E8] inline-flex items-center justify-center gap-1 text-[10px] font-semibold cursor-pointer"
>>>>>>> origin/main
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
                  className="w-full aspect-video object-cover bg-black"
                />
              ) : (
                <div
                  data-testid="sku-promo-animatic"
                  className="relative w-full aspect-video overflow-hidden bg-black"
                >
                  <img
                    src={promoVideoUrl}
                    alt={`Video promocional simulado de ${activeProduct.shortLabel}`}
                    className="w-full h-full object-cover animate-pulse"
                  />
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/70 text-[9px] font-mono text-[#F5F1E8] border border-white/20">
                    Toma local offline
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Divulgación Progresiva: 3 pestañas editoriales 1px */}
          <div className="pt-2 border-t border-[#1C1917]/12 space-y-3">
            <div
              role="tablist"
              aria-label="Detalles del producto"
              className="grid grid-cols-3 border border-[#1C1917]/14 rounded-xl overflow-hidden bg-[#EFE9DC] divide-x divide-[#1C1917]/12"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeInfoTab === 'specs'}
                onClick={() => {
                  haptics.tick();
                  setActiveInfoTab('specs');
                }}
                className={`min-h-[40px] px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  activeInfoTab === 'specs'
                    ? 'bg-[#FFFFFF] text-[#1A1816]'
                    : 'text-[#57534E] hover:text-[#1A1816]'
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
                className={`min-h-[40px] px-2 py-1.5 text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer whitespace-normal text-center leading-tight ${
                  activeInfoTab === 'reviews'
                    ? 'bg-[#FFFFFF] text-[#1A1816]'
                    : 'text-[#57534E] hover:text-[#1A1816]'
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
                className={`min-h-[40px] px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  activeInfoTab === 'bundle'
                    ? 'bg-[#FFFFFF] text-[#1A1816]'
                    : 'text-[#57534E] hover:text-[#1A1816]'
                }`}
              >
                Armar Set (-12%)
              </button>
            </div>

            {activeInfoTab === 'specs' && (
              <div
                role="tabpanel"
                className="p-4 rounded-xl bg-[#FFFFFF] border border-[#1C1917]/12"
              >
                <ul className="space-y-1.5 text-xs text-[#57534E]">
                  {activeProduct.specs.map((spec) => (
                    <li key={spec} className="flex items-start gap-2">
                      <span aria-hidden="true">—</span>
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
                className="p-4 rounded-xl bg-[#FFFFFF] border border-[#1C1917]/12 space-y-2.5"
              >
                <p className="text-xs font-semibold text-[#1A1816]">
                  Combina 2 o 3 piezas de distintas colecciones y ahorra 12% extra
                </p>
                <p className="text-[11px] text-[#57534E] leading-relaxed">
                  Preseleccionamos <strong>{activeProduct.shortLabel}</strong> para que armes tu set curado con envío protegido.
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

<<<<<<< HEAD
        {/* ZONA 3: Bloque de Decisión / Compra (Desktop + Ángulos + Cantidad) */}
        <div className="lg:col-span-3 flex flex-col items-start lg:items-end gap-5 order-3">
          {/* Puntos de vista (5 ángulos completos desde 1 foto + badge discreto) */}
          {stageMode === 'photos' && (
            <div className="space-y-2 w-full lg:w-auto">
              <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2">
                <span
                  title={
                    hasVerifiedRealRear(activeProduct)
                      ? 'Fotografía trasera real verificada'
                      : PRODUCT_TRUTH_REAR_HINT
                  }
                  className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border border-[#E5E5E5] bg-[#F7F7F7] text-[#8A6518]"
                >
                  {hasVerifiedRealRear(activeProduct)
                    ? 'Foto Real Verificada'
                    : 'Previo de imagen · 1 Foto'}
=======
        {/* Columna Derecha (5 cols): Título, Precio, Tienda Verificada y Tarjeta de Compra Guiada en 3 Pasos */}
        <div className="lg:col-span-5 space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-xs font-semibold text-[#57534E]">
                {activeProduct.code}
              </span>
              <span className="font-mono text-[11px] font-bold text-[#C84B28] inline-flex items-center gap-1">
                <Flame className="w-3 h-3" aria-hidden="true" />
                {remaining > 0
                  ? `¡Solo quedan ${remaining} unidades!`
                  : 'Variante agotada'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-[1.15] text-[#1A1816]">
              {cleanTitle}
            </h1>

            <div className="flex flex-wrap items-baseline gap-2.5 tabular-nums">
              <span className="text-3xl font-bold text-[#1A1816]">
                {formatCOP(unitPrice)}
              </span>
              <span className="text-sm text-[#57534E] line-through">
                {formatCOP(validLock ? listUnitPrice : unitOriginal)}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#C84B28] text-white text-xs font-bold">
                {validLock
                  ? `Precio protegido -${validLock.discountPct}%`
                  : `-${activeProduct.discountPercent}% HOY`}
              </span>
            </div>

            <p className="text-xs sm:text-sm leading-relaxed text-[#57534E]">
              {activeProduct.description}
            </p>

            {/* Sello Tienda Oficial */}
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#1A1816] bg-[#FFFFFF] border border-[#1C1917]/12 rounded-xl px-3.5 py-2.5">
              <ShieldCheck className="w-4 h-4 text-[#045743] shrink-0" aria-hidden="true" />
              <span>
                <strong>{officialStore.name}</strong> · Tienda Oficial ·{' '}
                <span className="inline-flex items-center gap-1">
                  <Truck className="w-3 h-3 inline" aria-hidden="true" />
                  Envío {officialStore.dispatchSla}
                </span>{' '}
                · Garantía WECOM
              </span>
            </div>

            {validLock && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#E8F3ED] border border-[#045743]/25 text-[11px] font-semibold text-[#045743]">
                <Lock className="w-3 h-3" aria-hidden="true" />
                <span>
                  Precio protegido · expira en{' '}
                  {formatRemainingCountdown(validLock.expiresAt, nowMs)}
>>>>>>> origin/main
                </span>
              </div>
            )}
          </div>

          {/* Módulo de Compra Guiada en 3 Pasos */}
          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#1C1917]/14 space-y-5 shadow-xs">
            {/* Paso 1 · Color */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#1A1816]">
                  1 · Color
                </p>
                <span className="text-xs text-[#57534E]">
                  {activeVariant?.label}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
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
<<<<<<< HEAD
                      aria-pressed={isActive}
                      aria-label={frame.label}
                      title={frame.label}
                      className={`w-12 rounded-xl overflow-hidden border-2 transition-all cursor-pointer bg-[#F7F7F7] ${
                        isActive
                          ? 'border-[#1A1816] scale-105 shadow-lg'
                          : 'border-[#1C1917]/15 opacity-75 hover:opacity-100'
=======
                      aria-pressed={active}
                      className={`min-h-[38px] px-3 py-1.5 rounded-full border text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816]'
                          : 'bg-[#F5F1E8] text-[#1A1816] border-[#1C1917]/14 hover:border-[#1A1816]'
>>>>>>> origin/main
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: variant.colorHex }}
                        aria-hidden="true"
                      />
                      <span>{variant.label}</span>
                      <span className="font-mono text-[10px] opacity-75 tabular-nums">
                        ({vStock})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

<<<<<<< HEAD
          {/* Selector numérico de cantidad (targets >= 44x44px) */}
          <div className="flex items-center gap-3 w-full lg:w-auto lg:justify-end">
            <span className="text-xs text-[#57534E]">Cantidad:</span>
            <div className="inline-flex items-center rounded-full bg-[#F6F6F6] border border-[#E5E5E5] p-0.5 gap-1">
              <ActionButton
                variant="ghost"
                surface="light"
                size="icon"
                disabled={clampedQty <= 1 || remaining <= 0}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Restar cantidad"
                className="rounded-full hover:no-underline"
=======
            {/* Paso 2 · Kit / Paquete */}
            <div className="space-y-2.5 pt-3 border-t border-[#1C1917]/10">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#1A1816]">
                  2 · Kit / Paquete
                </p>

                <div className="inline-flex items-center rounded-full bg-[#F5F1E8] border border-[#1C1917]/14 p-0.5 gap-1">
                  <button
                    type="button"
                    disabled={clampedQty <= 1 || remaining <= 0}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Restar cantidad"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#1A1816] hover:bg-[#EFE9DC] disabled:opacity-35 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <span className="w-6 text-center text-xs font-bold tabular-nums">
                    {remaining > 0 ? clampedQty : 0}
                  </span>
                  <button
                    type="button"
                    disabled={clampedQty >= remaining || remaining <= 0}
                    onClick={() => setQuantity((q) => Math.min(remaining, q + 1))}
                    aria-label="Aumentar cantidad"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#1A1816] hover:bg-[#EFE9DC] disabled:opacity-35 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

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
                      onClick={() => {
                        haptics.tick();
                        setQuantity(kit.qty);
                      }}
                      className={`min-w-0 text-left px-2.5 py-2 rounded-xl border transition-colors ${
                        active
                          ? 'border-[#C49A45] bg-[#EFE9DC] text-[#1A1816]'
                          : 'border-[#1C1917]/12 bg-[#F5F1E8]/60 text-[#57534E] hover:border-[#1C1917]/30'
                      } ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      {kit.badge && (
                        <span
                          className={`inline-block text-[9px] font-bold px-1.5 py-0.5 rounded mb-1 ${kit.badgeBg}`}
                        >
                          {kit.badge}
                        </span>
                      )}
                      <p className="text-[11px] font-semibold leading-tight">
                        {kit.title}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Paso 3 · Entrega */}
            <div className="space-y-2.5 pt-3 border-t border-[#1C1917]/10">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#1A1816]">
                3 · Entrega
              </p>
              <div
                role="radiogroup"
                aria-label="Modalidad de entrega estimada"
                className="grid grid-cols-2 gap-2"
>>>>>>> origin/main
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={deliveryPreference === 'urban_aburra'}
                  onClick={() => {
                    haptics.tick();
                    setDeliveryPreference('urban_aburra');
                  }}
                  className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer space-y-0.5 ${
                    deliveryPreference === 'urban_aburra'
                      ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816]'
                      : 'bg-[#F5F1E8] text-[#1A1816] border-[#1C1917]/14 hover:border-[#1A1816]'
                  }`}
                >
                  <span className="font-semibold inline-flex items-center gap-1">
                    <Truck className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Domicilio 24–48h</span>
                  </span>
                  <p className="text-[10px] opacity-75">Gratis desde $80.000</p>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={deliveryPreference === 'store_pickup'}
                  onClick={() => {
                    haptics.tick();
                    setDeliveryPreference('store_pickup');
                  }}
                  className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer space-y-0.5 ${
                    deliveryPreference === 'store_pickup'
                      ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816]'
                      : 'bg-[#F5F1E8] text-[#1A1816] border-[#1C1917]/14 hover:border-[#1A1816]'
                  }`}
                >
                  <span className="font-semibold inline-flex items-center gap-1">
                    <Store className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Recogida en local</span>
                  </span>
                  <p className="text-[10px] opacity-75">$0 COP · Hoy mismo</p>
                </button>
              </div>
            </div>

            {/* Total y Botón Principal */}
            <div className="pt-3 border-t border-[#1C1917]/12 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <p className="text-[11px] text-[#57534E]">Total seleccionado</p>
                  <p className="text-2xl font-bold tabular-nums text-[#1A1816]">
                    {formatCOP(dynamicTotal)}{' '}
                    <span className="text-xs font-mono font-medium text-[#57534E]">
                      COP
                    </span>
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#045743]">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Compra Protegida Escrow</span>
                </span>
              </div>

              <div className="hidden md:flex items-center gap-2.5">
                <ActionButton
                  variant="primary"
                  surface="light"
                  size="md"
                  disabled={remaining <= 0}
                  onClick={handleDropInBasket}
                  className="flex-1 min-h-[48px] bg-[#C84B28] border-[#C84B28] hover:bg-[#B13D1D] text-white"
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
                  onClick={() => {
                    haptics.tap();
                    setIsNegotiationOpen(true);
                  }}
                  className="min-h-[48px]"
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{validLock ? 'Oferta activa' : 'Hacer oferta'}</span>
                </ActionButton>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onMessageStore && (
                  <ActionButton
                    variant="ghost"
                    surface="light"
                    size="sm"
                    onClick={() => {
                      haptics.tap();
                      onMessageStore(officialStore.id, activeProduct);
                    }}
                    className="flex-1 border border-[#1C1917]/12 bg-[#F5F1E8]"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                    <span>Escribir a la tienda</span>
                  </ActionButton>
                )}

                {onOpenBundleBuilder && (
                  <ActionButton
                    variant="ghost"
                    surface="light"
                    size="sm"
                    onClick={() => {
                      haptics.tick();
                      onOpenBundleBuilder(activeProduct.id);
                    }}
                    className="flex-1 border border-[#1C1917]/12 bg-[#F5F1E8]"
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
            </div>
          </div>
        </div>
      </div>

      {/* ZONA 3: Grilla Editorial de Productos Similares y de esta Colección (sin paginador inferior limitado) */}
      {similarAndCollectionProducts.length > 0 && (
        <div className="relative z-10 max-w-[1440px] w-full mx-auto pt-8 border-t border-[#1C1917]/12 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#045743]">
                Completa el set · Curaduría WECOM
              </p>
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#1A1816]">
                Productos similares y de esta colección
              </h2>
            </div>
            <span className="font-mono text-xs text-[#57534E] tabular-nums">
              {similarAndCollectionProducts.length} piezas disponibles
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {similarAndCollectionProducts.map((prod) => {
              const prodCat = CATEGORIES.find((c) => c.id === prod.categoryId);
              const { cleanTitle: cardTitle } = formatEditorialTitle(prod.name);
              const firstVariant = prod.variants[0];
              const cardStock = firstVariant
                ? getRemainingStock(prod.id, firstVariant.id)
                : 0;
              return (
<<<<<<< HEAD
                <button
                  key={kit.qty}
                  type="button"
                  disabled={disabled}
                  onClick={() => setQuantity(kit.qty)}
                  className={`relative min-w-0 text-left px-2.5 py-2 rounded-lg border transition-colors ${
                    active
                      ? 'border-[#C49A45] bg-[#FFFBEB] text-[#1A1816]'
                      : 'border-[#E5E5E5] bg-[#FFFFFF] text-[#57534E] hover:border-[#1C1917]/30'
                  } ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
=======
                <article
                  key={prod.id}
                  className="bg-[#FFFFFF] border border-[#1C1917]/12 rounded-2xl overflow-hidden flex flex-col justify-between group hover:-translate-y-0.5 transition-transform duration-150"
>>>>>>> origin/main
                >
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setSelectedProductId(prod.id);
                      if (typeof window !== 'undefined') {
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                    className="text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1A1816]"
                  >
                    <div className="relative aspect-square bg-[#EFE9DC] overflow-hidden">
                      <ResilientImage
                        src={prod.image}
                        alt={prod.imageAlt}
                        fallbackTitle={cardTitle}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#C84B28] text-white text-[10px] font-bold tabular-nums">
                        -{prod.discountPercent}%
                      </span>
                    </div>

                    <div className="p-3.5 space-y-1.5">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#57534E] truncate">
                        {prodCat?.name ?? 'Colección WECOM'}
                      </p>
                      <h3 className="text-xs sm:text-sm font-semibold text-[#1A1816] leading-snug line-clamp-2 min-h-[2.4em]">
                        {cardTitle}
                      </h3>
                      <div className="flex items-baseline gap-2 tabular-nums">
                        <span className="text-sm font-bold text-[#1A1816]">
                          {formatCOP(prod.price)}
                        </span>
                        <span className="text-[11px] text-[#57534E] line-through">
                          {formatCOP(prod.originalPrice)}
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="px-3.5 pb-3.5">
                    <button
                      type="button"
                      disabled={!firstVariant || cardStock <= 0}
                      onClick={() => {
                        if (!firstVariant || cardStock <= 0) return;
                        haptics.success();
                        onAddToCart(prod.id, firstVariant.id, 1);
                        pushEditorialToast({
                          title: '¡Agregado a Tu Selección!',
                          description: `1× ${prod.shortLabel} (${firstVariant.label})`,
                          tone: 'success',
                          actionLabel: 'Ver bolsa',
                          onAction: onOpenCart,
                        });
                      }}
                      className="w-full min-h-[36px] px-3 rounded-full border border-[#1C1917]/15 bg-[#F5F1E8] hover:bg-[#1A1816] hover:text-[#F5F1E8] text-[#1A1816] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Añadir</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
<<<<<<< HEAD

          {/* Precio Total + Exactamente 2 botones juntos en Desktop (Primary + Secondary suave) */}
          <div className="hidden md:block w-full lg:w-80 space-y-3 lg:text-right">
            <div>
              <p className="text-[11px] text-[#57534E]">Total seleccionado</p>
              <p className="text-2xl font-bold tabular-nums text-[#1A1816]">
                {formatCOP(dynamicTotal)}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <ActionButton
                variant="primary"
                surface="light"
                size="md"
                disabled={remaining <= 0}
                onClick={handleDropInBasket}
                className="flex-1"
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
                onClick={() => {
                  haptics.tap();
                  setIsNegotiationOpen(true);
                }}
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{validLock ? 'Oferta activa' : 'Hacer oferta'}</span>
              </ActionButton>
            </div>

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

          {/* En móvil: acceso discreto a Combinar en Set y Crear Publicidad arriba de la barra sticky */}
          {(onOpenBundleBuilder || onOpenPromoStudio) && (
            <div className="w-full md:hidden space-y-1.5">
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
=======
>>>>>>> origin/main
        </div>
      )}

<<<<<<< HEAD
      {/* Controles Inferiores: Selector Paginado de Productos + Variantes */}
      <div className="relative z-10 flex flex-col items-center gap-3 pt-2">
        <div className="flex flex-wrap items-center justify-center gap-2 p-1.5 rounded-full bg-[#F6F6F6] border border-[#E5E5E5]">
          {selectorTotalPages > 1 && (
            <ActionButton
              variant="ghost"
              surface="light"
              size="icon"
              disabled={safeSelectorPage <= 0}
              onClick={() => setSelectorPage((p) => Math.max(0, p - 1))}
              aria-label="Productos anteriores de la categoría"
              className="rounded-full hover:no-underline"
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
                className={!active ? 'bg-transparent hover:bg-[#FFFFFF]' : ''}
              >
                {prod.shortLabel}
              </ActionButton>
            );
          })}

          {selectorTotalPages > 1 && (
            <ActionButton
              variant="ghost"
              surface="light"
              size="icon"
              disabled={safeSelectorPage >= selectorTotalPages - 1}
              onClick={() =>
                setSelectorPage((p) => Math.min(selectorTotalPages - 1, p + 1))
              }
              aria-label="Siguientes productos de la categoría"
              className="rounded-full hover:no-underline"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </ActionButton>
          )}
        </div>

        {/* Selector de variantes */}
        <div className="flex flex-wrap items-center justify-center gap-2 p-1.5 rounded-full bg-[#F6F6F6] border border-[#E5E5E5]">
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
                className={!active ? 'bg-transparent hover:bg-[#FFFFFF]' : ''}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/40"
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

      {/* ZONA 3 MÓVIL: Barra Sticky en Zona del Pulgar con aire/padding cómodo */}
      <div className="md:hidden sticky bottom-0 z-30 -mx-5 mt-5 px-5 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] bg-[#FFFFFF]/95 backdrop-blur-sm border-t border-[#E5E5E5] text-[#1A1816] shadow-[0_-8px_24px_rgba(28,25,23,0.08)]">
=======
      {/* ZONA 3 MÓVIL: Barra Sticky en Zona del Pulgar */}
      <div className="md:hidden sticky bottom-0 z-30 -mx-4 mt-2 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] bg-[#F5F1E8]/95 backdrop-blur-sm border-t border-[#1A1816]/12 text-[#1A1816] shadow-[0_-8px_24px_rgba(28,25,23,0.12)]">
>>>>>>> origin/main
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
            className="flex-1 bg-[#C84B28] border-[#C84B28] hover:bg-[#B13D1D] text-white"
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
