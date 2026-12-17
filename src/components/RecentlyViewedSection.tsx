import { Clock, Plus, Star } from 'lucide-react';
import { formatCOP } from '../data/catalog';
import type { CategoryId, Product } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface RecentlyViewedSectionProps {
  products: Product[];
  excludeProductId?: string;
  variant?: 'band' | 'drawer';
  title?: string;
  onSelectProduct: (categoryId: CategoryId, productId: string) => void;
  onQuickAdd?: (productId: string, variantId?: string) => void;
  onClear?: () => void;
}

export function RecentlyViewedSection({
  products,
  excludeProductId,
  variant = 'band',
  title = 'Vistos recientemente',
  onSelectProduct,
  onQuickAdd,
  onClear,
}: RecentlyViewedSectionProps) {
  const items = excludeProductId
    ? products.filter((p) => p.id !== excludeProductId)
    : products;

  if (items.length === 0) return null;

  if (variant === 'drawer') {
    const compactItems = items.slice(0, 4);
    return (
      <section
        aria-label={title}
        className="w-full pt-5 mt-5 border-t border-[#1C1917]/10 text-left space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-[#57534E]">
            <Clock className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
            <span>{title}</span>
          </p>
          {onClear && (
            <button
              type="button"
              onClick={onClear}
              className="text-[11px] font-medium text-[#57534E] hover:text-[#1A1816] underline underline-offset-2 cursor-pointer"
            >
              Limpiar
            </button>
          )}
        </div>

        <div className="space-y-2">
          {compactItems.map((prod) => (
            <div
              key={prod.id}
              className="flex items-center gap-2.5 p-2 rounded-xl border border-[#1C1917]/10 bg-white/85 hover:border-[#C49A45]/60 transition-colors"
            >
              <button
                type="button"
                onClick={() => onSelectProduct(prod.categoryId, prod.id)}
                className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
              >
                <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#F5F5F2] border border-[#E6E6E2] shrink-0">
                  <ResilientImage
                    src={prod.image}
                    alt={prod.imageAlt}
                    fallbackTitle={prod.shortLabel}
                    fallbackBrand={prod.brand}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#1A1816] truncate">
                    {prod.shortLabel}
                  </p>
                  <p className="text-[11px] font-mono text-[#57534E] tabular-nums">
                    {formatCOP(prod.price)}
                  </p>
                </div>
              </button>
              {onQuickAdd && (
                <button
                  type="button"
                  onClick={() => onQuickAdd(prod.id, prod.variants[0]?.id)}
                  aria-label={`Agregar ${prod.shortLabel} a la bolsa`}
                  className="min-w-[34px] min-h-[34px] rounded-lg border border-[#E6E6E2] bg-[#F8F9FA] hover:bg-[#1A1816] hover:text-white text-[#1A1816] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={title}
      className="w-full rounded-2xl border border-[#E6E6E2] bg-[#F7F6F3] p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#C84B28] shrink-0" aria-hidden="true" />
          <h3 className="text-sm sm:text-base font-bold tracking-tight text-[#1A1816]">
            {title}
          </h3>
          <span className="text-[11px] font-mono text-[#57534E] tabular-nums">
            ({items.length})
          </span>
        </div>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            className="text-xs font-medium text-[#57534E] hover:text-[#1A1816] underline underline-offset-2 cursor-pointer"
          >
            Limpiar historial
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {items.slice(0, 8).map((prod) => (
          <div
            key={prod.id}
            className="group rounded-2xl border border-[#E6E6E2] bg-[#FFFFFF] overflow-hidden flex flex-col hover:border-[#1A1816]/30 hover:shadow-[0_12px_28px_-16px_rgba(26,24,22,0.16)] transition-all"
          >
            <button
              type="button"
              onClick={() => onSelectProduct(prod.categoryId, prod.id)}
              className="text-left flex-1 flex flex-col cursor-pointer"
            >
              <div className="aspect-square w-full overflow-hidden bg-[#F5F5F2] border-b border-[#E6E6E2]/80">
                <ResilientImage
                  src={prod.image}
                  alt={prod.imageAlt}
                  fallbackTitle={prod.shortLabel}
                  fallbackBrand={prod.brand}
                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
                <div className="space-y-0.5">
                  {prod.brand && (
                    <p className="text-[10px] uppercase tracking-wider font-semibold text-[#57534E] truncate">
                      {prod.brand}
                    </p>
                  )}
                  <p className="text-xs font-semibold text-[#1A1816] line-clamp-2 leading-snug">
                    {prod.shortLabel}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 tabular-nums">
                  <p className="text-xs font-bold text-[#1A1816]">
                    {formatCOP(prod.price)}
                  </p>
                  {prod.rating > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#57534E]">
                      <Star className="w-3 h-3 fill-[#C49A45] text-[#C49A45]" aria-hidden="true" />
                      {prod.rating.toFixed(1)}
                    </span>
                  )}
                </div>
              </div>
            </button>
            {onQuickAdd && (
              <div className="px-3 pb-3">
                <button
                  type="button"
                  onClick={() => onQuickAdd(prod.id, prod.variants[0]?.id)}
                  className="w-full min-h-[34px] rounded-xl border border-[#E6E6E2] bg-[#F8F9FA] hover:bg-[#1A1816] hover:text-white hover:border-[#1A1816] text-[#1A1816] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  <span>Agregar</span>
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
