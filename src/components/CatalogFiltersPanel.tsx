import {
  Award,
  Check,
  MapPin,
  Package,
  RotateCcw,
  ShieldCheck,
  Star,
  Tag,
  Truck,
  X,
} from 'lucide-react';
import { DELIVERY_LOCATIONS, formatCOP } from '../data/catalog';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { MarketplaceFilterState, Product } from '../types/store';
import {
  extractAvailableBrands,
  extractDynamicAttributeFacets,
} from '../utils/catalogFiltering';

interface WholesalePricingToggleProps {
  pricingMode: 'detal' | 'mayorista';
  onChangeMode: (mode: 'detal' | 'mayorista') => void;
  compact?: boolean;
}

export function WholesalePricingToggle({
  pricingMode,
  onChangeMode,
  compact = false,
}: WholesalePricingToggleProps) {
  return (
    <div
      data-testid="wholesale-pricing-toggle"
      className={`rounded-xl bg-[#F8F9FA] border border-[#E6E6E2] max-w-full ${
        compact ? 'p-1.5 flex sm:inline-flex items-center w-full sm:w-auto' : 'p-2.5 space-y-2'
      }`}
    >
      <div
        role="group"
        aria-label="Modo de precios: al detal o al por mayor"
        className="grid grid-cols-2 rounded-lg bg-[#FFFFFF] border border-[#E6E6E2] p-0.5 gap-1 w-full"
      >
        <button
          type="button"
          aria-pressed={pricingMode === 'detal'}
          onClick={() => onChangeMode('detal')}
          className={`min-h-[36px] px-2 sm:px-3 rounded-md text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center whitespace-nowrap ${
            pricingMode === 'detal'
              ? 'bg-[#1A1816] text-white'
              : 'text-[#57534E] hover:text-[#1A1816]'
          }`}
        >
          Precio al detal
        </button>
        <button
          type="button"
          aria-pressed={pricingMode === 'mayorista'}
          onClick={() => onChangeMode('mayorista')}
          className={`min-h-[36px] px-2 sm:px-3 rounded-md text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1 ${
            pricingMode === 'mayorista'
              ? 'bg-[#045743] text-white'
              : 'text-[#57534E] hover:text-[#045743]'
          }`}
        >
          <Package className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Precio al por mayor</span>
        </button>
      </div>

      {!compact && (
        <p className="text-[11px] leading-snug text-[#57534E]">
          {pricingMode === 'mayorista' ? (
            <span className="text-[#045743] font-medium">
              Precios recalculados: desde media docena (6+), docena (12+) o paca (24+).
            </span>
          ) : (
            <span>
              Escala mayorista disponible desde media docena (6+), docena (12+) o paca (24+).
            </span>
          )}
        </p>
      )}
    </div>
  );
}

interface CatalogFiltersPanelProps {
  filters: MarketplaceFilterState;
  catalogProducts: Product[];
  filteredProducts: Product[];
  onChangeFilters: (
    updater: (prev: MarketplaceFilterState) => MarketplaceFilterState
  ) => void;
  onResetFilters: () => void;
}

