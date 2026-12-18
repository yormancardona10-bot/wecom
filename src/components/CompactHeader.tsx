import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Clock,
  Gamepad2,
  Heart,
  HelpCircle,
  Menu,
  MessageSquare,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Store,
  Sun,
  User,
  X,
} from 'lucide-react';
import { m } from 'motion/react';
import {
  CATEGORIES,
  FREE_SHIPPING_THRESHOLD,
  TIER_2_EXTRA_DISCOUNT_THRESHOLD,
  TIER_3_MYSTERY_BOX_THRESHOLD,
} from '../data/catalog';
import { getOfficialStoreById } from '../data/officialStores';
import { useScrollDirection } from '../hooks/useScrollDirection';
import type {
  CategoryId,
  OfficialStoreId,
  QuickFilterType,
} from '../types/store';
import { ActionButton } from './ui/ActionButton';
import { AnimatedCount } from './ui/AnimatedNumber';
import { GeometricBrandMark } from './ui/GeometricBrandMark';
import { KineticRewardButton } from './ui/KineticRewardButton';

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
  recentSearches?: string[];
  favoritesCount?: number;
  unreadMessagesCount?: number;
  onGoHome: () => void;
  onOpenToolsMenu: () => void;
  onSelectCategory?: (categoryId: CategoryId) => void;
  onOpenOfficialStores: () => void;
  onOpenSearchPalette: () => void;
  onSelectSearchTerm?: (term: string) => void;
  onOpenRewardsHub: () => void;
  onOpenProfile: () => void;
  onOpenWatchlist?: () => void;
  onOpenMessages?: () => void;
  onOpenOrders?: () => void;
  onOpenSellerPublish?: () => void;
  onOpenMerchant?: () => void;
  onOpenHelp?: () => void;
  onOpenCart: () => void;
  onFilterChange: (f: QuickFilterType) => void;
}

const PRIMARY_LEVEL2_FILTERS: Array<{
  id: QuickFilterType;
  label: string;
}> = [
  { id: 'all', label: 'Todo WECOM' },
  { id: 'top', label: 'Más vendidos' },
  { id: 'flash', label: 'Relámpago' },
  { id: 'under49', label: '< $50.000' },
];

const PREFS_EXTRA_FILTERS: Array<{
  id: QuickFilterType;
  label: string;
  hint: string;
}> = [
  { id: 'premium', label: 'Más caros', hint: 'Edición Premium >= $150.000' },
  { id: 'rated', label: 'Preferidos ★', hint: 'Mejor calificados >= 4.8★' },
  { id: 'tech', label: 'Tech & Electro', hint: 'Audio, gadgets y estudio' },
  { id: 'living', label: 'Hogar & Botánica', hint: 'Diseño, cocina y botánica' },
];

