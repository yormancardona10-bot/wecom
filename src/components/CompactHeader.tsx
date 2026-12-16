import { useEffect, useState } from 'react';
import {
  Flame,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
  X,
} from 'lucide-react';
import { m } from 'motion/react';
import {
  FREE_SHIPPING_THRESHOLD,
  TIER_2_EXTRA_DISCOUNT_THRESHOLD,
  TIER_3_MYSTERY_BOX_THRESHOLD,
} from '../data/catalog';
import { getOfficialStoreById } from '../data/officialStores';
import { useScrollDirection } from '../hooks/useScrollDirection';
import type { OfficialStoreId, QuickFilterType } from '../types/store';
import { ActionButton } from './ui/ActionButton';
import { AnimatedCount } from './ui/AnimatedNumber';
import { GeometricBrandMark } from './ui/GeometricBrandMark';

interface CompactHeaderProps {
  query: string;
  quickFilter: QuickFilterType;
  selectedStoreId?: OfficialStoreId | null;
  isCategoryContext?: boolean;
  points: number;
  pendingRewardsCount?: number;
  cartCount: number;
  subtotal: number;
  authLabel?: string;
  isMerchant?: boolean;
  isRailOpen?: boolean;
  activeEscrowCount?: number;
  onGoHome: () => void;
  onOpenToolsMenu: () => void;
  onOpenOfficialStores: () => void;
  onOpenSearchPalette: () => void;
  onOpenRewardsHub: () => void;
  onOpenProfile: () => void;
  onOpenOrders?: () => void;
  onOpenSellerPublish?: () => void;
  onOpenMerchant?: () => void;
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
  points,
  pendingRewardsCount = 0,
  cartCount,
  subtotal,
  authLabel,
  isMerchant = false,
  isRailOpen = false,
  activeEscrowCount = 0,
  onGoHome,
  onOpenToolsMenu,
  onOpenOfficialStores,
  onOpenSearchPalette,
  onOpenRewardsHub,
  onOpenProfile,
  onOpenOrders,
  onOpenSellerPublish,
  onOpenMerchant,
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
      {/* NIVEL 1: Barra Principal Sticky (56px, <= 98px total con Nivel 2) */}
      <div className="relative z-20 h-[56px] w-full min-w-0 bg-[#F5F1E8]/95 backdrop-blur-md border-b border-[#E2DBD0] px-2 sm:px-5 flex items-center justify-between gap-1.5 sm:gap-2.5 overflow-hidden">
        {/* Izquierda: Botón hamburguesa arquitectónico + Isotipo WECOM */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenToolsMenu}
            aria-label="Abrir menú de navegación"
            aria-expanded={isRailOpen}
            className="w-9 h-9 rounded-lg border border-[#1C1917]/15 bg-[#FFFFFF] text-[#1A1816] hover:border-[#1A1816] transition-colors flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
          >
            {isRailOpen ? (
              <X className="w-4 h-4 stroke-[2]" aria-hidden="true" />
            ) : (
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M2 4H14M2 8H11M2 12H14"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </button>

          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[44px] px-1 flex items-center gap-2 shrink-0 cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
          >
            <GeometricBrandMark variant="W" size={26} />
            <span className="font-extrabold text-sm tracking-[0.2em] text-[#1A1816] uppercase">
              WECOM
            </span>
            <span className="hidden xl:inline text-[11px] font-medium text-[#78716C] border-l border-[#E2DBD0] pl-2">
              Edición Veloza
            </span>
          </button>
        </div>

        {/* Centro: Buscador integrado (Ctrl+K / Cmd+K) */}
        <button
          type="button"
          onClick={onOpenSearchPalette}
          aria-label="Buscar piezas, marcas o categorías"
          className="w-9 h-9 sm:w-auto sm:flex-1 sm:max-w-sm lg:max-w-md sm:min-h-[38px] px-0 sm:px-3.5 rounded-lg bg-[#ECE6DA] hover:bg-[#E4DDD0] border border-[#1A1816]/12 flex items-center justify-center sm:justify-between gap-2 text-left transition-colors duration-150 cursor-pointer min-w-0 shrink-0 sm:shrink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
        >
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <Search
              className="w-3.5 h-3.5 text-[#57534E] shrink-0"
              aria-hidden="true"
            />
            <span className="hidden sm:inline text-xs text-[#57534E] truncate">
              {query.trim()
                ? query
                : 'Buscar piezas, marcas o categorías...'}
            </span>
          </div>
          <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded bg-[#F5F1E8] border border-[#E2DBD0] text-[10px] font-mono font-semibold text-[#57534E] shrink-0">
            Ctrl+K
          </kbd>
        </button>

        {/* Derecha limpia: Vender + Mi Comercio + Píldora Urgencia/Puntos + Perfil + Carrito */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {onOpenSellerPublish && (
            <button
              type="button"
              onClick={onOpenSellerPublish}
              aria-label="Vender o publicar producto"
              className="h-9 px-2 sm:px-2.5 rounded-lg border border-[#1C1917]/18 bg-[#FFFFFF] hover:border-[#C84B28] text-[#1A1816] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
            >
              <Plus className="w-3.5 h-3.5 text-[#C84B28] shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Vender</span>
            </button>
          )}

          {onOpenMerchant && (
            <button
              type="button"
              onClick={onOpenMerchant}
              aria-label="Mi Comercio"
              className="relative h-9 px-2 sm:px-2.5 rounded-lg border border-[#045743]/30 bg-[#045743]/8 text-[#045743] hover:bg-[#045743] hover:text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#045743]"
            >
              <Store className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Mi Comercio</span>
              {activeEscrowCount > 0 && (
                <span
                  aria-label={`${activeEscrowCount} pedidos en custodia Escrow`}
                  className="w-2 h-2 rounded-full bg-[#C84B28] shrink-0"
                />
              )}
            </button>
          )}

          <m.div
            key={points}
            initial={false}
            animate={points > 0 ? { scale: [1, 1.08, 1] } : undefined}
            transition={{ duration: 0.35 }}
            className="hidden sm:block shrink-0"
          >
            <ActionButton
              variant="pill-filter"
              size="sm"
              onClick={onOpenRewardsHub}
              title="Abrir Hub de Recompensas, Racha y Raspa y Gana"
              className="relative overflow-hidden bg-[#FDECE8] hover:bg-[#FADAD2] text-[#E84A27] border border-[#C49A45]/60 px-2 sm:px-2.5"
            >
              <Flame className="w-3.5 h-3.5 shrink-0 fill-[#E84A27]" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                <span className="hidden lg:inline">{hours}:</span>
                {mins}:{secs}
              </span>
              <span className="hidden lg:inline text-[#E84A27]/40">·</span>
              <span className="hidden lg:inline tabular-nums">
                <AnimatedCount value={points} suffix=" pts" />
              </span>
              {pendingRewardsCount > 0 && (
                <span className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#C49A45] text-[#1A1816] font-mono text-[9px] font-bold leading-none tabular-nums">
                  {pendingRewardsCount} hoy
                </span>
              )}
            </ActionButton>
          </m.div>

          {!isMerchant && onOpenOrders && (
            <div className="hidden xl:block shrink-0">
              <ActionButton
                variant="ghost"
                size="sm"
                onClick={onOpenOrders}
                aria-label="Mis Pedidos"
                className="text-xs font-medium"
              >
                <span>Mis Pedidos</span>
              </ActionButton>
            </div>
          )}

          <div className="hidden sm:block shrink-0">
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={onOpenProfile}
              aria-label={authLabel ? `Cuenta: ${authLabel}` : 'Ingresar o crear cuenta WECOM'}
              className="hover:no-underline px-2"
            >
              <User className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
              <span className="hidden xl:inline text-xs font-medium truncate max-w-[100px]">
                {authLabel ?? 'Ingresar'}
              </span>
            </ActionButton>
          </div>

          <ActionButton
            variant="primary"
            size="sm"
            onClick={onOpenCart}
            aria-label={`Abrir bolsa (${cartCount} artículos)`}
            className="px-2 sm:px-3 min-w-[36px]"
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

      {/* NIVEL 2: Barra de Categorías Extendida + Tiendas Oficiales (Smart Hide-on-Scroll) */}
      <div
        className={`relative z-10 min-h-[54px] py-1.5 bg-[#F5F1E8]/94 backdrop-blur-md border-b border-[#E2DBD0] px-3 sm:px-6 lg:px-8 flex items-center transition-all duration-200 ease-out will-change-transform ${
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
    </header>
  );
}
