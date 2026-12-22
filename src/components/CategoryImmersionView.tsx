import {
  Suspense,
  lazy,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  ArrowLeftRight,
  Award,
  Box,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Flame,
  Heart,
  Layers,
  Lock,
  MapPin,
  Megaphone,
  MessageSquare,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Ruler,
  ScanFace,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Sun,
  Tag,
  Truck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CATEGORIES, COUPONS, formatCOP, PRODUCTS } from '../data/catalog';
import { getOfficialStoreForProduct } from '../data/officialStores';
import { wecomDb } from '../db/wecomDb';
import type {
  AntioquiaMunicipality,
  CategoryId,
  DeliveryMode,
  OfficialStoreId,
  PriceLockToken,
  Product,
  ProductDerivedView,
  StorePromotionRecord,
} from '../types/store';
import { trackEvent } from '../utils/analytics';
import {
  getAiVideoModel,
  isPlayableVideoUrl,
} from '../utils/aiVideoProviders';
import { formatEditorialTitle } from '../utils/catalogFormatters';
import {
  ABURRA_MUNICIPALITIES,
  estimateAburraDelivery,
} from '../utils/deliveryEstimator';
import { haptics } from '../utils/haptics';
import {
  buildFallbackMultiViews,
  generateMultiViewsFromImage,
  hasVerifiedRealRear,
  PRODUCT_TRUTH_REAR_HINT,
} from '../utils/multiViewGenerator';
import { formatRemainingCountdown, isPriceLockValid } from '../utils/negotiation';
import {
  buildPdpDiscoveryCarousels,
  buildProductSpecifications,
  loadSavedMunicipality,
  saveMunicipality,
} from '../utils/pdpMetadata';
import { recolorProductCanvas } from '../utils/recolorProductCanvas';
import { recordRecentlyViewed } from '../utils/recentlyViewed';
import { recordProductInteraction } from '../utils/recommender';
import {
  sanitizeExternalUrl,
  sanitizePlainText,
} from '../utils/securitySanitizer';
import { tabSyncBus } from '../utils/tabSyncBus';
import { runViewTransition } from '../utils/viewTransition';
import { EditorialProductShowroom } from './EditorialProductShowroom';
import { InteractiveDepth25DView } from './InteractiveDepth25DView';
import { ModuleErrorBoundary } from './ModuleErrorBoundary';
import { ProductReviewsSection } from './ProductReviewsSection';
import { RecentlyViewedRail } from './RecentlyViewedRail';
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
  initialVariantId?: string;
  catalogProducts?: Product[];
  wishlist: string[];
  compareIds?: string[];
  activeCouponCode?: string | null;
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
  onOpenStorefront?: (storeId: OfficialStoreId) => void;
  onOpenRewardsHub?: () => void;
  onApplyCoupon?: (code: string) => { ok: boolean; message: string };
  onBack: () => void;
  onAddToCart: (productId: string, variantId: string, quantity: number) => void;
  onToggleWishlist: (product: Product) => void;
  onOpenCart: () => void;
}

interface PdpCarouselProps {
  title: string;
  eyebrow?: string;
  products: Product[];
  getRemainingStock: (productId: string, variantId: string) => number;
  onSelectProduct: (prod: Product) => void;
  onQuickAdd: (prod: Product) => void;
}

