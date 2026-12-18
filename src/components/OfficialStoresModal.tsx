import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight,
  Clock,
  MapPin,
  ShieldCheck,
  Store,
  Truck,
  X,
} from 'lucide-react';
import {
  OFFICIAL_STORES,
  countProductsByOfficialStore,
} from '../data/officialStores';
import { dbRecordToProduct, wecomDb } from '../db/wecomDb';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { OfficialStoreId, Product } from '../types/store';
import { haptics } from '../utils/haptics';
import { ActionButton } from './ui/ActionButton';

interface OfficialStoresModalProps {
  isOpen: boolean;
  catalogProducts: Product[];
  selectedStoreId: OfficialStoreId | null;
  onSelectStore: (storeId: OfficialStoreId | null) => void;
  onVisitStorefront?: (storeId: OfficialStoreId) => void;
  onClose: () => void;
}

export function OfficialStoresModal({
  isOpen,
  catalogProducts,
  selectedStoreId,
  onSelectStore,
  onVisitStorefront,
  onClose,
}: OfficialStoresModalProps) {
  useDialogA11y(isOpen, onClose);

  const dbProducts = useLiveQuery(() => wecomDb.products.toArray(), [], []);

  const liveProducts = useMemo(() => {
    if (dbProducts.length > 0) {
      return dbProducts.map(dbRecordToProduct);
    }
    return catalogProducts;
  }, [dbProducts, catalogProducts]);

  const countsByStore = useMemo(
    () => countProductsByOfficialStore(liveProducts),
    [liveProducts]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="official-stores-modal-title"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] overflow-y-auto bg-[#FFFFFF] border border-[#1C1917]/15 rounded-2xl shadow-2xl p-6 sm:p-8 space-y-6 text-[#1A1816]"
      >
        {/* Cabecera editorial */}
        <div className="flex items-start justify-between gap-4 border-b border-[#1C1917]/12 pb-5">
          <div className="space-y-1.5">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#045743] inline-flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Directorio verificado · Garantía Escrow WECOM</span>
            </p>
            <h2
              id="official-stores-modal-title"
              className="font-serif text-2xl sm:text-3xl tracking-tight text-[#1A1816]"
            >
              Tiendas Oficiales Verificadas
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E] max-w-[62ch] leading-relaxed">
              Talleres y estudios curados en Colombia con despacho nacional en 24–48h, validación KYC y negociación protegida dentro de la app.
            </p>
          </div>

          <ActionButton
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar Tiendas Oficiales"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </ActionButton>
        </div>

        {/* Matriz arquitectónica 1px de las Tiendas Oficiales */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-[#1C1917]/12 border border-[#1C1917]/12">
          {OFFICIAL_STORES.map((store, index) => {
            const skuCount = countsByStore[store.id] ?? 0;
            const isSelected = selectedStoreId === store.id;
            const editorialNumber = `0${index + 1}`;

            return (
              <article
                key={store.id}
                className={`p-5 sm:p-6 flex flex-col justify-between gap-5 transition-colors ${
                  isSelected
                    ? 'bg-[#F7F7F7]'
                    : 'bg-white hover:bg-[#F7F7F7]/80'
                }`}
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#57534E]">
                        <span className="font-semibold text-[#1A1816] tabular-nums">
                          {editorialNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-[#045743] font-semibold">
                          <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{store.badgeLabel}</span>
                        </span>
                        {isSelected && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#C84B28] font-semibold">
                              Activa en grilla
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-[#1C1917]/12"
                          style={{ backgroundColor: store.accentHex }}
                          aria-hidden="true"
                        />
                        <h3 className="font-serif text-lg sm:text-xl text-[#1A1816] truncate">
                          {store.name}
                        </h3>
                      </div>

                      <p className="text-xs text-[#57534E] inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#C84B28] shrink-0" aria-hidden="true" />
                        <span>{store.city}</span>
                      </p>
                    </div>
                  </div>

                  <p className="text-xs sm:text-[13px] text-[#44403C] leading-relaxed">
                    {store.specialty}
                  </p>

                  {/* Métricas limpias sin píldoras, alineadas en una línea tabular */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 border-t border-[#1C1917]/[0.08] font-mono text-[11px] text-[#57534E] tabular-nums">
                    <span className="inline-flex items-center gap-1 text-[#1A1816] font-medium">
                      <Truck className="w-3 h-3 text-[#C84B28]" aria-hidden="true" />
                      <span>Recibe en {store.dispatchSla}</span>
                    </span>
                    <span aria-hidden="true" className="text-[#1C1917]/20">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      <span>Resp. {store.responseMedian}</span>
                    </span>
                    <span aria-hidden="true" className="text-[#1C1917]/20">
                      ·
                    </span>
                    <span>{skuCount} SKUs</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#1C1917]/10 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-[#045743] font-medium">
                    Escrow protegido · En app
                  </span>

                  <div className="flex items-center gap-2">
                    {onVisitStorefront && (
                      <ActionButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          haptics.tap();
                          onVisitStorefront(store.id);
                          onClose();
                        }}
                      >
                        <span>Ver escaparate</span>
                      </ActionButton>
                    )}

                    <ActionButton
                      variant={isSelected ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => {
                        haptics.tap();
                        onSelectStore(store.id);
                        onClose();
                      }}
                    >
                      <span>{isSelected ? 'Activa en grilla' : 'Filtrar tienda'}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </ActionButton>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Footer editorial */}
        <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#1C1917]/12">
          <p className="text-xs text-[#57534E]">
            Toda oferta y negociación se respalda con{' '}
            <strong className="font-semibold text-[#1A1816]">Precio protegido</strong> y custodia Escrow.
          </p>

          <div className="flex items-center gap-2">
            {selectedStoreId && (
              <ActionButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  haptics.tick();
                  onSelectStore(null);
                  onClose();
                }}
              >
                Ver todas las tiendas
              </ActionButton>
            )}
            <ActionButton variant="primary" size="sm" onClick={onClose}>
              Listo
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
}
