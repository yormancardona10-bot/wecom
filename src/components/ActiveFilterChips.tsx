import { RotateCcw, X } from 'lucide-react';
import { DEPARTMENTS, formatCOP } from '../data/catalog';
import { getOfficialStoreById } from '../data/officialStores';
import type {
  MarketplaceFilterState,
  OfficialStoreId,
  QuickFilterType,
} from '../types/store';
import type {
  SortOptionId,
  SubfilterFacet,
  SubfilterId,
} from '../utils/subcategoryFilters';

export type PriceRangeFilterId = 'all' | 'under50' | '50to150' | 'over150';

export const PRICE_RANGE_OPTIONS: Array<{
  id: PriceRangeFilterId;
  label: string;
}> = [
  { id: 'all', label: 'Todos los precios' },
  { id: 'under50', label: '< $50.000' },
  { id: '50to150', label: '$50.000 – $150.000' },
  { id: 'over150', label: '> $150.000' },
];

const QUICK_FILTER_LABELS: Record<QuickFilterType, string> = {
  all: 'Todo WECOM',
  flash: 'Relámpago',
  top: 'Top Ventas',
  tech: 'Tech & Electro',
  living: 'Hogar & Botánica',
  under49: '< $50.000',
};

const SORT_LABELS: Record<SortOptionId, string> = {
  curated: 'Destacados',
  price_asc: 'Menor precio',
  price_desc: 'Mayor precio',
  discount_desc: 'Mayor descuento',
  rating: 'Mejor valorados',
};

interface ActiveFilterChipsProps {
  quickFilter: QuickFilterType;
  searchQuery: string;
  selectedStoreId: OfficialStoreId | null;
  activeSubfilter: SubfilterId;
  subfilterFacets?: SubfilterFacet[];
  priceRange?: PriceRangeFilterId;
  sortBy: SortOptionId;
  marketplaceFilters?: MarketplaceFilterState;
  onChangeMarketplaceFilters?: (
    updater: (prev: MarketplaceFilterState) => MarketplaceFilterState
  ) => void;
  onClearQuickFilter: () => void;
  onClearSearchQuery: () => void;
  onClearStoreFilter: () => void;
  onClearSubfilter: () => void;
  onChangePriceRange?: (range: PriceRangeFilterId) => void;
  onClearSort: () => void;
  onClearAll: () => void;
}

interface FilterChipItem {
  id: string;
  label: string;
  onRemove: () => void;
}