function PdpScrollSnapCarousel({
  title,
  eyebrow,
  products,
  getRemainingStock,
  onSelectProduct,
  onQuickAdd,
}: PdpCarouselProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);

  if (products.length === 0) return null;

  const scrollTrack = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    haptics.tick();
    el.scrollBy({ left: direction * 340, behavior: 'smooth' });
  };

  return (
    <section
      data-testid="pdp-discovery-carousel"
      aria-label={title}
      style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 380px' }}
      className="relative z-10 max-w-[1440px] w-full mx-auto pt-8 border-t border-[#E5E7EB] space-y-4"
    >
      <div className="flex items-end justify-between gap-3">
        <div className="space-y-0.5">
          {eyebrow && (
            <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#045743]">
              {eyebrow}
            </p>
          )}
          <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-[#111827]">
            {title}
          </h2>
        </div>

        <div className="hidden md:flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollTrack(-1)}
            aria-label={`Desplazar ${title} hacia la izquierda`}
            className="w-9 h-9 rounded-full border border-[#E5E7EB] bg-[#FFFFFF] hover:border-[#111827] text-[#111827] inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollTrack(1)}
            aria-label={`Desplazar ${title} hacia la derecha`}
            className="w-9 h-9 rounded-full border border-[#E5E7EB] bg-[#FFFFFF] hover:border-[#111827] text-[#111827] inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory pb-2 no-scrollbar scroll-smooth"
      >
        {products.map((prod) => {
          const storeProfile = getOfficialStoreForProduct(prod);
          const { cleanTitle: cardTitle } = formatEditorialTitle(prod.name);
          const firstVariant = prod.variants[0];
          const cardStock = firstVariant
            ? getRemainingStock(prod.id, firstVariant.id)
            : 0;

          return (
            <article
              key={prod.id}
              className="snap-start shrink-0 w-[186px] sm:w-[220px] lg:w-[238px] bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl overflow-hidden flex flex-col justify-between group hover:border-[#111827]/40 transition-colors"
            >
              <button
                type="button"
                onClick={() => onSelectProduct(prod)}
                className="text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#111827]"
              >
                <div className="relative aspect-square bg-[#F7F7F7] overflow-hidden">
                  <ResilientImage
                    src={prod.image}
                    alt={prod.imageAlt}
                    fallbackTitle={cardTitle}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  {prod.discountPercent > 0 && (
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#C84B28] text-white text-[10px] font-bold tabular-nums">
                      -{prod.discountPercent}%
                    </span>
                  )}
                </div>

                <div className="p-3 space-y-1.5">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#525252] truncate">
                    {storeProfile.name}
                  </p>
                  <h3 className="text-xs sm:text-sm font-semibold text-[#111827] leading-snug line-clamp-2 min-h-[2.4em]">
                    {cardTitle}
                  </h3>
                  <div className="flex items-center gap-1 text-[11px] tabular-nums text-[#525252]">
                    <Star
                      className="w-3 h-3 fill-[#C84B28] text-[#C84B28]"
                      aria-hidden="true"
                    />
                    <span className="font-semibold text-[#111827]">
                      {prod.rating.toFixed(1)}
                    </span>
                    <span>({prod.reviewCount})</span>
                  </div>
                  <div className="flex items-baseline gap-1.5 tabular-nums pt-0.5">
                    <span className="text-sm font-bold text-[#111827]">
                      {formatCOP(prod.price)}
                    </span>
                    {prod.originalPrice > prod.price && (
                      <span className="text-[11px] text-[#737373] line-through">
                        {formatCOP(prod.originalPrice)}
                      </span>
                    )}
                  </div>
                </div>
              </button>

              <div className="px-3 pb-3">
                <button
                  type="button"
                  disabled={!firstVariant || cardStock <= 0}
                  onClick={() => onQuickAdd(prod)}
                  className="w-full min-h-[38px] px-3 rounded-full border border-[#E5E7EB] bg-[#FFFFFF] hover:bg-[#111827] hover:text-[#FFFFFF] hover:border-[#111827] text-[#111827] text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Agregar</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function CategoryImmersionView({
  categoryId,
  initialProductId,
  initialVariantId,
  catalogProducts = PRODUCTS,
  wishlist,
  compareIds = [],
  activeCouponCode = null,
  getRemainingStock,
  getActivePriceLock,
  onLockPrice,
  onToggleCompare,
  onOpenBundleBuilder,
  onOpenPromoStudio,
  onMessageStore,
  onOpenStorefront,
  onOpenRewardsHub,
  onApplyCoupon,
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

  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [deliveryPreference, setDeliveryPreference] =
    useState<DeliveryMode>('urban_aburra');
  const [municipality, setMunicipality] = useState<AntioquiaMunicipality>(() =>
    loadSavedMunicipality()
  );
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const [isAdditionalInfoOpen, setIsAdditionalInfoOpen] = useState(false);
  const [copiedCoupon, setCopiedCoupon] = useState(false);
  const [locallyAppliedCoupon, setLocallyAppliedCoupon] = useState<string | null>(
    null
  );
  const [showStickyDesktopBar, setShowStickyDesktopBar] = useState(false);
  const primaryBuyBlockRef = useRef<HTMLDivElement | null>(null);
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
    'description' | 'specs' | 'shipping' | 'reviews'
  >('description');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const activeDbPromotions = useLiveQuery(
    () =>
      wecomDb.promotions
        .toArray()
        .then((rows) => rows.filter((p) => p.active === true)),
    [],
    [] as StorePromotionRecord[]
  );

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
    const requestedVariant = initialVariantId
      ? activeProduct.variants.find((v) => v.id === initialVariantId)
      : undefined;
    const available =
      requestedVariant ??
      activeProduct.variants.find(
        (v) => getRemainingStock(activeProduct.id, v.id) > 0
      ) ??
      activeProduct.variants[0];
    setSelectedVariantId(available?.id ?? '');
    setQuantity(1);
    setActiveViewId('front');
    setRelief25D(false);
    setPromoVideoMuted(true);
    setLightingMode(activeProduct.lightingPreset === 'night' ? 'night' : 'day');
    setIsTryOnOpen(false);
    setIsNegotiationOpen(false);
    setIsSizeGuideOpen(false);
    setIsAdditionalInfoOpen(false);
    setActiveInfoTab('description');

    recordRecentlyViewed(activeProduct.id);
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
  }, [activeProduct?.id, initialVariantId]);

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

  useEffect(() => {
    const target = primaryBuyBlockRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setShowStickyDesktopBar(
          !entry.isIntersecting && entry.boundingClientRect.top < 0
        );
      },
      { threshold: 0.1 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [activeProduct?.id]);

  const rawPromoVideoUrl = activeProduct?.promoVideoUrl?.trim() ?? '';
  const promoVideoUrl = useMemo(() => {
    if (!rawPromoVideoUrl) return '';
    if (
      rawPromoVideoUrl.startsWith('data:image/') ||
      rawPromoVideoUrl.startsWith('blob:')
    ) {
      return rawPromoVideoUrl;
    }
    return sanitizeExternalUrl(rawPromoVideoUrl) ?? '';
  }, [rawPromoVideoUrl]);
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

  const discoveryCarousels = useMemo(() => {
    if (!activeProduct) {
      return {
        oftenViewedNext: [] as Product[],
        similarOptions: [] as Product[],
        alsoInterested: [] as Product[],
      };
    }
    return buildPdpDiscoveryCarousels(activeProduct, catalogProducts);
  }, [activeProduct, catalogProducts]);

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
  const deliveryEstimate = estimateAburraDelivery({
    municipality,
    mode: deliveryPreference,
    subtotalCop: dynamicTotal,
  });

  const loyaltyPoints = Math.max(25, Math.round(dynamicTotal / 1000));

  const storeDbPromo =
    (activeDbPromotions ?? []).find((p) => p.storeId === officialStore.id) ??
    (activeDbPromotions ?? [])[0] ??
    null;

  const fallbackCoupon =
    unitPrice >= 60000 ? COUPONS.WECOM30 : COUPONS.VELOZA20;

  const featuredCoupon = storeDbPromo
    ? {
        code: sanitizePlainText(storeDbPromo.code, 24).toUpperCase(),
        benefitLabel:
          storeDbPromo.discountType === 'percent'
            ? `-${storeDbPromo.value}% extra en tu bolsa`
            : `-${formatCOP(storeDbPromo.value)} COP en tu bolsa`,
        minOrderCop: storeDbPromo.minOrderCop,
        fromDb: true,
      }
    : {
        code: fallbackCoupon.code,
        benefitLabel: `-${fallbackCoupon.discountPercent}% extra en tu bolsa`,
        minOrderCop: fallbackCoupon.minOrder,
        fromDb: false,
      };

  const isCouponApplied =
    activeCouponCode?.toUpperCase() === featuredCoupon.code ||
    locallyAppliedCoupon === featuredCoupon.code;

  const specRows = buildProductSpecifications({
    product: activeProduct,
    officialStore,
    deliveryEstimate,
    internalRef,
  });

  const supportsSizeGuide =
    activeProduct.categoryId === 'moda-atelier' ||
    activeProduct.categoryId === 'footwear-studio';
  const supportsTryOn =
    (activeProduct.categoryId === 'optics-film' &&
      !activeProduct.id.includes('estuche')) ||
    activeProduct.id.startsWith('tech-studio-anc');

  const scrollToSection = (id: string) => {
    if (typeof document === 'undefined') return;
    const target = document.getElementById(id);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSelectMunicipality = (mun: AntioquiaMunicipality) => {
    haptics.tick();
    setMunicipality(mun);
    saveMunicipality(mun);
  };

  const handleCopyCoupon = () => {
    haptics.tick();
    try {
      void navigator.clipboard?.writeText(featuredCoupon.code);
    } catch {
      // Ignorar si portapapeles no está disponible
    }
    setCopiedCoupon(true);
    window.setTimeout(() => setCopiedCoupon(false), 1800);
    pushEditorialToast({
      title: `Código ${featuredCoupon.code} copiado`,
      description: featuredCoupon.benefitLabel,
      tone: 'info',
    });
  };

  const handleApplyPdpCoupon = () => {
    haptics.success();
    const res = onApplyCoupon?.(featuredCoupon.code);
    setLocallyAppliedCoupon(featuredCoupon.code);
    tabSyncBus.emit('CACHE_UPDATED', {
      meta: { domain: 'coupon', couponCode: featuredCoupon.code },
    });
    if (!onApplyCoupon || (res && !res.ok && featuredCoupon.fromDb)) {
      pushEditorialToast({
        title: `Cupón ${featuredCoupon.code} activado`,
        description: featuredCoupon.benefitLabel,
        tone: 'success',
        actionLabel: 'Ver bolsa',
        onAction: onOpenCart,
      });
    }
  };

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

  const handleCarouselSelectProduct = (prod: Product) => {
    haptics.tap();
    runViewTransition(() => {
      setSelectedProductId(prod.id);
    });
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCarouselQuickAdd = (prod: Product) => {
    const firstVariant = prod.variants[0];
    if (!firstVariant || getRemainingStock(prod.id, firstVariant.id) <= 0) {
      return;
    }
    haptics.success();
    onAddToCart(prod.id, firstVariant.id, 1);
    pushEditorialToast({
      title: '¡Agregado a Tu Selección!',
      description: `1× ${prod.shortLabel} (${firstVariant.label})`,
      tone: 'success',
      actionLabel: 'Ver bolsa',
      onAction: onOpenCart,
    });
  };

  const stageFooterControls = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div
        role="group"
        aria-label="Modo de visualización"
        className="inline-flex items-center rounded-full bg-[#F7F7F7] border border-[#E5E7EB] p-0.5 gap-1"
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
              ? 'bg-[#FFFFFF] text-[#111827] shadow-xs'
              : 'text-[#525252] hover:text-[#111827]'
          }`}
        >
          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
          <span>2D · Fotos</span>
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
              ? 'bg-[#FFFFFF] text-[#111827] shadow-xs'
              : 'text-[#525252] hover:text-[#111827]'
          }`}
        >
          <Box className="w-3.5 h-3.5" aria-hidden="true" />
          <span>3D · Previo de imagen</span>
        </ActionButton>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {stageMode === 'photos' && (
          <ActionButton
            variant="secondary"
            surface="light"
            size="sm"
            aria-pressed={relief25D}
            onClick={() => {
              haptics.tap();
              setRelief25D((prev) => !prev);
            }}
            className={relief25D ? 'bg-[#111827] text-[#FFFFFF]' : ''}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Relieve 2.5D</span>
          </ActionButton>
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
              <Moon className="w-3.5 h-3.5 text-[#111827]" aria-hidden="true" />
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
    </div>
  );

  return (
    <section
      data-testid="category-immersion-studio"
      style={{
        backgroundColor: '#FFFFFF',
      }}
      className="relative min-h-[calc(100vh-88px)] bg-[#FFFFFF] text-[#1A1816] border-t border-[#E5E7EB] px-4 sm:px-8 lg:px-12 pt-5 pb-24 md:py-8 flex flex-col gap-10 overflow-x-clip transition-colors duration-500"
    >
      {/* Filtro ambiental sutil cuando el modo de luz está en NOCHE */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
          lightingMode === 'night'
            ? 'bg-[radial-gradient(circle_at_50%_45%,rgba(26,24,22,0.03)_0%,rgba(26,24,22,0.09)_100%)] opacity-100'
            : 'opacity-0'
        }`}
      />

      {/* ZONA 1: Breadcrumb Limpio Estilo Falabella + Acciones de Cabecera */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 max-w-[1440px] w-full mx-auto">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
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

          <nav
            aria-label="Ruta del producto"
            className="flex items-center gap-1.5 sm:gap-2 text-xs text-[#525252] min-w-0 truncate"
          >
            <button
              type="button"
              onClick={onBack}
              className="hover:text-[#111827] hover:underline cursor-pointer shrink-0"
            >
              Inicio
            </button>
            <span aria-hidden="true" className="text-[#A3A3A3]">
              /
            </span>
            <span className="font-medium text-[#111827] shrink-0 truncate max-w-[130px] sm:max-w-none">
              {category.name}
            </span>
            <span aria-hidden="true" className="text-[#A3A3A3]">
              /
            </span>
            <span className="text-[#525252] truncate max-w-[150px] sm:max-w-[280px]">
              {activeProduct.shortLabel || cleanTitle}
            </span>
          </nav>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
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
                isWishlisted ? 'fill-[#C84B28] text-[#C84B28]' : 'text-[#111827]'
              }`}
              aria-hidden="true"
            />
          </ActionButton>

          {onToggleCompare && (
            <ActionButton
              variant="ghost"
              surface="light"
              size="sm"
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
              className={`border ${
                isCompared
                  ? 'bg-[#111827] text-[#FFFFFF] border-[#111827]'
                  : 'border-[#E5E7EB] text-[#111827]'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline text-xs font-semibold">
                {isCompared ? 'En comparador' : 'Comparar'}
              </span>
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

      {/* ZONA 2: Grid Principal 6+6 (Izquierda Galería Protagonista · Derecha Buy Box Sticky) */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start max-w-[1440px] w-full mx-auto">
        {/* Columna Izquierda (6 cols): Escenario Fotográfico Blanco/Gris #F8F8F8 + Barra Discreta 2D/3D */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              title={
                hasVerifiedRealRear(activeProduct)
                  ? 'Fotografía trasera real verificada'
                  : PRODUCT_TRUTH_REAR_HINT
              }
              className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold border border-[#E5E7EB] bg-[#F8F8F8] text-[#045743]"
            >
              {hasVerifiedRealRear(activeProduct)
                ? 'Foto Real Verificada'
                : 'Previo de imagen · 1 Foto'}
            </span>
            <span className="text-[11px] font-medium text-[#525252]">
              Puntos de vista ({derivedViews.length})
            </span>
          </div>

          {stageMode === '3d' ? (
            <ModuleErrorBoundary moduleName="Visor 3D del Producto">
              <div className="rounded-2xl bg-[#F8F8F8] border border-[#E5E7EB] overflow-hidden">
                <div className="flex flex-col items-center gap-3 p-6">
                  <Suspense
                    fallback={
                      <div
                        className={`relative w-64 h-64 sm:w-80 sm:h-80 lg:w-[376px] lg:h-[376px] rounded-3xl overflow-hidden bg-[#FFFFFF] border border-[#E5E7EB] ${sizeScaleClass}`}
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
                <div className="px-4 py-2.5 border-t border-[#E5E7EB] bg-[#FFFFFF]">
                  {stageFooterControls}
                </div>
              </div>
            </ModuleErrorBoundary>
          ) : relief25D ? (
            <ModuleErrorBoundary moduleName="Relieve 2.5D">
              <div className="rounded-2xl bg-[#F8F8F8] border border-[#E5E7EB] overflow-hidden">
                <div className="flex justify-center p-4">
                  <InteractiveDepth25DView
                    imageSrc={activeProduct.image}
                    alt={activeProduct.imageAlt}
                    depthMap={activeProduct.depthMap}
                    surface="light"
                  />
                </div>
                <div className="px-4 py-2.5 border-t border-[#E5E7EB] bg-[#FFFFFF]">
                  {stageFooterControls}
                </div>
              </div>
            </ModuleErrorBoundary>
          ) : (
            <EditorialProductShowroom
              views={derivedViews}
              activeViewId={activeViewId}
              onSelectView={(viewId) => setActiveViewId(viewId)}
              productName={cleanTitle}
              activeImageUrl={displayedImage}
              heroTransitionName="wecom-pdp-active-hero"
              stageFooter={stageFooterControls}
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

          {/* Video IA Promocional si el SKU tiene video publicado */}
          {promoVideoUrl && (
            <div className="w-full max-w-md rounded-2xl overflow-hidden bg-[#FFFFFF] border border-[#E5E7EB]">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-[#F8F8F8] border-b border-[#E5E7EB]">
                <span className="text-[10px] font-mono font-bold text-[#111827] inline-flex items-center gap-1.5">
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
                  className="min-h-[32px] min-w-[32px] px-2.5 rounded-lg bg-[#FFFFFF] border border-[#E5E7EB] text-[#111827] hover:bg-[#F3F4F6] inline-flex items-center justify-center gap-1 text-[10px] font-semibold cursor-pointer"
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
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/70 text-[9px] font-mono text-[#FFFFFF] border border-white/20">
                    Toma local offline
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Columna Derecha (6 cols, Sticky Desktop): Buy Box Estilo Falabella Colombia */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-5">
          {/* Bloque 1: Marca/Categoría, Título, Vendido por, Calificación + SKU */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#525252]">
                {officialStore.name} · {category.name}
              </p>
              <span className="font-mono text-[11px] text-[#525252]">
                SKU: {activeProduct.code}
              </span>
            </div>

            <h1 className="text-2xl lg:text-[26px] font-semibold tracking-tight leading-snug text-[#111827]">
              {cleanTitle}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  if (onOpenStorefront) {
                    runViewTransition(() => onOpenStorefront(officialStore.id));
                  } else if (onMessageStore) {
                    onMessageStore(officialStore.id, activeProduct);
                  }
                }}
                className="text-[#525252] hover:text-[#111827] hover:underline cursor-pointer text-left"
              >
                Vendido por{' '}
                <strong className="font-semibold text-[#111827]">
                  {officialStore.name}
                </strong>
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('wecom-pdp-opiniones')}
                className="inline-flex items-center gap-1 font-semibold text-[#111827] hover:underline tabular-nums cursor-pointer"
                aria-label="Ir a Opiniones de este producto"
              >
                <Star
                  className="w-3.5 h-3.5 fill-[#C84B28] text-[#C84B28]"
                  aria-hidden="true"
                />
                <span>{activeProduct.rating.toFixed(1)}</span>
                <span className="text-[#525252] font-normal">
                  ({activeProduct.reviewCount} opiniones)
                </span>
              </button>

              <span className="font-mono text-[11px] font-bold text-[#C84B28] inline-flex items-center gap-1">
                <Flame className="w-3 h-3" aria-hidden="true" />
                {remaining > 0
                  ? `¡Solo quedan ${remaining} unidades!`
                  : 'Variante agotada'}
              </span>
            </div>
          </div>

          {/* Bloque 2: Precio COP, Antes tachado, -XX%, Fidelidad Puntos y Cupón Interactivo */}
          <div className="p-4 rounded-2xl bg-[#F8F8F8] border border-[#E5E7EB] space-y-3 tabular-nums">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="text-3xl font-bold tracking-tight text-[#111827]">
                {formatCOP(unitPrice)}
              </span>
              <span className="text-xs font-mono text-[#525252]">COP</span>
              {(validLock || activeProduct.discountPercent > 0) && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#C84B28] text-white text-xs font-bold">
                  {validLock
                    ? `Precio protegido -${validLock.discountPct}%`
                    : `-${activeProduct.discountPercent}% HOY`}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#525252]">
              <span>
                Antes{' '}
                <span className="line-through">
                  {formatCOP(validLock ? listUnitPrice : unitOriginal)}
                </span>
              </span>
              <span>
                Hasta 6x {formatCOP(Math.round(unitPrice / 6))} sin interés ref.
              </span>
            </div>

            {/* Puntos WECOM */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E7EB] text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#111827]">
                <Award className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                <span>
                  Acumula hasta{' '}
                  <strong className="font-semibold">
                    {loyaltyPoints} puntos WECOM
                  </strong>
                </span>
              </span>
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  if (onOpenRewardsHub) {
                    onOpenRewardsHub();
                  } else {
                    setIsNegotiationOpen(true);
                  }
                }}
                className="font-semibold text-[#045743] hover:underline cursor-pointer"
              >
                Ver opciones
              </button>
            </div>

            {/* Píldora de Cupón Interactivo conectado a wecomDb.promotions */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FFFFFF] border border-dashed border-[#045743]/40">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-[#E8F3ED] text-[#045743] inline-flex items-center justify-center shrink-0">
                  <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#111827] truncate">
                    Cupón{' '}
                    <span className="font-mono text-[#045743]">
                      {featuredCoupon.code}
                    </span>{' '}
                    · {featuredCoupon.benefitLabel}
                  </p>
                  {featuredCoupon.minOrderCop > 0 && (
                    <p className="text-[10px] text-[#525252]">
                      Válido desde {formatCOP(featuredCoupon.minOrderCop)} COP
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyCoupon}
                  className="min-h-[32px] px-2.5 rounded-lg border border-[#E5E7EB] bg-[#F8F8F8] hover:border-[#111827] text-[11px] font-medium text-[#111827] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" aria-hidden="true" />
                  <span>{copiedCoupon ? 'Copiado' : 'Copiar'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleApplyPdpCoupon}
                  className={`min-h-[32px] px-3 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                    isCouponApplied
                      ? 'bg-[#045743] text-white'
                      : 'bg-[#111827] text-white hover:bg-[#262626]'
                  }`}
                >
                  {isCouponApplied && (
                    <Check className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>
                    {isCouponApplied ? '¡Aplicado!' : 'Aplicar en bolsa'}
                  </span>
                </button>
              </div>
            </div>

            {validLock && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#E8F3ED] border border-[#045743]/25 text-[11px] font-semibold text-[#045743]">
                <Lock className="w-3 h-3" aria-hidden="true" />
                <span>
                  Precio protegido · expira en{' '}
                  {formatRemainingCountdown(validLock.expiresAt, nowMs)}
                </span>
              </div>
            )}
          </div>

          {/* Bloque 3: Variantes Táctiles (min-h-[40px]) + Logística Aburrá + Control de Compra */}
          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] space-y-5">
            {/* Paso 1 · Color */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#111827]">
                  1 · Color
                </p>
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-medium text-[#111827]">
                    {activeVariant?.label}
                  </span>
                  {supportsSizeGuide && (
                    <button
                      type="button"
                      onClick={() => setIsSizeGuideOpen((prev) => !prev)}
                      aria-expanded={isSizeGuideOpen}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C84B28] hover:underline cursor-pointer"
                    >
                      <Ruler className="w-3 h-3" aria-hidden="true" />
                      <span>Guía de tallas</span>
                    </button>
                  )}
                </div>
              </div>

              {supportsSizeGuide && isSizeGuideOpen && (
                <div className="p-3 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] text-[11px] space-y-1.5">
                  <p className="font-semibold text-[#111827]">
                    Equivalencia de tallas Colombia (CO)
                  </p>
                  <div className="grid grid-cols-4 gap-1 font-mono text-[10px] text-[#525252]">
                    <span>S · 37–38</span>
                    <span>M · 39–40</span>
                    <span>L · 41–42</span>
                    <span>XL · 43+</span>
                  </div>
                </div>
              )}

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
                      aria-pressed={active}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#FFFFFF] text-[#111827] border-2 border-[#111827] font-semibold'
                          : 'bg-[#FFFFFF] text-[#525252] border border-[#E5E7EB] hover:border-[#111827]/50'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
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

            {/* Paso 2 · Kit / Paquete + Stepper */}
            <div className="space-y-2.5 pt-4 border-t border-[#E5E7EB]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#111827]">
                    2 · Kit / Paquete
                  </p>
                  <p className="text-[11px] text-[#525252] tabular-nums">
                    {remaining > 0
                      ? `Máx. ${remaining} unidades disponibles para esta variante`
                      : 'Sin unidades disponibles'}
                  </p>
                </div>

                <div className="inline-flex items-center rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] p-0.5 gap-1">
                  <button
                    type="button"
                    disabled={clampedQty <= 1 || remaining <= 0}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Restar cantidad"
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-35 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <span className="w-7 text-center text-xs font-bold tabular-nums text-[#111827]">
                    {remaining > 0 ? clampedQty : 0}
                  </span>
                  <button
                    type="button"
                    disabled={clampedQty >= remaining || remaining <= 0}
                    onClick={() => setQuantity((q) => Math.min(remaining, q + 1))}
                    aria-label="Aumentar cantidad"
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-35 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { qty: 1, title: 'Unidad', subtitle: '1 ud', badge: null, badgeBg: '' },
                  {
                    qty: 2,
                    title: 'Dúo',
                    subtitle: '2 uds',
                    badge: 'MÁS ELEGIDO',
                    badgeBg: 'bg-[#C84B28] text-white',
                  },
                  {
                    qty: 3,
                    title: 'Kit Completo (3 uds)',
                    subtitle: '3 uds',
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
                      className={`min-h-[40px] min-w-0 text-left px-2.5 py-2 rounded-xl transition-colors ${
                        active
                          ? 'border-2 border-[#111827] bg-[#FFFFFF] text-[#111827]'
                          : 'border border-[#E5E7EB] bg-[#F8F8F8] text-[#525252] hover:border-[#111827]/50'
                      } ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      {kit.badge && (
                        <span
                          className={`inline-block text-[9px] font-bold px-1.5 py-0.5 rounded mb-1 ${kit.badgeBg}`}
                        >
                          {kit.badge}
                        </span>
                      )}
                      <p className="text-[11px] font-semibold leading-tight text-[#111827]">
                        {kit.title}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Paso 3 · Módulo Logístico Interactivo (Valle de Aburrá) */}
            <div className="space-y-3 pt-4 border-t border-[#E5E7EB]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#111827]">
                  3 · Entrega
                </p>

                <label className="inline-flex items-center gap-1.5 text-xs">
                  <MapPin className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                  <span className="text-[#525252]">Municipio:</span>
                  <select
                    value={municipality}
                    onChange={(e) =>
                      handleSelectMunicipality(
                        e.target.value as AntioquiaMunicipality
                      )
                    }
                    aria-label="Municipio del Valle de Aburrá"
                    className="h-8 px-2.5 rounded-lg border border-[#E5E7EB] bg-[#FFFFFF] text-xs font-semibold text-[#111827] focus:outline-none focus:border-[#111827]"
                  >
                    {ABURRA_MUNICIPALITIES.map((mun) => (
                      <option key={mun} value={mun}>
                        {mun}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={deliveryPreference === 'urban_aburra'}
                  onClick={() => {
                    haptics.tick();
                    setDeliveryPreference('urban_aburra');
                  }}
                  className={`min-h-[40px] flex-1 px-3.5 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                    deliveryPreference === 'urban_aburra'
                      ? 'bg-[#045743] text-white border-2 border-[#045743]'
                      : 'bg-[#FFFFFF] text-[#111827] border border-[#E5E7EB] hover:border-[#045743]'
                  }`}
                >
                  <span className="font-semibold inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Llega mañana</span>
                  </span>
                  <p className="text-[10px] opacity-85">Domicilio 24–48h</p>
                </button>

                <button
                  type="button"
                  aria-pressed={deliveryPreference === 'store_pickup'}
                  onClick={() => {
                    haptics.tick();
                    setDeliveryPreference('store_pickup');
                  }}
                  className={`min-h-[40px] flex-1 px-3.5 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                    deliveryPreference === 'store_pickup'
                      ? 'bg-[#045743] text-white border-2 border-[#045743]'
                      : 'bg-[#FFFFFF] text-[#111827] border border-[#E5E7EB] hover:border-[#045743]'
                  }`}
                >
                  <span className="font-semibold inline-flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Retira hoy</span>
                  </span>
                  <p className="text-[10px] opacity-85">Recogida en local · $0 COP</p>
                </button>
              </div>

              {/* Tarjeta Logística de 3 Filas Claras */}
              <div className="rounded-xl bg-[#F8F8F8] border border-[#E5E7EB] divide-y divide-[#E5E7EB] text-xs">
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <span className="text-[#525252] inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                    <span>Despacho a domicilio 24–48 h ({municipality})</span>
                  </span>
                  <span className="font-semibold text-[#045743] tabular-nums">
                    {dynamicTotal >= 80000
                      ? 'GRATIS'
                      : formatCOP(deliveryEstimate.shippingCostCop || 8900)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <span className="text-[#525252] inline-flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                    <span>Retira tu compra hoy — $0 COP</span>
                  </span>
                  <span className="font-semibold text-[#111827]">
                    {officialStore.city}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <span className="text-[#525252]">Stock en tienda</span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      remaining > 0 ? 'text-[#045743]' : 'text-[#C84B28]'
                    }`}
                  >
                    {remaining > 0
                      ? `${remaining} unidades listas (${deliveryEstimate.estimatedDateText})`
                      : 'Sin existencias'}
                  </span>
                </div>
              </div>
            </div>

            {/* Total + Sello Oficial + CTA Principal min-h-[48px] */}
            <div
              ref={primaryBuyBlockRef}
              className="pt-4 border-t border-[#E5E7EB] space-y-3"
            >
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <p className="text-[11px] text-[#525252]">Total seleccionado</p>
                  <p className="text-2xl font-bold tabular-nums text-[#111827]">
                    {formatCOP(dynamicTotal)}{' '}
                    <span className="text-xs font-mono font-medium text-[#525252]">
                      COP
                    </span>
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#045743]">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Compra Protegida Escrow</span>
                </span>
              </div>

              <p className="text-[11px] text-[#525252] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#045743] shrink-0" aria-hidden="true" />
                <span>
                  <strong>{officialStore.name}</strong> · Tienda Oficial · Envío{' '}
                  {officialStore.dispatchSla} · Garantía WECOM
                </span>
              </p>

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
                  <span>{validLock ? 'Oferta activa' : 'Ofertar'}</span>
                </ActionButton>
              </div>

              {/* Acciones Secundarias Limpias */}
              <div className="flex flex-wrap items-center gap-2">
                <ActionButton
                  variant="ghost"
                  surface="light"
                  size="sm"
                  onClick={() => onToggleWishlist(activeProduct)}
                  className="border border-[#E5E7EB] bg-[#FFFFFF]"
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${
                      isWishlisted ? 'fill-[#C84B28] text-[#C84B28]' : ''
                    }`}
                    aria-hidden="true"
                  />
                  <span>{isWishlisted ? 'En favoritos' : 'Favoritos'}</span>
                </ActionButton>

                {onOpenBundleBuilder && (
                  <ActionButton
                    variant="ghost"
                    surface="light"
                    size="sm"
                    onClick={() => {
                      haptics.tick();
                      onOpenBundleBuilder(activeProduct.id);
                    }}
                    className="border border-[#E5E7EB] bg-[#FFFFFF]"
                  >
                    <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Combinar en Set (-12%)</span>
                  </ActionButton>
                )}

                {onMessageStore && (
                  <ActionButton
                    variant="ghost"
                    surface="light"
                    size="sm"
                    onClick={() => {
                      haptics.tap();
                      onMessageStore(officialStore.id, activeProduct);
                    }}
                    className="border border-[#E5E7EB] bg-[#FFFFFF]"
                  >
                    <MessageSquare
                      className="w-3.5 h-3.5 text-[#045743]"
                      aria-hidden="true"
                    />
                    <span>Escribir a la tienda</span>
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
                    className="border border-[#E5E7EB] bg-[#FFFFFF]"
                  >
                    <Megaphone
                      className="w-3.5 h-3.5 text-[#C84B28]"
                      aria-hidden="true"
                    />
                    <span>Crear Publicidad</span>
                  </ActionButton>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => scrollToSection('wecom-pdp-returns')}
                  className="text-xs font-medium text-[#045743] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ver políticas de devolución y retracto</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ZONA 2B: Profundidad Editorial + Pestañas Clásicas 1px + Información Adicional + Tabla 2 Cols + Retracto Legal */}
      <div className="relative z-10 max-w-[1440px] w-full mx-auto space-y-8 pt-6 border-t border-[#E5E7EB]">
        {/* Pestañas de Consulta Rápida 1px (Contrato WECOM 4 tabs exactos) */}
        <div className="space-y-3">
          <div
            role="tablist"
            aria-label="Detalles del producto"
            className="grid grid-cols-2 sm:grid-cols-4 border border-[#E5E7EB] rounded-xl overflow-hidden bg-[#F7F7F7] divide-y sm:divide-y-0 sm:divide-x divide-[#E5E7EB]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeInfoTab === 'description'}
              onClick={() => {
                haptics.tick();
                setActiveInfoTab('description');
              }}
              className={`min-h-[40px] px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                activeInfoTab === 'description'
                  ? 'bg-[#FFFFFF] text-[#111827]'
                  : 'text-[#525252] hover:text-[#111827]'
              }`}
            >
              Descripción
            </button>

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
                  ? 'bg-[#FFFFFF] text-[#111827]'
                  : 'text-[#525252] hover:text-[#111827]'
              }`}
            >
              Especificaciones
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeInfoTab === 'shipping'}
              onClick={() => {
                haptics.tick();
                setActiveInfoTab('shipping');
              }}
              className={`min-h-[40px] px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                activeInfoTab === 'shipping'
                  ? 'bg-[#FFFFFF] text-[#111827]'
                  : 'text-[#525252] hover:text-[#111827]'
              }`}
            >
              Envío y Escrow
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
                  ? 'bg-[#FFFFFF] text-[#111827]'
                  : 'text-[#525252] hover:text-[#111827]'
              }`}
            >
              Reseñas y Preguntas
            </button>
          </div>

          {activeInfoTab === 'description' && (
            <div
              role="tabpanel"
              className="p-4 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] space-y-2.5"
            >
              <p className="text-xs sm:text-sm leading-relaxed text-[#111827]">
                {activeProduct.description}
              </p>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#525252] pt-1">
                {activeProduct.materialLabel && (
                  <span>Material: {activeProduct.materialLabel}</span>
                )}
                {activeProduct.dimensionsLabel && (
                  <span>· {activeProduct.dimensionsLabel}</span>
                )}
                {activeProduct.weightLabel && (
                  <span>· Peso {activeProduct.weightLabel}</span>
                )}
              </div>
            </div>
          )}

          {activeInfoTab === 'specs' && (
            <div
              role="tabpanel"
              className="p-4 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB]"
            >
              <ul className="space-y-1.5 text-xs text-[#525252]">
                {activeProduct.specs.map((spec) => (
                  <li key={spec} className="flex items-start gap-2">
                    <span aria-hidden="true">—</span>
                    <span>{spec}</span>
                  </li>
                ))}
                {internalRef && (
                  <li className="flex items-start gap-2 font-mono text-[11px] text-[#525252]">
                    <span aria-hidden="true">—</span>
                    <span>Ref. técnica bodega: {internalRef}</span>
                  </li>
                )}
              </ul>
            </div>
          )}

          {activeInfoTab === 'shipping' && (
            <div
              role="tabpanel"
              className="p-4 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] space-y-2.5 text-xs text-[#525252]"
            >
              <p className="font-semibold text-[#045743] inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Custodia Escrow WECOM + PIN/QR de entrega</span>
              </p>
              <p className="leading-relaxed">
                Tu pago permanece protegido en custodia hasta que valides tu código PIN/QR de 4 dígitos al recibir en {municipality}. Envío gratis en pedidos desde $80.000 COP o recogida sin costo en local oficial.
              </p>
              <p className="font-mono text-[11px] text-[#111827]">
                Estimado actual: {deliveryEstimate.estimatedDateText}
              </p>
            </div>
          )}

          {activeInfoTab === 'reviews' && (
            <div
              role="tabpanel"
              className="p-4 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3"
            >
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[#111827]">
                  Calificación verificada: ★ {activeProduct.rating.toFixed(1)} / 5 ({activeProduct.reviewCount} opiniones)
                </p>
                <p className="text-xs text-[#525252]">
                  Consulta el histograma por estrellas, resumen automático y preguntas directas a {officialStore.name}.
                </p>
              </div>
              <ActionButton
                variant="secondary"
                surface="light"
                size="sm"
                onClick={() => scrollToSection('wecom-pdp-opiniones')}
              >
                Ir a Opiniones
              </ActionButton>
            </div>
          )}
        </div>

        {/* 1. Información Adicional con Acordeón Mostrar más / Mostrar menos */}
        <section
          aria-label="Información adicional"
          className="rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-5 sm:p-6 space-y-3"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-[#111827]">
              Información adicional
            </h2>
            <button
              type="button"
              aria-expanded={isAdditionalInfoOpen}
              onClick={() => {
                haptics.tick();
                setIsAdditionalInfoOpen((prev) => !prev);
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#045743] hover:underline cursor-pointer"
            >
              <span>{isAdditionalInfoOpen ? 'Mostrar menos' : 'Mostrar más'}</span>
              {isAdditionalInfoOpen ? (
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <p className="text-xs sm:text-sm leading-relaxed text-[#525252]">
            {activeProduct.description}
          </p>

          {isAdditionalInfoOpen && (
            <div className="pt-3 border-t border-[#E5E7EB] grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#525252] leading-relaxed">
              <div className="space-y-1.5">
                <p className="font-semibold text-[#111827]">
                  Curaduría y control de calidad WECOM
                </p>
                <p>
                  Despachado directamente desde {officialStore.name} ({officialStore.city}) con empaque sellado y código Escrow de verificación presencial al momento de entrega en {municipality}.
                </p>
              </div>
              <div className="space-y-1.5">
                <p className="font-semibold text-[#111827]">
                  Notas de desempeño y compatibilidad
                </p>
                <ul className="space-y-1">
                  {activeProduct.specs.map((item) => (
                    <li key={item}>· {item}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </section>

        {/* 2. Especificaciones en Tabla Arquitectónica de 2 Columnas (#F9FAFB / #FFFFFF) */}
        <section
          aria-label="Especificaciones técnicas"
          className="space-y-3"
        >
          <h2 className="text-lg font-semibold tracking-tight text-[#111827]">
            Especificaciones
          </h2>
          <div className="rounded-2xl border border-[#E5E7EB] overflow-hidden">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <tbody>
                {specRows.map((row, idx) => (
                  <tr
                    key={row.label}
                    className={
                      idx % 2 === 0 ? 'bg-[#F9FAFB]' : 'bg-[#FFFFFF]'
                    }
                  >
                    <th
                      scope="row"
                      className="w-2/5 sm:w-1/3 px-4 py-3 font-semibold text-[#111827] border-b border-[#E5E7EB] align-top"
                    >
                      {row.label}
                    </th>
                    <td className="px-4 py-3 text-[#525252] border-b border-[#E5E7EB]">
                      {row.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. Devolver es fácil y gratis (Colombia — Ley 1480 de 2011 y Ley 2439 de 2024) */}
        <section
          id="wecom-pdp-returns"
          aria-label="Devolver es fácil y gratis en Colombia"
          className="space-y-3"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-tight text-[#111827]">
              Devolver es fácil y gratis
            </h2>
            <span className="text-[11px] font-mono text-[#045743] font-semibold">
              Protección al consumidor · Colombia
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <article className="p-5 rounded-2xl bg-[#F8F8F8] border border-[#E5E7EB] space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#111827]">
                <RotateCcw className="w-4 h-4 text-[#045743]" aria-hidden="true" />
                <span>5 días hábiles de retracto legal</span>
              </div>
              <p className="text-xs leading-relaxed text-[#525252]">
                Conforme al art. 47 de la Ley 1480 de 2011 en armonía con el art. 3 de la Ley 2439 de 2024, puedes ejercer tu derecho de retracto dentro de los 5 días hábiles siguientes a la entrega, siempre que el producto permanezca sin uso, con sellos intactos y en su empaque original.
              </p>
            </article>

            <article className="p-5 rounded-2xl bg-[#F8F8F8] border border-[#E5E7EB] space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#111827]">
                <ShieldCheck className="w-4 h-4 text-[#045743]" aria-hidden="true" />
                <span>30 días para devolución por garantía</span>
              </div>
              <p className="text-xs leading-relaxed text-[#525252]">
                Cuentas con 30 días calendario para cambios o devoluciones por falla técnica o defecto de fábrica cubiertos por Custodia Escrow WECOM. Excepciones legales: no aplica retracto en productos de uso personal, cuidado e higiene o consumibles con sellos abiertos.
              </p>
            </article>
          </div>
        </section>
      </div>

      {/* ZONA 3: 3 Carruseles Horizontales con CSS Scroll Snap (Envueltos en ModuleErrorBoundary) */}
      <ModuleErrorBoundary moduleName="Carruseles de Descubrimiento PDP">
        <PdpScrollSnapCarousel
          eyebrow="Tendencia entre compradores"
          title="Varias personas después miran"
          products={discoveryCarousels.oftenViewedNext}
          getRemainingStock={getRemainingStock}
          onSelectProduct={handleCarouselSelectProduct}
          onQuickAdd={handleCarouselQuickAdd}
        />

        <PdpScrollSnapCarousel
          eyebrow="Completa el set · Misma línea"
          title="Más opciones similares"
          products={discoveryCarousels.similarOptions}
          getRemainingStock={getRemainingStock}
          onSelectProduct={handleCarouselSelectProduct}
          onQuickAdd={handleCarouselQuickAdd}
        />

        <PdpScrollSnapCarousel
          eyebrow="Curaduría personalizada WECOM"
          title="También podría interesarte"
          products={discoveryCarousels.alsoInterested}
          getRemainingStock={getRemainingStock}
          onSelectProduct={handleCarouselSelectProduct}
          onQuickAdd={handleCarouselQuickAdd}
        />
      </ModuleErrorBoundary>

      {/* Vistos recientemente en PDP */}
      <RecentlyViewedRail
        catalogProducts={catalogProducts}
        excludeProductId={activeProduct.id}
        onSelectProduct={(_catId, prodId) => {
          const target = catalogProducts.find((p) => p.id === prodId);
          if (target) handleCarouselSelectProduct(target);
        }}
      />

      {/* ZONA 4: Opiniones de este producto (Histograma clickeable + Resumen Automático + Nueva reseña sanitizada) */}
      <div
        style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 520px' }}
        className="relative z-10 max-w-[1440px] w-full mx-auto pt-4"
      >
        <ProductReviewsSection
          product={activeProduct}
          surface="light"
          sectionId="wecom-pdp-opiniones"
          onOpenQuestion={() => {
            haptics.tap();
            setIsNegotiationOpen(true);
          }}
        />
      </div>

      {/* ZONA MÓVIL (390×844): Barra Inferior Sticky en Zona del Pulgar */}
      <div className="md:hidden sticky bottom-0 z-30 -mx-4 mt-2 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[#FFFFFF]/95 backdrop-blur-sm border-t border-[#E5E7EB] text-[#111827] shadow-[0_-8px_24px_rgba(17,24,39,0.08)]">
        <div className="flex items-center gap-2.5">
          <div className="pr-1 shrink-0 tabular-nums">
            <p className="text-[10px] font-mono text-[#525252]">Total COP</p>
            <p className="text-sm font-bold text-[#111827]">
              {formatCOP(dynamicTotal)}
            </p>
          </div>

          <ActionButton
            variant="primary"
            surface="light"
            size="md"
            disabled={remaining <= 0}
            onClick={handleDropInBasket}
            className="flex-1 min-h-[44px] bg-[#C84B28] border-[#C84B28] hover:bg-[#B13D1D] text-white"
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
            className="min-h-[44px]"
          >
            <span>{validLock ? 'Oferta' : 'Ofertar'}</span>
          </ActionButton>
        </div>
      </div>

      {/* Mini-barra Sticky Desktop al hacer scroll debajo del Buy Box */}
      {showStickyDesktopBar && (
        <div
          data-testid="pdp-sticky-desktop-bar"
          className="hidden md:flex fixed bottom-4 left-1/2 -translate-x-1/2 z-30 items-center gap-4 px-4 py-2.5 rounded-2xl bg-[#FFFFFF]/95 backdrop-blur-md border border-[#E5E7EB] shadow-xl max-w-2xl w-[92%]"
        >
          <div className="w-10 h-10 rounded-lg bg-[#F7F7F7] overflow-hidden shrink-0">
            <ResilientImage
              src={displayedImage}
              alt={cleanTitle}
              fallbackTitle={activeProduct.shortLabel}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#111827] truncate">
              {cleanTitle}
            </p>
            <p className="text-[11px] font-mono text-[#525252] truncate tabular-nums">
              {activeVariant?.label} · {formatCOP(dynamicTotal)} COP
            </p>
          </div>
          <ActionButton
            variant="primary"
            surface="light"
            size="sm"
            disabled={remaining <= 0}
            onClick={handleDropInBasket}
            className="bg-[#C84B28] border-[#C84B28] hover:bg-[#B13D1D] text-white shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{remaining <= 0 ? 'Sin stock' : 'Agregar a tu bolsa'}</span>
          </ActionButton>
        </div>
      )}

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
