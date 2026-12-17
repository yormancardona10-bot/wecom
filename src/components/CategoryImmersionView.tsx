import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Box,
  Camera,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  Flame,
  Heart,
  Layers,
  Lock,
  Megaphone,
  MessageSquare,
  Minus,
  Moon,
  Package,
  Plus,
  RotateCcw,
  ScanEye,
  ScanFace,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Sun,
  Truck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { m } from 'motion/react';
import { CATEGORIES, formatCOP, PRODUCTS } from '../data/catalog';
import { getOfficialStoreForProduct } from '../data/officialStores';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { useRecentlyViewed } from '../hooks/useRecentlyViewed';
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
import {
  getEffectiveProductPrice,
  type MarketplaceBreadcrumbStep,
} from '../utils/catalogFiltering';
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
import { CatalogBreadcrumbs } from './CatalogBreadcrumbs';
import { WholesalePricingToggle } from './CatalogFiltersPanel';
import { EditorialProductShowroom } from './EditorialProductShowroom';
import { InteractiveDepth25DView } from './InteractiveDepth25DView';
import { ProductReviewsSection } from './ProductReviewsSection';
import { RecentlyViewedSection } from './RecentlyViewedSection';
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
  breadcrumbs?: MarketplaceBreadcrumbStep[];
  pricingMode?: 'detal' | 'mayorista';
  onChangePricingMode?: (mode: 'detal' | 'mayorista') => void;
  onSelectBrand?: (brand: string) => void;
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
  recentlyViewedProducts?: Product[];
  onSelectExternalProduct?: (categoryId: CategoryId, productId: string) => void;
  onClearRecentlyViewed?: () => void;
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
  breadcrumbs,
  pricingMode: controlledPricingMode,
  onChangePricingMode,
  onSelectBrand,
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
  recentlyViewedProducts: externalRecentlyViewed,
  onSelectExternalProduct,
  onClearRecentlyViewed,
}: CategoryImmersionViewProps) {
  const {
    recentlyViewedProducts: localRecentlyViewed,
    recordViewedProduct,
    clearRecentlyViewed: clearLocalRecentlyViewed,
  } = useRecentlyViewed(catalogProducts);
  const resolvedRecentlyViewed = externalRecentlyViewed ?? localRecentlyViewed;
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
  const [internalPricingMode, setInternalPricingMode] = useState<
    'detal' | 'mayorista'
  >('detal');
  const activePricingMode = controlledPricingMode ?? internalPricingMode;
  const updatePricingMode = (next: 'detal' | 'mayorista') => {
    setInternalPricingMode(next);
    onChangePricingMode?.(next);
  };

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
  const [isReturnPolicyOpen, setIsReturnPolicyOpen] = useState(false);
  const [activeInfoTab, setActiveInfoTab] = useState<
    'history' | 'specs' | 'bundle'
  >('history');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [selectorPage, setSelectorPage] = useState(0);

  useDialogA11y(isReturnPolicyOpen, () => setIsReturnPolicyOpen(false));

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
    setIsReturnPolicyOpen(false);
    setActiveInfoTab('history');

    trackEvent({
      type: 'view_product',
      productId: activeProduct.id,
      category: activeProduct.categoryId,
      amountCop: activeProduct.price,
    });
    recordViewedProduct(activeProduct.id);

    const openedAt = performance.now();
    return () => {
      const dwellMs = Math.max(500, Math.round(performance.now() - openedAt));
      recordProductInteraction(activeProduct, dwellMs);
    };
  }, [activeProduct?.id, recordViewedProduct]);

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
    if (isTryOnOpen || isNegotiationOpen || isReturnPolicyOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isTryOnOpen, isNegotiationOpen, isReturnPolicyOpen, onBack]);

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
  const variantDelta = activeVariant?.priceDelta ?? 0;
  const priceSummary = getEffectiveProductPrice(
    activeProduct,
    activePricingMode,
    variantDelta
  );
  const listUnitPrice = priceSummary.unitPrice;
  const validLock = isPriceLockValid(activeLock, nowMs) ? activeLock : null;
  const unitPrice = validLock ? validLock.lockedUnitPriceCop : listUnitPrice;
  const unitOriginal = priceSummary.originalUnitPrice;

  // Kit Completo (3+ uds): -15% EXTRA en detal o tarifa mayorista si aplica
  const dynamicTotal =
    activePricingMode === 'detal' && clampedQty >= 3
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

  const resolvedBreadcrumbs: MarketplaceBreadcrumbStep[] =
    breadcrumbs && breadcrumbs.length > 0
      ? breadcrumbs
      : [
          { id: 'home', label: 'Inicio', onClick: onBack },
          { id: 'cat', label: category.name, onClick: onBack },
          { id: `prod-${activeProduct.id}`, label: cleanTitle },
        ];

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
      title: '¡Agregado al carrito!',
      description: `${clampedQty}× ${activeProduct.shortLabel} (${activeVariant.label})`,
      tone: 'success',
      actionLabel: 'Ver carrito',
      onAction: onOpenCart,
    });
  };

  return (
    <section
      data-testid="category-immersion-studio"
      className="relative min-h-[calc(100vh-104px)] bg-[#FFFFFF] text-[#1A1816] px-4 sm:px-8 lg:px-12 pt-5 pb-24 md:py-7 flex flex-col justify-between overflow-x-clip transition-colors duration-300"
    >
      {/* Línea superior de acento de 3px con el color de la categoría */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 h-[3px] z-20"
        style={{ backgroundColor: categoryAccentHex }}
      />

      {/* BARRA SUPERIOR: Volver + Breadcrumbs (max 3) + Acciones */}
      <div className="relative z-10 max-w-[1400px] mx-auto w-full flex flex-wrap items-center justify-between gap-2 sm:gap-3 pb-4 border-b border-[#E6E6E2]">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <ActionButton
            variant="ghost"
            surface="light"
            size="sm"
            onClick={onBack}
            aria-label="Volver a WECOM"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Volver</span>
          </ActionButton>
          <div className="min-w-0 flex-1">
            <CatalogBreadcrumbs steps={resolvedBreadcrumbs} />
          </div>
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
            className="bg-[#FFFFFF] border-[#E6E6E2]"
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
                  ? 'bg-[#1A1816] text-white border-[#1A1816]'
                  : 'bg-[#FFFFFF] border-[#E6E6E2]'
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
            className="bg-[#FFFFFF] border-[#E6E6E2]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>
      </div>

      {/* CUERPO PRINCIPAL DE 3 COLUMNAS (Galería Central + Zona 1/2/3 Compra & Ficha) */}
      <div className="relative z-10 max-w-[1400px] mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start py-6">
        {/* COLUMNA IZQUIERDA (lg:col-span-5): Pedestal #F8F9FA + Showroom + Miniaturas */}
        <div className="lg:col-span-5 min-w-0 flex flex-col items-center justify-start gap-3.5">
          <div
            className="w-full rounded-3xl bg-[#F8F9FA] border border-[#E6E6E2] p-3 sm:p-4"
          >
            {stageMode === '3d' ? (
              <div className="flex justify-center">
                <Suspense
                  fallback={
                    <div
                      className={`relative w-64 h-64 sm:w-80 sm:h-80 lg:w-[376px] lg:h-[376px] max-w-full aspect-square rounded-2xl overflow-hidden bg-[#FFFFFF] border border-[#E6E6E2] ${sizeScaleClass}`}
                    >
                      <ResilientImage
                        src={activeProduct.image}
                        alt={activeProduct.imageAlt}
                        fallbackTitle={activeProduct.name}
                        className="w-full h-full object-cover opacity-85"
                      />
                      <div className="absolute inset-x-0 bottom-3 flex justify-center">
                        <span className="font-mono text-[10px] uppercase tracking-wider px-3 py-1 rounded-full bg-[#1A1816] text-white">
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
                className={`relative mx-auto w-64 h-64 sm:w-80 sm:h-80 lg:w-[380px] lg:h-[380px] max-w-full aspect-square rounded-2xl overflow-hidden bg-[#FFFFFF] border border-[#E6E6E2] select-none ${sizeScaleClass}`}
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
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border border-[#1A1816]/70 bg-[#FFFFFF] shadow flex items-center justify-center">
                    <span className="w-px h-3 bg-[#1A1816]/70 mx-0.5" />
                    <span className="w-px h-3 bg-[#1A1816]/70 mx-0.5" />
                  </div>
                </div>
                <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-[#FFFFFF]/95 border border-[#E6E6E2] text-[10px] font-mono uppercase text-[#1A1816]">
                  Macro 2.2×
                </span>
                <span className="absolute top-3 right-3 px-2 py-0.5 rounded bg-[#FFFFFF]/95 border border-[#E6E6E2] text-[10px] font-mono uppercase text-[#1A1816]">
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
                loupeActive={loupeActive}
                onToggleLoupe={() => {
                  haptics.tick();
                  setRelief25D(false);
                  setMacroCompareActive(false);
                  setLoupeActive((prev) => !prev);
                }}
                nightMode={lightingMode === 'night'}
                hideInternalToolbar
                swatches={showroomSwatches}
                activeSwatchId={activeVariant?.id}
                onSelectSwatch={(variantId) => {
                  setSelectedVariantId(variantId);
                  setQuantity(1);
                }}
              />
            )}
          </div>

          {/* Barra de herramientas de visualización */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div
              role="group"
              aria-label="Modo de visualización"
              className="inline-flex items-center rounded-xl bg-[#FFFFFF] border border-[#E6E6E2] p-1 gap-1"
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
                    ? 'bg-[#1A1816] text-white hover:bg-[#1A1816] hover:text-white'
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
                    ? 'bg-[#1A1816] text-white hover:bg-[#1A1816] hover:text-white'
                    : 'text-[#57534E] hover:text-[#1A1816]'
                }`}
              >
                <Box className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Previo 3D</span>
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
                      ? 'bg-[#1A1816] text-white border-[#1A1816] hover:bg-[#1A1816]'
                      : 'bg-[#FFFFFF] border-[#E6E6E2] hover:bg-[#F8F9FA]'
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
                        ? 'bg-[#1A1816] text-white border-[#1A1816] hover:bg-[#1A1816]'
                        : 'bg-[#FFFFFF] border-[#E6E6E2] hover:bg-[#F8F9FA]'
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
                      ? 'bg-[#1A1816] text-white border-[#1A1816] hover:bg-[#1A1816]'
                      : 'bg-[#FFFFFF] border-[#E6E6E2] hover:bg-[#F8F9FA]'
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
                className="bg-[#FFFFFF] border-[#E6E6E2] hover:bg-[#F8F9FA]"
              >
                {lightingMode === 'day' ? (
                  <Sun className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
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
                className="bg-[#FFFFFF] border-[#E6E6E2] hover:bg-[#F8F9FA]"
              >
                <ScanFace className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Probar en vivo</span>
              </ActionButton>
            )}
          </div>

          {/* Miniaturas de vistas */}
          {stageMode === 'photos' && (
            <div className="w-full rounded-2xl bg-[#FFFFFF] border border-[#E6E6E2] p-3 space-y-2">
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
                  className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border border-[#E6E6E2] bg-[#F8F9FA] text-[#57534E]"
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
                      className={`rounded-xl overflow-hidden border transition-all cursor-pointer bg-[#F8F9FA] ${
                        isActive
                          ? 'border-[#1A1816] ring-1 ring-[#1A1816]'
                          : 'border-[#E6E6E2] opacity-80 hover:opacity-100'
                      }`}
                    >
                      <div className="w-full h-11 overflow-hidden">
                        <ResilientImage
                          src={frame.image}
                          alt={frame.label}
                          fallbackTitle={frame.label}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="block text-[10px] font-medium text-[#1A1816] py-0.5 text-center truncate px-0.5">
                        {ANGLE_SHORT_LABELS[frame.id]}
                      </span>
                    </m.button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Video IA Promocional si existe */}
          {promoVideoUrl && (
            <div className="w-full rounded-2xl overflow-hidden bg-[#FFFFFF] border border-[#E6E6E2]">
              <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#F8F9FA] border-b border-[#E6E6E2]">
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
                  className="min-h-[32px] px-2 rounded-lg bg-[#FFFFFF] border border-[#E6E6E2] text-[#1A1816] hover:bg-[#F8F9FA] inline-flex items-center justify-center gap-1 text-[10px] font-semibold cursor-pointer"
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
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-[#1A1816]/85 text-[10px] font-mono text-white border border-white/15">
                    Toma local offline
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* COLUMNA DERECHA (lg:col-span-7): ZONA 1 + ZONA 2 + ZONA 3 */}
        <div className="lg:col-span-7 min-w-0 space-y-5">
          {/* ZONA 1: Bloque de decisión de compra (Above the fold) */}
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E6E6E2] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {activeProduct.brand && (
                  <button
                    type="button"
                    data-testid="pdp-brand-link"
                    onClick={() => onSelectBrand?.(activeProduct.brand!)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F8F9FA] border border-[#E6E6E2] hover:border-[#1A1816] text-xs font-semibold text-[#1A1816] transition-colors cursor-pointer"
                  >
                    <Store className="w-3 h-3 text-[#045743]" aria-hidden="true" />
                    <span>{activeProduct.brand}</span>
                  </button>
                )}
                <span className="font-mono text-xs font-semibold text-[#57534E] tabular-nums">
                  {activeProduct.code}
                </span>
                <span className="font-mono text-[11px] font-bold text-[#C84B28] inline-flex items-center gap-1 tabular-nums">
                  <Flame className="w-3 h-3" aria-hidden="true" />
                  {remaining > 0
                    ? `¡Solo quedan ${remaining} uds!`
                    : 'Variante agotada'}
                </span>
              </div>

              <a
                href="#reviews-zone"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1A1816] hover:underline tabular-nums"
              >
                <Star
                  className="w-3.5 h-3.5 fill-[#C49A45] text-[#C49A45]"
                  aria-hidden="true"
                />
                <span>
                  {activeProduct.rating > 0
                    ? `${activeProduct.rating.toFixed(1)} ★ (${activeProduct.reviewCount})`
                    : 'Nuevo · Garantía Escrow'}
                </span>
              </a>
            </div>

            <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight leading-[1.12] text-[#1A1816] break-words">
              {cleanTitle}
            </h1>

            {/* Selector Detal / Mayorista + Precio COP */}
            <div className="p-4 rounded-2xl bg-[#F8F9FA] border border-[#E6E6E2] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-baseline gap-3 tabular-nums">
                  <span
                    data-testid="pdp-unit-price"
                    className="text-2xl sm:text-3xl font-bold text-[#1A1816]"
                  >
                    {formatCOP(unitPrice)}
                  </span>
                  <span className="text-sm text-[#57534E] line-through">
                    {formatCOP(validLock ? listUnitPrice : unitOriginal)}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#C84B28] text-white text-xs font-bold">
                    {validLock
                      ? `Protegido -${validLock.discountPct}%`
                      : `-${priceSummary.savingsPct}% HOY`}
                  </span>
                </div>

                <WholesalePricingToggle
                  compact
                  pricingMode={activePricingMode}
                  onChangeMode={updatePricingMode}
                />
              </div>

              {activeProduct.wholesaleTiers && activeProduct.wholesaleTiers.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#E6E6E2] text-[11px] text-[#57534E]">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#045743]">
                    <Package className="w-3.5 h-3.5" aria-hidden="true" />
                    Escala mayorista:
                  </span>
                  {activeProduct.wholesaleTiers.map((tier) => (
                    <span
                      key={tier.minQty}
                      className="px-2 py-0.5 rounded-md bg-[#FFFFFF] border border-[#E6E6E2] tabular-nums"
                    >
                      {tier.minQty}+ uds:{' '}
                      <strong className="text-[#1A1816]">
                        {formatCOP(tier.unitPriceCop)}
                      </strong>
                    </span>
                  ))}
                </div>
              )}

              {validLock && (
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E8F3ED] border border-[#045743]/25 text-[11px] font-medium text-[#045743] tabular-nums">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  <span>
                    Precio protegido · expira en{' '}
                    {formatRemainingCountdown(validLock.expiresAt, nowMs)}
                  </span>
                </div>
              )}
            </div>

            {/* Selector visual de variantes con botones táctiles grandes (>= 44px) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#57534E] font-medium">
                  Presentación / Variante
                </span>
                <span className="font-semibold text-[#1A1816] truncate">
                  {activeVariant?.label}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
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
                      className={`min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1A1816] text-white border-[#1A1816]'
                          : 'bg-[#FFFFFF] text-[#1A1816] border-[#E6E6E2] hover:border-[#1A1816]/45'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-[#1A1816]/25 shrink-0"
                        style={{ backgroundColor: variant.colorHex }}
                        aria-hidden="true"
                      />
                      <span>{variant.label}</span>
                      <span className="text-[10px] opacity-70 tabular-nums">
                        ({vStock})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tarjetas de Kit + Stepper de cantidad + CTA Principal único */}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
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
                    className={`relative min-w-0 min-h-[56px] text-left px-2 sm:px-2.5 py-2 rounded-xl border transition-colors ${
                      active
                        ? 'border-[#1A1816] bg-[#F8F9FA] text-[#1A1816] font-semibold ring-1 ring-[#1A1816]'
                        : 'border-[#E6E6E2] bg-[#FFFFFF] text-[#57534E] hover:border-[#1A1816]/35 hover:text-[#1A1816]'
                    } ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    {kit.badge && (
                      <span
                        className={`inline-block max-w-full truncate text-[10px] font-bold px-1.5 py-0.5 rounded mb-1 ${kit.badgeBg}`}
                      >
                        {kit.badge}
                      </span>
                    )}
                    <p className="text-[11px] sm:text-xs font-semibold leading-tight text-[#1A1816] break-words">
                      {kit.title}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="hidden md:flex flex-col sm:flex-row sm:items-center gap-3 pt-2 border-t border-[#E6E6E2]">
              <div className="inline-flex items-center rounded-xl bg-[#F8F9FA] border border-[#E6E6E2] p-1 gap-1 shrink-0">
                <ActionButton
                  variant="ghost"
                  surface="light"
                  size="icon"
                  disabled={clampedQty <= 1 || remaining <= 0}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Restar cantidad"
                  className="rounded-lg hover:no-underline min-h-[38px] min-w-[38px]"
                >
                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                </ActionButton>
                <span className="w-8 text-center text-sm font-bold text-[#1A1816] tabular-nums">
                  {remaining > 0 ? clampedQty : 0}
                </span>
                <ActionButton
                  variant="ghost"
                  surface="light"
                  size="icon"
                  disabled={clampedQty >= remaining || remaining <= 0}
                  onClick={() => setQuantity((q) => Math.min(remaining, q + 1))}
                  aria-label="Aumentar cantidad"
                  className="rounded-lg hover:no-underline min-h-[38px] min-w-[38px]"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </ActionButton>
              </div>

              <ActionButton
                variant="primary"
                surface="light"
                size="md"
                disabled={remaining <= 0}
                onClick={handleDropInBasket}
                className="flex-1 min-h-[46px]"
              >
                <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {remaining <= 0
                    ? 'Sin stock'
                    : `Agregar al carrito · ${formatCOP(dynamicTotal)}`}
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
                className="min-h-[46px] bg-[#FFFFFF] border-[#E6E6E2]"
              >
                <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{validLock ? 'Oferta' : 'Ofertar'}</span>
              </ActionButton>
            </div>

            {(onOpenBundleBuilder || onOpenPromoStudio) && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {onOpenBundleBuilder && (
                  <ActionButton
                    variant="ghost"
                    surface="light"
                    size="sm"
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

          {/* ZONA 2: 3 líneas visuales de entrega y respaldo */}
          <div className="rounded-2xl bg-[#F8F9FA] border border-[#E6E6E2] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {activeProduct.deliveryOptions?.arrivesTomorrow && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8F3ED] text-[#045743] font-semibold border border-[#045743]/20">
                  <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Llega mañana</span>
                </span>
              )}
              {activeProduct.deliveryOptions?.pickupToday && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFFFFF] text-[#1A1816] font-semibold border border-[#E6E6E2]">
                  <Store className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                  <span>Retira hoy</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFFFFF] text-[#1A1816] font-semibold border border-[#E6E6E2]">
                <Truck className="w-3.5 h-3.5 text-[#57534E]" aria-hidden="true" />
                <span>Despacho a domicilio</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E] pt-1 border-t border-[#E6E6E2]">
              <span className="inline-flex items-center gap-1.5 text-[#1A1816]">
                <ShieldCheck
                  className="w-4 h-4 text-[#045743] shrink-0"
                  aria-hidden="true"
                />
                <span>
                  <strong>{officialStore.name}</strong> · Tienda Oficial · Envío{' '}
                  {officialStore.dispatchSla} · Garantía WECOM · Escrow
                </span>
              </span>

              <button
                type="button"
                data-testid="return-policy-trigger"
                onClick={() => setIsReturnPolicyOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#C84B28] hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Políticas de devolución</span>
              </button>
            </div>
          </div>

          {/* ZONA 3: Tabs limpias (Descripción e historia / Ficha técnica y seguridad / Armar Set) */}
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E6E6E2] p-4 sm:p-5 space-y-4">
            <div
              role="tablist"
              aria-label="Información del producto"
              className="grid grid-cols-3 border border-[#E6E6E2] rounded-xl overflow-hidden bg-[#F8F9FA] divide-x divide-[#E6E6E2]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeInfoTab === 'history'}
                onClick={() => {
                  haptics.tick();
                  setActiveInfoTab('history');
                }}
                className={`min-w-0 min-h-[44px] px-1.5 sm:px-2 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer leading-tight break-words ${
                  activeInfoTab === 'history'
                    ? 'bg-[#1A1816] text-white'
                    : 'text-[#57534E] hover:bg-[#FFFFFF] hover:text-[#1A1816]'
                }`}
              >
                Descripción e historia
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeInfoTab === 'specs'}
                onClick={() => {
                  haptics.tick();
                  setActiveInfoTab('specs');
                }}
                className={`min-w-0 min-h-[44px] px-1.5 sm:px-2 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer leading-tight break-words ${
                  activeInfoTab === 'specs'
                    ? 'bg-[#1A1816] text-white'
                    : 'text-[#57534E] hover:bg-[#FFFFFF] hover:text-[#1A1816]'
                }`}
              >
                Ficha técnica y seguridad
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeInfoTab === 'bundle'}
                onClick={() => {
                  haptics.tick();
                  setActiveInfoTab('bundle');
                }}
                className={`min-w-0 min-h-[44px] px-1.5 sm:px-2 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer leading-tight break-words ${
                  activeInfoTab === 'bundle'
                    ? 'bg-[#1A1816] text-white'
                    : 'text-[#57534E] hover:bg-[#FFFFFF] hover:text-[#1A1816]'
                }`}
              >
                Armar Set (-12%)
              </button>
            </div>

            {activeInfoTab === 'history' && (
              <div role="tabpanel" className="space-y-3 text-sm text-[#57534E]">
                <p className="leading-relaxed text-[#1A1816]">
                  {activeProduct.description}
                </p>
                {activeProduct.usageHistory && (
                  <p className="leading-relaxed text-xs bg-[#F8F9FA] border border-[#E6E6E2] rounded-xl p-3">
                    <strong className="text-[#1A1816]">Contexto y uso: </strong>
                    {activeProduct.usageHistory}
                  </p>
                )}
                {activeProduct.olfactiveNotes && activeProduct.olfactiveNotes.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-xs font-semibold text-[#1A1816] mr-1">
                      Notas destacadas:
                    </span>
                    {activeProduct.olfactiveNotes.map((note) => (
                      <span
                        key={note}
                        className="px-2.5 py-0.5 rounded-full bg-[#F8F9FA] border border-[#E6E6E2] text-xs font-medium text-[#1A1816]"
                      >
                        {note}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeInfoTab === 'specs' && (
              <div role="tabpanel" className="space-y-3">
                {activeProduct.sanitaryRegistry && (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#E8F3ED] border border-[#045743]/25 text-xs font-semibold text-[#045743]">
                    <FileCheck2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      Registro Sanitario: {activeProduct.sanitaryRegistry}
                    </span>
                  </div>
                )}

                <ul className="space-y-1.5 text-xs text-[#1A1816]">
                  {activeProduct.concentrationType && (
                    <li className="flex items-start gap-2">
                      <span aria-hidden="true" className="text-[#57534E]">—</span>
                      <span>
                        <strong>Concentración:</strong> {activeProduct.concentrationType}
                      </span>
                    </li>
                  )}
                  {activeProduct.olfactiveFamily && (
                    <li className="flex items-start gap-2">
                      <span aria-hidden="true" className="text-[#57534E]">—</span>
                      <span>
                        <strong>Familia olfativa:</strong> {activeProduct.olfactiveFamily}
                      </span>
                    </li>
                  )}
                  {activeProduct.specs.map((spec) => (
                    <li key={spec} className="flex items-start gap-2">
                      <span aria-hidden="true" className="text-[#57534E]">—</span>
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

                {(activeProduct.ingredientsOrMaterials ||
                  activeProduct.careInstructions) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#E6E6E2] text-xs">
                    {activeProduct.ingredientsOrMaterials && (
                      <div className="p-3 rounded-xl bg-[#F8F9FA] border border-[#E6E6E2] space-y-1">
                        <p className="font-semibold text-[#1A1816]">
                          Ingredientes / Materiales
                        </p>
                        <p className="text-[#57534E] leading-relaxed">
                          {activeProduct.ingredientsOrMaterials}
                        </p>
                      </div>
                    )}
                    {activeProduct.careInstructions && (
                      <div className="p-3 rounded-xl bg-[#F8F9FA] border border-[#E6E6E2] space-y-1">
                        <p className="font-semibold text-[#1A1816]">
                          Cuidados y advertencias
                        </p>
                        <p className="text-[#57534E] leading-relaxed">
                          {activeProduct.careInstructions}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeInfoTab === 'bundle' && (
              <div
                role="tabpanel"
                className="p-4 rounded-xl bg-[#F8F9FA] border border-[#E6E6E2] space-y-2.5"
              >
                <p className="text-xs font-semibold text-[#1A1816]">
                  Combina 2 o 3 piezas de distintas colecciones y ahorra 12% extra
                </p>
                <p className="text-xs text-[#57534E] leading-relaxed">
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
      </div>

      {/* ZONA 4: Bloque Visual de Opiniones con barras 1 a 5 estrellas */}
      <div id="reviews-zone" className="relative z-10 max-w-[1400px] mx-auto w-full mt-2">
        <ProductReviewsSection
          product={activeProduct}
          surface="light"
          onOpenQuestion={() => {
            haptics.tap();
            setIsNegotiationOpen(true);
          }}
        />
      </div>

      {/* Selectores rápidos de la misma colección */}
      <div className="relative z-10 max-w-[1400px] mx-auto w-full mt-5 rounded-2xl bg-[#F8F9FA] border border-[#E6E6E2] p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: categoryAccentHex }}
              aria-hidden="true"
            />
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
              Colección {category.name} · Piezas relacionadas
            </p>
          </div>
          <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
            Mostrando {visibleCategoryProducts.length} de {categoryProducts.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {selectorTotalPages > 1 && (
            <ActionButton
              variant="secondary"
              surface="light"
              size="icon"
              disabled={safeSelectorPage <= 0}
              onClick={() => setSelectorPage((p) => Math.max(0, p - 1))}
              aria-label="Productos anteriores de la categoría"
              className="rounded-full bg-[#FFFFFF] border-[#E6E6E2] min-h-[36px] min-w-[36px]"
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
                    ? 'bg-[#1A1816] text-white'
                    : 'bg-[#FFFFFF] text-[#1A1816] border border-[#E6E6E2] hover:border-[#1A1816]/40'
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
              className="rounded-full bg-[#FFFFFF] border-[#E6E6E2] min-h-[36px] min-w-[36px]"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </ActionButton>
          )}
        </div>
      </div>

      {/* Vistos Recientemente */}
      <div className="relative z-10 max-w-[1400px] mx-auto w-full mt-5">
        <RecentlyViewedSection
          products={resolvedRecentlyViewed}
          excludeProductId={activeProduct.id}
          variant="band"
          onSelectProduct={(catId, prodId) => {
            haptics.tap();
            if (catId === categoryId) {
              setSelectedProductId(prodId);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else if (onSelectExternalProduct) {
              onSelectExternalProduct(catId, prodId);
            }
          }}
          onQuickAdd={(prodId, varId) => {
            const target = catalogProducts.find((p) => p.id === prodId);
            const fallbackVarId = varId ?? target?.variants[0]?.id;
            if (!fallbackVarId) return;
            haptics.success();
            onAddToCart(prodId, fallbackVarId, 1);
            pushEditorialToast({
              title: '¡Agregado al carrito!',
              description: target?.shortLabel ?? 'Pieza añadida',
              tone: 'success',
              actionLabel: 'Ver carrito',
              onAction: onOpenCart,
            });
          }}
          onClear={onClearRecentlyViewed ?? clearLocalRecentlyViewed}
        />
      </div>

      {/* BARRA STICKY MÓVIL EN ZONA DEL PULGAR */}
      <div className="md:hidden sticky bottom-0 z-30 -mx-4 mt-5 px-4 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] bg-[#FFFFFF]/95 backdrop-blur-sm border-t border-[#E6E6E2] text-[#1A1816] shadow-[0_-8px_24px_rgba(26,24,22,0.08)]">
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
            className="flex-1 min-h-[44px]"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{remaining <= 0 ? 'Sin stock' : 'Agregar al carrito'}</span>
          </ActionButton>

          <ActionButton
            variant="secondary"
            surface="light"
            size="md"
            onClick={() => {
              haptics.tap();
              setIsNegotiationOpen(true);
            }}
            className="min-h-[44px]"
          >
            <span>{validLock ? 'Oferta' : 'Ofertar'}</span>
          </ActionButton>
        </div>
      </div>

      {/* Modal de Políticas de Devolución */}
      {isReturnPolicyOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Políticas de devolución WECOM"
          onClick={() => setIsReturnPolicyOpen(false)}
        >
          <div
            data-lenis-prevent
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#FFFFFF] border border-[#E6E6E2] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E6E6E2]">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-[#045743]" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[#1A1816]">
                  Políticas de devolución y respaldo
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsReturnPolicyOpen(false)}
                aria-label="Cerrar políticas de devolución"
                className="w-8 h-8 rounded-full hover:bg-[#F8F9FA] text-[#1A1816] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[#57534E] leading-relaxed">
              <div className="p-3 rounded-xl bg-[#F8F9FA] border border-[#E6E6E2] space-y-1">
                <p className="font-semibold text-[#1A1816]">
                  Derecho de retracto (5 días hábiles)
                </p>
                <p>
                  Puedes devolver el producto sin costo si conservas su empaque y sellos originales intactos dentro de los primeros 5 días hábiles tras la entrega.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#E8F3ED] border border-[#045743]/20 space-y-1 text-[#045743]">
                <p className="font-semibold">Garantía de protección Escrow (30 días)</p>
                <p>
                  Tu dinero permanece retenido hasta confirmar la entrega con código PIN/QR y verificar que la pieza coincida con la ficha técnica.
                </p>
              </div>

              {activeProduct.personalUseRestriction && (
                <div className="p-3 rounded-xl bg-[#FDECE8] border border-[#C84B28]/25 space-y-1 text-[#C84B28]">
                  <p className="font-semibold">
                    Condición para artículos de uso personal / perfumería
                  </p>
                  <p>
                    Por normativa sanitaria e higiene, los perfumes, cosméticos o productos de cuidado personal no admiten devolución una vez abierto o roto el sello de fábrica, salvo defecto de origen.
                  </p>
                </div>
              )}
            </div>

            <ActionButton
              variant="primary"
              fullWidth
              onClick={() => setIsReturnPolicyOpen(false)}
            >
              Entendido
            </ActionButton>
          </div>
        </div>
      )}

      {/* Drawer de Negociación Escrow */}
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
                  actionLabel: 'Ver carrito',
                  onAction: onOpenCart,
                });
              }
            }}
            onClose={() => setIsNegotiationOpen(false)}
          />
        </Suspense>
      )}

      {/* Modal Probador Virtual 2.5D */}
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
