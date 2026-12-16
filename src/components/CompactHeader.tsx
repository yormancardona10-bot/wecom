import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Cpu,
  Flame,
  Heart,
  LayoutGrid,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sprout,
  Store,
  Tag,
  TrendingUp,
  User,
  Zap,
} from 'lucide-react';
import { m, useReducedMotion } from 'motion/react';
import {
  FREE_SHIPPING_THRESHOLD,
  TIER_2_EXTRA_DISCOUNT_THRESHOLD,
  TIER_3_MYSTERY_BOX_THRESHOLD,
} from '../data/catalog';
import { getOfficialStoreById } from '../data/officialStores';
import { useScrollDirection } from '../hooks/useScrollDirection';
import type {
  AuthSession,
  CategoryId,
  OfficialStoreId,
  QuickFilterType,
} from '../types/store';
import type {
  SortOptionId,
  SubfilterFacet,
  SubfilterId,
} from '../utils/subcategoryFilters';
import { SubcategoryBar } from './SubcategoryBar';
import { ActionButton } from './ui/ActionButton';
import { AnimatedCount } from './ui/AnimatedNumber';
import { GeometricBrandMark } from './ui/GeometricBrandMark';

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
  isCategoryContext = false,
  contextBreadcrumb,
  points,
  pendingRewardsCount = 0,
  favoritesCount = 0,
  cartCount,
  subtotal,
  authSession = null,
  unreadMessagesCount = 0,
  unifiedBar,
  onGoHome,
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
  const { isHidden } = useScrollDirection(8);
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

  return (
    <header className="sticky top-0 z-30 w-full">
      {/* NIVEL 1: Barra Principal Sticky (56px, <= 98px total con Nivel 2) */}
      <div className="relative z-20 h-14 w-full min-w-0 bg-[#F5F1E8]/95 backdrop-blur-md border-b border-[#1A1816]/10 px-2 sm:px-6 flex items-center justify-between gap-1.5 sm:gap-3">
        {/* Izquierda: Menú móvil + Wordmark editorial */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onOpenToolsMenu}
            aria-label="Abrir índice y herramientas WECOM"
            className="md:hidden hover:no-underline"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </ActionButton>

          <button
            type="button"
            onClick={onGoHome}
            className="group min-h-[44px] px-1.5 flex items-center gap-2 shrink-0 cursor-pointer rounded-lg transition-opacity duration-150 hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
          >
            <span className="font-extrabold text-sm tracking-[0.2em] text-[#1A1816] uppercase">
              WECOM
            </span>
            <span className="hidden lg:inline text-[11px] font-medium text-[#78716C] border-l border-[#1A1816]/15 pl-2 group-hover:text-[#1A1816] transition-colors">
              Edición Veloza
            </span>
          </button>
        </div>

        {/* Centro: Buscador integrado (Ctrl+K / Cmd+K + búsqueda visual) */}
        <button
          type="button"
          onClick={onOpenSearchPalette}
          className="group flex-1 max-w-md min-w-[40px] min-h-[40px] sm:min-h-[38px] px-2.5 sm:px-3.5 rounded-xl bg-white/75 hover:bg-white border border-[#1A1816]/12 hover:border-[#C49A45]/60 hover:shadow-xs flex items-center justify-between gap-2 text-left transition-all duration-200 cursor-pointer min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
        >
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <Search
              className="w-3.5 h-3.5 text-[#57534E] group-hover:text-[#C84B28] transition-colors shrink-0"
              aria-hidden="true"
            />
            <span className="text-xs text-[#57534E] group-hover:text-[#1A1816] transition-colors truncate">
              {query.trim()
                ? query
                : 'Buscar piezas, marcas o categorías...'}
            </span>
          </div>
          <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#F5F1E8] border border-[#1A1816]/12 text-[10px] font-mono font-semibold text-[#57534E] shrink-0">
            Ctrl+K
          </kbd>
        </button>

        {/* Derecha limpia: Puntos + Mensajes + Favoritos + Cuenta + Bolsa */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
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
              className="relative overflow-hidden bg-[#FDECE8] hover:bg-[#FADAD2] text-[#E84A27] border border-[#C49A45]/60 px-2 sm:px-3"
            >
              <Flame className="w-3.5 h-3.5 shrink-0 fill-[#E84A27]" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                <span className="hidden sm:inline">{hours}:</span>
                {mins}:{secs}
              </span>
              <span className="hidden sm:inline text-[#E84A27]/40">·</span>
              <span className="hidden sm:inline tabular-nums">
                <AnimatedCount value={points} suffix=" pts" />
              </span>
              {pendingRewardsCount > 0 && (
                <span className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#C49A45] text-[#1A1816] font-mono text-[9px] font-bold leading-none tabular-nums">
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
              className="relative hover:no-underline shrink-0"
            >
              <MessageSquare className="w-4 h-4 stroke-[1.8]" aria-hidden="true" />
              {unreadMessagesCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#C84B28] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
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
              className="relative hidden sm:inline-flex hover:no-underline shrink-0"
            >
              <Heart
                className={`w-4 h-4 stroke-[1.8] ${
                  favoritesCount > 0 ? 'fill-[#C84B28] text-[#C84B28]' : ''
                }`}
                aria-hidden="true"
              />
              {favoritesCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-[#1A1816] text-[#F5F1E8] text-[9px] font-bold flex items-center justify-center tabular-nums">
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
                className="min-h-[36px] px-2.5 rounded-lg bg-white/80 hover:bg-[#ECE6DA] border border-[#1C1917]/15 flex items-center gap-1.5 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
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
                <span className="text-xs font-semibold text-[#1A1816] max-w-[96px] truncate">
                  {authSession.fullName.split(' ')[0]}
                </span>
                <span className="hidden xl:inline text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#EAE3D5] text-[#57534E]">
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
                  className="hover:no-underline"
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
              >
                <User className="w-3.5 h-3.5 stroke-[1.8]" aria-hidden="true" />
                <span>Ingresar</span>
              </ActionButton>
            </div>
          )}

          <ActionButton
            variant="primary"
            size="sm"
            onClick={onOpenCart}
            aria-label={`Abrir bolsa (${cartCount} artículos)`}
            className="px-2.5 sm:px-3.5 min-w-[40px]"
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

      {/* NIVEL 2: Barra de Tarjetas Editoriales del Menú Principal + Tiendas Oficiales (Smart Hide-on-Scroll) */}
      <div
        className={`relative z-10 h-12 min-h-[54px] bg-[#EFE9DC]/92 backdrop-blur-md border-b border-[#1A1816]/12 px-3 sm:px-6 lg:px-8 flex items-center transition-all duration-[180ms] ease-out will-change-transform ${
          isHidden
            ? '-translate-y-full opacity-0 pointer-events-none'
            : 'translate-y-0 opacity-100'
        }`}
      >
        {unifiedBar ? (
          <SubcategoryBar
            compactSticky
            facets={unifiedBar.facets}
            activeSubfilter={unifiedBar.activeSubfilter}
            sortBy={unifiedBar.sortBy}
            selectedCollectionId={unifiedBar.selectedCollectionId}
            onSelectSubfilter={unifiedBar.onSelectSubfilter}
            onChangeSort={unifiedBar.onChangeSort}
            onSelectCollection={unifiedBar.onSelectCollection}
            quickFilter={quickFilter}
            query={query}
            selectedStoreId={selectedStoreId}
            isCategoryContext={isCategoryContext}
            onFilterChange={onFilterChange}
            onOpenOfficialStores={onOpenOfficialStores}
            activeStoreName={selectedStoreId ? getOfficialStoreById(selectedStoreId)?.name : null}
          />
        ) : (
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
                className="absolute left-0 z-20 h-9 w-8 flex items-center justify-start pl-0.5 bg-gradient-to-r from-[#EFE9DC] via-[#EFE9DC]/95 to-transparent text-[#1A1816] hover:text-[#C84B28] cursor-pointer transition-colors"
              >
                <span className="w-6 h-6 rounded-full bg-white/95 border border-[#1A1816]/15 shadow-xs flex items-center justify-center">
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
              className={`flex-1 min-w-0 flex flex-nowrap items-center gap-2 sm:gap-2.5 lg:gap-3 overflow-x-auto overscroll-x-contain touch-pan-x no-scrollbar py-1 ${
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
                  quickFilter === opt.id && !query.trim() && !selectedStoreId;
                const Icon = opt.Icon;
                return (
                  <m.button
                    key={opt.id}
                    type="button"
                    whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.015 }}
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
                    className={`group relative overflow-hidden min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-4 rounded-xl text-[13px] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                      active
                        ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816] shadow-[0_6px_16px_-6px_rgba(26,24,22,0.45)] font-semibold'
                        : 'bg-white/90 text-[#44403C] border-[#1A1816]/12 border-b-2 border-b-[#1A1816]/18 shadow-[0_1px_3px_rgba(26,24,22,0.05)] font-medium hover:bg-white hover:text-[#1A1816] hover:border-[#C49A45]/60 hover:border-b-[#C49A45] hover:shadow-[0_6px_14px_-5px_rgba(26,24,22,0.14)]'
                    }`}
                  >
                    {/* Fondo activo deslizante con resorte editorial */}
                    {active && (
                      <m.span
                        layoutId="header-filter-card-active"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 460, damping: 34 }
                        }
                        aria-hidden="true"
                        className="absolute inset-0 bg-[#1A1816] border-b-2 border-[#C49A45]"
                      />
                    )}

                    {/* Destello satinado diagonal en hover */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-y-0 -left-full w-2/3 skew-x-[-22deg] opacity-0 group-hover:opacity-100 group-hover:translate-x-[340%] transition-all duration-500 ease-out motion-reduce:hidden ${
                        active
                          ? 'bg-gradient-to-r from-transparent via-[#C49A45]/25 to-transparent'
                          : 'bg-gradient-to-r from-transparent via-[#F5F1E8]/90 to-transparent'
                      }`}
                    />

                    {/* Filete inferior interactivo en tarjetas inactivas */}
                    {!active && (
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-x-3 bottom-0 h-[2px] ${opt.accentBar} origin-center scale-x-0 group-hover:scale-x-100 transition-transform duration-200 ease-out motion-reduce:hidden`}
                      />
                    )}

                    <Icon
                      className={`relative z-10 w-3.5 h-3.5 shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none ${
                        active ? 'text-[#E5C675]' : `${opt.accentText} opacity-85 group-hover:opacity-100`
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
                className="absolute right-0 z-20 h-9 w-9 flex items-center justify-end pr-0.5 bg-gradient-to-l from-[#EFE9DC] via-[#EFE9DC]/95 to-transparent text-[#1A1816] hover:text-[#C84B28] cursor-pointer transition-colors"
              >
                <span className="w-6 h-6 rounded-full bg-white/95 border border-[#1A1816]/15 shadow-xs flex items-center justify-center">
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
            <span
              aria-hidden="true"
              className="hidden sm:block h-5 w-px bg-[#1A1816]/12 shrink-0"
            />
            <m.button
              type="button"
              whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.015 }}
              whileTap={prefersReducedMotion ? undefined : { y: 0, scale: 0.97 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={onOpenOfficialStores}
              className={`group relative overflow-hidden min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-4 rounded-xl text-[13px] font-semibold transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                activeStore
                  ? 'bg-[#045743] text-[#F5F1E8] border-[#045743] border-b-2 border-b-[#C49A45] shadow-[0_6px_16px_-6px_rgba(4,87,67,0.45)]'
                  : 'bg-white/90 text-[#1A1816] border-[#1A1816]/12 border-b-2 border-b-[#045743]/35 shadow-[0_1px_3px_rgba(26,24,22,0.05)] hover:bg-white hover:border-[#045743]/55 hover:border-b-[#045743] hover:text-[#045743] hover:shadow-[0_6px_14px_-5px_rgba(4,87,67,0.18)]'
              }`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 -left-full w-2/3 skew-x-[-22deg] bg-gradient-to-r from-transparent via-[#045743]/12 to-transparent opacity-0 group-hover:opacity-100 group-hover:translate-x-[340%] transition-all duration-500 ease-out motion-reduce:hidden"
              />
              <ShieldCheck
                className={`relative z-10 w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                  activeStore ? 'text-[#E5C675]' : 'text-[#045743]'
                }`}
                aria-hidden="true"
              />
              <span className="relative z-10">
                {activeStore ? activeStore.name : 'Tiendas Oficiales'}
              </span>
            </m.button>
          </div>
        </div>
        )}
      </div>
    </header>
  );
}
