import { useEffect, useMemo, useState } from 'react';
import { Check, Layers, ShoppingBag, Sparkles, X } from 'lucide-react';
import { CATEGORIES, formatCOP, PRODUCTS } from '../data/catalog';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { Product } from '../types/store';
import { trackEvent } from '../utils/analytics';
import {
  BUNDLE_COUPON_CODE,
  BUNDLE_MAX_ITEMS,
  calculateBundleSummary,
} from '../utils/bundle';
import { haptics } from '../utils/haptics';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';

interface BundleBuilderModalProps {
  isOpen: boolean;
  catalogProducts?: Product[];
  initialProductId?: string;
  getRemainingStock: (productId: string, variantId: string) => number;
  onAddBundleToCart: (products: Product[], couponCode: string) => void;
  onClose: () => void;
}

export function BundleBuilderModal({
  isOpen,
  catalogProducts = PRODUCTS,
  initialProductId,
  getRemainingStock,
  onAddBundleToCart,
  onClose,
}: BundleBuilderModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>('all');

  useDialogA11y(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    if (initialProductId) {
      const initialProd = catalogProducts.find((p) => p.id === initialProductId);
      if (initialProd) {
        setSelectedIds([initialProd.id]);
        return;
      }
    }
    setSelectedIds([]);
  }, [isOpen, initialProductId]);

  const selectedProducts = useMemo(
    () =>
      selectedIds
        .map((id) => catalogProducts.find((p) => p.id === id))
        .filter((p): p is Product => p !== undefined),
    [selectedIds, catalogProducts]
  );

  const selectedCategoryIds = useMemo(
    () => new Set(selectedProducts.map((p) => p.categoryId)),
    [selectedProducts]
  );

  const summary = useMemo(
    () => calculateBundleSummary(selectedProducts),
    [selectedProducts]
  );

  const visibleProducts = useMemo(() => {
    const base =
      activeCategoryFilter === 'all'
        ? catalogProducts
        : catalogProducts.filter((p) => p.categoryId === activeCategoryFilter);
    return base.slice(0, 24);
  }, [catalogProducts, activeCategoryFilter]);

  if (!isOpen) return null;

  const toggleProduct = (product: Product) => {
    const already = selectedIds.includes(product.id);
    if (already) {
      haptics.tick();
      setSelectedIds((prev) => prev.filter((id) => id !== product.id));
      return;
    }

    // Reemplaza la pieza si ya existe una de la misma categoría o agrega si hay cupo
    if (selectedCategoryIds.has(product.categoryId)) {
      haptics.tick();
      setSelectedIds((prev) => {
        const filtered = prev.filter((id) => {
          const item = catalogProducts.find((p) => p.id === id);
          return item?.categoryId !== product.categoryId;
        });
        return [...filtered, product.id].slice(0, BUNDLE_MAX_ITEMS);
      });
      return;
    }

    if (selectedIds.length >= BUNDLE_MAX_ITEMS) {
      haptics.tick();
      return;
    }

    haptics.tap();
    setSelectedIds((prev) => [...prev, product.id]);
  };

  const handleDropSet = () => {
    if (!summary.isValid) return;
    haptics.reward();
    onAddBundleToCart(selectedProducts, BUNDLE_COUPON_CODE);
    trackEvent({
      type: 'bundle_added',
      amountCop: summary.finalTotalCop,
      meta: selectedProducts.map((p) => p.id).join(','),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bundle-builder-title"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[90dvh] bg-[#FFFFFF] text-[#1A1816] border border-[#E6E6E2] rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Cabecera 1px */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#E6E6E2] flex items-center justify-between gap-4 bg-[#FFFFFF] shrink-0">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#C84B28] inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Armador de Set Editorial · -12%</span>
            </p>
            <h2
              id="bundle-builder-title"
              className="text-lg sm:text-xl font-bold tracking-tight mt-0.5 truncate"
            >
              Combina 2 o 3 piezas de categorías distintas
            </h2>
          </div>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar armador de bundles"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>

        {/* Filtro rápido de categorías */}
        <div className="px-5 sm:px-6 py-2.5 border-b border-[#E6E6E2] flex items-center gap-2 overflow-x-auto no-scrollbar bg-[#F8F9FA] shrink-0">
          <ActionButton
            variant="pill-filter"
            active={activeCategoryFilter === 'all'}
            onClick={() => {
              haptics.tick();
              setActiveCategoryFilter('all');
            }}
          >
            Todas (8)
          </ActionButton>
          {CATEGORIES.map((cat) => (
            <ActionButton
              key={cat.id}
              variant="pill-filter"
              active={activeCategoryFilter === cat.id}
              onClick={() => {
                haptics.tick();
                setActiveCategoryFilter(cat.id);
              }}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: cat.bgColor }}
                aria-hidden="true"
              />
              <span>{cat.name}</span>
            </ActionButton>
          ))}
        </div>

        {/* Grilla de Selección + Resumen 1px */}
        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E6E6E2]">
          {/* Izquierda: Piezas disponibles */}
          <div className="lg:col-span-8 min-w-0 p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-3 gap-3 bg-[#F8F9FA]">
            {visibleProducts.map((prod) => {
              const cat = CATEGORIES.find((c) => c.id === prod.categoryId);
              const isSelected = selectedIds.includes(prod.id);
              const firstVar = prod.variants[0];
              const remaining = firstVar
                ? getRemainingStock(prod.id, firstVar.id)
                : 0;
              const categoryTaken =
                !isSelected && selectedCategoryIds.has(prod.categoryId);
              const fullSlots =
                !isSelected &&
                !categoryTaken &&
                selectedIds.length >= BUNDLE_MAX_ITEMS;

              return (
                <button
                  key={prod.id}
                  type="button"
                  disabled={remaining <= 0 || fullSlots}
                  onClick={() => toggleProduct(prod)}
                  className={`min-w-0 p-2.5 rounded-2xl border text-left flex flex-col justify-between gap-2 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    isSelected
                      ? 'bg-[#FFFFFF] border-[#1A1816] ring-1 ring-[#1A1816]'
                      : 'bg-[#FFFFFF] border-[#E6E6E2] hover:border-[#1A1816]/40'
                  }`}
                >
                  <div className="space-y-2 min-w-0">
                    <div className="relative aspect-square rounded-xl overflow-hidden bg-[#F8F9FA] border border-[#E6E6E2]">
                      <ResilientImage
                        src={prod.image}
                        alt={prod.name}
                        fallbackTitle={prod.shortLabel}
                        className="w-full h-full object-cover"
                      />
                      {isSelected && (
                        <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#1E3528] text-white flex items-center justify-center shadow">
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#57534E] truncate">
                        {cat?.number} · {cat?.name}
                      </p>
                      <p className="text-xs font-semibold text-[#1A1816] line-clamp-2 leading-snug mt-0.5 break-words">
                        {prod.shortLabel}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1 pt-1 border-t border-[#E6E6E2]">
                    <span className="text-xs font-bold tabular-nums text-[#1A1816]">
                      {formatCOP(prod.price)}
                    </span>
                    <span className="font-mono text-[10px] text-[#57534E] shrink-0">
                      {isSelected
                        ? 'En Set'
                        : categoryTaken
                          ? 'Reemplaza cat.'
                          : '+ Sumar'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Derecha: Resumen Set -12% */}
          <div className="lg:col-span-4 min-w-0 p-5 bg-[#FFFFFF] flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E6E6E2] pb-2.5">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#1A1816]">
                  Tu Set ({selectedProducts.length}/{BUNDLE_MAX_ITEMS})
                </span>
                <span className="font-mono text-[11px] font-bold text-[#045743]">
                  Cupón {BUNDLE_COUPON_CODE}
                </span>
              </div>

              {selectedProducts.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#F8F9FA] border border-[#E6E6E2] text-xs text-[#57534E] leading-relaxed">
                  Elige 2 o 3 piezas de colecciones distintas para activar el{' '}
                  <strong className="text-[#1A1816]">12% de descuento Set</strong>.
                </div>
              ) : (
                <ul className="space-y-2">
                  {selectedProducts.map((prod) => {
                    const cat = CATEGORIES.find((c) => c.id === prod.categoryId);
                    return (
                      <li
                        key={prod.id}
                        className="p-2.5 rounded-xl bg-[#F8F9FA] border border-[#E6E6E2] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{prod.shortLabel}</p>
                          <p className="font-mono text-[10px] text-[#57534E]">
                            {cat?.name} · {formatCOP(prod.price)}
                          </p>
                        </div>
                        <ActionButton
                          variant="ghost"
                          size="icon"
                          onClick={() => toggleProduct(prod)}
                          aria-label={`Quitar ${prod.shortLabel} del set`}
                          className="hover:no-underline"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </ActionButton>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Totales COP y progreso de regalo */}
              <div className="p-3.5 rounded-2xl border border-[#1C1917]/12 space-y-2 text-xs tabular-nums">
                <div className="flex justify-between text-[#57534E]">
                  <span>Subtotal piezas</span>
                  <span>{formatCOP(summary.subtotalCop)}</span>
                </div>
                <div className="flex justify-between text-[#045743] font-semibold">
                  <span>Descuento Set (-12%)</span>
                  <span>-{formatCOP(summary.bundleDiscountCop)}</span>
                </div>
                <div className="pt-2 border-t border-[#1C1917]/10 flex justify-between text-sm font-bold text-[#1C1917]">
                  <span>Total Set</span>
                  <span>{formatCOP(summary.finalTotalCop)}</span>
                </div>

                <div className="pt-2 border-t border-[#1C1917]/10 text-[11px] text-[#57534E] flex items-start gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#C84B28] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {summary.amountToNextTierCop === 0
                      ? summary.nextTierLabel
                      : `Te faltan ${formatCOP(summary.amountToNextTierCop)} para ${summary.nextTierLabel}.`}
                  </span>
                </div>
              </div>

              {summary.validationError && (
                <p className="text-[11px] font-medium text-[#9E1B32]">
                  {summary.validationError}
                </p>
              )}
            </div>

            <ActionButton
              variant="primary"
              size="md"
              fullWidth
              disabled={!summary.isValid}
              onClick={handleDropSet}
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span>Agregar Set a tu bolsa</span>
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
}
