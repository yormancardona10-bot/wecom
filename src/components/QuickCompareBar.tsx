import { ArrowLeftRight, Trash2, X } from 'lucide-react';
import type { Product } from '../types/store';
import { haptics } from '../utils/haptics';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';

export interface QuickCompareBarProps {
  products: Product[];
  onOpenCompare: () => void;
  onRemoveProduct: (productId: string) => void;
  onClear: () => void;
}

export function QuickCompareBar({
  products,
  onOpenCompare,
  onRemoveProduct,
  onClear,
}: QuickCompareBarProps) {
  if (products.length < 2) return null;

  const visibleProducts = products.slice(0, 3);

  return (
    <div
      data-testid="quick-compare-bar"
      role="region"
      aria-label="Comparador rápido de productos seleccionados"
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[min(94vw,640px)] bg-[#FFFFFF]/96 backdrop-blur-md border border-[#E5E7EB] text-[#111827] rounded-2xl shadow-[0_14px_34px_rgba(17,24,39,0.12)] px-3.5 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-1.5 shrink-0">
          {visibleProducts.map((prod) => (
            <div
              key={prod.id}
              className="relative w-10 h-10 rounded-xl border border-[#E5E7EB] bg-[#F7F7F7] overflow-hidden shrink-0"
            >
              <ResilientImage
                src={prod.image}
                alt={prod.shortLabel}
                fallbackTitle={prod.shortLabel}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => {
                  haptics.tick();
                  onRemoveProduct(prod.id);
                }}
                aria-label={`Quitar ${prod.shortLabel} del comparador`}
                title={`Quitar ${prod.shortLabel}`}
                className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#111827] text-[#FFFFFF] flex items-center justify-center cursor-pointer hover:bg-[#C84B28] transition-colors"
              >
                <X className="w-2.5 h-2.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#111827] truncate tabular-nums">
            Comparando {visibleProducts.length}/3 piezas
          </p>
          <p className="text-[11px] text-[#525252] truncate hidden sm:block">
            Especificaciones, descuento y entrega COP
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 ml-auto shrink-0">
        <ActionButton
          variant="primary"
          size="sm"
          onClick={() => {
            haptics.tap();
            onOpenCompare();
          }}
          className="min-h-[44px] sm:min-h-[38px] bg-[#C84B28] border-[#C84B28] hover:bg-[#B13D1D] hover:border-[#B13D1D] text-[#FFFFFF] rounded-xl"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Comparar ahora</span>
        </ActionButton>

        <button
          type="button"
          onClick={() => {
            haptics.tick();
            onClear();
          }}
          aria-label="Limpiar comparador"
          title="Limpiar comparador"
          className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] hover:bg-[#F7F7F7] hover:border-[#111827] text-[#525252] hover:text-[#111827] inline-flex items-center justify-center transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
