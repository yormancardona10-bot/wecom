import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  Flame,
  Heart,
  Layers,
  LayoutGrid,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sprout,
  Star,
  Store,
  Tag,
  TrendingUp,
  User,
  X,
  Zap,
} from 'lucide-react';
import { m, useReducedMotion } from 'motion/react';
import {
  DEPARTMENTS,
  FREE_SHIPPING_THRESHOLD,
  PRODUCTS,
  TIER_2_EXTRA_DISCOUNT_THRESHOLD,
  TIER_3_MYSTERY_BOX_THRESHOLD,
  formatCOP,
} from '../data/catalog';
import { getOfficialStoreById } from '../data/officialStores';
import { useScrollDirection } from '../hooks/useScrollDirection';
import { useLightweightMode } from '../hooks/useLightweightMode';
import type {
  AuthSession,
  CategoryId,
  DepartmentId,
  OfficialStoreId,
  Product,
  QuickFilterType,
} from '../types/store';
import { formatEditorialTitle } from '../utils/catalogFormatters';
import { getEffectiveProductPrice } from '../utils/catalogFiltering';
import type {
  SortOptionId,
  SubfilterFacet,
  SubfilterId,
} from '../utils/subcategoryFilters';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';
import { AnimatedCount } from './ui/AnimatedNumber';

export interface UnifiedHeaderBarConfig {
  facets: SubfilterFacet[];
  activeSubfilter: SubfilterId;
  sortBy: SortOptionId;
  selectedCollectionId: CategoryId | 'all';
  onSelectSubfilter: (id: SubfilterId) => void;
  onChangeSort: (sort: SortOptionId) => void;
  onSelectCollection: (catId: CategoryId | 'all') => void;
}

interface CompactHeaderProps {
  query: string;
  quickFilter: QuickFilterType;
  selectedStoreId?: OfficialStoreId | null;
  activeDepartment?: DepartmentId;
  bestBrandsOnly?: boolean;
  pricingMode?: 'detal' | 'mayorista';
  catalogProducts?: Product[];
  recentlyViewedProducts?: Product[];
  isCategoryContext?: boolean;
  contextBreadcrumb?: string;
  points: number;
  pendingRewardsCount?: number;
  favoritesCount?: number;
  cartCount: number;
  subtotal: number;
  authSession?: AuthSession | null;
  unreadMessagesCount?: number;
  unifiedBar?: UnifiedHeaderBarConfig;
  onGoHome: () => void;
  onQueryChange?: (nextQuery: string) => void;
  onSelectDepartment?: (dept: DepartmentId) => void;
  onToggleBestBrands?: () => void;
  onSelectBrand?: (brand: string) => void;
  onSelectProduct?: (categoryId: CategoryId, productId: string) => void;
  onOpenToolsMenu: () => void;
  onOpenOfficialStores: () => void;
  onOpenSearchPalette: () => void;
  onOpenRewardsHub: () => void;
  onOpenWatchlist?: () => void;
  onOpenProfile: () => void;
  onOpenAuthPortal?: () => void;
  onOpenMessages?: () => void;
  onOpenMerchantWorkspace?: () => void;
  onLogout?: () => void;
  onOpenCart: () => void;
  onFilterChange: (f: QuickFilterType) => void;
}

const FILTER_OPTIONS: Array<{
  id: QuickFilterType;
  label: string;
  Icon: typeof LayoutGrid;
  accentText: string;
  accentBar: string;
  iconMotionClass: string;
  hideInCategoryContext?: boolean;
}> = [
  {
    id: 'all',
    label: 'Todo WECOM',
    Icon: LayoutGrid,
    accentText: 'text-[#9A7422]',
    accentBar: 'bg-[#C49A45]',
    iconMotionClass: 'group-hover:scale-110 group-hover:rotate-6',
  },
  {
    id: 'tech',
    label: 'Tech & Electro',
    Icon: Cpu,
    accentText: 'text-[#1D4ED8]',
    accentBar: 'bg-[#1A1816]',
    iconMotionClass: 'group-hover:scale-110 group-hover:-rotate-6',
  },
  {
    id: 'living',
    label: 'Hogar & Botánica',
    Icon: Sprout,
    accentText: 'text-[#045743]',
    accentBar: 'bg-[#045743]',
    iconMotionClass: 'group-hover:scale-110 group-hover:rotate-6',
  },
  {
    id: 'top',
    label: 'Top Ventas',
    Icon: TrendingUp,
    accentText: 'text-[#C84B28]',
    accentBar: 'bg-[#C84B28]',
    iconMotionClass: 'group-hover:translate-x-0.5 group-hover:-translate-y-0.5',
  },
  {
    id: 'under49',
    label: '< $50.000',
    Icon: Tag,
    accentText: 'text-[#9A7422]',
    accentBar: 'bg-[#C49A45]',
    iconMotionClass: 'group-hover:-rotate-12 group-hover:scale-105',
    hideInCategoryContext: true,
  },
  {
    id: 'flash',
    label: 'Relámpago',
    Icon: Zap,
    accentText: 'text-[#C84B28]',
    accentBar: 'bg-[#C84B28]',
    iconMotionClass: 'group-hover:scale-110 group-hover:rotate-6',
    hideInCategoryContext: true,
  },
];

