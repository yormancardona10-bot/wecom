import { useRef } from 'react';
import { ShoppingBag, Trash2, X } from 'lucide-react';
import { CATEGORIES, formatCOP } from '../data/catalog';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { Product } from '../types/store';
import { haptics } from '../utils/haptics';
import { computeMarketPriceBand } from '../utils/negotiation';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';

interface CompareModalProps {
  isOpen: boolean;
  products: Product[];
  onClose: () => void;
  onRemoveProduct: (productId: string) => void;
  onDropInBasket: (productId: string, variantId: string) => void;
}

export function CompareModal({
  isOpen,
  products,
  onClose,
  onRemoveProduct,
  onDropInBasket,
}: CompareModalProps) {
  useDialogA11y(isOpen, onClose);

  if (!isOpen || products.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[90vh] overflow-y-auto bg-[#F5F1E8] border border-[#1C1917]/15 rounded-3xl text-[#1C1917] shadow-2xl"
      >
        {/* Cabecera Editorial */}
        <div className="px-6 py-4 border-b border-[#1C1917]/12 flex items-center justify-between gap-4 bg-white/60 sticky top-0 z-10 backdrop-blur-xs">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#C84B28]">
              Comparador Editorial 1px · WECOM
            </p>
            <h2
              id="compare-modal-title"
              className="text-xl font-bold tracking-tight"
            >
              Comparativa Técnica &amp; Banda de Mercado ({products.length}/3)
            </h2>
          </div>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar comparador editorial"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>

        {/* Tabla Editorial 1px */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#1C1917]/12 divide-x divide-[#1C1917]/10 bg-white">
                <th className="p-4 w-44 font-mono text-[11px] uppercase tracking-wider text-[#57534E] align-top">
                  Atributo
                </th>
                {products.map((prod) => {
                  const cat = CATEGORIES.find((c) => c.id === prod.categoryId);
                  return (
                    <th key={prod.id} className="p-4 min-w-[210px] align-top">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-[10px] text-[#57534E]">
                            {prod.code} · {cat?.name}
                          </span>
                          <ActionButton
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              haptics.tick();
                              onRemoveProduct(prod.id);
                              if (products.length <= 1) onClose();
                            }}
                            aria-label={`Quitar ${prod.shortLabel}`}
                            className="text-[#57534E] hover:text-[#D9381E] hover:bg-[#D9381E]/10 hover:no-underline"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </ActionButton>
                        </div>

                        <div className="aspect-4/3 rounded-xl overflow-hidden bg-[#EFECE4] border border-[#1C1917]/10">
                          <ResilientImage
                            src={prod.image}
                            alt={prod.imageAlt}
                            fallbackTitle={prod.shortLabel}
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <p className="text-sm font-bold text-[#1C1917] leading-snug">
                          {prod.name}
                        </p>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-[#1C1917]/10">
              <tr className="divide-x divide-[#1C1917]/10">
                <th className="p-4 font-semibold text-[#57534E] bg-[#F5F1E8]">
                  Precio Directo (COP)
                </th>
                {products.map((prod) => (
                  <td key={prod.id} className="p-4 tabular-nums bg-white/70">
                    <div className="flex items-baseline gap-2">
                      <span className="text-base font-bold text-[#1C1917]">
                        {formatCOP(prod.price)}
                      </span>
                      <span className="text-[11px] text-[#57534E] line-through">
                        {formatCOP(prod.originalPrice)}
                      </span>
                    </div>
                    <span className="inline-block mt-1 font-mono text-[10px] font-bold text-[#9E1B32]">
                      -{prod.discountPercent}% HOY
                    </span>
                  </td>
                ))}
              </tr>

              <tr className="divide-x divide-[#1C1917]/10">
                <th className="p-4 font-semibold text-[#57534E] bg-[#F5F1E8]">
                  Banda de Mercado (P25 / P50 / P75)
                </th>
                {products.map((prod) => {
                  const band = computeMarketPriceBand(
                    prod.price,
                    prod.originalPrice
                  );
                  return (
                    <td key={prod.id} className="p-4 tabular-nums bg-white/50">
                      <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
                        <div className="p-1.5 rounded bg-[#E8F3ED] text-[#1E3528]">
                          <span className="block opacity-75">P25</span>
                          <strong>{formatCOP(band.p25)}</strong>
                        </div>
                        <div className="p-1.5 rounded bg-[#ECE6DA] text-[#1C1917]">
                          <span className="block opacity-75">P50</span>
                          <strong>{formatCOP(band.p50)}</strong>
                        </div>
                        <div className="p-1.5 rounded bg-[#FDECE8] text-[#9E1B32]">
                          <span className="block opacity-75">P75</span>
                          <strong>{formatCOP(band.p75)}</strong>
                        </div>
                      </div>
                    </td>
                  );
                })}
              </tr>

              <tr className="divide-x divide-[#1C1917]/10">
                <th className="p-4 font-semibold text-[#57534E] bg-[#F5F1E8]">
                  Variantes disponibles
                </th>
                {products.map((prod) => (
                  <td key={prod.id} className="p-4 bg-white/70">
                    <div className="flex flex-wrap gap-1.5">
                      {prod.variants.map((v) => (
                        <span
                          key={v.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[#1C1917]/15 bg-white text-[11px]"
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: v.colorHex }}
                            aria-hidden="true"
                          />
                          <span>{v.label}</span>
                        </span>
                      ))}
                    </div>
                  </td>
                ))}
              </tr>

              <tr className="divide-x divide-[#1C1917]/10">
                <th className="p-4 font-semibold text-[#57534E] bg-[#F5F1E8]">
                  Especificaciones y Puntos Clave
                </th>
                {products.map((prod) => (
                  <td key={prod.id} className="p-4 bg-white/50 align-top">
                    <ul className="space-y-1 text-[11px] text-[#44403C]">
                      {prod.specs.map((s) => (
                        <li key={s}>— {s}</li>
                      ))}
                      {prod.hotspots?.slice(0, 2).map((hs) => (
                        <li key={hs.id} className="text-[#1E3528] font-medium">
                          • {hs.label}: {hs.detail}
                        </li>
                      ))}
                    </ul>
                  </td>
                ))}
              </tr>

              <tr className="divide-x divide-[#1C1917]/10 bg-white">
                <th className="p-4 font-semibold text-[#57534E] bg-[#F5F1E8]">
                  Acción directa
                </th>
                {products.map((prod) => {
                  const firstVar = prod.variants[0];
                  return (
                    <td key={prod.id} className="p-4">
                      <ActionButton
                        variant="primary"
                        size="md"
                        fullWidth
                        disabled={!firstVar}
                        onClick={() => {
                          if (!firstVar) return;
                          haptics.success();
                          onDropInBasket(prod.id, firstVar.id);
                        }}
                      >
                        <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                        <span>Agregar a tu bolsa</span>
                      </ActionButton>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
