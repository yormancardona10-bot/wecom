import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  ExternalLink,
  MapPin,
  MessageSquare,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Tag,
  Truck,
  X,
} from 'lucide-react';
import { CATEGORIES, COUPONS, PRODUCTS, formatCOP } from '../data/catalog';
import {
  OFFICIAL_STORES,
  filterProductsByOfficialStore,
  getOfficialStoreById,
} from '../data/officialStores';
import {
  dbRecordToProduct,
  wecomDb,
  type DbProductRecord,
} from '../db/wecomDb';
import type {
  CategoryId,
  OfficialStoreId,
  StoreProfileRecord,
  StorePromotionRecord,
} from '../types/store';
import { haptics } from '../utils/haptics';
import { sanitizeExternalUrl } from '../utils/securitySanitizer';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';

export interface StorefrontViewProps {
  storeId: OfficialStoreId | string;
  onBackToStore: () => void;
  onInspectProduct: (categoryId: CategoryId, productId: string) => void;
  onAddToCart: (productId: string, variantId: string, quantity: number) => void;
  onOpenMessages: (storeId: OfficialStoreId) => void;
  onApplyCoupon?: (code: string) => void;
}

interface StoreCoupon {
  code: string;
  label: string;
  minOrderCop: number;
}

const FALLBACK_COUPON_CODES = ['WECOM30', 'VELOZA20'] as const;

