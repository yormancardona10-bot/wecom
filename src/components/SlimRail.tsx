import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  ChevronDown,
  Heart,
  HelpCircle,
  Layers,
  LogOut,
  Menu,
  MessageSquare,
  PlusCircle,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  User,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { m } from 'motion/react';
import { CATEGORIES, PRODUCTS } from '../data/catalog';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { useLightweightMode } from '../hooks/useLightweightMode';
import type { AuthSession, CategoryId } from '../types/store';
import { haptics } from '../utils/haptics';
import { isSfxEnabled, subscribeSfx, toggleSfxEnabled } from '../utils/soundFx';
import { PWAInstallButton } from './PWAInstallButton';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';
import { AnimatedCount } from './ui/AnimatedNumber';
import { GeometricBrandMark } from './ui/GeometricBrandMark';

const FEATURED_PRODUCT_BY_CATEGORY = CATEGORIES.reduce<
  Record<
    CategoryId,
    { image: string; alt: string; label: string; discountPercent: number }
  >
>(
  (acc, cat) => {
    const categoryProducts = PRODUCTS.filter((p) => p.categoryId === cat.id);
    const featured =
      categoryProducts.find((p) => p.isTopSeller) ??
      categoryProducts.find((p) => p.isFlashDeal) ??
      categoryProducts[0];
    acc[cat.id] = {
      image: featured?.image ?? cat.heroImage,
      alt: featured?.imageAlt ?? `${cat.name} — ${cat.subtitle}`,
      label: featured?.shortLabel ?? cat.subtitle,
      discountPercent: Math.max(
        cat.maxDiscountPercent,
        featured?.discountPercent ?? 0
      ),
    };
    return acc;
  },
  {} as Record<
    CategoryId,
    { image: string; alt: string; label: string; discountPercent: number }
  >
);

const COLLAPSED_PREVIEW_CATEGORIES = CATEGORIES.slice(0, 4);

export interface SlimRailProps {
  cartCount: number;
  favoritesCount: number;
  points?: number;
  pendingRewardsCount?: number;
  unreadMessagesCount?: number;
  authSession?: AuthSession | null;
  activeView: 'store' | 'immersion' | 'dashboard' | 'merchant';
  isToolsOpen?: boolean;
  onToolsOpenChange?: (open: boolean) => void;
  onGoHome: () => void;
  onSelectCategory: (categoryId: CategoryId) => void;
  onOpenFlashDeals: () => void;
  onOpenOfficialStores: () => void;
  onOpenWatchlist: () => void;
  onOpenBundleBuilder: () => void;
  onOpenRewardsHub: () => void;
  onOpenWelcomeModal: () => void;
  onOpenAuthPortal?: () => void;
  onOpenMerchantWorkspace?: () => void;
  onOpenMessages?: () => void;
  onLogout?: () => void;
  onOpenCart: () => void;
  onOpenDashboard: () => void;
  onOpenPublish: () => void;
  onOpenHelp: () => void;
}

interface RailTooltipItemProps {
  label: string;
  isActive?: boolean;
  children: ReactNode;
}

