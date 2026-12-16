import { useEffect, useState } from 'react';
import {
  Camera,
  Flame,
  Heart,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
} from 'lucide-react';
import { m } from 'motion/react';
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
  hideInCategoryContext?: boolean;
}> = [
  { id: 'all', label: 'Todo WECOM' },
  { id: 'tech', label: 'Tech & Electro' },
  { id: 'living', label: 'Hogar & Botánica' },
  { id: 'top', label: 'Top Ventas' },
  { id: 'under49', label: '< $50.000', hideInCategoryContext: true },
  { id: 'flash', label: 'Relámpago', hideInCategoryContext: true },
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
      {/* NIVEL 1: Barra Principal Sticky (h-14 / 56px) */}
      <div className="relative z-20 h-14 w-full min-w-0 bg-[#F5F1E8]/95 backdrop-blur-md border-b border-[#E2DBD0] px-2 sm:px-6 flex items-center justify-between gap-1.5 sm:gap-3">
        {/* Izquierda: Menú móvil + Wordmark + Breadcrumb contextual limpio */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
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
            className="min-h-[44px] px-1 flex items-center gap-2 shrink-0 cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
          >
            <GeometricBrandMark variant="W" size={28} showWordmark />
            <span className="hidden lg:inline text-[11px] font-medium text-[#57534E] border-l border-[#E2DBD0] pl-2 truncate max-w-[200px]">
              {contextBreadcrumb ?? 'Edición Veloza'}
            </span>
          </button>
        </div>

        {/* Centro: Buscador integrado (Ctrl+K / Cmd+K + búsqueda visual) */}
        <button
          type="button"
          onClick={onOpenSearchPalette}
          className="flex-1 max-w-md min-w-[40px] min-h-[40px] sm:min-h-[38px] px-2 sm:px-3.5 rounded-md bg-[#ECE6DA] hover:bg-[#E4DDD0] border border-[#1A1816]/12 flex items-center justify-between gap-2 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
        >
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <Search
              className="w-3.5 h-3.5 text-[#57534E] shrink-0"
              aria-hidden="true"
            />
            <span className="text-xs text-[#57534E] truncate">
              {query.trim()
                ? query
                : 'Buscar piezas, marcas o categorías...'}
            </span>
          </div>
          <div className="hidden md:flex items-center gap-1.5 shrink-0">
            <Camera
              className="w-3.5 h-3.5 text-[#57534E]/80"
              aria-hidden="true"
            />
            <kbd className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#F5F1E8] border border-[#E2DBD0] text-[10px] font-mono font-semibold text-[#57534E]">
              Ctrl+K
            </kbd>
          </div>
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

      {/* NIVEL 2: Barra Consolidada (48px / h-12, Smart Hide-on-Scroll 180ms) */}
      {unifiedBar ? (
        <div
          className={`relative z-10 h-12 bg-[#F5F1E8]/95 backdrop-blur-md border-b border-[#E2DBD0] px-3 sm:px-6 lg:px-8 flex items-center transition-all duration-[180ms] ease-out will-change-transform ${
            isHidden
              ? '-translate-y-full opacity-0 pointer-events-none'
              : 'translate-y-0 opacity-100'
          }`}
        >
          <SubcategoryBar
            compactSticky
            facets={unifiedBar.facets}
            activeSubfilter={unifiedBar.activeSubfilter}
            sortBy={unifiedBar.sortBy}
            onSelectSubfilter={unifiedBar.onSelectSubfilter}
            onChangeSort={unifiedBar.onChangeSort}
            quickFilter={quickFilter}
            query={query}
            selectedStoreId={selectedStoreId}
            isCategoryContext={isCategoryContext}
            onFilterChange={onFilterChange}
            selectedCollectionId={unifiedBar.selectedCollectionId}
            onSelectCollection={unifiedBar.onSelectCollection}
            onOpenOfficialStores={onOpenOfficialStores}
            activeStoreName={activeStore?.name ?? null}
          />
        </div>
      ) : (
        <div
          className={`relative z-10 min-h-[54px] py-1.5 bg-[#F5F1E8]/94 backdrop-blur-md border-b border-[#E2DBD0] px-3 sm:px-6 lg:px-8 flex items-center transition-all duration-[180ms] ease-out will-change-transform ${
            isHidden
              ? '-translate-y-full opacity-0 pointer-events-none'
              : 'translate-y-0 opacity-100'
          }`}
        >
          <div className="flex items-center justify-between gap-2 sm:gap-5 w-full min-w-0">
            <nav
              aria-label="Filtros rápidos de catálogo"
              className={`flex-1 min-w-0 flex flex-nowrap items-center gap-2 sm:gap-3 lg:gap-4 overflow-x-auto overscroll-x-contain no-scrollbar snap-x snap-proximity py-0.5 ${
                isCategoryContext
                  ? 'justify-start'
                  : 'lg:justify-between lg:max-w-5xl'
              }`}
            >
              {visibleFilterOptions.map((opt) => {
                const active =
                  quickFilter === opt.id && !query.trim() && !selectedStoreId;
                return (
                  <m.button
                    key={opt.id}
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    aria-pressed={active}
                    onClick={() => onFilterChange(opt.id)}
                    className={`snap-start min-h-[44px] sm:min-h-[38px] px-4 sm:px-5 rounded-lg text-[13px] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer flex items-center border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                      active
                        ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816] font-semibold shadow-xs'
                        : 'bg-transparent text-[#57534E] border-transparent font-medium hover:text-[#1A1816] hover:bg-[#E8E1D3]/75'
                    }`}
                  >
                    {opt.label}
                  </m.button>
                );
              })}
            </nav>

            <div className="flex items-center gap-2 sm:gap-4 shrink-0">
              <span
                aria-hidden="true"
                className="hidden sm:block h-5 w-px bg-[#1A1816]/12 shrink-0"
              />
              <m.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={onOpenOfficialStores}
                className={`min-h-[44px] sm:min-h-[38px] px-3 sm:px-5 rounded-lg text-[13px] font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                  activeStore
                    ? 'bg-[#045743] text-[#F5F1E8] border-[#045743] shadow-xs'
                    : 'bg-white/60 text-[#1A1816] border-[#1A1816]/12 hover:bg-[#ECE6DA] hover:border-[#045743]/35 hover:text-[#045743]'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {activeStore ? activeStore.name : 'Tiendas Oficiales'}
                </span>
              </m.button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