export function CompactHeader({
  query,
  quickFilter,
  selectedStoreId = null,
  activeDepartment = 'all',
  bestBrandsOnly = false,
  pricingMode = 'detal',
  catalogProducts = PRODUCTS,
  recentlyViewedProducts = [],
  isCategoryContext = false,
  points,
  pendingRewardsCount = 0,
  favoritesCount = 0,
  cartCount,
  subtotal,
  authSession = null,
  unreadMessagesCount = 0,
  onGoHome,
  onQueryChange,
  onSelectDepartment,
  onToggleBestBrands,
  onSelectBrand,
  onSelectProduct,
  onOpenToolsMenu,
  onOpenOfficialStores,
  onOpenSearchPalette,
  onOpenRewardsHub,
  onOpenWatchlist,
  onOpenProfile,
  onOpenAuthPortal,
  onOpenMessages,
  onOpenMerchantWorkspace,
  onLogout,
  onOpenCart,
  onFilterChange,
}: CompactHeaderProps) {
  const [secondsLeft, setSecondsLeft] = useState(8049);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [draftQuery, setDraftQuery] = useState(query);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const { isHidden } = useScrollDirection(8);
  const { isLightweight2D, toggleLightweight2D } = useLightweightMode();
  const prefersReducedMotion = useReducedMotion();
  const filterNavRef = useRef<HTMLElement>(null);
  const dragScrollRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScrollLeft: 0, moved: false });
  const suppressNextClickRef = useRef(false);
  const [scrollState, setScrollState] = useState({
    canLeft: false,
    canRight: false,
    overflows: false,
  });

  useEffect(() => {
    setDraftQuery(query);
  }, [query]);

  useEffect(() => {
    if (!isSearchFocused) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(e.target as Node)
      ) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isSearchFocused]);

  const activeSearchTerm = (onQueryChange ? draftQuery : query).trim();
  const searchLower = activeSearchTerm.toLowerCase();

  const liveSearchPreview = useMemo(() => {
    if (!searchLower) {
      return {
        matchedProducts: [] as Product[],
        matchedDepartments: [] as typeof DEPARTMENTS,
        matchedBrands: [] as string[],
      };
    }

    const matchedProducts = catalogProducts
      .filter((p) => {
        if (p.paused) return false;
        const segmentText = p.segment ? `${p.segment} ${p.segment.replace(/-/g, ' ')}` : '';
        const hay = `${p.brand ?? ''} ${p.name} ${p.shortLabel} ${p.department ?? ''} ${segmentText} ${p.concentrationType ?? ''} ${p.olfactiveFamily ?? ''} ${(p.olfactiveNotes ?? []).join(' ')} ${p.specs.join(' ')} ${p.description}`.toLowerCase();
        return hay.includes(searchLower);
      })
      .slice(0, 5);

    const matchedDepartments = DEPARTMENTS.filter((d) =>
      d.label.toLowerCase().includes(searchLower)
    ).slice(0, 3);

    const brandSet = new Set<string>();
    for (const p of catalogProducts) {
      if (p.brand && p.brand.toLowerCase().includes(searchLower)) {
        brandSet.add(p.brand);
      }
    }

    return {
      matchedProducts,
      matchedDepartments,
      matchedBrands: Array.from(brandSet).slice(0, 3),
    };
  }, [catalogProducts, searchLower]);

  const updateScrollState = useCallback(() => {
    const el = filterNavRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    const overflows = maxScroll > 2;
    const canLeft = overflows && el.scrollLeft > 4;
    const canRight = overflows && el.scrollLeft < maxScroll - 4;
    setScrollState((prev) =>
      prev.canLeft === canLeft &&
      prev.canRight === canRight &&
      prev.overflows === overflows
        ? prev
        : { canLeft, canRight, overflows }
    );
  }, []);

  useEffect(() => {
    const el = filterNavRef.current;
    if (!el) return;
    updateScrollState();

    const onScroll = () => updateScrollState();
    el.addEventListener('scroll', onScroll, { passive: true });

    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 2) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (delta === 0) return;
      e.preventDefault();
      e.stopPropagation();
      el.scrollLeft += delta;
      updateScrollState();
    };
    el.addEventListener('wheel', onWheel, { passive: false });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => updateScrollState());
      ro.observe(el);
    }
    window.addEventListener('resize', updateScrollState);

    return () => {
      el.removeEventListener('scroll', onScroll);
      el.removeEventListener('wheel', onWheel);
      ro?.disconnect();
      window.removeEventListener('resize', updateScrollState);
    };
  }, [updateScrollState, isCategoryContext, quickFilter]);

  const scrollFilterBy = useCallback((direction: -1 | 1) => {
    const el = filterNavRef.current;
    if (!el) return;
    const step = Math.max(180, Math.round(el.clientWidth * 0.6));
    if (typeof el.scrollBy === 'function') {
      el.scrollBy({ left: direction * step, behavior: 'smooth' });
    } else {
      el.scrollLeft += direction * step;
    }
  }, []);

  const handlePointerUpOrCancel = useCallback(() => {
    if (dragScrollRef.current.moved) {
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 80);
    }
    dragScrollRef.current.active = false;
    dragScrollRef.current.moved = false;
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 8049));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const hours = String(Math.floor(secondsLeft / 3600)).padStart(2, '0');
  const mins = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const nextThreshold =
    subtotal < FREE_SHIPPING_THRESHOLD
      ? FREE_SHIPPING_THRESHOLD
      : subtotal < TIER_2_EXTRA_DISCOUNT_THRESHOLD
        ? TIER_2_EXTRA_DISCOUNT_THRESHOLD
        : TIER_3_MYSTERY_BOX_THRESHOLD;
  const progressPct = Math.min(
    100,
    Math.round((subtotal / nextThreshold) * 100)
  );
  const activeStore = getOfficialStoreById(selectedStoreId);

  const visibleFilterOptions = isCategoryContext
    ? FILTER_OPTIONS.filter((opt) => !opt.hideInCategoryContext)
    : FILTER_OPTIONS;

  const showLiveDropdown = isSearchFocused && activeSearchTerm.length > 0;

  return (
    <header className="sticky top-0 z-30 w-full bg-[#FFFFFF]">
      {/* NIVEL 1: Barra Principal Sticky sobre #FFFFFF con buscador instantáneo */}
      <div className="relative z-30 h-14 w-full min-w-0 bg-[#FFFFFF]/95 backdrop-blur-md border-b border-[#E6E6E2] px-2.5 sm:px-5 lg:px-6 flex items-center justify-between gap-2 sm:gap-3">
        {/* Izquierda: Menú móvil + Wordmark editorial */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onOpenToolsMenu}
            aria-label="Abrir índice y herramientas WECOM"
            className="md:hidden h-10 w-10 min-h-[40px] min-w-[40px] rounded-xl p-0 hover:no-underline"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </ActionButton>

          <button
            type="button"
            onClick={onGoHome}
            className="group h-10 sm:h-9 px-1.5 flex items-center gap-2 shrink-0 cursor-pointer rounded-xl transition-opacity duration-150 hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
          >
            <span className="font-extrabold text-sm tracking-[0.2em] text-[#1A1816] uppercase">
              WECOM
            </span>
            <span className="hidden xl:inline text-[11px] font-medium text-[#57534E] border-l border-[#E6E6E2] pl-2 group-hover:text-[#1A1816] transition-colors">
              Edición Oficial
            </span>
          </button>
        </div>

        {/* Centro: Buscador integrado con vista previa instantánea */}
        <div
          ref={searchBoxRef}
          className="relative flex-1 max-w-md xl:max-w-lg min-w-0"
        >
          <div className="h-10 sm:h-9 w-full min-w-0 overflow-hidden px-2.5 sm:px-3 rounded-xl bg-[#F8F9FA] focus-within:bg-[#FFFFFF] border border-[#E6E6E2] focus-within:border-[#1A1816] focus-within:shadow-xs flex items-center gap-1.5 sm:gap-2 transition-all">
            <Search
              className="w-3.5 h-3.5 text-[#57534E] shrink-0"
              aria-hidden="true"
            />
            <input
              type="search"
              value={onQueryChange ? draftQuery : query}
              onFocus={() => setIsSearchFocused(true)}
              onChange={(e) => {
                const val = e.target.value;
                setDraftQuery(val);
                setIsSearchFocused(true);
                onQueryChange?.(val);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setIsSearchFocused(false);
                  (e.currentTarget as HTMLInputElement).blur();
                } else if (e.key === 'Enter' && !onQueryChange) {
                  onOpenSearchPalette();
                }
              }}
              aria-label="Buscar productos, marcas o categorías en WECOM"
              placeholder="Buscar perfumes, marcas, tech..."
              className="flex-1 min-w-0 w-0 bg-transparent text-xs text-[#1A1816] placeholder:text-[#57534E] focus:outline-none"
            />
            {activeSearchTerm && (
              <button
                type="button"
                onClick={() => {
                  setDraftQuery('');
                  onQueryChange?.('');
                }}
                aria-label="Limpiar búsqueda"
                className="w-6 h-6 rounded-full hover:bg-[#E6E6E2]/70 text-[#57534E] hover:text-[#1A1816] inline-flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-offset-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSearchPalette}
              aria-label="Abrir paleta de comandos rápida"
              title="Búsqueda rápida (Ctrl+K)"
              className="hidden lg:inline-flex items-center justify-center h-6 px-2 rounded-md bg-[#FFFFFF] border border-[#E6E6E2] hover:border-[#1A1816]/45 hover:text-[#1A1816] text-[10px] font-mono font-semibold text-[#57534E] whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-offset-0"
            >
              Ctrl+K
            </button>
          </div>

          {showLiveDropdown && (
            <div
              role="region"
              aria-label="Vista previa de resultados"
              data-testid="live-search-preview"
              data-lenis-prevent
              className="fixed inset-x-3 top-[60px] sm:inset-x-auto sm:top-[calc(100%+6px)] sm:absolute sm:left-0 sm:right-0 z-50 rounded-2xl bg-[#FFFFFF] border border-[#E6E6E2] shadow-[0_20px_48px_-14px_rgba(26,24,22,0.22)] max-h-[75dvh] overflow-y-auto p-3 space-y-3"
            >
              {liveSearchPreview.matchedProducts.length === 0 &&
              liveSearchPreview.matchedDepartments.length === 0 &&
              liveSearchPreview.matchedBrands.length === 0 ? (
                <div className="space-y-3 p-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E6E6E2]">
                    <p className="text-xs font-medium text-[#57534E]">
                      Sin resultados para <strong className="text-[#1A1816]">“{activeSearchTerm}”</strong>
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftQuery('');
                        onQueryChange?.('');
                        setIsSearchFocused(false);
                      }}
                      className="min-h-[32px] px-3 rounded-lg bg-[#1A1816] text-white text-xs font-semibold hover:bg-[#C84B28] transition-colors cursor-pointer"
                    >
                      Limpiar búsqueda
                    </button>
                  </div>

                  {recentlyViewedProducts.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E] inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                        <span>Vistos recientemente</span>
                      </p>
                      <div className="space-y-1">
                        {recentlyViewedProducts.slice(0, 3).map((prod) => {
                          const { cleanTitle } = formatEditorialTitle(prod.name);
                          const effective = getEffectiveProductPrice(prod, pricingMode);
                          return (
                            <button
                              key={prod.id}
                              type="button"
                              onClick={() => {
                                setIsSearchFocused(false);
                                onSelectProduct?.(prod.categoryId, prod.id);
                              }}
                              className="w-full p-2 rounded-xl hover:bg-[#F8F9FA] border border-transparent hover:border-[#E6E6E2] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                            >
                              <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#F5F5F2] border border-[#E6E6E2] shrink-0">
                                <ResilientImage
                                  src={prod.image}
                                  alt={prod.imageAlt}
                                  fallbackTitle={cleanTitle}
                                  fallbackBrand={prod.brand}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-[#1A1816] truncate">
                                  {prod.brand ? `${prod.brand} · ` : ''}{cleanTitle}
                                </p>
                                <p className="text-[11px] text-[#57534E] tabular-nums">
                                  ★ {prod.rating.toFixed(1)} · <strong className="text-[#1A1816]">{formatCOP(effective.unitPrice)}</strong>
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {(liveSearchPreview.matchedDepartments.length > 0 ||
                    liveSearchPreview.matchedBrands.length > 0) && (
                    <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-[#E6E6E2]">
                      {liveSearchPreview.matchedDepartments.map((dept) => (
                        <button
                          key={dept.id}
                          type="button"
                          onClick={() => {
                            setDraftQuery('');
                            onQueryChange?.('');
                            setIsSearchFocused(false);
                            onSelectDepartment?.(dept.id);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#F8F9FA] hover:bg-[#1A1816] hover:text-white border border-[#E6E6E2] text-[11px] font-medium text-[#1A1816] transition-colors cursor-pointer"
                        >
                          Depto: {dept.label}
                        </button>
                      ))}
                      {liveSearchPreview.matchedBrands.map((brand) => (
                        <button
                          key={brand}
                          type="button"
                          onClick={() => {
                            setDraftQuery('');
                            onQueryChange?.('');
                            setIsSearchFocused(false);
                            onSelectBrand?.(brand);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#F8F9FA] hover:bg-[#1A1816] hover:text-white border border-[#E6E6E2] text-[11px] font-semibold text-[#045743] transition-colors cursor-pointer"
                        >
                          Marca: {brand}
                        </button>
                      ))}
                    </div>
                  )}

                  {liveSearchPreview.matchedProducts.length > 0 && (
                    <div className="space-y-1">
                      {liveSearchPreview.matchedProducts.map((prod) => {
                        const { cleanTitle } = formatEditorialTitle(prod.name);
                        const effective = getEffectiveProductPrice(prod, pricingMode);
                        return (
                          <button
                            key={prod.id}
                            type="button"
                            onClick={() => {
                              setIsSearchFocused(false);
                              onSelectProduct?.(prod.categoryId, prod.id);
                            }}
                            className="w-full p-2 rounded-xl hover:bg-[#F8F9FA] border border-transparent hover:border-[#E6E6E2] flex items-center gap-3 text-left transition-colors cursor-pointer"
                          >
                            <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#F5F5F2] border border-[#E6E6E2] shrink-0">
                              <ResilientImage
                                src={prod.image}
                                alt={prod.imageAlt}
                                fallbackTitle={cleanTitle}
                                fallbackBrand={prod.brand}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#57534E]">
                                {prod.brand && (
                                  <span className="text-[#1A1816]">{prod.brand}</span>
                                )}
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-0.5 text-[#1A1816] tabular-nums">
                                  <Star className="w-3 h-3 fill-[#C49A45] text-[#C49A45]" aria-hidden="true" />
                                  {prod.rating.toFixed(1)}
                                </span>
                              </div>
                              <p className="text-xs font-semibold text-[#1A1816] truncate">
                                {cleanTitle}
                              </p>
                            </div>
                            <div className="text-right shrink-0 tabular-nums">
                              <p className="text-xs font-bold text-[#1A1816]">
                                {formatCOP(effective.unitPrice)}
                              </p>
                              {pricingMode === 'mayorista' && (
                                <p className="text-[10px] font-medium text-[#045743]">
                                  Mayorista
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Derecha limpia: Puntos + Mensajes + Favoritos + Cuenta + Bolsa */}
        <div className="flex items-center gap-1.5 shrink-0">
          <m.div
            key={points}
            initial={false}
            animate={points > 0 ? { scale: [1, 1.08, 1] } : undefined}
            transition={{ duration: 0.35 }}
            className="shrink-0"
          >
            <ActionButton
              variant="pill-filter"
              size="sm"
              onClick={onOpenRewardsHub}
              title="Abrir Hub de Recompensas, Racha y Raspa y Gana"
              className="relative overflow-hidden h-10 sm:h-9 rounded-xl bg-[#FDECE8] hover:bg-[#FADAD2] text-[#E84A27] border border-[#C49A45]/60 px-2 sm:px-2.5 gap-1.5"
            >
              <Flame className="w-3.5 h-3.5 shrink-0 fill-[#E84A27]" aria-hidden="true" />
              <span className="font-mono text-xs tabular-nums">
                <span className="hidden lg:inline">{hours}:</span>
                {mins}:{secs}
              </span>
              <span className="hidden md:inline text-[#E84A27]/40">·</span>
              <span className="hidden md:inline text-xs font-semibold tabular-nums">
                <AnimatedCount value={points} suffix=" pts" />
              </span>
              {pendingRewardsCount > 0 && (
                <span className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#C49A45] text-[#1A1816] font-mono text-[10px] font-bold leading-none tabular-nums">
                  {pendingRewardsCount} hoy
                </span>
              )}
            </ActionButton>
          </m.div>

          {onOpenMessages && (
            <ActionButton
              variant="ghost"
              size="icon"
              onClick={onOpenMessages}
              aria-label={`Abrir mensajes (${unreadMessagesCount} sin leer)`}
              title="Mensajes directos con tiendas"
              className="relative hidden sm:inline-flex h-9 w-9 min-h-[36px] min-w-[36px] p-0 rounded-xl hover:no-underline shrink-0"
            >
              <MessageSquare className="w-4 h-4 stroke-[1.8]" aria-hidden="true" />
              {unreadMessagesCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#C84B28] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadMessagesCount}
                </span>
              )}
            </ActionButton>
          )}

          {onOpenWatchlist && (
            <ActionButton
              variant="ghost"
              size="icon"
              onClick={onOpenWatchlist}
              aria-label={`Abrir favoritos (${favoritesCount})`}
              title="Favoritos"
              className="relative hidden sm:inline-flex h-9 w-9 min-h-[36px] min-w-[36px] p-0 rounded-xl hover:no-underline shrink-0"
            >
              <Heart
                className={`w-4 h-4 stroke-[1.8] ${
                  favoritesCount > 0 ? 'fill-[#C84B28] text-[#C84B28]' : ''
                }`}
                aria-hidden="true"
              />
              {favoritesCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#1A1816] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {favoritesCount}
                </span>
              )}
            </ActionButton>
          )}

          {authSession ? (
            <div className="hidden sm:flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={
                  authSession.role === 'comerciante' && onOpenMerchantWorkspace
                    ? onOpenMerchantWorkspace
                    : onOpenAuthPortal ?? onOpenProfile
                }
                aria-label={`Cuenta activa: ${authSession.fullName} (${authSession.role === 'comerciante' ? 'Comerciante' : 'Comprador'})`}
                className="h-9 px-2.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F8F9FA] border border-[#E6E6E2] flex items-center gap-1.5 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
              >
                {authSession.role === 'comerciante' ? (
                  <Store
                    className="w-3.5 h-3.5 text-[#045743] shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <User
                    className="w-3.5 h-3.5 text-[#C84B28] shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span className="text-xs font-semibold text-[#1A1816] max-w-[88px] truncate">
                  {authSession.fullName.split(' ')[0]}
                </span>
                <span className="hidden 2xl:inline text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#F8F9FA] border border-[#E6E6E2] text-[#57534E]">
                  {authSession.role === 'comerciante' ? 'Mi Comercio' : 'Cliente'}
                </span>
              </button>
              {onLogout && (
                <ActionButton
                  variant="ghost"
                  size="icon"
                  onClick={onLogout}
                  aria-label="Cerrar sesión"
                  title="Cerrar sesión"
                  className="h-9 w-9 min-h-[36px] min-w-[36px] p-0 rounded-xl hover:no-underline"
                >
                  <LogOut className="w-3.5 h-3.5 stroke-[1.8]" aria-hidden="true" />
                </ActionButton>
              )}
            </div>
          ) : (
            <div className="hidden sm:block shrink-0">
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={onOpenAuthPortal ?? onOpenProfile}
                aria-label="Ingresar o crear cuenta WECOM"
                className="h-9 px-3 rounded-xl"
              >
                <User className="w-3.5 h-3.5 stroke-[1.8]" aria-hidden="true" />
                <span>Ingresar</span>
              </ActionButton>
            </div>
          )}

          <button
            type="button"
            onClick={toggleLightweight2D}
            aria-pressed={isLightweight2D}
            aria-label={
              isLightweight2D
                ? 'Modo Ligero (2D) activo: cambiar a vista 3D'
                : 'Activar Modo Ligero (2D) sin escenas 3D'
            }
            title={
              isLightweight2D
                ? 'Modo Ligero (2D) activo · Toca para reactivar 3D'
                : 'Activar Modo Ligero (2D) para ahorrar batería'
            }
            className={`hidden md:inline-flex h-9 px-2.5 rounded-xl border text-[11px] font-semibold items-center gap-1.5 transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
              isLightweight2D
                ? 'bg-[#045743] text-white border-[#045743]'
                : 'bg-[#FFFFFF] text-[#57534E] border-[#E6E6E2] hover:bg-[#F8F9FA] hover:text-[#1A1816]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden 2xl:inline">Modo Ligero (2D)</span>
            <span className="2xl:hidden font-mono text-[10px]">2D</span>
          </button>

          <ActionButton
            variant="primary"
            size="sm"
            onClick={onOpenCart}
            aria-label={`Abrir bolsa (${cartCount} artículos)`}
            className="h-10 sm:h-9 rounded-xl px-2.5 sm:px-3 min-w-[44px]"
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <AnimatedCount value={cartCount} />
            {subtotal > 0 && (
              <span
                className="hidden sm:inline-flex items-center text-[10px] font-mono text-[#D4AF37] tabular-nums"
                title="Progreso hacia siguiente beneficio"
              >
                · {progressPct}%
              </span>
            )}
          </ActionButton>
        </div>
      </div>

      {/* NIVEL 2: Filtros Rápidos + Mejores Marcas + Tiendas Oficiales (Smart Hide-on-Scroll) */}
      <div
        className={`relative z-20 h-12 overflow-hidden bg-[#F8F9FA]/95 backdrop-blur-md border-b border-[#E6E6E2] px-2.5 sm:px-6 lg:px-8 flex items-center transition-all duration-[180ms] ease-out will-change-transform ${
          isHidden
            ? '-translate-y-full opacity-0 pointer-events-none'
            : 'translate-y-0 opacity-100'
        }`}
      >
        <div className="flex items-center justify-between gap-2 sm:gap-3.5 w-full min-w-0">
          <div
            className="relative flex-1 min-w-0 flex items-center"
            data-lenis-prevent={scrollState.overflows ? '' : undefined}
          >
            {scrollState.canLeft && (
              <button
                type="button"
                onClick={() => scrollFilterBy(-1)}
                aria-label="Desplazar categorías a la izquierda"
                className="absolute left-0 z-20 h-9 w-8 flex items-center justify-start pl-0.5 bg-gradient-to-r from-[#F8F9FA] via-[#F8F9FA]/95 to-transparent text-[#1A1816] hover:text-[#C84B28] cursor-pointer transition-colors"
              >
                <span className="w-6 h-6 rounded-full bg-white border border-[#E6E6E2] shadow-xs flex items-center justify-center">
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </button>
            )}

            <nav
              ref={filterNavRef}
              aria-label="Filtros rápidos de catálogo"
              onPointerDown={(e) => {
                const el = filterNavRef.current;
                if (
                  !el ||
                  e.pointerType === 'touch' ||
                  el.scrollWidth <= el.clientWidth + 2 ||
                  e.button !== 0
                ) {
                  return;
                }
                dragScrollRef.current = {
                  active: true,
                  startX: e.clientX,
                  startScrollLeft: el.scrollLeft,
                  moved: false,
                };
              }}
              onPointerMove={(e) => {
                const el = filterNavRef.current;
                if (!el || !dragScrollRef.current.active) return;
                const dx = e.clientX - dragScrollRef.current.startX;
                if (Math.abs(dx) > 6) {
                  dragScrollRef.current.moved = true;
                  el.scrollLeft = dragScrollRef.current.startScrollLeft - dx;
                }
              }}
              onPointerUp={handlePointerUpOrCancel}
              onPointerCancel={handlePointerUpOrCancel}
              onPointerLeave={handlePointerUpOrCancel}
              className={`flex-1 min-w-0 flex flex-nowrap items-center gap-2 sm:gap-2.5 lg:gap-3 overflow-x-auto overscroll-x-contain touch-pan-x no-scrollbar py-0.5 ${
                scrollState.overflows ? 'cursor-grab active:cursor-grabbing' : ''
              } ${scrollState.canLeft ? 'pl-8' : 'pl-0.5'} ${
                scrollState.canRight ? 'pr-9' : 'pr-1'
              } ${
                isCategoryContext
                  ? 'justify-start'
                  : 'justify-start lg:justify-between xl:max-w-5xl'
              }`}
            >
              {visibleFilterOptions.map((opt) => {
                const active =
                  quickFilter === opt.id &&
                  !query.trim() &&
                  !selectedStoreId &&
                  activeDepartment === 'all' &&
                  !bestBrandsOnly;
                const Icon = opt.Icon;
                return (
                  <m.button
                    key={opt.id}
                    type="button"
                    whileHover={prefersReducedMotion ? undefined : { y: -1, scale: 1.01 }}
                    whileTap={prefersReducedMotion ? undefined : { y: 0, scale: 0.97 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    aria-pressed={active}
                    onClick={(e) => {
                      if (suppressNextClickRef.current) {
                        e.preventDefault();
                        return;
                      }
                      const btn = e.currentTarget;
                      if (typeof btn.scrollIntoView === 'function') {
                        btn.scrollIntoView({
                          inline: 'nearest',
                          block: 'nearest',
                          behavior: prefersReducedMotion ? 'auto' : 'smooth',
                        });
                      }
                      onFilterChange(opt.id);
                    }}
                    className={`group relative overflow-hidden h-9 px-3 sm:px-3.5 rounded-xl text-xs sm:text-[13px] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 sm:gap-2 border focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1A1816] ${
                      active
                        ? 'bg-[#1A1816] text-white border-[#1A1816] shadow-sm font-semibold'
                        : 'bg-[#FFFFFF] text-[#44403C] border-[#E6E6E2] font-medium hover:text-[#1A1816] hover:border-[#C49A45]/70'
                    }`}
                  >
                    <Icon
                      className={`relative z-10 w-3.5 h-3.5 shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none ${
                        active ? 'text-[#C49A45]' : `${opt.accentText} opacity-85 group-hover:opacity-100`
                      } ${opt.iconMotionClass}`}
                      aria-hidden="true"
                    />
                    <span className="relative z-10">{opt.label}</span>
                  </m.button>
                );
              })}
            </nav>

            {scrollState.canRight && (
              <button
                type="button"
                onClick={() => scrollFilterBy(1)}
                aria-label="Desplazar categorías a la derecha"
                className="absolute right-0 z-20 h-9 w-9 flex items-center justify-end pr-0.5 bg-gradient-to-l from-[#F8F9FA] via-[#F8F9FA]/95 to-transparent text-[#1A1816] hover:text-[#C84B28] cursor-pointer transition-colors"
              >
                <span className="w-6 h-6 rounded-full bg-white border border-[#E6E6E2] shadow-xs flex items-center justify-center">
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span
              aria-hidden="true"
              className="hidden sm:block h-5 w-px bg-[#E6E6E2] shrink-0"
            />
            {onToggleBestBrands && (
              <button
                type="button"
                aria-pressed={bestBrandsOnly}
                onClick={onToggleBestBrands}
                className={`h-9 px-2.5 sm:px-3 rounded-xl text-[12px] sm:text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 border ${
                  bestBrandsOnly
                    ? 'bg-[#C49A45] text-[#1A1816] border-[#C49A45]'
                    : 'bg-[#FFFFFF] text-[#1A1816] border-[#E6E6E2] hover:border-[#C49A45]'
                }`}
              >
                <Award
                  className={`w-3.5 h-3.5 shrink-0 ${
                    bestBrandsOnly ? 'text-[#1A1816]' : 'text-[#C49A45]'
                  }`}
                  aria-hidden="true"
                />
                <span className="hidden md:inline">Mejores Marcas</span>
                <span className="md:hidden">Marcas</span>
              </button>
            )}

            <m.button
              type="button"
              whileHover={prefersReducedMotion ? undefined : { y: -1, scale: 1.01 }}
              whileTap={prefersReducedMotion ? undefined : { y: 0, scale: 0.97 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={onOpenOfficialStores}
              className={`group relative overflow-hidden h-9 px-2.5 sm:px-3.5 rounded-xl text-[12px] sm:text-[13px] font-semibold transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 border focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1A1816] ${
                activeStore
                  ? 'bg-[#045743] text-white border-[#045743] shadow-sm'
                  : 'bg-[#FFFFFF] text-[#1A1816] border-[#E6E6E2] hover:border-[#045743] hover:text-[#045743]'
              }`}
            >
              <ShieldCheck
                className={`relative z-10 w-4 h-4 shrink-0 ${
                  activeStore ? 'text-[#C49A45]' : 'text-[#045743]'
                }`}
                aria-hidden="true"
              />
              <span className="relative z-10 max-w-[120px] sm:max-w-none truncate">
                {activeStore ? activeStore.name : (
                  <>
                    <span className="hidden sm:inline">Tiendas Oficiales</span>
                    <span className="sm:hidden">Tiendas</span>
                  </>
                )}
              </span>
            </m.button>
          </div>
        </div>
      </div>

      {/* NIVEL 3: Departamentos claros del catálogo (navegación horizontal limpia) */}
      {onSelectDepartment && !isHidden && (
        <nav
          aria-label="Departamentos principales"
          className="relative z-10 bg-[#FFFFFF] border-b border-[#E6E6E2] px-3 sm:px-6 lg:px-8 h-9 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
        >
          {DEPARTMENTS.map((dept) => {
            const isSelected = activeDepartment === dept.id;
            return (
              <button
                key={dept.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectDepartment(isSelected ? 'all' : dept.id)}
                className={`h-7 px-2.5 rounded-md text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#1A1816] text-white font-semibold'
                    : 'text-[#57534E] hover:text-[#1A1816] hover:bg-[#F8F9FA] font-medium'
                }`}
              >
                {dept.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}

