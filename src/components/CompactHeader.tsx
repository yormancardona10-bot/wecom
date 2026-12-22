import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Clock,
  Gamepad2,
  Heart,
  HelpCircle,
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
  PRODUCTS,
  TIER_2_EXTRA_DISCOUNT_THRESHOLD,
  TIER_3_MYSTERY_BOX_THRESHOLD,
  formatCOP,
} from '../data/catalog';
import { getOfficialStoreById } from '../data/officialStores';
import { useScrollDirection } from '../hooks/useScrollDirection';
import type {
  CategoryId,
  OfficialStoreId,
  Product,
  QuickFilterType,
} from '../types/store';
import { formatEditorialTitle } from '../utils/catalogFormatters';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';
import { AnimatedCount } from './ui/AnimatedNumber';
import { GeometricBrandMark } from './ui/GeometricBrandMark';
import { KineticRewardButton } from './ui/KineticRewardButton';

interface CompactHeaderProps {
  query: string;
  quickFilter: QuickFilterType;
  selectedStoreId?: OfficialStoreId | null;
  isCategoryContext?: boolean;
  catalogProducts?: Product[];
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
  onSelectFeaturedProduct?: (categoryId: CategoryId, productId: string) => void;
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
  { id: 'under49', label: 'Menos de $50.000' },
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
  catalogProducts = PRODUCTS,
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
  onSelectFeaturedProduct,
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
  const { isHidden, scrollY } = useScrollDirection(8);
  const isScrolled = scrollY > 8;
  const [isMegaMenuOpen, setIsMegaMenuOpen] = useState(false);
  const [hoveredCatId, setHoveredCatId] = useState<CategoryId>(CATEGORIES[0].id);
  const [isPrefsOpen, setIsPrefsOpen] = useState(false);
  const [prefsSearchDraft, setPrefsSearchDraft] = useState(query);
  const [surfaceTheme, setSurfaceTheme] = useState<'blanco' | 'arena'>(() => {
    if (typeof window === 'undefined') return 'blanco';
    try {
      return window.localStorage.getItem(SURFACE_THEME_KEY) === 'arena'
        ? 'arena'
        : 'blanco';
    } catch {
      return 'blanco';
    }
  });

  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setPrefsSearchDraft(query);
  }, [query]);

  useEffect(() => {
    if (!isMegaMenuOpen && !isPrefsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMegaMenuOpen(false);
        setIsPrefsOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (
        headerRef.current &&
        !headerRef.current.contains(e.target as Node)
      ) {
        setIsMegaMenuOpen(false);
        setIsPrefsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [isMegaMenuOpen, isPrefsOpen]);

  const applySurfaceTheme = (next: 'blanco' | 'arena') => {
    setSurfaceTheme(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(SURFACE_THEME_KEY, next);
      } catch {
        // Ignorar si localStorage está restringido
      }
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

  const activeMegaCategory =
    CATEGORIES.find((c) => c.id === hoveredCatId) ?? CATEGORIES[0];
  const categoryCounts = CATEGORIES.reduce<Record<CategoryId, number>>(
    (acc, cat) => {
      acc[cat.id] = catalogProducts.filter((p) => p.categoryId === cat.id).length;
      return acc;
    },
    {} as Record<CategoryId, number>
  );
  const featuredMegaProducts = catalogProducts
    .filter((p) => p.categoryId === activeMegaCategory.id)
    .sort((a, b) => {
      const scoreA = (a.isTopSeller ? 2 : 0) + (a.isFlashDeal ? 1 : 0);
      const scoreB = (b.isTopSeller ? 2 : 0) + (b.isFlashDeal ? 1 : 0);
      if (scoreB !== scoreA) return scoreB - scoreA;
      return b.discountPercent - a.discountPercent;
    })
    .slice(0, 2);

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 z-30 w-full transition-shadow duration-200 ${
        isScrolled ? 'shadow-[0_4px_20px_rgba(17,24,39,0.06)]' : ''
      }`}
    >
      {/* NIVEL 1: Barra Principal Sticky (h-14 / 56px, Blanco Galería) */}
      <div className="relative z-20 h-[56px] w-full min-w-0 bg-[#FFFFFF]/95 backdrop-blur-md border-b border-[#E5E7EB] px-2 sm:px-5 flex items-center justify-between gap-1.5 sm:gap-2.5">
        {/* Izquierda: Isotipo WECOM + Botón textual Menú (Mega-Menú Editorial 4 columnas) */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsMegaMenuOpen(false);
              setIsPrefsOpen(false);
              onGoHome();
            }}
            className="min-h-[44px] px-1 flex items-center gap-2 shrink-0 cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827]"
          >
            <GeometricBrandMark variant="W" size={26} />
            <span className="font-extrabold text-sm tracking-[0.2em] text-[#111827] uppercase">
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
            className={`h-9 px-2.5 sm:px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827] ${
              isMegaMenuOpen
                ? 'bg-[#111827] text-[#FFFFFF] border-[#111827]'
                : 'bg-[#FFFFFF] text-[#111827] border-[#E5E7EB] hover:border-[#111827]'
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

        {/* Centro: Buscador redondeado integrado (Ctrl+K / Cmd+K) sobre #F3F4F6 */}
        <button
          type="button"
          onClick={onOpenSearchPalette}
          aria-label="Buscar piezas, marcas o categorías"
          className="w-9 h-9 sm:w-auto sm:flex-1 sm:max-w-sm lg:max-w-md px-0 sm:px-3.5 rounded-full bg-[#F3F4F6] hover:bg-[#E5E7EB]/70 border border-[#E5E7EB] flex items-center justify-center sm:justify-between gap-2 text-left transition-colors duration-150 cursor-pointer min-w-0 shrink-0 sm:shrink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827]"
        >
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <Search
              className="w-3.5 h-3.5 text-[#525252] shrink-0"
              aria-hidden="true"
            />
            <span className="hidden sm:inline text-xs text-[#525252] truncate">
              {query.trim()
                ? query
                : 'Buscar piezas, marcas o categorías...'}
            </span>
          </div>
          <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#FFFFFF] border border-[#E5E7EB] text-[10px] font-mono font-semibold text-[#525252] shrink-0">
            Ctrl+K
          </kbd>
        </button>

        {/* Derecha limpia: Vender + Mi Comercio + Juegos 3D + Mis Pedidos + Perfil + Bolsa */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {onOpenSellerPublish && (
            <button
              type="button"
              onClick={onOpenSellerPublish}
              aria-label="Vender o publicar producto"
              className="h-9 px-2 sm:px-2.5 rounded-lg border border-[#E5E7EB] bg-[#FFFFFF] hover:border-[#C84B28] text-[#111827] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827]"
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

          <div className="hidden sm:block shrink-0">
            <KineticRewardButton
              points={points}
              pendingRewardsCount={pendingRewardsCount}
              onClick={onOpenRewardsHub}
            />
          </div>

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

      {/* Mega-Menú Retail Blanco (3 Columnas: Categorías con conteo · Subcolecciones · 2 Destacados dinámicos) */}
      {isMegaMenuOpen && (
        <div
          id="wecom-editorial-megamenu"
          role="region"
          aria-label="Menú Editorial WECOM"
          className="absolute left-0 right-0 top-[56px] z-40 bg-[#FFFFFF] border-b border-[#E5E7EB] shadow-[0_18px_40px_rgba(17,24,39,0.10)] px-4 sm:px-8 py-5"
        >
          <div className="max-w-[1440px] mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6 text-[#111827]">
            {/* Columna izquierda: Categorías con contador de piezas */}
            <div className="lg:col-span-4 space-y-2.5">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#525252]">
                Colecciones y categorías
              </p>
              <ul className="grid grid-cols-1 gap-1">
                {CATEGORIES.map((cat) => {
                  const isActiveCat = cat.id === activeMegaCategory.id;
                  const count = categoryCounts[cat.id] ?? 0;
                  return (
                    <li key={cat.id}>
                      <button
                        type="button"
                        onMouseEnter={() => setHoveredCatId(cat.id)}
                        onFocus={() => setHoveredCatId(cat.id)}
                        onClick={() => {
                          setIsMegaMenuOpen(false);
                          onSelectCategory?.(cat.id);
                        }}
                        className={`w-full px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                          isActiveCat
                            ? 'bg-[#F7F7F7] text-[#111827] border border-[#E5E7EB]'
                            : 'hover:bg-[#F7F7F7] text-[#111827] border border-transparent'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[10px] text-[#525252] tabular-nums">
                            {cat.number}
                          </span>
                          <span className="truncate font-semibold text-[#111827]">
                            {cat.name}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-2 shrink-0 tabular-nums">
                          <span className="font-mono text-[10px] text-[#525252]">
                            {count} pzs
                          </span>
                          <span className="font-mono text-[10px] font-bold text-[#C84B28]">
                            -{cat.maxDiscountPercent}%
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Columna central: Subcolecciones y accesos rápidos */}
            <div className="lg:col-span-4 space-y-3 lg:border-x lg:border-[#E5E7EB] lg:px-5">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#525252]">
                Explorar tienda · Subcolecciones
              </p>

              <div className="grid grid-cols-1 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsMegaMenuOpen(false);
                    onFilterChange('flash');
                  }}
                  className="w-full px-2.5 py-2 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-semibold text-[#C84B28] transition-colors cursor-pointer"
                >
                  Ofertas Relámpago ⚡
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMegaMenuOpen(false);
                    onFilterChange('top');
                  }}
                  className="w-full px-2.5 py-2 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-medium text-[#111827] transition-colors cursor-pointer"
                >
                  Más vendidos 🔥
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMegaMenuOpen(false);
                    onOpenOfficialStores();
                  }}
                  className="w-full px-2.5 py-2 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-semibold text-[#045743] inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Retiro hoy Valle de Aburrá · Tiendas Oficiales</span>
                </button>
                {onOpenOrders && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMegaMenuOpen(false);
                      onOpenOrders();
                    }}
                    className="w-full px-2.5 py-2 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-medium text-[#111827] transition-colors cursor-pointer"
                  >
                    Mis Pedidos y Código PIN/QR
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsMegaMenuOpen(false);
                    onOpenRewardsHub();
                  }}
                  className="w-full px-2.5 py-2 rounded-lg hover:bg-[#F7F7F7] flex items-center justify-between text-left text-xs font-semibold text-[#111827] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Gamepad2 className="w-3.5 h-3.5 text-[#C49A45]" aria-hidden="true" />
                    <span>Juegos 3D y Mis Premios</span>
                  </span>
                  <span className="font-mono text-[10px] text-[#525252] tabular-nums">
                    {points} pts · {pendingRewardsCount} hoy
                  </span>
                </button>
              </div>

              <p className="pt-2 border-t border-[#E5E7EB] font-mono text-[10px] font-bold uppercase tracking-wider text-[#525252]">
                Comercio y Soporte
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {onOpenWatchlist && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMegaMenuOpen(false);
                      onOpenWatchlist();
                    }}
                    className="px-2.5 py-1.5 rounded-lg hover:bg-[#F7F7F7] flex items-center justify-between text-xs font-medium text-[#111827] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                      <span>Favoritos</span>
                    </span>
                    <span className="font-mono text-[10px] font-bold tabular-nums">
                      {favoritesCount}
                    </span>
                  </button>
                )}
                {onOpenMessages && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMegaMenuOpen(false);
                      onOpenMessages();
                    }}
                    className="px-2.5 py-1.5 rounded-lg hover:bg-[#F7F7F7] flex items-center justify-between text-xs font-medium text-[#111827] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                      <span>Mensajes</span>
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
                    className="px-2.5 py-1.5 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-medium text-[#111827] transition-colors cursor-pointer"
                  >
                    Publicar producto
                  </button>
                )}
                {onOpenMerchant && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMegaMenuOpen(false);
                      onOpenMerchant();
                    }}
                    className="px-2.5 py-1.5 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-semibold text-[#045743] transition-colors cursor-pointer"
                  >
                    Centro Comerciante
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsMegaMenuOpen(false);
                    onOpenToolsMenu();
                  }}
                  aria-expanded={isRailOpen}
                  className="px-2.5 py-1.5 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-medium text-[#525252] transition-colors cursor-pointer"
                >
                  Cajón rápido
                </button>
                {onOpenHelp && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMegaMenuOpen(false);
                      onOpenHelp();
                    }}
                    className="px-2.5 py-1.5 rounded-lg hover:bg-[#F7F7F7] text-left text-xs font-medium text-[#525252] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                    <span>Ayuda Escrow</span>
                  </button>
                )}
              </div>
            </div>

            {/* Columna derecha: 2 tarjetas destacadas dinámicas de la categoría activa */}
            <div className="lg:col-span-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#525252]">
                    Destacados en {activeMegaCategory.name}
                  </p>
                  <p className="text-[11px] text-[#525252] truncate">
                    {activeMegaCategory.subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMegaMenuOpen(false)}
                  aria-label="Cerrar Menú Editorial"
                  className="w-8 h-8 rounded-full border border-[#E5E7EB] hover:bg-[#F7F7F7] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <div
                data-testid="megamenu-featured-cards"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-3"
              >
                {featuredMegaProducts.map((prod) => {
                  const { cleanTitle } = formatEditorialTitle(prod.name);
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => {
                        setIsMegaMenuOpen(false);
                        if (onSelectFeaturedProduct) {
                          onSelectFeaturedProduct(prod.categoryId, prod.id);
                        } else {
                          onSelectCategory?.(prod.categoryId);
                        }
                      }}
                      className="group rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] hover:border-[#111827] hover:shadow-sm overflow-hidden text-left transition-all cursor-pointer flex flex-col"
                    >
                      <div className="relative aspect-square w-full bg-[#F7F7F7] overflow-hidden">
                        <ResilientImage
                          src={prod.image}
                          alt={cleanTitle}
                          fallbackTitle={prod.shortLabel}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        {prod.discountPercent > 0 && (
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#C84B28] text-[#FFFFFF] font-mono text-[10px] font-bold tabular-nums">
                            -{prod.discountPercent}%
                          </span>
                        )}
                      </div>
                      <div className="p-2.5 space-y-1">
                        <p className="text-xs font-semibold text-[#111827] line-clamp-2 leading-snug">
                          {cleanTitle}
                        </p>
                        <p className="text-xs font-bold text-[#111827] tabular-nums">
                          {formatCOP(prod.price)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsMegaMenuOpen(false);
                  onSelectCategory?.(activeMegaCategory.id);
                }}
                className="w-full py-2 px-3 rounded-xl bg-[#F7F7F7] hover:bg-[#EFEFEF] border border-[#E5E7EB] text-xs font-semibold text-[#111827] flex items-center justify-between transition-colors cursor-pointer"
              >
                <span>Ver toda la colección {activeMegaCategory.name}</span>
                <span className="font-mono text-[11px] text-[#045743]">
                  {categoryCounts[activeMegaCategory.id] ?? 0} piezas →
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NIVEL 2: Barra Despejada de 4 Filtros Rápidos + Preferencias + Tiendas Oficiales */}
      <div
        className={`relative z-10 min-h-[54px] py-1.5 bg-[#FFFFFF]/96 backdrop-blur-md border-b border-[#E5E7EB] px-3 sm:px-6 lg:px-8 flex items-center transition-all duration-200 ease-out will-change-transform ${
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
                  className={`snap-start min-h-[40px] sm:min-h-[36px] px-3.5 sm:px-4 rounded-lg text-[13px] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer flex items-center border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827] ${
                    active
                      ? 'bg-[#111827] text-[#FFFFFF] border-[#111827] font-semibold shadow-xs'
                      : 'bg-transparent text-[#525252] border-transparent font-medium hover:text-[#111827] hover:bg-[#F7F7F7]'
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
              className={`min-h-[40px] sm:min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827] ${
                isPrefsOpen || hasExtraFilterActive
                  ? 'bg-[#111827] text-[#FFFFFF] border-[#111827]'
                  : 'bg-[#FFFFFF] text-[#111827] border-[#E5E7EB] hover:bg-[#F7F7F7]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Preferencias</span>
            </button>

            <span
              aria-hidden="true"
              className="hidden sm:block h-5 w-px bg-[#E5E7EB] shrink-0"
            />

            <m.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={onOpenOfficialStores}
              className={`min-h-[40px] sm:min-h-[36px] px-3 sm:px-4 rounded-lg text-[13px] font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827] ${
                activeStore
                  ? 'bg-[#045743] text-[#FFFFFF] border-[#045743] shadow-xs'
                  : 'bg-[#FFFFFF] text-[#111827] border-[#E5E7EB] hover:bg-[#F7F7F7] hover:border-[#045743]/35 hover:text-[#045743]'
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
                className="absolute right-0 top-full mt-2 w-[300px] sm:w-[340px] rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] shadow-xl p-4 space-y-4 z-50 text-[#111827]"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#111827]">
                    Preferencias y filtros del catálogo
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsPrefsOpen(false)}
                    aria-label="Cerrar preferencias"
                    className="w-8 h-8 rounded-full hover:bg-[#F7F7F7] flex items-center justify-center cursor-pointer"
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
                    className="flex-1 h-9 px-3 rounded-lg bg-[#F7F7F7] border border-[#E5E7EB] text-xs text-[#111827] focus:outline-none focus:border-[#111827]"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3 rounded-lg bg-[#111827] text-white text-xs font-semibold cursor-pointer"
                  >
                    Ir
                  </button>
                </form>

                {/* Vistas curadas adicionales */}
                <div className="space-y-2">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#525252]">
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
                              ? 'bg-[#111827] text-[#FFFFFF] border-[#111827]'
                              : 'bg-[#F7F7F7] text-[#111827] border-[#E5E7EB] hover:border-[#111827]'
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
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#525252] inline-flex items-center gap-1">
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
                        className="px-2.5 py-1 rounded-full bg-[#F7F7F7] hover:bg-[#EFEFEF] border border-[#E5E7EB] text-[11px] font-medium text-[#111827] cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Ambiente visual (Blanco Galería vs Arena Editorial) */}
                <div className="pt-2 border-t border-[#E5E7EB] space-y-2">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#525252]">
                    Superficie visual
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      aria-pressed={surfaceTheme === 'blanco'}
                      onClick={() => applySurfaceTheme('blanco')}
                      className={`px-2.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        surfaceTheme === 'blanco'
                          ? 'bg-[#111827] text-white border-[#111827]'
                          : 'bg-[#FFFFFF] text-[#111827] border-[#E5E7EB]'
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
                          : 'bg-[#F5F1E8] text-[#1A1816] border-[#E5E7EB]'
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