export function ActiveFilterChips({
  quickFilter,
  searchQuery,
  selectedStoreId,
  activeSubfilter,
  subfilterFacets = [],
  priceRange = 'all',
  sortBy,
  marketplaceFilters,
  onChangeMarketplaceFilters,
  onClearQuickFilter,
  onClearSearchQuery,
  onClearStoreFilter,
  onClearSubfilter,
  onChangePriceRange,
  onClearSort,
  onClearAll,
}: ActiveFilterChipsProps) {
  const chips: FilterChipItem[] = [];

  if (quickFilter !== 'all') {
    chips.push({
      id: 'quickFilter',
      label: `Colección: ${QUICK_FILTER_LABELS[quickFilter]}`,
      onRemove: onClearQuickFilter,
    });
  }

  if (searchQuery.trim()) {
    chips.push({
      id: 'search',
      label: `Búsqueda: “${searchQuery.trim()}”`,
      onRemove: onClearSearchQuery,
    });
  }

  if (selectedStoreId) {
    const store = getOfficialStoreById(selectedStoreId);
    chips.push({
      id: 'store',
      label: `Tienda: ${store?.name ?? selectedStoreId}`,
      onRemove: onClearStoreFilter,
    });
  }

  if (marketplaceFilters && onChangeMarketplaceFilters) {
    if (marketplaceFilters.department !== 'all') {
      const dept = DEPARTMENTS.find(
        (d) => d.id === marketplaceFilters.department
      );
      chips.push({
        id: 'department',
        label: `Depto: ${dept?.label ?? marketplaceFilters.department}`,
        onRemove: () =>
          onChangeMarketplaceFilters((prev) => ({
            ...prev,
            department: 'all',
            dynamicAttrs: {},
          })),
      });
    }
    if (marketplaceFilters.pricingMode === 'mayorista') {
      chips.push({
        id: 'mayorista',
        label: 'Precio al por mayor',
        onRemove: () =>
          onChangeMarketplaceFilters((prev) => ({
            ...prev,
            pricingMode: 'detal',
          })),
      });
    }
    if (marketplaceFilters.bestBrandsOnly) {
      chips.push({
        id: 'bestBrands',
        label: 'Mejores Marcas',
        onRemove: () =>
          onChangeMarketplaceFilters((prev) => ({
            ...prev,
            bestBrandsOnly: false,
          })),
      });
    }
    if (marketplaceFilters.officialStoresOnly) {
      chips.push({
        id: 'officialOnly',
        label: 'Vendedor verificado',
        onRemove: () =>
          onChangeMarketplaceFilters((prev) => ({
            ...prev,
            officialStoresOnly: false,
          })),
      });
    }
    if (marketplaceFilters.selectedBrand) {
      chips.push({
        id: 'brand',
        label: `Marca: ${marketplaceFilters.selectedBrand}`,
        onRemove: () =>
          onChangeMarketplaceFilters((prev) => ({
            ...prev,
            selectedBrand: null,
          })),
      });
    }
    if (marketplaceFilters.arrivesTomorrow) {
      chips.push({
        id: 'arrivesTomorrow',
        label: 'Llega mañana',
        onRemove: () =>
          onChangeMarketplaceFilters((prev) => ({
            ...prev,
            arrivesTomorrow: false,
          })),
      });
    }
    if (marketplaceFilters.pickupToday) {
      chips.push({
        id: 'pickupToday',
        label: 'Retira hoy',
        onRemove: () =>
          onChangeMarketplaceFilters((prev) => ({
            ...prev,
            pickupToday: false,
          })),
      });
    }
    if (marketplaceFilters.homeDelivery) {
      chips.push({
        id: 'homeDelivery',
        label: 'Despacho a domicilio',
        onRemove: () =>
          onChangeMarketplaceFilters((prev) => ({
            ...prev,
            homeDelivery: false,
          })),
      });
    }
    if (marketplaceFilters.inStoreStock) {
      chips.push({
        id: 'inStoreStock',
        label: 'Stock en tienda',
        onRemove: () =>
          onChangeMarketplaceFilters((prev) => ({
            ...prev,
            inStoreStock: false,
          })),
      });
    }
    if (marketplaceFilters.minPriceCop !== null) {
      chips.push({
        id: 'minCop',
        label: `Desde ${formatCOP(marketplaceFilters.minPriceCop)}`,
        onRemove: () =>
          onChangeMarketplaceFilters((prev) => ({
            ...prev,
            minPriceCop: null,
          })),
      });
    }
    if (marketplaceFilters.maxPriceCop !== null) {
      chips.push({
        id: 'maxCop',
        label: `Hasta ${formatCOP(marketplaceFilters.maxPriceCop)}`,
        onRemove: () =>
          onChangeMarketplaceFilters((prev) => ({
            ...prev,
            maxPriceCop: null,
          })),
      });
    }
    if (marketplaceFilters.activeCouponsOnly) {
      chips.push({
        id: 'couponsOnly',
        label: 'Con cupón / descuento',
        onRemove: () =>
          onChangeMarketplaceFilters((prev) => ({
            ...prev,
            activeCouponsOnly: false,
          })),
      });
    }
    if (marketplaceFilters.minRating === 4) {
      chips.push({
        id: 'minRating',
        label: '4 ★ o más',
        onRemove: () =>
          onChangeMarketplaceFilters((prev) => ({
            ...prev,
            minRating: 0,
          })),
      });
    }
    for (const [groupKey, values] of Object.entries(
      marketplaceFilters.dynamicAttrs
    )) {
      for (const value of values) {
        chips.push({
          id: `dyn-${groupKey}-${value}`,
          label: value,
          onRemove: () =>
            onChangeMarketplaceFilters((prev) => {
              const nextVals = (prev.dynamicAttrs[groupKey] ?? []).filter(
                (v) => v !== value
              );
              const nextAttrs = { ...prev.dynamicAttrs };
              if (nextVals.length === 0) {
                delete nextAttrs[groupKey];
              } else {
                nextAttrs[groupKey] = nextVals;
              }
              return { ...prev, dynamicAttrs: nextAttrs };
            }),
        });
      }
    }
  }

  if (activeSubfilter !== 'all') {
    const facetLabel =
      subfilterFacets.find((f) => f.id === activeSubfilter)?.label ??
      activeSubfilter;
    chips.push({
      id: 'subfilter',
      label: `Tipo: ${facetLabel}`,
      onRemove: onClearSubfilter,
    });
  }

  if (priceRange !== 'all') {
    const rangeLabel =
      PRICE_RANGE_OPTIONS.find((r) => r.id === priceRange)?.label ?? priceRange;
    chips.push({
      id: 'priceRange',
      label: `Precio: ${rangeLabel}`,
      onRemove: () => onChangePriceRange?.('all'),
    });
  }

  if (sortBy !== 'curated') {
    chips.push({
      id: 'sort',
      label: `Orden: ${SORT_LABELS[sortBy]}`,
      onRemove: onClearSort,
    });
  }

  if (chips.length === 0 && !onChangePriceRange) return null;

  return (
    <div
      aria-label="Filtros activos y rango de precio"
      className="flex flex-wrap items-center justify-between gap-2.5 py-2.5 border-y border-[#E6E6E2]"
    >
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        {chips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={chip.onRemove}
            aria-label={`Quitar filtro ${chip.label}`}
            className="min-h-[32px] pl-3 pr-2 rounded-full bg-[#FFFFFF] border border-[#E6E6E2] hover:border-[#C84B28] text-xs font-medium text-[#1A1816] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span className="truncate max-w-[210px]">{chip.label}</span>
            <span
              aria-hidden="true"
              className="w-4 h-4 rounded-full bg-[#F8F9FA] text-[#57534E] hover:bg-[#C84B28] hover:text-white inline-flex items-center justify-center shrink-0 transition-colors"
            >
              <X className="w-3 h-3" />
            </span>
          </button>
        ))}

        {chips.length >= 2 && (
          <button
            type="button"
            onClick={onClearAll}
            className="min-h-[32px] px-2.5 rounded-full text-xs font-semibold text-[#C84B28] hover:bg-[#FDECE8] inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Limpiar todo</span>
          </button>
        )}
      </div>

      {onChangePriceRange && (
        <label className="inline-flex items-center gap-2 text-[11px] font-mono text-[#57534E] shrink-0">
          <span>Rango rápido:</span>
          <select
            aria-label="Filtrar por rango de precio"
            value={priceRange}
            onChange={(e) =>
              onChangePriceRange(e.target.value as PriceRangeFilterId)
            }
            className="min-h-[34px] px-2.5 rounded-lg bg-[#FFFFFF] border border-[#E6E6E2] text-xs font-sans font-medium text-[#1A1816] focus:outline-none focus:border-[#C84B28] cursor-pointer"
          >
            {PRICE_RANGE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

