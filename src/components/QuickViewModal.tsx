import { useEffect, useState } from 'react';
import { Eye, Minus, Plus, ShieldCheck, ShoppingBag, Star, X } from 'lucide-react';
import { formatCOP } from '../data/catalog';
import { getOfficialStoreForProduct } from '../data/officialStores';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { CategoryId, Product } from '../types/store';
import { formatEditorialTitle } from '../utils/catalogFormatters';
import { haptics } from '../utils/haptics';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';

interface QuickViewModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (productId: string, variantId: string, quantity: number) => void;
  onInspectFull: (categoryId: CategoryId, productId: string) => void;
}

export function QuickViewModal({
  product,
  onClose,
  onAddToCart,
  onInspectFull,
}: QuickViewModalProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);

  useDialogA11y(Boolean(product), onClose);

  useEffect(() => {
    if (!product) return;
    const firstAvailable =
      product.variants.find((v) => v.stock > 0) ?? product.variants[0];
    setSelectedVariantId(firstAvailable?.id ?? '');
    setQuantity(1);
  }, [product?.id]);

  if (!product) return null;

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants[0];
  const officialStore = getOfficialStoreForProduct(product);
  const { cleanTitle } = formatEditorialTitle(product.name);
  const unitPrice = product.price + (activeVariant?.priceDelta ?? 0);
  const maxStock = Math.max(1, activeVariant?.stock ?? 1);
  const safeQty = Math.min(Math.max(1, quantity), maxStock);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-view-title"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        data-testid="quick-view-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#FFFFFF] border border-[#1C1917]/14 rounded-2xl shadow-2xl overflow-hidden text-[#1A1816]"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#1C1917]/10">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#045743] font-semibold">
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Vista rápida · {officialStore.name}</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar vista rápida"
            className="w-8 h-8 rounded-full border border-[#1C1917]/12 bg-[#F7F7F7] hover:bg-[#EFEFEF] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 p-5">
          <div className="relative aspect-square rounded-xl bg-[#F7F7F7] border border-[#1C1917]/10 p-4 overflow-hidden">
            <ResilientImage
              src={product.image}
              alt={product.imageAlt || cleanTitle}
              fallbackTitle={product.shortLabel}
              className="w-full h-full object-contain"
            />
            <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#C84B28] text-white text-[11px] font-bold tabular-nums">
              -{product.discountPercent}%
            </span>
          </div>

          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs text-[#57534E]">
                <span className="inline-flex items-center gap-1 font-semibold text-[#1A1816] tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-[#C84B28] text-[#C84B28]" aria-hidden="true" />
                  {product.rating.toFixed(1)}
                </span>
                <span>({product.reviewCount} reseñas)</span>
              </div>

              <h2
                id="quick-view-title"
                className="text-lg font-bold leading-snug text-[#1A1816]"
              >
                {cleanTitle}
              </h2>

              <div className="flex items-baseline gap-2 tabular-nums">
                <span className="text-2xl font-bold text-[#1A1816]">
                  {formatCOP(unitPrice)}
                </span>
                <span className="text-xs text-[#57534E] line-through">
                  {formatCOP(product.originalPrice)}
                </span>
              </div>

              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#57534E]">
                  Variante: {activeVariant?.label}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {product.variants.map((variant) => {
                    const active = variant.id === activeVariant?.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          haptics.tick();
                          setSelectedVariantId(variant.id);
                        }}
                        className={`px-2.5 py-1 rounded-lg border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816]'
                            : 'bg-[#F7F7F7] text-[#1A1816] border-[#1C1917]/12 hover:border-[#1A1816]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/20"
                          style={{ backgroundColor: variant.colorHex }}
                          aria-hidden="true"
                        />
                        <span>{variant.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <span className="text-xs font-medium text-[#57534E]">Cantidad</span>
                <div className="inline-flex items-center rounded-full bg-[#F7F7F7] border border-[#1C1917]/14 p-0.5">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Restar cantidad"
                    className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[#EFEFEF] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <span className="w-7 text-center text-xs font-bold tabular-nums">
                    {safeQty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                    aria-label="Sumar cantidad"
                    className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[#EFEFEF] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#1C1917]/10">
              <ActionButton
                variant="primary"
                size="md"
                fullWidth
                disabled={!activeVariant || activeVariant.stock <= 0}
                onClick={() => {
                  if (!activeVariant) return;
                  haptics.success();
                  onAddToCart(product.id, activeVariant.id, safeQty);
                  onClose();
                }}
                className="bg-[#C84B28] border-[#C84B28] hover:bg-[#B13D1D] text-white"
              >
                <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                <span>Agregar a la bolsa · {formatCOP(unitPrice * safeQty)}</span>
              </ActionButton>

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#045743]">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Compra Protegida Escrow
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onInspectFull(product.categoryId, product.id);
                  }}
                  className="text-xs font-semibold text-[#1A1816] underline underline-offset-2 hover:text-[#C84B28] cursor-pointer"
                >
                  Ver ficha completa
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
