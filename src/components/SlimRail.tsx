import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Flame,
  Heart,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Menu,
  Plus,
  ShieldCheck,
  ShoppingBag,
  User,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { CategoryId } from '../types/store';
import { isSfxEnabled, subscribeSfx, toggleSfxEnabled } from '../utils/soundFx';
import { PWAInstallButton } from './PWAInstallButton';
import { ActionButton } from './ui/ActionButton';

interface SlimRailProps {
  cartCount: number;
  favoritesCount: number;
  activeView: 'store' | 'immersion' | 'dashboard';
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
  onOpenCart: () => void;
  onOpenDashboard: () => void;
  onOpenPublish: () => void;
  onOpenHelp: () => void;
}

export function SlimRail({
  cartCount,
  favoritesCount,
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
  onOpenCart,
  onOpenDashboard,
  onOpenPublish,
  onOpenHelp,
}: SlimRailProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [sfxOn, setSfxOn] = useState<boolean>(() => isSfxEnabled());

  const menuOpen = isToolsOpen ?? internalOpen;
  const setMenuOpen = (next: boolean) => {
    setInternalOpen(next);
    onToolsOpenChange?.(next);
  };

  useDialogA11y(menuOpen, () => setMenuOpen(false));

  useEffect(() => {
    return subscribeSfx(setSfxOn);
  }, []);

  return (
    <>
      {/* Desktop Fixed Slim Rail (56px) con agrupación lógica y >= 8px gap */}
      <aside
        aria-label="Barra lateral de navegación"
        className="hidden md:flex fixed left-0 top-0 bottom-0 w-14 z-40 bg-[#F5F1E8] border-r border-[#1C1917]/[0.08] flex-col items-center justify-between py-4"
      >
        {/* Logo vertical WECOM */}
        <button
          type="button"
          onClick={onGoHome}
          title="Volver al inicio WECOM"
          className="cursor-pointer min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[#C84B28]"
        >
          <span
            className="block font-extrabold text-xs tracking-[0.26em] text-[#C84B28] uppercase select-none"
            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
          >
            WECOM
          </span>
        </button>

        {/* Grupo Explorar & Crear (44x44px cada objetivo, gap-2 = 8px) */}
        <div className="flex flex-col items-center gap-2">
          <ActionButton
            variant="ghost"
            size="icon"
            onClick={() => setMenuOpen(true)}
            aria-label="Abrir índice y herramientas WECOM"
            title="Índice & Herramientas"
          >
            <Menu className="w-5 h-5 stroke-[1.75]" aria-hidden="true" />
          </ActionButton>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onOpenWatchlist}
            aria-label={`Abrir Favoritos (${favoritesCount} guardados)`}
            title="Tus Favoritos"
            className="relative"
          >
            <Heart
              className={`w-4 h-4 ${
                favoritesCount > 0 ? 'fill-[#9E1B32] text-[#9E1B32]' : ''
              }`}
              aria-hidden="true"
            />
            {favoritesCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#1C1917] text-[#F5F1E8] text-[9px] font-bold flex items-center justify-center tabular-nums">
                {favoritesCount}
              </span>
            )}
          </ActionButton>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onOpenBundleBuilder}
            aria-label="Armar Set -12%"
            title="Armar Set (-12%)"
          >
            <Layers className="w-4 h-4 text-[#C84B28]" aria-hidden="true" />
          </ActionButton>

          <ActionButton
            variant="secondary"
            size="icon"
            onClick={onOpenPublish}
            aria-label="Publicar nueva pieza"
            title="Publicar pieza"
          >
            <Plus className="w-4 h-4 stroke-[2]" aria-hidden="true" />
          </ActionButton>
        </div>

        {/* Grupo Cuenta & Sistema (44x44px, gap-2 = 8px) */}
        <div className="flex flex-col items-center gap-2">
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
            title={sfxOn ? 'Sonido táctil activo' : 'Sonido táctil silenciado'}
            className={sfxOn ? 'text-[#045743]' : 'text-[#78716C]'}
          >
            {sfxOn ? (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            )}
          </ActionButton>

          <PWAInstallButton variant="rail-icon" />

          <ActionButton
            variant={activeView === 'dashboard' ? 'primary' : 'ghost'}
            size="icon"
            onClick={onOpenWelcomeModal}
            aria-label="Perfil y Dashboard WECOM"
            title="Cuenta WECOM"
          >
            <User className="w-4 h-4 stroke-[1.8]" aria-hidden="true" />
          </ActionButton>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onOpenHelp}
            aria-label="Centro de ayuda y garantías"
            title="[ ? ] Centro de ayuda y garantías"
          >
            <HelpCircle className="w-4 h-4 stroke-[1.8]" aria-hidden="true" />
          </ActionButton>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onOpenCart}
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
        </div>
      </aside>

      {/* Menú Lateral de Colecciones y Herramientas (Explorar · Crear · Cuenta) */}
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
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm h-full bg-[#F5F1E8] border-r border-[#1C1917]/10 p-6 flex flex-col justify-between gap-6 overflow-y-auto"
          >
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#1C1917]/10">
                <span
                  id="slim-rail-menu-title"
                  className="font-extrabold text-sm tracking-[0.22em] text-[#C84B28] uppercase"
                >
                  WECOM · Herramientas
                </span>
                <ActionButton
                  variant="ghost"
                  size="icon"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Cerrar menú"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </ActionButton>
              </div>

              {/* Grupo 1: Explorar */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                  Explorar · 8 Colecciones
                </p>
                <div className="space-y-1">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat.id);
                        setMenuOpen(false);
                      }}
                      className="w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/80 text-left transition-colors duration-150 cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#C84B28]"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: cat.bgColor }}
                          aria-hidden="true"
                        />
                        <div>
                          <p className="text-sm font-semibold text-[#1C1917]">
                            {cat.number}. {cat.name}
                          </p>
                          <p className="text-xs text-[#57534E]">{cat.subtitle}</p>
                        </div>
                      </div>
                      <ArrowUpRight
                        className="w-4 h-4 text-[#78716C] group-hover:text-[#1C1917] transition-colors"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-2 pt-2">
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    fullWidth
                    onClick={() => {
                      onOpenFlashDeals();
                      setMenuOpen(false);
                    }}
                  >
                    <Zap className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                    <span>Ofertas Relámpago Veloza</span>
                  </ActionButton>

                  <ActionButton
                    variant="secondary"
                    size="sm"
                    fullWidth
                    onClick={() => {
                      onOpenOfficialStores();
                      setMenuOpen(false);
                    }}
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                    <span>Tiendas Oficiales (4)</span>
                  </ActionButton>

                  <ActionButton
                    variant="secondary"
                    size="sm"
                    fullWidth
                    onClick={() => {
                      onOpenWatchlist();
                      setMenuOpen(false);
                    }}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        favoritesCount > 0 ? 'fill-[#9E1B32] text-[#9E1B32]' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span>Favoritos ({favoritesCount})</span>
                  </ActionButton>

                  <ActionButton
                    variant="secondary"
                    size="sm"
                    fullWidth
                    onClick={() => {
                      onOpenBundleBuilder();
                      setMenuOpen(false);
                    }}
                  >
                    <Layers className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                    <span>Armar Set -12%</span>
                  </ActionButton>

                  <ActionButton
                    variant="secondary"
                    size="sm"
                    fullWidth
                    onClick={() => {
                      onOpenRewardsHub();
                      setMenuOpen(false);
                    }}
                  >
                    <Flame className="w-3.5 h-3.5 text-[#E84A27]" aria-hidden="true" />
                    <span>Juegos &amp; Cupones</span>
                  </ActionButton>
                </div>
              </div>
            </div>

            {/* Grupo 2 (Crear) & Grupo 3 (Cuenta) */}
            <div className="pt-4 border-t border-[#1C1917]/10 space-y-4">
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                  Crear
                </p>
                <div className="flex flex-col gap-2">
                  <ActionButton
                    variant="primary"
                    size="md"
                    fullWidth
                    onClick={() => {
                      onOpenPublish();
                      setMenuOpen(false);
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Publicar pieza rápida</span>
                  </ActionButton>

                  <ActionButton
                    variant="secondary"
                    size="sm"
                    fullWidth
                    onClick={() => {
                      onOpenDashboard();
                      setMenuOpen(false);
                    }}
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Panel y Órdenes WECOM</span>
                  </ActionButton>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                  Cuenta y Sistema
                </p>
                <div className="flex flex-col gap-2">
                  <ActionButton
                    variant="ghost"
                    size="sm"
                    fullWidth
                    onClick={() => {
                      onOpenWelcomeModal();
                      setMenuOpen(false);
                    }}
                  >
                    <User className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Perfil y Cuenta WECOM</span>
                  </ActionButton>

                  <ActionButton
                    variant="ghost"
                    size="sm"
                    fullWidth
                    onClick={() => toggleSfxEnabled()}
                  >
                    {sfxOn ? (
                      <Volume2 className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5 text-[#78716C]" aria-hidden="true" />
                    )}
                    <span>
                      Audio táctil: {sfxOn ? 'Activo' : 'Silenciado'}
                    </span>
                  </ActionButton>

                  <ActionButton
                    variant="ghost"
                    size="sm"
                    fullWidth
                    onClick={() => {
                      onOpenHelp();
                      setMenuOpen(false);
                    }}
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
                    <span>Centro de ayuda y garantías</span>
                  </ActionButton>

                  <PWAInstallButton variant="menu-button" />
                </div>
              </div>
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