export function StorefrontView({
  storeId,
  onBackToStore,
  onInspectProduct,
  onAddToCart,
  onOpenMessages,
  onApplyCoupon,
}: StorefrontViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryId | 'all'>('all');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const storeRows = useLiveQuery(
    () => wecomDb.stores.toArray(),
    [],
    [] as StoreProfileRecord[]
  );
  const productRows = useLiveQuery(
    () => wecomDb.products.toArray(),
    [],
    [] as DbProductRecord[]
  );
  const promotionRows = useLiveQuery(
    () => wecomDb.promotions.toArray(),
    [],
    [] as StorePromotionRecord[]
  );

  const officialStore =
    getOfficialStoreById(storeId) ??
    OFFICIAL_STORES.find((store) => store.name === storeId) ??
    OFFICIAL_STORES[0];

  const storeProfile =
    storeRows.find((row) => row.id === storeId) ??
    storeRows.find((row) => row.id === officialStore.id);

  const liveProducts = useMemo(
    () =>
      productRows.length > 0
        ? productRows.map(dbRecordToProduct)
        : PRODUCTS,
    [productRows]
  );

  const storeProducts = useMemo(
    () => filterProductsByOfficialStore(liveProducts, officialStore.id),
    [liveProducts, officialStore.id]
  );

  const storeCoupons = useMemo<StoreCoupon[]>(() => {
    const fromDb = promotionRows
      .filter((promo) => promo.active && promo.storeId === officialStore.id)
      .map((promo) => ({
        code: promo.code,
        label:
          promo.discountType === 'percent'
            ? `${promo.value}% de descuento`
            : `${formatCOP(promo.value)} de descuento`,
        minOrderCop: promo.minOrderCop,
      }));

    if (fromDb.length > 0) {
      return fromDb.sort((a, b) => a.code.localeCompare(b.code));
    }

    return FALLBACK_COUPON_CODES.map((code) => {
      const coupon = COUPONS[code];
      return {
        code,
        label: `${coupon.discountPercent}% de descuento`,
        minOrderCop: coupon.minOrder,
      };
    });
  }, [promotionRows, officialStore.id]);

  const availableCategories = useMemo(() => {
    const ids = new Set<CategoryId>(
      storeProducts.map((product) => product.categoryId)
    );
    return CATEGORIES.filter((category) => ids.has(category.id));
  }, [storeProducts]);

  const rating = useMemo(() => {
    if (storeProducts.length === 0) return 4.8;
    const total = storeProducts.reduce((sum, product) => sum + product.rating, 0);
    return Number((total / storeProducts.length).toFixed(1));
  }, [storeProducts]);

  const reviewCount = storeProducts.reduce(
    (sum, product) => sum + product.reviewCount,
    0
  );
  const soldCount = storeProducts.reduce(
    (sum, product) => sum + product.soldCount,
    0
  );

  const normalizedSearch = searchTerm.trim().toLocaleLowerCase('es-CO');
  const visibleProducts = storeProducts.filter((product) => {
    const matchesCategory =
      activeCategory === 'all' || product.categoryId === activeCategory;
    const categoryName =
      CATEGORIES.find((category) => category.id === product.categoryId)?.name ??
      '';
    const matchesSearch =
      normalizedSearch.length === 0 ||
      [product.name, product.shortLabel, product.code, categoryName]
        .join(' ')
        .toLocaleLowerCase('es-CO')
        .includes(normalizedSearch);
    return matchesCategory && matchesSearch;
  });

  const location = storeProfile?.municipality ?? officialStore.city;
  const neighborhood = storeProfile?.neighborhood;
  const safeWebsiteUrl = storeProfile?.websiteUrl
    ? sanitizeExternalUrl(storeProfile.websiteUrl)
    : null;
  const dispatchPromise =
    storeProfile?.dispatchPromise ?? `Despacho nacional en ${officialStore.dispatchSla}`;

  const clearFilters = () => {
    haptics.tick();
    setSearchTerm('');
    setActiveCategory('all');
  };

  const copyCoupon = async (code: string) => {
    haptics.tap();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      } else {
        const helper = document.createElement('textarea');
        helper.value = code;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
      }
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((current) => (current === code ? null : current));
      }, 1800);
    } catch {
      setCopiedCode(null);
    }
  };

  return (
    <section
      aria-label={`Vitrina de ${officialStore.name}`}
      className="flex-1 bg-[#FFFFFF] text-[#1A1816] border-t border-[#E5E5E5]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <header className="space-y-5 border-b border-[#1C1917]/12 pb-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    haptics.tick();
                    onBackToStore();
                  }}
                  className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#57534E] hover:text-[#1A1816] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Volver a la vitrina</span>
                </button>
                <span className="text-[#1C1917]/20" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-[#045743]/25 bg-[#045743]/10 text-[#045743] font-mono text-[11px] font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Comercio verificado en Antioquia</span>
                </span>
                <span className="px-2 py-0.5 rounded border border-[#1C1917]/12 bg-white font-mono text-[11px] text-[#57534E]">
                  {officialStore.badgeLabel}
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="w-3 h-3 rounded-full shrink-0 ring-1 ring-[#1C1917]/12"
                  style={{ backgroundColor: officialStore.accentHex }}
                />
                <h1 className="font-serif text-2xl sm:text-3xl tracking-tight text-[#1A1816]">
                  {storeProfile?.name ?? officialStore.name}
                </h1>
              </div>

              <p className="text-sm text-[#57534E] max-w-[68ch] leading-relaxed">
                {storeProfile?.description ?? officialStore.specialty}
              </p>

              <p className="inline-flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-[#57534E]">
                <MapPin className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                <span>
                  {location}
                  {neighborhood ? ` · ${neighborhood}` : ''}
                </span>
                {safeWebsiteUrl && (
                  <>
                    <span className="text-[#1C1917]/20" aria-hidden="true">·</span>
                    <a
                      href={safeWebsiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#045743] underline underline-offset-2 hover:text-[#033B2E] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#045743]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sitio web / catálogo</span>
                    </a>
                  </>
                )}
                <span className="text-[#1C1917]/20" aria-hidden="true">·</span>
                <span>Escrow protegido WECOM</span>
              </p>
            </div>

            <ActionButton
              variant="primary"
              size="md"
              onClick={() => {
                haptics.tap();
                onOpenMessages(officialStore.id);
              }}
            >
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
              <span>Escribir a la tienda</span>
            </ActionButton>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#1C1917]/12 bg-white divide-x divide-y lg:divide-y-0 divide-[#1C1917]/12">
            <div className="p-3 sm:p-4 flex items-center gap-2.5">
              <Star className="w-4 h-4 shrink-0 fill-[#C84B28] text-[#C84B28]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                  Calificación
                </p>
                <p className="text-sm font-semibold tabular-nums">
                  {rating.toFixed(1)} / 5
                  <span className="ml-1 font-normal text-[#57534E]">
                    ({reviewCount.toLocaleString('es-CO')} reseñas)
                  </span>
                </p>
              </div>
            </div>

            <div className="p-3 sm:p-4 flex items-center gap-2.5">
              <Truck className="w-4 h-4 shrink-0 text-[#045743]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                  Tiempos de entrega
                </p>
                <p className="text-sm font-semibold tabular-nums">
                  {officialStore.dispatchSla}
                </p>
              </div>
            </div>

            <div className="p-3 sm:p-4 flex items-center gap-2.5">
              <Clock className="w-4 h-4 shrink-0 text-[#045743]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                  Tiempo de respuesta
                </p>
                <p className="text-sm font-semibold tabular-nums">
                  {officialStore.responseMedian}
                </p>
              </div>
            </div>

            <div className="p-3 sm:p-4 flex items-center gap-2.5">
              <ShoppingBag className="w-4 h-4 shrink-0 text-[#C84B28]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                  Piezas vendidas
                </p>
                <p className="text-sm font-semibold tabular-nums">
                  {soldCount.toLocaleString('es-CO')} unidades
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-[#1C1917]/12 pt-4">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743]">
              <Tag className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cupones activos de la tienda</span>
            </span>
            <span className="font-mono text-[10px] text-[#57534E]">
              Copia el código con un clic
            </span>

            <div className="flex flex-wrap gap-2 w-full pt-1">
              {storeCoupons.map((coupon) => {
                const isCopied = copiedCode === coupon.code;
                return (
                  <div
                    key={coupon.code}
                    className="inline-flex items-stretch rounded border border-dashed border-[#C84B28]/45 bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => void copyCoupon(coupon.code)}
                      aria-label={`Copiar cupón ${coupon.code}`}
                      title={`Copiar ${coupon.code}`}
                      className="inline-flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-[#C84B28]/[0.06] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C84B28]"
                    >
                      <span className="font-mono text-xs font-bold tracking-widest tabular-nums text-[#C84B28]">
                        {coupon.code}
                      </span>
                      {isCopied ? (
                        <Check className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[#57534E]" aria-hidden="true" />
                      )}
                    </button>
                    <span className="hidden sm:inline-flex items-center border-l border-dashed border-[#C84B28]/30 px-3 text-[11px] text-[#57534E]">
                      {coupon.label}
                      {coupon.minOrderCop > 0
                        ? ` · mín. ${formatCOP(coupon.minOrderCop)} COP`
                        : ' · sin mínimo'}
                    </span>
                    {onApplyCoupon && (
                      <ActionButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          haptics.tap();
                          onApplyCoupon(coupon.code);
                        }}
                        aria-label={`Aplicar cupón ${coupon.code}`}
                        className="rounded-none border-l border-[#C84B28]/30 !min-h-0 !px-2.5 !py-1.5 text-[11px] text-[#045743]"
                      >
                        Aplicar
                      </ActionButton>
                    )}
                  </div>
                );
              })}
            </div>

            <p className="text-[11px] text-[#57534E] tabular-nums">
              {dispatchPromise} · Respuesta {officialStore.responseMedian}
            </p>
          </div>
        </header>

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="relative w-full lg:max-w-sm">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#57534E]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Buscar piezas de esta tienda"
              aria-label="Buscar piezas de esta tienda"
              className="w-full rounded border border-[#1C1917]/15 bg-white py-2.5 pl-10 pr-9 text-sm text-[#1A1816] placeholder:text-[#57534E]/70 focus:outline-none focus:border-[#045743]"
            />
            {searchTerm.length > 0 && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded text-[#57534E] hover:text-[#1A1816] hover:bg-[#1C1917]/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ActionButton
              variant="pill-filter"
              active={activeCategory === 'all'}
              onClick={() => {
                haptics.tick();
                setActiveCategory('all');
              }}
              aria-pressed={activeCategory === 'all'}
            >
              Todas las piezas
            </ActionButton>
            {availableCategories.map((category) => (
              <ActionButton
                key={category.id}
                variant="pill-filter"
                active={activeCategory === category.id}
                onClick={() => {
                  haptics.tick();
                  setActiveCategory(category.id);
                }}
                aria-pressed={activeCategory === category.id}
              >
                {category.name}
              </ActionButton>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-b border-[#1C1917]/12 pb-3">
          <p className="font-mono text-[11px] text-[#57534E] tabular-nums">
            {visibleProducts.length} de {storeProducts.length} piezas ·{' '}
            {officialStore.name}
          </p>
          {(searchTerm.length > 0 || activeCategory !== 'all') && (
            <ActionButton variant="ghost" size="sm" onClick={clearFilters}>
              Limpiar filtros
            </ActionButton>
          )}
        </div>

        {visibleProducts.length === 0 ? (
          <div className="border border-[#1C1917]/12 bg-white p-10 text-center space-y-3">
            <Package className="w-8 h-8 mx-auto text-[#57534E]" aria-hidden="true" />
            <h2 className="text-lg font-semibold">
              No encontramos piezas con esos filtros
            </h2>
            <p className="text-sm text-[#57534E]">
              Prueba con otra palabra o vuelve a ver todas las piezas de la tienda.
            </p>
            <ActionButton variant="primary" size="sm" onClick={clearFilters}>
              Ver todas las piezas
            </ActionButton>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border border-[#1C1917]/12 bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#1C1917]/12">
            {visibleProducts.map((product) => {
              const category =
                CATEGORIES.find((item) => item.id === product.categoryId) ??
                CATEGORIES[0];
              const defaultVariant =
                product.variants.find((variant) => variant.stock > 0) ??
                product.variants[0];

              return (
                <article
                  key={product.id}
                  className="p-5 flex flex-col gap-4 hover:bg-[#F8F8F8] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      onInspectProduct(product.categoryId, product.id);
                    }}
                    aria-label={`Inspeccionar ${product.name}`}
                    className="relative aspect-square w-full overflow-hidden rounded border border-[#E5E5E5] bg-[#F7F7F7] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#045743]"
                  >
                    <ResilientImage
                      src={product.image}
                      alt={product.imageAlt || product.name}
                      fallbackTitle={product.shortLabel}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#1A1816] text-[#FFFFFF] font-mono text-[10px] font-semibold tabular-nums">
                      -{product.discountPercent}%
                    </span>
                  </button>

                  <div className="flex-1 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] uppercase tracking-widest text-[#045743]">
                          {category.number} · {category.name}
                        </p>
                        <h2 className="text-base font-semibold leading-snug truncate">
                          {product.shortLabel}
                        </h2>
                        <p className="font-mono text-[10px] text-[#57534E] tabular-nums">
                          {product.code}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-[#57534E] shrink-0">
                        <Star className="w-3 h-3 fill-[#C84B28] text-[#C84B28]" aria-hidden="true" />
                        {product.rating.toFixed(1)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-lg font-bold text-[#C84B28] tabular-nums">
                        {formatCOP(product.price)} COP
                      </span>
                      <span className="text-xs text-[#57534E] line-through tabular-nums">
                        {formatCOP(product.originalPrice)} COP
                      </span>
                    </div>

                    <p className="font-mono text-[10px] text-[#57534E] tabular-nums">
                      {product.soldCount.toLocaleString('es-CO')} vendidos ·{' '}
                      {defaultVariant?.label ?? 'Edición estándar'}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#1C1917]/12 flex flex-wrap items-center gap-2">
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        haptics.tap();
                        onInspectProduct(product.categoryId, product.id);
                      }}
                    >
                      Inspeccionar
                    </ActionButton>
                    <ActionButton
                      variant="primary"
                      size="sm"
                      disabled={!defaultVariant}
                      onClick={() => {
                        haptics.success();
                        onAddToCart(
                          product.id,
                          defaultVariant?.id ?? `${product.id}-v1`,
                          1
                        );
                      }}
                    >
                      <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                      Agregar
                    </ActionButton>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
