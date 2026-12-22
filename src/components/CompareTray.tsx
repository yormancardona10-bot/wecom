import { ArrowLeftRight, X } from 'lucide-react';
import type { Product } from '../types/store';
import { haptics } from '../utils/haptics';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';

interface CompareTrayProps {
  products: Product[];
  onOpenCompare: () => void;
  onRemoveProduct: (productId: string) => void;
  onClear: () => void;
}

export function CompareTray({
  products,
  onOpenCompare,
  onRemoveProduct,
  onClear,
}: CompareTrayProps) {
  if (products.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Bandeja de comparación editorial"
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 bg-[#FFFFFF]/96 backdrop-blur-md text-[#111827] border border-[#E5E7EB] rounded-2xl shadow-[0_14px_34px_rgba(17,24,39,0.12)] px-3.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center gap-2.5 max-w-[94vw]"
    >
      <div className="flex items-center -space-x-1.5">
        {products.map((prod) => (
          <button
            key={prod.id}
            type="button"
            onClick={() => {
              haptics.tick();
              onRemoveProduct(prod.id);
            }}
            title={`Quitar ${prod.shortLabel} de comparación`}
            className="w-9 h-9 rounded-xl overflow-hidden border border-[#E5E7EB] bg-[#F7F7F7] relative group cursor-pointer"
          >
            <ResilientImage
              src={prod.image}
              alt={prod.shortLabel}
              fallbackTitle={prod.shortLabel}
              className="w-full h-full object-cover"
            />
          </button>
        ))}
      </div>

      <span className="font-mono text-[11px] font-semibold text-[#525252] tabular-nums whitespace-nowrap">
        {products.length}/3
      </span>

      <ActionButton
        variant="primary"
        size="sm"
        onClick={() => {
          haptics.tap();
          onOpenCompare();
        }}
        className="min-h-[44px] sm:min-h-[36px] bg-[#C84B28] border-[#C84B28] text-white hover:bg-[#B13D1D] hover:border-[#B13D1D] rounded-xl"
      >
        <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Comparar</span>
      </ActionButton>

      <ActionButton
        variant="ghost"
        size="icon"
        onClick={() => {
          haptics.tick();
          onClear();
        }}
        aria-label="Limpiar comparador"
        className="rounded-xl text-[#525252] hover:text-[#111827] hover:bg-[#F7F7F7] hover:no-underline"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </ActionButton>
    </div>
  );
}
