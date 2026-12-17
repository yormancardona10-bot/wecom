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
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 bg-[#1A1816] text-white border border-white/15 rounded-full shadow-2xl px-2.5 sm:px-3 py-1.5 flex items-center gap-2 sm:gap-2.5 max-w-[94vw] overflow-x-auto no-scrollbar"
    >
      <div className="flex items-center -space-x-1.5 shrink-0">
        {products.map((prod) => (
          <button
            key={prod.id}
            type="button"
            onClick={() => {
              haptics.tick();
              onRemoveProduct(prod.id);
            }}
            title={`Quitar ${prod.shortLabel} de comparación`}
            className="w-8 h-8 rounded-full overflow-hidden border border-white/70 bg-white relative group cursor-pointer"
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

      <span className="font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap">
        {products.length}/3
      </span>

      <ActionButton
        variant="primary"
        surface="dark"
        size="sm"
        onClick={() => {
          haptics.tap();
          onOpenCompare();
        }}
        className="bg-[#C84B28] border-[#C84B28] text-white hover:bg-[#B13D1D] hover:border-[#B13D1D] rounded-full"
      >
        <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Comparar</span>
      </ActionButton>

      <ActionButton
        variant="ghost"
        surface="dark"
        size="icon"
        onClick={() => {
          haptics.tick();
          onClear();
        }}
        aria-label="Limpiar comparador"
        className="rounded-full hover:no-underline"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </ActionButton>
    </div>
  );
}
