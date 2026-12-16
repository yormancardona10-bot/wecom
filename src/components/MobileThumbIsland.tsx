import { Compass, Heart, Home, ShoppingBag } from 'lucide-react';
import { haptics } from '../utils/haptics';

interface MobileThumbIslandProps {
  activeSection: 'home' | 'explore' | 'favorites' | 'cart';
  favoritesCount: number;
  cartCount: number;
  hidden?: boolean;
  onGoHome: () => void;
  onExplore: () => void;
  onOpenWatchlist: () => void;
  onOpenCart: () => void;
}

export function MobileThumbIsland({
  activeSection,
  favoritesCount,
  cartCount,
  hidden = false,
  onGoHome,
  onExplore,
  onOpenWatchlist,
  onOpenCart,
}: MobileThumbIslandProps) {
  if (hidden) return null;

  return (
    <nav
      data-testid="mobile-thumb-island"
      aria-label="Navegación rápida en zona del pulgar"
      className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-24px)]"
    >
      <div className="bg-[#FFFFFF]/95 backdrop-blur-md border border-[#1C1917]/14 shadow-[0_12px_32px_rgba(26,24,22,0.16)] rounded-full px-1.5 py-1 flex items-center gap-1">
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onGoHome();
          }}
          aria-current={activeSection === 'home' ? 'page' : undefined}
          className={`min-h-[44px] px-3 rounded-full flex items-center gap-1.5 text-xs whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1A1816] ${
            activeSection === 'home'
              ? 'bg-[#1A1816] text-[#F5F1E8] font-semibold'
              : 'text-[#57534E] font-medium hover:text-[#1A1816] hover:bg-[#EFE9DC]'
          }`}
        >
          <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Inicio</span>
        </button>

        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onExplore();
          }}
          aria-current={activeSection === 'explore' ? 'page' : undefined}
          className={`min-h-[44px] px-3 rounded-full flex items-center gap-1.5 text-xs whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1A1816] ${
            activeSection === 'explore'
              ? 'bg-[#1A1816] text-[#F5F1E8] font-semibold'
              : 'text-[#57534E] font-medium hover:text-[#1A1816] hover:bg-[#EFE9DC]'
          }`}
        >
          <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Explorar</span>
        </button>

        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onOpenWatchlist();
          }}
          aria-label={`Favoritos (${favoritesCount})`}
          className="relative min-h-[44px] px-3 rounded-full flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1A1816] hover:bg-[#EFE9DC] whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1A1816]"
        >
          <Heart
            className={`w-3.5 h-3.5 shrink-0 ${
              favoritesCount > 0 ? 'fill-[#C84B28] text-[#C84B28]' : ''
            }`}
            aria-hidden="true"
          />
          <span>Favoritos</span>
          {favoritesCount > 0 && (
            <span className="font-mono text-[10px] font-bold text-[#1A1816] tabular-nums">
              ({favoritesCount})
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onOpenCart();
          }}
          aria-label={`Bolsa (${cartCount})`}
          className="min-h-[44px] px-3.5 rounded-full bg-[#C84B28] text-white font-semibold flex items-center gap-1.5 text-xs whitespace-nowrap transition-colors hover:bg-[#A83B1D] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1A1816]"
        >
          <ShoppingBag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="tabular-nums">Bolsa ({cartCount})</span>
        </button>
      </div>
    </nav>
  );
}
