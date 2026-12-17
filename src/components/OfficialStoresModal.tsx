import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight,
  Clock,
  MapPin,
  MessageSquare,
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
  onMessageStore?: (storeId: OfficialStoreId, storeName: string) => void;
  onClose: () => void;
}

export function OfficialStoresModal({
  isOpen,
  catalogProducts,
  selectedStoreId,
  onSelectStore,
  onMessageStore,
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
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90dvh] bg-[#FFFFFF] border border-[#E6E6E2] rounded-3xl shadow-2xl flex flex-col overflow-hidden text-[#1A1816]"
      >
        {/* Cabecera */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E6E6E2] px-5 sm:px-8 py-4 sm:py-5 bg-[#FFFFFF] shrink-0">
          <div className="space-y-1 min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#045743] inline-flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Directorio Verificado · Garantía Escrow WECOM</span>
            </p>
            <h2
              id="official-stores-modal-title"
              className="text-xl sm:text-2xl font-bold tracking-tight"
            >
              Tiendas Oficiales Verificadas
            </h2>
            <p className="text-xs text-[#57534E] max-w-[58ch]">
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

        <div data-lenis-prevent className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 py-5 space-y-6">
        {/* Grid editorial 1px de las 4 Tiendas Oficiales */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {OFFICIAL_STORES.map((store) => {
            const skuCount = countsByStore[store.id] ?? 0;
            const isSelected = selectedStoreId === store.id;

            return (
              <article
                key={store.id}
                className={`p-5 rounded-2xl bg-white border flex flex-col justify-between gap-4 transition-colors ${
                  isSelected
                    ? 'border-[#1C1917] ring-1 ring-[#1C1917]'
                    : 'border-[#1C1917]/12'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: store.accentHex }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-[#1C1917] truncate">
                          {store.name}
                        </h3>
                        <p className="text-[11px] text-[#57534E] inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{store.city}</span>
                        </p>
                      </div>
                    </div>

                    <span className="px-2.5 py-0.5 rounded-full bg-[#E8F3ED] text-[#1E3528] border border-[#1E3528]/20 font-mono text-[10px] font-bold inline-flex items-center gap-1 shrink-0">
                      <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                      <span>{store.badgeLabel}</span>
                    </span>
                  </div>

                  <p className="text-xs text-[#44403C] leading-relaxed">
                    {store.specialty}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono text-[#57534E]">
                    <span className="px-2 py-1 rounded-lg bg-[#F8F9FA] border border-[#E6E6E2] inline-flex items-center gap-1 text-[#1A1816] font-semibold">
                      <Truck className="w-3 h-3 text-[#C84B28]" aria-hidden="true" />
                      <span>Recibe en {store.dispatchSla}</span>
                    </span>
                    <span className="px-2 py-1 rounded-lg bg-[#F8F9FA] border border-[#E6E6E2] inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      <span>Resp. {store.responseMedian}</span>
                    </span>
                    <span className="px-2 py-1 rounded-lg bg-[#F8F9FA] border border-[#E6E6E2] tabular-nums">
                      {skuCount} SKUs
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#1C1917]/[0.08] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-mono text-[#045743] font-semibold">
                    Escrow protegido · Sin salir de WECOM
                  </span>

                  <div className="flex items-center gap-1.5">
                    {onMessageStore && (
                      <ActionButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          haptics.tap();
                          onMessageStore(store.id, store.name);
                          onClose();
                        }}
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
                        <span>Escribir a la tienda</span>
                      </ActionButton>
                    )}

                    <ActionButton
                      variant="secondary"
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

        {/* Footer */}
        <div className="pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E6E2]">
          <p className="text-[11px] text-[#57534E]">
            Toda oferta y negociación se respalda con <strong className="font-semibold text-[#1A1816]">Precio protegido</strong> y custodia Escrow.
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
    </div>
  );
}
