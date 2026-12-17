import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowUpRight, Heart, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { formatCOP, PRODUCTS } from '../data/catalog';
import { wecomDb } from '../db/wecomDb';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { CategoryId, PriceLockToken, Product } from '../types/store';
import { haptics } from '../utils/haptics';
import { getFavoritePriceDropInfo, removeFavoriteInDb } from '../utils/watchlist';
import { ResilientImage } from './ResilientImage';
import { ActionButton } from './ui/ActionButton';

interface WatchlistModalProps {
  isOpen: boolean;
  catalogProducts?: Product[];
  activeCouponCode?: string | null;
  getActivePriceLock: (
    productId: string,
    variantId: string
  ) => PriceLockToken | null;
  onInspectProduct: (categoryId: CategoryId, productId: string) => void;
  onDropInBasket: (productId: string, variantId: string) => void;
  onClose: () => void;
}

export function WatchlistModal({
  isOpen,
  catalogProducts = PRODUCTS,
  activeCouponCode = null,
  getActivePriceLock,
  onInspectProduct,
  onDropInBasket,
  onClose,
}: WatchlistModalProps) {
  useDialogA11y(isOpen, onClose);

  const favorites = useLiveQuery(
    () => wecomDb.favorites.orderBy('savedAt').reverse().toArray(),
    [],
    []
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="watchlist-modal-title"
      onClick={onClose}
    >
      <aside
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-[100dvh] max-h-[100dvh] bg-[#FFFFFF] text-[#1A1816] border-l border-[#E6E6E2] flex flex-col justify-between"
      >
        <div className="px-5 py-4 border-b border-[#E6E6E2] flex items-center justify-between gap-3 bg-[#FFFFFF] shrink-0">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#C84B28] inline-flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 fill-[#C84B28] shrink-0" aria-hidden="true" />
              <span>Favoritos · Alertas de Precio</span>
            </p>
            <h2
              id="watchlist-modal-title"
              className="text-lg font-bold tracking-tight mt-0.5 truncate"
            >
              Tus Favoritos ({favorites.length})
            </h2>
          </div>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar favoritos"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-3 bg-[#F8F9FA]">
          {favorites.length === 0 ? (
            <div className="py-16 text-center space-y-2.5">
              <Heart
                className="w-9 h-9 mx-auto text-[#57534E] stroke-[1.5]"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold">Tus Favoritos están vacíos</p>
              <p className="text-xs text-[#57534E] max-w-[28ch] mx-auto">
                Toca el corazón en cualquier producto para monitorear rebajas, ofertas flash o precios protegidos.
              </p>
            </div>
          ) : (
            favorites.map((fav) => {
              const prod = catalogProducts.find((p) => p.id === fav.productId);
              if (!prod) return null;
              const firstVar = prod.variants[0];
              const lock = firstVar
                ? getActivePriceLock(prod.id, firstVar.id)
                : null;
              const dropInfo = getFavoritePriceDropInfo(fav, prod, {
                activeLock: lock,
                activeCouponCode,
              });

              return (
                <div
                  key={fav.productId}
                  className="p-3.5 rounded-2xl bg-[#FFFFFF] border border-[#E6E6E2] space-y-3"
                >
                  <div className="flex gap-3">
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#F8F9FA] border border-[#E6E6E2] shrink-0">
                      <ResilientImage
                        src={prod.image}
                        alt={prod.imageAlt}
                        fallbackTitle={prod.shortLabel}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-[#1A1816] truncate">
                          {prod.name}
                        </p>
                        <ActionButton
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            haptics.tick();
                            void removeFavoriteInDb(prod.id);
                          }}
                          aria-label={`Quitar ${prod.shortLabel} de favoritos`}
                          className="text-[#57534E] hover:text-[#D9381E] hover:bg-[#D9381E]/10 hover:no-underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </ActionButton>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 tabular-nums">
                        <span className="text-sm font-bold text-[#1A1816]">
                          {formatCOP(dropInfo.effectivePriceCop)}
                        </span>
                        {dropInfo.hasPriceDrop && (
                          <span className="px-2 py-0.5 rounded-full bg-[#1E3528] text-white font-mono text-[10px] font-bold inline-flex items-center gap-1">
                            <Tag className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>BAJÓ DE PRECIO</span>
                          </span>
                        )}
                      </div>

                      {dropInfo.reason && (
                        <p className="font-mono text-[10px] text-[#045743]">
                          {dropInfo.reason}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 pt-2 border-t border-[#1C1917]/8">
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        haptics.tap();
                        onInspectProduct(prod.categoryId, prod.id);
                        onClose();
                      }}
                      className="flex-1"
                    >
                      <span>Ver ficha</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </ActionButton>

                    {firstVar && (
                      <ActionButton
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          haptics.success();
                          onDropInBasket(prod.id, firstVar.id);
                          onClose();
                        }}
                        className="flex-1"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Agregar</span>
                      </ActionButton>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