export function CatalogFiltersPanel({
  filters,
  catalogProducts,
  filteredProducts,
  onChangeFilters,
  onResetFilters,
}: CatalogFiltersPanelProps) {
  const brands = extractAvailableBrands(catalogProducts);
  const dynamicGroups = extractDynamicAttributeFacets(
    catalogProducts,
    filters.department
  );
  const fourPlusCount = catalogProducts.filter(
    (p) => !p.paused && p.rating >= 4
  ).length;

  const toggleDynamicAttr = (groupKey: string, value: string) => {
    onChangeFilters((prev) => {
      const current = prev.dynamicAttrs[groupKey] ?? [];
      const exists = current.includes(value);
      const nextValues = exists
        ? current.filter((item) => item !== value)
        : [...current, value];
      const nextAttrs = { ...prev.dynamicAttrs };
      if (nextValues.length === 0) {
        delete nextAttrs[groupKey];
      } else {
        nextAttrs[groupKey] = nextValues;
      }
      return { ...prev, dynamicAttrs: nextAttrs };
    });
  };

  return (
    <aside
      aria-label="Panel de filtros de catálogo"
      data-testid="catalog-filters-panel"
      className="bg-[#FFFFFF] border border-[#E6E6E2] rounded-2xl p-4 space-y-5"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E6E6E2]">
        <div>
          <h2 className="text-sm font-bold text-[#1A1816]">Filtros</h2>
          <p className="text-[11px] text-[#57534E] tabular-nums">
            {filteredProducts.length} productos disponibles
          </p>
        </div>
        <button
          type="button"
          onClick={onResetFilters}
          className="text-xs font-semibold text-[#C84B28] hover:underline inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>Limpiar</span>
        </button>
      </div>

      {/* Diferenciador clave: Toggle Detal / Mayorista */}
      <WholesalePricingToggle
        pricingMode={filters.pricingMode}
        onChangeMode={(mode) =>
          onChangeFilters((prev) => ({ ...prev, pricingMode: mode }))
        }
      />

      {/* BLOQUE A: FILTROS UNIVERSALES */}
      <div className="space-y-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
          Filtros Universales
        </p>

        {/* A1. Cuándo y cómo lo recibo */}
        <div className="space-y-2 pb-3.5 border-b border-[#E6E6E2]">
          <p className="text-xs font-semibold text-[#1A1816] inline-flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
            <span>Cuándo y cómo lo recibo</span>
          </p>

          <label className="block space-y-1">
            <span className="sr-only">Ubicación de entrega</span>
            <div className="flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-[#F8F9FA] border border-[#E6E6E2]">
              <MapPin className="w-3.5 h-3.5 text-[#045743] shrink-0" aria-hidden="true" />
              <select
                aria-label="Ubicación de entrega"
                value={filters.deliveryLocation}
                onChange={(e) =>
                  onChangeFilters((prev) => ({
                    ...prev,
                    deliveryLocation: e.target.value,
                  }))
                }
                className="w-full bg-transparent text-xs font-medium text-[#1A1816] focus:outline-none cursor-pointer"
              >
                {DELIVERY_LOCATIONS.map((city) => (
                  <option key={city} value={city}>
                    Entrega en {city}
                  </option>
                ))}
              </select>
            </div>
          </label>

          <div className="space-y-1.5 pt-1">
            {(
              [
                { key: 'arrivesTomorrow', label: 'Llega mañana' },
                { key: 'pickupToday', label: 'Retira hoy' },
                { key: 'homeDelivery', label: 'Despacho a domicilio' },
                { key: 'inStoreStock', label: 'Stock en tienda' },
              ] as const
            ).map((opt) => {
              const checked = filters[opt.key];
              return (
                <label
                  key={opt.key}
                  className="flex items-center gap-2.5 min-h-[30px] text-xs text-[#1A1816] cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      onChangeFilters((prev) => ({
                        ...prev,
                        [opt.key]: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 rounded border-[#E6E6E2] accent-[#045743] cursor-pointer"
                  />
                  <span className={checked ? 'font-semibold text-[#045743]' : ''}>
                    {opt.label}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* A2. Precio y Beneficios */}
        <div className="space-y-2.5 pb-3.5 border-b border-[#E6E6E2]">
          <p className="text-xs font-semibold text-[#1A1816] inline-flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-[#C84B28]" aria-hidden="true" />
            <span>Precio y Beneficios (COP)</span>
          </p>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="block text-[10px] font-medium text-[#57534E]">
                Mínimo
              </span>
              <input
                type="number"
                min={0}
                step={5000}
                placeholder="$ 0"
                aria-label="Precio mínimo COP"
                value={filters.minPriceCop ?? ''}
                onChange={(e) => {
                  const raw = e.target.value;
                  onChangeFilters((prev) => ({
                    ...prev,
                    minPriceCop: raw ? Math.max(0, Number(raw)) : null,
                  }));
                }}
                className="w-full h-9 px-2.5 rounded-lg bg-[#F8F9FA] border border-[#E6E6E2] text-xs text-[#1A1816] tabular-nums focus:bg-white focus:border-[#1A1816] focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] font-medium text-[#57534E]">
                Máximo
              </span>
              <input
                type="number"
                min={0}
                step={5000}
                placeholder={formatCOP(2500000)}
                aria-label="Precio máximo COP"
                value={filters.maxPriceCop ?? ''}
                onChange={(e) => {
                  const raw = e.target.value;
                  onChangeFilters((prev) => ({
                    ...prev,
                    maxPriceCop: raw ? Math.max(0, Number(raw)) : null,
                  }));
                }}
                className="w-full h-9 px-2.5 rounded-lg bg-[#F8F9FA] border border-[#E6E6E2] text-xs text-[#1A1816] tabular-nums focus:bg-white focus:border-[#1A1816] focus:outline-none"
              />
            </label>
          </div>

          <label className="flex items-center gap-2.5 min-h-[30px] text-xs text-[#1A1816] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={filters.activeCouponsOnly}
              onChange={(e) =>
                onChangeFilters((prev) => ({
                  ...prev,
                  activeCouponsOnly: e.target.checked,
                }))
              }
              className="w-4 h-4 rounded border-[#E6E6E2] accent-[#C84B28] cursor-pointer"
            />
            <span>Cupones / Descuentos activos</span>
          </label>
        </div>

        {/* A3. Confianza, Vendedor y Marca */}
        <div className="space-y-2.5 pb-3.5 border-b border-[#E6E6E2]">
          <p className="text-xs font-semibold text-[#1A1816] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#045743]" aria-hidden="true" />
            <span>Confianza y Marca</span>
          </p>

          <label className="flex items-center gap-2.5 min-h-[30px] text-xs text-[#1A1816] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={filters.officialStoresOnly}
              onChange={(e) =>
                onChangeFilters((prev) => ({
                  ...prev,
                  officialStoresOnly: e.target.checked,
                }))
              }
              className="w-4 h-4 rounded border-[#E6E6E2] accent-[#045743] cursor-pointer"
            />
            <span>Tiendas Oficiales / Vendedor verificado</span>
          </label>

          <label className="flex items-center gap-2.5 min-h-[30px] text-xs text-[#1A1816] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={filters.bestBrandsOnly}
              onChange={(e) =>
                onChangeFilters((prev) => ({
                  ...prev,
                  bestBrandsOnly: e.target.checked,
                }))
              }
              className="w-4 h-4 rounded border-[#E6E6E2] accent-[#C49A45] cursor-pointer"
            />
            <span className="inline-flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-[#C49A45]" aria-hidden="true" />
              Mejores Marcas
            </span>
          </label>

          {brands.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] font-medium text-[#57534E]">Marca</p>
              <div className="flex flex-wrap gap-1.5">
                {brands.slice(0, 10).map((item) => {
                  const selected = filters.selectedBrand === item.brand;
                  return (
                    <button
                      key={item.brand}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        onChangeFilters((prev) => ({
                          ...prev,
                          selectedBrand: selected ? null : item.brand,
                        }))
                      }
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer inline-flex items-center gap-1 ${
                        selected
                          ? 'bg-[#1A1816] text-white border-[#1A1816]'
                          : 'bg-[#F8F9FA] text-[#1A1816] border-[#E6E6E2] hover:border-[#1A1816]/40'
                      }`}
                    >
                      <span>{item.brand}</span>
                      <span className="font-mono text-[10px] opacity-65 tabular-nums">
                        ({item.count})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* A4. Calificación de clientes */}
        <div className="space-y-2 pb-3.5 border-b border-[#E6E6E2]">
          <p className="text-xs font-semibold text-[#1A1816] inline-flex items-center gap-1.5">
            <Star className="w-3.5 h-3.5 fill-[#C49A45] text-[#C49A45]" aria-hidden="true" />
            <span>Calificación de clientes</span>
          </p>
          <button
            type="button"
            aria-pressed={filters.minRating === 4}
            onClick={() =>
              onChangeFilters((prev) => ({
                ...prev,
                minRating: prev.minRating === 4 ? 0 : 4,
              }))
            }
            className={`w-full min-h-[36px] px-3 rounded-lg border text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
              filters.minRating === 4
                ? 'bg-[#1A1816] text-white border-[#1A1816]'
                : 'bg-[#F8F9FA] text-[#1A1816] border-[#E6E6E2] hover:border-[#C49A45]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Star
                className={`w-3.5 h-3.5 ${
                  filters.minRating === 4
                    ? 'fill-[#C49A45] text-[#C49A45]'
                    : 'fill-[#C49A45] text-[#C49A45]'
                }`}
                aria-hidden="true"
              />
              <span>4 ★ o más</span>
            </span>
            <span className="font-mono text-[11px] opacity-75 tabular-nums">
              ({fourPlusCount})
            </span>
          </button>
        </div>
      </div>

      {/* BLOQUE B: FILTROS DINÁMICOS POR CATEGORÍA (Chips cortos) */}
      {dynamicGroups.length > 0 && (
        <div className="space-y-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
            Atributos de Categoría
          </p>
          {dynamicGroups.map((group) => {
            const activeVals = filters.dynamicAttrs[group.key] ?? [];
            return (
              <div key={group.key} className="space-y-1.5">
                <p className="text-xs font-semibold text-[#1A1816]">
                  {group.label}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {group.options.map((opt) => {
                    const selected = activeVals.includes(opt.value);
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleDynamicAttr(group.key, opt.value)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer inline-flex items-center gap-1 ${
                          selected
                            ? 'bg-[#1A1816] text-white border-[#1A1816]'
                            : 'bg-[#F8F9FA] text-[#1A1816] border-[#E6E6E2] hover:border-[#1A1816]/45'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                        <span>{opt.value}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}

interface CatalogFiltersDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  filters: MarketplaceFilterState;
  catalogProducts: Product[];
  filteredProducts: Product[];
  onChangeFilters: (
    updater: (prev: MarketplaceFilterState) => MarketplaceFilterState
  ) => void;
  onResetFilters: () => void;
}

export function CatalogFiltersDrawer({
  isOpen,
  onClose,
  filters,
  catalogProducts,
  filteredProducts,
  onChangeFilters,
  onResetFilters,
}: CatalogFiltersDrawerProps) {
  useDialogA11y(isOpen, onClose);
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Filtros de productos"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-sm max-h-[90dvh] sm:max-h-none sm:h-[100dvh] bg-[#FFFFFF] border-t sm:border-l border-[#E6E6E2] rounded-t-3xl sm:rounded-none flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="px-4 py-3.5 border-b border-[#E6E6E2] flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#1A1816]">
            Filtrar catálogo ({filteredProducts.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar filtros"
            className="w-9 h-9 rounded-full hover:bg-[#F8F9FA] text-[#1A1816] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1">
          <CatalogFiltersPanel
            filters={filters}
            catalogProducts={catalogProducts}
            filteredProducts={filteredProducts}
            onChangeFilters={onChangeFilters}
            onResetFilters={onResetFilters}
          />
        </div>

        <div className="p-4 border-t border-[#E6E6E2] bg-[#F8F9FA] flex items-center gap-2">
          <button
            type="button"
            onClick={onResetFilters}
            className="min-h-[44px] px-4 rounded-xl border border-[#E6E6E2] bg-[#FFFFFF] text-xs font-semibold text-[#1A1816] cursor-pointer"
          >
            Limpiar
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#1A1816] hover:bg-[#C84B28] text-xs font-semibold text-white cursor-pointer transition-colors"
          >
            Ver {filteredProducts.length} resultados
          </button>
        </div>
      </div>
    </div>
  );
}