const DEFAULT_QUICK_TERMS = ['Reloj', 'Audífonos', 'Cafetera', 'Lámpara', 'Gafas'];
const SURFACE_THEME_KEY = 'wecom_surface_theme';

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
  recentSearches = [],
  favoritesCount = 0,
  unreadMessagesCount = 0,
  onGoHome,
  onOpenToolsMenu,
  onSelectCategory,
  onOpenOfficialStores,
  onOpenSearchPalette,
  onSelectSearchTerm,
  onOpenRewardsHub,
  onOpenProfile,
  onOpenWatchlist,
  onOpenMessages,
  onOpenOrders,
  onOpenSellerPublish,
  onOpenMerchant,
  onOpenHelp,
  onOpenCart,
  onFilterChange,
}: CompactHeaderProps) {
  const { isHidden } = useScrollDirection(8);
  const [isMegaMenuOpen, setIsMegaMenuOpen] = useState(false);
  const [isPrefsOpen, setIsPrefsOpen] = useState(false);
  const [isOverflowMenuOpen, setIsOverflowMenuOpen] = useState(false);
  const [prefsSearchDraft, setPrefsSearchDraft] = useState(query);
  const [surfaceTheme, setSurfaceTheme] = useState<'blanco' | 'arena'>(() => {
    if (typeof window === 'undefined') return 'blanco';
    return window.localStorage.getItem(SURFACE_THEME_KEY) === 'arena'
      ? 'arena'
      : 'blanco';
  });

  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setPrefsSearchDraft(query);
  }, [query]);

  useEffect(() => {
    if (!isMegaMenuOpen && !isPrefsOpen && !isOverflowMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMegaMenuOpen(false);
        setIsPrefsOpen(false);
        setIsOverflowMenuOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (
        headerRef.current &&
        !headerRef.current.contains(e.target as Node)
      ) {
        setIsMegaMenuOpen(false);
        setIsPrefsOpen(false);
        setIsOverflowMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [isMegaMenuOpen, isPrefsOpen, isOverflowMenuOpen]);

  const applySurfaceTheme = (next: 'blanco' | 'arena') => {
    setSurfaceTheme(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SURFACE_THEME_KEY, next);
    }
    if (typeof document !== 'undefined') {
      if (next === 'arena') {
        document.documentElement.setAttribute('data-theme', 'arena');
      } else {
        document.documentElement.removeAttribute('data-theme');
      }
    }
  };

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

  const quickTerms = Array.from(
    new Set([...recentSearches.slice(0, 4), ...DEFAULT_QUICK_TERMS])
  ).slice(0, 6);

  const hasExtraFilterActive = PREFS_EXTRA_FILTERS.some(
    (item) => item.id === quickFilter
  );

  return (
    <header ref={headerRef} className="sticky top-0 z-30 w-full">
      {/* NIVEL 1: Barra Principal Sticky (56px, Blanco Galería) */}
      <div className="relative z-20 h-[56px] w-full min-w-0 bg-[#FFFFFF]/95 backdrop-blur-md border-b border-[#E5E5E5] px-2 sm:px-5 flex items-center justify-between gap-1.5 sm:gap-2.5">
        {/* Izquierda: Isotipo WECOM + Botón textual Menú (Mega-Menú Editorial 4 columnas) */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsMegaMenuOpen(false);
              setIsPrefsOpen(false);
              onGoHome();
            }}
            className="min-h-[44px] px-1 flex items-center gap-2 shrink-0 cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
          >
            <GeometricBrandMark variant="W" size={26} />
            <span className="font-extrabold text-sm tracking-[0.2em] text-[#1A1816] uppercase">
              WECOM
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPrefsOpen(false);
              setIsMegaMenuOpen((prev) => !prev);
            }}
            aria-label="Abrir Menú Editorial WECOM"
            aria-expanded={isMegaMenuOpen}
            aria-controls="wecom-editorial-megamenu"
            className={`h-9 px-2.5 sm:px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
              isMegaMenuOpen
                ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816]'
                : 'bg-[#FFFFFF] text-[#1A1816] border-[#1C1917]/15 hover:border-[#1A1816]'
            }`}
          >
            <span>Menú</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                isMegaMenuOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Centro: Buscador integrado elegante (Ctrl+K / Cmd+K) */}
        <button
          type="button"
          onClick={onOpenSearchPalette}
          aria-label="Buscar piezas, marcas o categorías"
          className="flex-1 max-w-[280px] sm:max-w-sm lg:max-w-md h-10 px-3.5 rounded-xl bg-[#F9F9F9] hover:bg-[#F2F2F2] border border-[#1A1816]/12 flex items-center justify-between gap-2.5 text-left transition-all duration-150 cursor-pointer shadow-2xs group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Search
              className="w-4 h-4 text-[#57534E] group-hover:text-[#1A1816] transition-colors shrink-0"
              aria-hidden="true"
            />
            <span className="text-xs sm:text-sm text-[#57534E] group-hover:text-[#1A1816] truncate font-medium">
              {query.trim()
                ? query
                : 'Buscar piezas, marcas o categorías...'}
            </span>
          </div>
          <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-[#FFFFFF] border border-[#1A1816]/15 text-[11px] font-mono font-bold text-[#57534E] shadow-2xs shrink-0">
            Ctrl+K
          </kbd>
        </button>

        {/* Derecha limpia: Vender + Mi Comercio + Juegos 3D + Mis Pedidos + Perfil + Bolsa + Menú Hamburguesa */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div className="hidden lg:flex items-center gap-1.5">
            {onOpenSellerPublish && (
              <button
                type="button"
                onClick={onOpenSellerPublish}
                aria-label="Vender o publicar producto"
                className="h-9 px-2.5 rounded-lg border border-[#1C1917]/18 bg-[#FFFFFF] hover:border-[#C84B28] text-[#1A1816] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#C84B28] shrink-0" aria-hidden="true" />
                <span>Vender</span>
              </button>
            )}

            {onOpenMerchant && (
              <button
                type="button"
                onClick={onOpenMerchant}
                aria-label="Mi Comercio"
                className="relative h-9 px-2.5 rounded-lg border border-[#045743]/30 bg-[#045743]/8 text-[#045743] hover:bg-[#045743] hover:text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
              >
                <Store className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Mi Comercio</span>
                {activeEscrowCount > 0 && (
                  <span
                    aria-label={`${activeEscrowCount} pedidos en custodia Escrow`}
                    className="w-2 h-2 rounded-full bg-[#C84B28] shrink-0"
                  />
                )}
              </button>
            )}

            <KineticRewardButton
              points={points}
              pendingRewardsCount={pendingRewardsCount}
              onClick={onOpenRewardsHub}
            />

            {!isMerchant && onOpenOrders && (
              <ActionButton
                variant="ghost"
                size="sm"
                onClick={onOpenOrders}
                aria-label="Mis Pedidos"
                className="text-xs font-medium"
              >
                <span>Mis Pedidos</span>
              </ActionButton>
            )}

            <ActionButton
              variant="ghost"
              size="sm"
              onClick={onOpenProfile}
              aria-label={authLabel ? `Cuenta: ${authLabel}` : 'Ingresar o crear cuenta WECOM'}
              className="hover:no-underline px-2"
            >
              <User className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
              <span className="text-xs font-medium truncate max-w-[90px]">
                {authLabel ?? 'Ingresar'}
              </span>
            </ActionButton>
          </div>

          {/* Menú Hamburguesa para opciones móviles o que no caben */}
          <div className="relative block lg:hidden">
            <button
              type="button"
              onClick={() => setIsOverflowMenuOpen((prev) => !prev)}
              aria-label="Abrir menú de opciones"
              aria-expanded={isOverflowMenuOpen}
              className="h-9 w-9 rounded-lg border border-[#1A1816]/15 bg-[#FFFFFF] hover:bg-[#F7F7F7] flex items-center justify-center text-[#1A1816] cursor-pointer"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>

            {isOverflowMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-2 w-64 rounded-2xl bg-[#FFFFFF] border border-[#1C1917]/15 shadow-2xl p-3 space-y-1.5 z-50 text-[#1A1816]"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[#1C1917]/10">
                  <span className="text-xs font-bold">Opciones WECOM</span>
                  <button
                    type="button"
                    onClick={() => setIsOverflowMenuOpen(false)}
                    aria-label="Cerrar menú"
                    className="w-6 h-6 rounded-full hover:bg-[#F7F7F7] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {onOpenSellerPublish && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOverflowMenuOpen(false);
                      onOpenSellerPublish();
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                    <span>Vender / Publicar</span>
                  </button>
                )}

                {onOpenMerchant && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOverflowMenuOpen(false);
                      onOpenMerchant();
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-semibold flex items-center gap-2 text-[#045743] cursor-pointer"
                  >
                    <Store className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mi Comercio</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsOverflowMenuOpen(false);
                    onOpenRewardsHub();
                  }}
                  className="w-full px-3 py-2 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <Gamepad2 className="w-3.5 h-3.5 text-[#8F6A20]" aria-hidden="true" />
                  <span>Juegos & Premios ({points} pts)</span>
                </button>

                {onOpenOrders && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOverflowMenuOpen(false);
                      onOpenOrders();
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5 text-[#57534E]" aria-hidden="true" />
                    <span>Mis Pedidos</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsOverflowMenuOpen(false);
                    onOpenProfile();
                  }}
                  className="w-full px-3 py-2 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <User className="w-3.5 h-3.5 text-[#57534E]" aria-hidden="true" />
                  <span>{authLabel ?? 'Ingresar o Perfil'}</span>
                </button>
              </div>
            )}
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

      {/* Mega-Menú Editorial de 4 Columnas */}
      {isMegaMenuOpen && (
        <div
          id="wecom-editorial-megamenu"
          role="region"
          aria-label="Menú Editorial WECOM"
          className="absolute left-0 right-0 top-[56px] z-40 bg-[#FFFFFF] border-b border-[#1C1917]/14 shadow-xl px-4 sm:px-8 py-5"
        >
          <div className="max-w-[1440px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-[#1A1816]">
            {/* Columna 1: Colecciones y categorías */}
            <div className="space-y-2.5">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
                Colecciones y categorías
              </p>
              <ul className="grid grid-cols-1 gap-1">
                {CATEGORIES.map((cat) => (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMegaMenuOpen(false);
                        onSelectCategory?.(cat.id);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#F7F7F7] flex items-center justify-between text-left text-xs font-medium transition-colors cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[10px] text-[#57534E]">
                          {cat.number}
                        </span>
                        <span className="truncate text-[#1A1816]">{cat.name}</span>
                      </span>
                      <span className="font-mono text-[10px] font-bold text-[#C84B28] shrink-0">
                        -{cat.maxDiscountPercent}%
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Columna 2: Explorar tienda */}
            <div className="space-y-2.5">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
                Explorar tienda
              </p>
              <div className="flex flex-col gap-1">
                {PRIMARY_LEVEL2_FILTERS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setIsMegaMenuOpen(false);
                      onFilterChange(opt.id);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-medium text-[#1A1816] transition-colors cursor-pointer"
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setIsMegaMenuOpen(false);
                    onOpenOfficialStores();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-semibold text-[#045743] inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Tiendas Oficiales Verificadas</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMegaMenuOpen(false);
                    onOpenToolsMenu();
                  }}
                  aria-expanded={isRailOpen}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-medium text-[#57534E] transition-colors cursor-pointer"
                >
                  Abrir cajón rápido y colecciones
                </button>
              </div>
            </div>

            {/* Columna 3: Juegos 3D y Mis Premios */}
            <div className="space-y-2.5">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
                Juegos 3D y Mis Premios
              </p>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsMegaMenuOpen(false);
                    onOpenRewardsHub();
                  }}
                  className="w-full p-2.5 rounded-xl bg-[#F7F7F7] hover:bg-[#EFEFEF] border border-[#C49A45]/35 text-left transition-colors cursor-pointer space-y-0.5"
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1A1816]">
                    <Gamepad2 className="w-3.5 h-3.5 text-[#8F6A20]" aria-hidden="true" />
                    <span>Arena de Juegos y Ruleta 3D</span>
                  </span>
                  <span className="block text-[11px] text-[#57534E] tabular-nums">
                    {points} pts · {pendingRewardsCount} jugadas listas hoy
                  </span>
                </button>

                {onOpenWatchlist && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMegaMenuOpen(false);
                      onOpenWatchlist();
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#F7F7F7] flex items-center justify-between text-xs font-medium text-[#1A1816] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Heart className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                      <span>Favoritos y alertas de precio</span>
                    </span>
                    <span className="font-mono text-[10px] font-bold tabular-nums">
                      {favoritesCount}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Columna 4: Comercio y Soporte */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
                  Comercio y Soporte
                </p>
                <button
                  type="button"
                  onClick={() => setIsMegaMenuOpen(false)}
                  aria-label="Cerrar Menú Editorial"
                  className="w-7 h-7 rounded-full hover:bg-[#F7F7F7] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <div className="flex flex-col gap-1">
                {onOpenOrders && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMegaMenuOpen(false);
                      onOpenOrders();
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-medium text-[#1A1816] transition-colors cursor-pointer"
                  >
                    Mis Pedidos y Código PIN/QR
                  </button>
                )}
                {onOpenMessages && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMegaMenuOpen(false);
                      onOpenMessages();
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#F7F7F7] flex items-center justify-between text-xs font-medium text-[#1A1816] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <MessageSquare className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                      <span>Mensajes con tiendas</span>
                    </span>
                    {unreadMessagesCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#C84B28] text-white font-mono text-[10px] font-bold tabular-nums">
                        {unreadMessagesCount}
                      </span>
                    )}
                  </button>
                )}
                {onOpenSellerPublish && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMegaMenuOpen(false);
                      onOpenSellerPublish();
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-medium text-[#1A1816] transition-colors cursor-pointer"
                  >
                    Publicar producto local
                  </button>
                )}
                {onOpenMerchant && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMegaMenuOpen(false);
                      onOpenMerchant();
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-semibold text-[#045743] transition-colors cursor-pointer"
                  >
                    Centro del Comerciante
                  </button>
                )}
                {onOpenHelp && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMegaMenuOpen(false);
                      onOpenHelp();
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-medium text-[#57534E] inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                    <span>Ayuda, Garantía y Custodia Escrow</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* NIVEL 2: Barra Despejada de 4 Filtros Rápidos + Preferencias + Tiendas Oficiales */}
      <div
        className={`relative z-10 min-h-[54px] py-1.5 bg-[#FFFFFF]/96 backdrop-blur-md border-b border-[#E5E5E5] px-3 sm:px-6 lg:px-8 flex items-center transition-all duration-200 ease-out will-change-transform ${
          isHidden
            ? '-translate-y-full opacity-0 pointer-events-none'
            : 'translate-y-0 opacity-100'
        }`}
      >
        <div className="flex items-center justify-between gap-2 sm:gap-4 w-full min-w-0">
          <nav
            aria-label="Filtros rápidos de catálogo"
            className={`flex-1 min-w-0 flex flex-nowrap items-center gap-2 sm:gap-3 lg:gap-4 overflow-x-auto overscroll-x-contain no-scrollbar snap-x snap-proximity py-0.5 ${
              isCategoryContext
                ? 'justify-start'
                : 'lg:justify-between lg:max-w-3xl'
            }`}
          >
            {PRIMARY_LEVEL2_FILTERS.map((opt) => {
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
                  className={`snap-start min-h-[40px] sm:min-h-[36px] px-3.5 sm:px-4 rounded-lg text-[13px] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer flex items-center border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                    active
                      ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816] font-semibold shadow-xs'
                      : 'bg-transparent text-[#57534E] border-transparent font-medium hover:text-[#1A1816] hover:bg-[#F7F7F7]'
                  }`}
                >
                  {opt.label}
                </m.button>
              );
            })}
          </nav>

          <div className="relative flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsMegaMenuOpen(false);
                setIsPrefsOpen((prev) => !prev);
              }}
              aria-label="Filtros de búsqueda y preferencias"
              aria-expanded={isPrefsOpen}
              aria-controls="header-search-prefs-popover"
              className={`min-h-[40px] sm:min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                isPrefsOpen || hasExtraFilterActive
                  ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816]'
                  : 'bg-[#FFFFFF] text-[#1A1816] border-[#1A1816]/12 hover:bg-[#F7F7F7]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Preferencias</span>
            </button>

            <span
              aria-hidden="true"
              className="hidden sm:block h-5 w-px bg-[#1A1816]/12 shrink-0"
            />

            <m.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={onOpenOfficialStores}
              className={`min-h-[40px] sm:min-h-[36px] px-3 sm:px-4 rounded-lg text-[13px] font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                activeStore
                  ? 'bg-[#045743] text-[#FFFFFF] border-[#045743] shadow-xs'
                  : 'bg-[#FFFFFF] text-[#1A1816] border-[#1A1816]/12 hover:bg-[#F7F7F7] hover:border-[#045743]/35 hover:text-[#045743]'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {activeStore ? activeStore.name : 'Tiendas Oficiales'}
              </span>
            </m.button>

            {/* Popover de Preferencias y Filtros de Búsqueda */}
            {isPrefsOpen && (
              <div
                id="header-search-prefs-popover"
                role="dialog"
                aria-label="Preferencias y filtros del catálogo"
                className="absolute right-0 top-full mt-2 w-[300px] sm:w-[340px] rounded-2xl bg-[#FFFFFF] border border-[#1C1917]/15 shadow-xl p-4 space-y-4 z-50 text-[#1A1816]"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#1A1816]">
                    Preferencias y filtros del catálogo
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsPrefsOpen(false)}
                    aria-label="Cerrar preferencias"
                    className="w-7 h-7 rounded-full hover:bg-[#F7F7F7] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {/* Búsqueda directa */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = prefsSearchDraft.trim();
                    if (!trimmed) return;
                    onSelectSearchTerm?.(trimmed);
                    setIsPrefsOpen(false);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="search"
                    value={prefsSearchDraft}
                    onChange={(e) => setPrefsSearchDraft(e.target.value)}
                    placeholder="Buscar producto o marca..."
                    className="flex-1 h-9 px-3 rounded-lg bg-[#F7F7F7] border border-[#1C1917]/12 text-xs text-[#1A1816] focus:outline-none focus:border-[#1A1816]"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3 rounded-lg bg-[#1A1816] text-white text-xs font-semibold cursor-pointer"
                  >
                    Ir
                  </button>
                </form>

                {/* Vistas curadas adicionales */}
                <div className="space-y-2">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
                    Vistas curadas y colecciones
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PREFS_EXTRA_FILTERS.map((opt) => {
                      const active = quickFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            onFilterChange(opt.id);
                            setIsPrefsOpen(false);
                          }}
                          className={`p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816]'
                              : 'bg-[#F7F7F7] text-[#1A1816] border-[#1C1917]/10 hover:border-[#1A1816]'
                          }`}
                        >
                          <span className="block text-xs font-semibold leading-tight">
                            {opt.label}
                          </span>
                          <span className="block text-[10px] opacity-75 truncate mt-0.5">
                            {opt.hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Búsquedas recientes / rápidas */}
                <div className="space-y-2">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#57534E] inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    <span>Búsquedas rápidas</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {quickTerms.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          onSelectSearchTerm?.(term);
                          setIsPrefsOpen(false);
                        }}
                        className="px-2.5 py-1 rounded-full bg-[#F7F7F7] hover:bg-[#EFEFEF] border border-[#1C1917]/12 text-[11px] font-medium text-[#1A1816] cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Ambiente visual (Blanco Galería vs Arena Editorial) */}
                <div className="pt-2 border-t border-[#1C1917]/10 space-y-2">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
                    Superficie visual
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      aria-pressed={surfaceTheme === 'blanco'}
                      onClick={() => applySurfaceTheme('blanco')}
                      className={`px-2.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        surfaceTheme === 'blanco'
                          ? 'bg-[#1A1816] text-white border-[#1A1816]'
                          : 'bg-[#FFFFFF] text-[#1A1816] border-[#1C1917]/15'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Blanco Galería</span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={surfaceTheme === 'arena'}
                      onClick={() => applySurfaceTheme('arena')}
                      className={`px-2.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        surfaceTheme === 'arena'
                          ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816]'
                          : 'bg-[#F5F1E8] text-[#1A1816] border-[#1C1917]/15'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Arena Editorial</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