function RailTooltipItem({
  label,
  isActive = false,
  children,
}: RailTooltipItemProps) {
  return (
    <div className="relative group flex items-center justify-center">
      {isActive && (
        <m.span
          layoutId="rail-active-indicator"
          aria-hidden="true"
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-[2px] h-5 rounded-full bg-[#C84B28]"
        />
      )}
      {children}
      <span
        role="tooltip"
        className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute left-full ml-2.5 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-md bg-[#1A1816] text-white text-[11px] font-medium whitespace-nowrap shadow-md z-50"
      >
        {label}
      </span>
    </div>
  );
}

export function SlimRail({
  cartCount,
  favoritesCount,
  points = 0,
  pendingRewardsCount = 0,
  unreadMessagesCount = 0,
  authSession = null,
  activeView,
  isToolsOpen,
  onToolsOpenChange,
  onGoHome,
  onSelectCategory,
  onOpenFlashDeals,
  onOpenOfficialStores,
  onOpenWatchlist,
  onOpenBundleBuilder,
  onOpenRewardsHub,
  onOpenWelcomeModal,
  onOpenAuthPortal,
  onOpenMerchantWorkspace,
  onOpenMessages,
  onLogout,
  onOpenCart,
  onOpenDashboard,
  onOpenPublish,
  onOpenHelp,
}: SlimRailProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const [sfxOn, setSfxOn] = useState<boolean>(() => isSfxEnabled());
  const { isLightweight2D, toggleLightweight2D } = useLightweightMode();

  const menuOpen = isToolsOpen ?? internalOpen;
  const setMenuOpen = (next: boolean) => {
    setInternalOpen(next);
    onToolsOpenChange?.(next);
  };

  useDialogA11y(menuOpen, () => setMenuOpen(false));

  useEffect(() => {
    return subscribeSfx(setSfxOn);
  }, []);

  const runAndClose = (action: () => void) => {
    haptics.tap();
    action();
    setMenuOpen(false);
  };

  return (
    <>
      {/* Desktop Fixed Slim Rail (56px) con tooltips, indicador activo 2px y gap >= 8px */}
      <aside
        aria-label="Barra lateral de navegación"
        className="hidden md:flex fixed left-0 top-0 bottom-0 w-14 z-40 bg-[#FFFFFF] border-r border-[#E6E6E2] flex-col items-center justify-between py-3.5"
      >
        {/* Isotipo poligonal WECOM */}
        <RailTooltipItem
          label="Inicio WECOM"
          isActive={activeView === 'store' && !menuOpen}
        >
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onGoHome();
            }}
            aria-label="Volver al inicio WECOM"
            className="cursor-pointer min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-[#F8F9FA] transition-colors focus-visible:outline-2 focus-visible:outline-[#C84B28]"
          >
            <GeometricBrandMark variant="W" size={30} />
          </button>
        </RailTooltipItem>

        {/* Grupo Explorar & Crear (44x44px cada objetivo, gap-2 = 8px) */}
        <div className="flex flex-col items-center gap-2">
          <RailTooltipItem
            label="Menú"
            isActive={menuOpen || activeView === 'immersion'}
          >
            <ActionButton
              variant="ghost"
              size="icon"
              onClick={() => {
                haptics.tap();
                setMenuOpen(true);
              }}
              aria-label="Abrir menú y herramientas WECOM"
            >
              <Menu className="w-5 h-5 stroke-[1.75]" aria-hidden="true" />
            </ActionButton>
          </RailTooltipItem>

          <RailTooltipItem label="Favoritos">
            <ActionButton
              variant="ghost"
              size="icon"
              onClick={() => {
                haptics.tap();
                onOpenWatchlist();
              }}
              aria-label={`Abrir Favoritos (${favoritesCount} guardados)`}
              className="relative"
            >
              <Heart
                className={`w-4 h-4 ${
                  favoritesCount > 0 ? 'fill-[#9E1B32] text-[#9E1B32]' : ''
                }`}
                aria-hidden="true"
              />
              {favoritesCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#1A1816] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {favoritesCount}
                </span>
              )}
            </ActionButton>
          </RailTooltipItem>

          <RailTooltipItem label="Armar Set (-12%)">
            <ActionButton
              variant="ghost"
              size="icon"
              onClick={() => {
                haptics.tap();
                onOpenBundleBuilder();
              }}
              aria-label="Armar Set -12%"
            >
              <Layers className="w-4 h-4 text-[#C84B28]" aria-hidden="true" />
            </ActionButton>
          </RailTooltipItem>

          <RailTooltipItem label="Publicar">
            <ActionButton
              variant="secondary"
              size="icon"
              onClick={() => {
                haptics.tap();
                onOpenPublish();
              }}
              aria-label="Publicar producto local"
            >
              <PlusCircle className="w-4 h-4 stroke-[1.9]" aria-hidden="true" />
            </ActionButton>
          </RailTooltipItem>

          {onOpenMerchantWorkspace && (
            <RailTooltipItem
              label="Mi Comercio"
              isActive={activeView === 'merchant' && !menuOpen}
            >
              <ActionButton
                variant={activeView === 'merchant' ? 'primary' : 'ghost'}
                size="icon"
                onClick={() => {
                  haptics.tap();
                  onOpenMerchantWorkspace();
                }}
                aria-label="Abrir Mi Comercio"
              >
                <Store className="w-4 h-4 stroke-[1.8]" aria-hidden="true" />
              </ActionButton>
            </RailTooltipItem>
          )}

          {onOpenMessages && (
            <RailTooltipItem label="Mensajes">
              <ActionButton
                variant="ghost"
                size="icon"
                onClick={() => {
                  haptics.tap();
                  onOpenMessages();
                }}
                aria-label={`Abrir Mensajes${unreadMessagesCount > 0 ? ` (${unreadMessagesCount} sin leer)` : ''}`}
                className="relative"
              >
                <MessageSquare className="w-4 h-4 stroke-[1.8]" aria-hidden="true" />
                {unreadMessagesCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#C84B28] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadMessagesCount}
                  </span>
                )}
              </ActionButton>
            </RailTooltipItem>
          )}

          <RailTooltipItem
            label="Panel"
            isActive={activeView === 'dashboard' && !menuOpen}
          >
            <ActionButton
              variant={activeView === 'dashboard' ? 'primary' : 'ghost'}
              size="icon"
              onClick={() => {
                haptics.tap();
                onOpenDashboard();
              }}
              aria-label="Abrir Panel WECOM STORE"
            >
              <BarChart3 className="w-4 h-4 stroke-[1.8]" aria-hidden="true" />
            </ActionButton>
          </RailTooltipItem>
        </div>

        {/* Grupo Cuenta & Sistema (44x44px, gap-2 = 8px) */}
        <div className="flex flex-col items-center gap-2">
          <RailTooltipItem
            label={sfxOn ? 'Sonido SFX activo' : 'Sonido SFX silenciado'}
          >
            <ActionButton
              variant="ghost"
              size="icon"
              onClick={() => toggleSfxEnabled()}
              aria-pressed={sfxOn}
              aria-label={
                sfxOn
                  ? 'Silenciar efectos de sonido'
                  : 'Activar efectos de sonido'
              }
              className={sfxOn ? 'text-[#045743]' : 'text-[#57534E]'}
            >
              {sfxOn ? (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              )}
            </ActionButton>
          </RailTooltipItem>

          <PWAInstallButton variant="rail-icon" />

          <RailTooltipItem
            label={
              authSession
                ? `${authSession.fullName} · ${authSession.role === 'comerciante' ? 'Comerciante' : 'Comprador'}`
                : 'Ingresar a WECOM'
            }
          >
            <ActionButton
              variant="ghost"
              size="icon"
              onClick={() => {
                haptics.tap();
                (onOpenAuthPortal ?? onOpenWelcomeModal)();
              }}
              aria-label={
                authSession
                  ? `Cuenta activa: ${authSession.fullName}`
                  : 'Ingresar o crear cuenta WECOM'
              }
              className={
                authSession
                  ? authSession.role === 'comerciante'
                    ? 'text-[#045743]'
                    : 'text-[#C84B28]'
                  : ''
              }
            >
              {authSession?.role === 'comerciante' ? (
                <Store className="w-4 h-4 stroke-[1.8]" aria-hidden="true" />
              ) : (
                <User className="w-4 h-4 stroke-[1.8]" aria-hidden="true" />
              )}
            </ActionButton>
          </RailTooltipItem>

          <RailTooltipItem label="Ayuda">
            <ActionButton
              variant="ghost"
              size="icon"
              onClick={() => {
                haptics.tap();
                onOpenHelp();
              }}
              aria-label="Centro de ayuda y Escrow"
            >
              <HelpCircle className="w-4 h-4 stroke-[1.8]" aria-hidden="true" />
            </ActionButton>
          </RailTooltipItem>

          <RailTooltipItem label="Bolsa">
            <ActionButton
              variant="ghost"
              size="icon"
              onClick={() => {
                haptics.tap();
                onOpenCart();
              }}
              aria-label={`Abrir bolsa de compras (${cartCount} artículos)`}
              className="relative"
            >
              <ShoppingBag className="w-4 h-4 stroke-[1.8]" aria-hidden="true" />
              {cartCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#9E1B32] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-xs">
                  {cartCount}
                </span>
              )}
            </ActionButton>
          </RailTooltipItem>
        </div>
      </aside>

      {/* Menú Bento 1px: Cabecera Limpia + Grid 2×2 + Colecciones Colapsables + Origin List */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex"
          role="dialog"
          aria-modal="true"
          aria-labelledby="slim-rail-menu-title"
          onClick={() => setMenuOpen(false)}
        >
          <nav
            data-lenis-prevent
            aria-label="Menú principal WECOM"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm h-[100dvh] bg-[#FFFFFF] border-r border-[#E6E6E2] px-5 pt-5 pb-24 flex flex-col gap-5 overflow-y-auto shadow-2xl"
          >
            {/* Cabecera Limpia del Drawer */}
            <header className="pb-4 border-b border-[#1A1816]/10 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <GeometricBrandMark variant="W" size={30} />
                  <div className="min-w-0">
                    <span
                      id="slim-rail-menu-title"
                      className="block font-extrabold text-[13px] tracking-[0.22em] text-[#C84B28] uppercase"
                    >
                      WECOM · MENÚ
                    </span>
                    <p className="text-xs text-[#57534E] mt-0.5">
                      Atajos, colecciones y tu cuenta
                    </p>
                  </div>
                </div>
                <ActionButton
                  variant="ghost"
                  size="icon"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Cerrar menú"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </ActionButton>
              </div>

              {/* Indicador de estado discreto + Acceso Cuenta */}
              <div className="inline-flex items-center gap-2 text-[11px] font-mono text-[#57534E]">
                <AnimatedCount
                  value={points}
                  suffix=" pts"
                  className="font-semibold text-[#1A1816]"
                />
                <span aria-hidden="true">·</span>
                <AnimatedCount
                  value={favoritesCount}
                  suffix=" guardados"
                  className="font-semibold text-[#1A1816]"
                />
              </div>

              {authSession ? (
                <div className="p-2.5 rounded-xl bg-white/80 border border-[#1C1917]/12 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => runAndClose(onOpenAuthPortal ?? onOpenWelcomeModal)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span
                      className={`w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0 ${
                        authSession.role === 'comerciante'
                          ? 'bg-[#045743]/12 text-[#045743]'
                          : 'bg-[#C84B28]/12 text-[#C84B28]'
                      }`}
                    >
                      {authSession.role === 'comerciante' ? (
                        <Store className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <User className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-[#1A1816] truncate">
                        {authSession.fullName}
                      </span>
                      <span className="block text-[10px] font-mono text-[#57534E] truncate">
                        {authSession.role === 'comerciante'
                          ? authSession.storeName || 'Comerciante'
                          : 'Comprador'}{' '}
                        · {authSession.city}
                      </span>
                    </span>
                  </button>
                  {onLogout && (
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tick();
                        onLogout();
                        setMenuOpen(false);
                      }}
                      aria-label="Cerrar sesión"
                      className="min-h-[34px] px-2 rounded-lg text-[11px] font-semibold text-[#9E1B32] hover:bg-[#9E1B32]/10 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Salir</span>
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => runAndClose(onOpenAuthPortal ?? onOpenWelcomeModal)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white/80 hover:bg-[#F8F9FA] border border-[#1C1917]/15 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <User className="w-4 h-4 text-[#C84B28] shrink-0" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-[#1A1816] truncate">
                        Ingresar o crear cuenta
                      </span>
                      <span className="block text-[10px] text-[#57534E] truncate">
                        Comprador o Comerciante · Valle de Aburrá
                      </span>
                    </span>
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#57534E] shrink-0" aria-hidden="true" />
                </button>
              )}
            </header>

            {/* Bloque 1: Bento 2×2 Accesos Directos */}
            <section aria-label="Accesos directos" className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
                Accesos Rápidos
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <m.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => runAndClose(onOpenFlashDeals)}
                  className="w-full min-h-[76px] p-3.5 rounded-xl bg-white/65 border border-[#1A1816]/10 hover:bg-[#F8F9FA] hover:border-[#1A1816]/30 text-left flex flex-col justify-between gap-2 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
                >
                  <span className="w-7 h-7 rounded-lg bg-[#F8F9FA] border border-[#E6E6E2] text-[#C84B28] inline-flex items-center justify-center shrink-0">
                    <Zap className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-[#1A1816] leading-tight truncate">
                      Relámpago
                    </p>
                    <p className="text-[11px] text-[#57534E] truncate mt-0.5">
                      Ofertas hoy
                    </p>
                  </div>
                </m.button>

                <m.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => runAndClose(onOpenOfficialStores)}
                  className="w-full min-h-[76px] p-3.5 rounded-xl bg-white/65 border border-[#1A1816]/10 hover:bg-[#F8F9FA] hover:border-[#1A1816]/30 text-left flex flex-col justify-between gap-2 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
                >
                  <span className="w-7 h-7 rounded-lg bg-[#F8F9FA] border border-[#E6E6E2] text-[#045743] inline-flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-[#1A1816] leading-tight truncate">
                      Tiendas (4)
                    </p>
                    <p className="text-[11px] text-[#57534E] truncate mt-0.5">
                      Envío 24–48h
                    </p>
                  </div>
                </m.button>

                <m.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => runAndClose(onOpenBundleBuilder)}
                  className="w-full min-h-[76px] p-3.5 rounded-xl bg-white/65 border border-[#1A1816]/10 hover:bg-[#F8F9FA] hover:border-[#1A1816]/30 text-left flex flex-col justify-between gap-2 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
                >
                  <span className="w-7 h-7 rounded-lg bg-[#F8F9FA] border border-[#E6E6E2] text-[#C84B28] inline-flex items-center justify-center shrink-0">
                    <Layers className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-[#1A1816] leading-tight truncate">
                      Armar Set
                    </p>
                    <p className="text-[11px] text-[#57534E] truncate mt-0.5">
                      Ahorra -12%
                    </p>
                  </div>
                </m.button>

                <m.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => runAndClose(onOpenRewardsHub)}
                  className="group relative w-full min-h-[76px] p-3.5 rounded-xl bg-white/65 border border-[#1A1816]/10 hover:bg-[#F8F9FA] hover:border-[#C49A45]/60 text-left flex flex-col justify-between gap-2 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="w-7 h-7 rounded-lg bg-[#F8F9FA] border border-[#E6E6E2] text-[#E84A27] inline-flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:rotate-12">
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                    </span>
                    {pendingRewardsCount > 0 && (
                      <span
                        title={`${pendingRewardsCount} juegos disponibles hoy`}
                        className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold leading-none bg-[#C49A45]/20 text-[#8A6826] border border-[#C49A45]/35 tabular-nums shrink-0"
                      >
                        {pendingRewardsCount}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-[#1A1816] leading-tight truncate">
                      Juegos
                    </p>
                    <p className="text-[11px] text-[#57534E] truncate mt-0.5">
                      Ruleta y premios
                    </p>
                  </div>
                </m.button>
              </div>
            </section>

            {/* Bloque 2: Colecciones Editorial Lookbook Colapsables */}
            <section
              aria-label="Colecciones editoriales"
              className="pt-4 border-t border-[#1A1816]/10 space-y-2.5"
            >
              <button
                type="button"
                aria-expanded={collectionsOpen}
                aria-controls="slim-rail-collections-grid"
                onClick={() => {
                  haptics.tap();
                  setCollectionsOpen((prev) => !prev);
                }}
                className="w-full min-h-[44px] px-2 py-1.5 rounded-lg hover:bg-[#F8F9FA] flex items-center justify-between gap-2 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
              >
                <div className="min-w-0">
                  <span className="block text-[12px] font-bold uppercase tracking-[0.12em] text-[#1A1816]">
                    Explorar colecciones (08)
                  </span>
                  {!collectionsOpen && (
                    <span className="block text-xs text-[#57534E] truncate mt-0.5">
                      Tech, Moda, Óptica, Botánica y 4 más
                    </span>
                  )}
                </div>
                <span className="flex items-center gap-2 shrink-0">
                  {!collectionsOpen && (
                    <span
                      aria-hidden="true"
                      className="flex items-center -space-x-2"
                    >
                      {COLLAPSED_PREVIEW_CATEGORIES.map((cat) => {
                        const featured = FEATURED_PRODUCT_BY_CATEGORY[cat.id];
                        return (
                          <ResilientImage
                            key={cat.id}
                            src={featured.image}
                            alt=""
                            fallbackTitle={cat.name}
                            className="w-6 h-6 rounded-full object-cover ring-2 ring-[#FFFFFF] bg-[#F8F9FA] shadow-xs"
                          />
                        );
                      })}
                    </span>
                  )}
                  <ChevronDown
                    className={`w-4 h-4 text-[#57534E] shrink-0 transition-transform duration-200 ${
                      collectionsOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </span>
              </button>

              {collectionsOpen && (
                <div
                  id="slim-rail-collections-grid"
                  className="grid grid-cols-2 gap-2.5"
                >
                  {CATEGORIES.map((cat) => {
                    const featured = FEATURED_PRODUCT_BY_CATEGORY[cat.id];
                    return (
                      <m.button
                        key={cat.id}
                        type="button"
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => runAndClose(() => onSelectCategory(cat.id))}
                        className="relative aspect-[4/3] w-full rounded-xl overflow-hidden border border-[#1A1816]/12 bg-[#1A1816] text-left p-2.5 flex flex-col justify-between group cursor-pointer shadow-xs hover:shadow-md hover:border-[#1A1816]/30 transition-all duration-200 focus-visible:outline-2 focus-visible:outline-[#C84B28]"
                      >
                        <ResilientImage
                          src={featured.image}
                          alt={featured.alt}
                          fallbackTitle={cat.name}
                          className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:transform-none"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-[#1A1816]/92 via-[#1A1816]/38 to-[#1A1816]/18 group-hover:from-[#1A1816]/95 group-hover:via-[#1A1816]/28 transition-colors duration-200"
                        />

                        <span className="relative z-10 w-full flex items-center justify-between gap-1.5">
                          <span className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-md bg-[#1A1816]/65 backdrop-blur-xs border border-white/10 text-[10px] font-mono font-semibold text-white">
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: cat.accentColor }}
                              aria-hidden="true"
                            />
                            {cat.number}
                          </span>
                          <span className="w-5 h-5 rounded-full bg-white/95 text-[#1A1816] inline-flex items-center justify-center shadow-xs group-hover:bg-[#C84B28] group-hover:text-white transition-colors duration-150">
                            <ArrowUpRight
                              className="w-3 h-3 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-150"
                              aria-hidden="true"
                            />
                          </span>
                        </span>

                        <span className="relative z-10 min-w-0 block">
                          <span className="block text-[12px] font-bold text-white leading-tight truncate">
                            {cat.name}
                          </span>
                          <span className="block text-[10px] text-white/85 truncate mt-0.5">
                            {featured.label} · -{featured.discountPercent}%
                          </span>
                        </span>
                      </m.button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Bloque 3: Mi Espacio (Origin UI clean ghost rows) */}
            <section
              aria-label="Mi espacio"
              className="pt-4 border-t border-[#1A1816]/10 space-y-1"
            >
              <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
                Mi Espacio
              </p>

              <button
                type="button"
                onClick={() => runAndClose(onOpenWatchlist)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg hover:bg-[#F8F9FA] flex items-center justify-between gap-3 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Heart
                    className={`w-4 h-4 shrink-0 ${
                      favoritesCount > 0
                        ? 'fill-[#9E1B32] text-[#9E1B32]'
                        : 'text-[#57534E]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-medium text-[#1A1816] truncate">
                    Favoritos
                  </span>
                </span>
                {favoritesCount > 0 && (
                  <span className="text-xs font-mono font-bold text-[#9E1B32] tabular-nums shrink-0">
                    {favoritesCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => runAndClose(onOpenCart)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg hover:bg-[#F8F9FA] flex items-center justify-between gap-3 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <ShoppingBag
                    className="w-4 h-4 text-[#57534E] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-sm font-medium text-[#1A1816] truncate">
                    Tu Bolsa
                  </span>
                </span>
                {cartCount > 0 && (
                  <span className="text-xs font-mono font-bold text-[#C84B28] tabular-nums shrink-0">
                    {cartCount}
                  </span>
                )}
              </button>

              {onOpenMessages && (
                <button
                  type="button"
                  onClick={() => runAndClose(onOpenMessages)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg hover:bg-[#F8F9FA] flex items-center justify-between gap-3 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <MessageSquare
                      className="w-4 h-4 text-[#045743] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-[#1A1816] truncate">
                        Mensajes con tiendas
                      </span>
                      <span className="block text-[11px] text-[#57534E] truncate">
                        Chat protegido por Escrow
                      </span>
                    </span>
                  </span>
                  {unreadMessagesCount > 0 ? (
                    <span className="text-xs font-mono font-bold text-[#C84B28] tabular-nums shrink-0">
                      {unreadMessagesCount}
                    </span>
                  ) : (
                    <ArrowUpRight
                      className="w-3.5 h-3.5 text-[#57534E] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => runAndClose(onOpenHelp)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg hover:bg-[#F8F9FA] flex items-center justify-between gap-3 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <HelpCircle
                    className="w-4 h-4 text-[#C84B28] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-[#1A1816] truncate">
                      Centro de Ayuda y Escrow
                    </span>
                    <span className="block text-[11px] text-[#57534E] truncate">
                      Garantías y órdenes
                    </span>
                  </span>
                </span>
                <ArrowUpRight
                  className="w-3.5 h-3.5 text-[#57534E] shrink-0"
                  aria-hidden="true"
                />
              </button>
            </section>

            {/* Bloque 4: Vendedor & Sistema + Barra Compacta de Utilidades */}
            <section
              aria-label="Vendedor y sistema"
              className="pt-4 border-t border-[#1A1816]/10 space-y-1"
            >
              <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#57534E]">
                Vendedor &amp; Sistema
              </p>

              {onOpenMerchantWorkspace && (
                <button
                  type="button"
                  onClick={() => runAndClose(onOpenMerchantWorkspace)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg hover:bg-[#F8F9FA] flex items-center justify-between gap-3 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Store
                      className="w-4 h-4 text-[#045743] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-[#1A1816] truncate">
                        Mi Comercio
                      </span>
                      <span className="block text-[11px] text-[#57534E] truncate">
                        Productos, pedidos, reportes y cupones
                      </span>
                    </span>
                  </span>
                  <ArrowUpRight
                    className="w-3.5 h-3.5 text-[#57534E] shrink-0"
                    aria-hidden="true"
                  />
                </button>
              )}

              <button
                type="button"
                onClick={() => runAndClose(onOpenPublish)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg hover:bg-[#F8F9FA] flex items-center justify-between gap-3 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <PlusCircle
                    className="w-4 h-4 text-[#C84B28] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-[#1A1816] truncate">
                      Publicar producto
                    </span>
                    <span className="block text-[11px] text-[#57534E] truncate">
                      Subir SKU local
                    </span>
                  </span>
                </span>
                <ArrowUpRight
                  className="w-3.5 h-3.5 text-[#57534E] shrink-0"
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => runAndClose(onOpenDashboard)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg hover:bg-[#F8F9FA] flex items-center justify-between gap-3 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <BarChart3
                    className="w-4 h-4 text-[#57534E] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-[#1A1816] truncate">
                      Panel WECOM STORE
                    </span>
                    <span className="block text-[11px] text-[#57534E] truncate">
                      Métricas y órdenes
                    </span>
                  </span>
                </span>
                <ArrowUpRight
                  className="w-3.5 h-3.5 text-[#57534E] shrink-0"
                  aria-hidden="true"
                />
              </button>

              {/* Barra compacta inferior de utilidades */}
              <div className="pt-3 mt-2 border-t border-[#1A1816]/10 space-y-1">
                <button
                  type="button"
                  onClick={() => toggleSfxEnabled()}
                  aria-pressed={sfxOn}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg hover:bg-[#F8F9FA] flex items-center justify-between gap-3 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    {sfxOn ? (
                      <Volume2
                        className="w-4 h-4 text-[#045743] shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <VolumeX
                        className="w-4 h-4 text-[#57534E] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span className="text-xs font-medium text-[#1A1816]">
                      Sonido SFX
                    </span>
                  </span>
                  <span
                    className={`text-[11px] font-mono ${
                      sfxOn ? 'text-[#045743]' : 'text-[#57534E]'
                    }`}
                  >
                    {sfxOn ? 'Activo' : 'Silenciado'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    toggleLightweight2D();
                  }}
                  aria-pressed={isLightweight2D}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg hover:bg-[#F8F9FA] flex items-center justify-between gap-3 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Layers
                      className={`w-4 h-4 shrink-0 ${
                        isLightweight2D ? 'text-[#045743]' : 'text-[#57534E]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-medium text-[#1A1816]">
                      Modo Ligero (2D)
                    </span>
                  </span>
                  <span
                    className={`text-[11px] font-mono ${
                      isLightweight2D ? 'text-[#045743]' : 'text-[#57534E]'
                    }`}
                  >
                    {isLightweight2D ? '2D Activo' : '3D Activo'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => runAndClose(onOpenWelcomeModal)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg hover:bg-[#F8F9FA] flex items-center justify-between gap-3 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C84B28]"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <BookOpen
                      className="w-4 h-4 text-[#57534E] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-xs font-medium text-[#1A1816]">
                      Guía de bienvenida
                    </span>
                  </span>
                  <ArrowUpRight
                    className="w-3.5 h-3.5 text-[#57534E] shrink-0"
                    aria-hidden="true"
                  />
                </button>

                <PWAInstallButton variant="menu-button" />
              </div>
            </section>
          </nav>
        </div>
      )}
    </>
  );
}
