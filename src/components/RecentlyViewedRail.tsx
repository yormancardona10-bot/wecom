import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Trash2,
} from 'lucide-react';
import { formatCOP, PRODUCTS } from '../data/catalog';
import { getOfficialStoreForProduct } from '../data/officialStores';
import type { CategoryId, Product } from '../types/store';
import { formatEditorialTitle } from '../utils/catalogFormatters';
import { haptics } from '../utils/haptics';
import {
  clearRecentlyViewed,
  loadRecentlyViewedIds,
  RECENTLY_VIEWED_EVENT,
  RECENTLY_VIEWED_STORAGE_KEY,
} from '../utils/recentlyViewed';
import { ResilientImage } from './ResilientImage';

export interface RecentlyViewedRailProps {
  catalogProducts?: Product[];
  excludeProductId?: string;
  defaultExpanded?: boolean;
  onSelectProduct: (categoryId: CategoryId, productId: string) => void;
}

export function RecentlyViewedRail({
  catalogProducts = PRODUCTS,
  excludeProductId,
  defaultExpanded = false,
  onSelectProduct,
}: RecentlyViewedRailProps) {
  const [recentIds, setRecentIds] = useState<string[]>(() =>
    loadRecentlyViewedIds()
  );
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const trackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sync = () => setRecentIds(loadRecentlyViewedIds());
    const onStorage = (e: StorageEvent) => {
      if (e.key === RECENTLY_VIEWED_STORAGE_KEY) sync();
    };
    window.addEventListener(RECENTLY_VIEWED_EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(RECENTLY_VIEWED_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const recentProducts = useMemo(() => {
    const byId = new Map(catalogProducts.map((p) => [p.id, p]));
    return recentIds
      .filter((id) => id !== excludeProductId)
      .map((id) => byId.get(id))
      .filter((p): p is Product => p !== undefined)
      .slice(0, 10);
  }, [recentIds, catalogProducts, excludeProductId]);

  if (recentProducts.length === 0) return null;

  const scrollTrack = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    haptics.tick();
    el.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  return (
    <section
      data-testid="recently-viewed-rail"
      aria-label="Vistos recientemente"
      style={{
        contentVisibility: 'auto',
        containIntrinsicSize: isExpanded ? 'auto 300px' : 'auto 56px',
      }}
      className={`w-full max-w-[1440px] mx-auto px-4 sm:px-8 border-t border-[#E5E7EB] bg-[#FFFFFF] ${
        isExpanded ? 'py-5 space-y-3.5' : 'py-2.5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#045743]" aria-hidden="true" />
          <h2 className="text-sm sm:text-base font-semibold tracking-tight text-[#111827]">
            Vistos recientemente
          </h2>
          <span className="font-mono text-[11px] text-[#525252] tabular-nums">
            ({recentProducts.length})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              haptics.tick();
              setIsExpanded((prev) => !prev);
            }}
            aria-expanded={isExpanded}
            aria-controls="recently-viewed-track"
            className="min-h-[38px] px-3 py-1.5 rounded-full border border-[#E5E7EB] bg-[#F7F7F7] hover:bg-[#111827] hover:text-[#FFFFFF] hover:border-[#111827] text-xs font-semibold text-[#111827] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>
              {isExpanded ? 'Ocultar historial' : 'Ver vistos'}
            </span>
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              haptics.tick();
              clearRecentlyViewed();
            }}
            className="min-h-[38px] inline-flex items-center gap-1.5 text-xs font-medium text-[#525252] hover:text-[#C84B28] px-2.5 py-1.5 rounded-full hover:bg-[#F7F7F7] transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Limpiar historial</span>
          </button>

          {isExpanded && (
            <div className="hidden md:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollTrack(-1)}
                aria-label="Desplazar vistos recientemente hacia la izquierda"
                className="w-8 h-8 rounded-full border border-[#E5E7EB] bg-[#FFFFFF] hover:border-[#111827] text-[#111827] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollTrack(1)}
                aria-label="Desplazar vistos recientemente hacia la derecha"
                className="w-8 h-8 rounded-full border border-[#E5E7EB] bg-[#FFFFFF] hover:border-[#111827] text-[#111827] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {isExpanded && (
        <div
          id="recently-viewed-track"
          ref={trackRef}
          className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory pb-2 no-scrollbar scroll-smooth"
        >
          {recentProducts.map((prod) => {
            const storeProfile = getOfficialStoreForProduct(prod);
            const { cleanTitle } = formatEditorialTitle(prod.name);
            return (
              <button
                key={prod.id}
                type="button"
                onClick={() => {
                  haptics.tap();
                  onSelectProduct(prod.categoryId, prod.id);
                }}
                className="snap-start shrink-0 w-[164px] sm:w-[196px] rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] hover:border-[#111827] overflow-hidden text-left transition-colors cursor-pointer group flex flex-col"
              >
                <div className="relative aspect-square w-full bg-[#F7F7F7] overflow-hidden">
                  <ResilientImage
                    src={prod.image}
                    alt={cleanTitle}
                    fallbackTitle={prod.shortLabel}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  {prod.discountPercent > 0 && (
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#C84B28] text-[#FFFFFF] text-[10px] font-bold tabular-nums">
                      -{prod.discountPercent}%
                    </span>
                  )}
                </div>
                <div className="p-3 space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#525252] truncate">
                    {storeProfile.name}
                  </p>
                  <p className="text-xs font-semibold text-[#111827] line-clamp-2 leading-snug min-h-[2.4em]">
                    {cleanTitle}
                  </p>
                  <p className="text-sm font-bold text-[#111827] tabular-nums">
                    {formatCOP(prod.price)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
