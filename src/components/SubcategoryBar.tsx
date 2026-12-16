import { ArrowUpDown, ShieldCheck } from 'lucide-react';
import { m } from 'motion/react';
import { CATEGORIES } from '../data/catalog';
import type { CategoryId, OfficialStoreId, QuickFilterType } from '../types/store';
import {
  SORT_OPTIONS,
  type SortOptionId,
  type SubfilterFacet,
  type SubfilterId,
} from '../utils/subcategoryFilters';
import { haptics } from '../utils/haptics';

const QUICK_FILTER_OPTIONS: Array<{
  id: QuickFilterType;
  label: string;
  hideInCategoryContext?: boolean;
}> = [
  { id: 'all', label: 'Todo WECOM' },
  { id: 'tech', label: 'Tech & Electro' },
  { id: 'living', label: 'Hogar & Botánica' },
  { id: 'top', label: 'Top Ventas' },
  { id: 'under49', label: '< $50.000', hideInCategoryContext: true },
  { id: 'flash', label: 'Relámpago', hideInCategoryContext: true },
];

interface SubcategoryBarProps {
  facets: SubfilterFacet[];
  activeSubfilter: SubfilterId;
  sortBy: SortOptionId;
  onSelectSubfilter: (id: SubfilterId) => void;
  onChangeSort: (sort: SortOptionId) => void;
  compactSticky?: boolean;
  quickFilter?: QuickFilterType;
  query?: string;
  selectedStoreId?: OfficialStoreId | null;
  isCategoryContext?: boolean;
  onFilterChange?: (f: QuickFilterType) => void;
  selectedCollectionId?: CategoryId | 'all';
  onSelectCollection?: (catId: CategoryId | 'all') => void;
  onOpenOfficialStores?: () => void;
  activeStoreName?: string | null;
}

export function SubcategoryBar({
  facets,
  activeSubfilter,
  sortBy,
  onSelectSubfilter,
  onChangeSort,
  compactSticky = false,
  quickFilter = 'all',
  query = '',
  selectedStoreId = null,
  isCategoryContext = false,
  onFilterChange,
  selectedCollectionId = 'all',
  onSelectCollection,
  onOpenOfficialStores,
  activeStoreName = null,
}: SubcategoryBarProps) {
  if (compactSticky) {
    const visibleQuickFilters = isCategoryContext
      ? QUICK_FILTER_OPTIONS.filter((opt) => !opt.hideInCategoryContext)
      : QUICK_FILTER_OPTIONS;
    const dynamicSubfacets = facets.filter((f) => f.id !== 'all');

    return (
      <nav
        aria-label="Filtros rápidos de catálogo"
        className="w-full h-12 flex items-center gap-2 overflow-x-auto overscroll-x-contain no-scrollbar min-w-0"
      >
        {/* Píldoras de filtro rápido */}
        {onFilterChange && (
          <div className="flex flex-nowrap items-center gap-1.5 shrink-0">
            {visibleQuickFilters.map((opt) => {
              const active =
                quickFilter === opt.id &&
                !query.trim() &&
                !selectedStoreId &&
                selectedCollectionId === 'all';
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    haptics.tick();
                    onFilterChange(opt.id);
                  }}
                  className={`h-8 px-3 rounded-lg text-xs whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer inline-flex items-center border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                    active
                      ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816] font-semibold'
                      : 'bg-transparent text-[#57534E] border-transparent font-medium hover:text-[#1A1816] hover:bg-[#EFE9DC]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Sub-facetas dinámicas válidas cuando hay catálogo filtrado */}
        {dynamicSubfacets.length > 0 && (
          <div
            role="tablist"
            aria-label="Filtrar resultados de la colección"
            className="flex flex-nowrap items-center gap-1.5 pl-2 border-l border-[#1C1917]/12 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSubfilter === 'all'}
              onClick={() => {
                haptics.tick();
                onSelectSubfilter('all');
              }}
              className={`h-8 px-2.5 rounded-lg text-[11px] whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                activeSubfilter === 'all'
                  ? 'bg-[#EFE9DC] text-[#1A1816] border-[#1C1917]/20 font-semibold'
                  : 'bg-transparent text-[#57534E] border-transparent hover:text-[#1A1816]'
              }`}
            >
              Todos
            </button>
            {dynamicSubfacets.map((facet) => {
              const isActive = activeSubfilter === facet.id;
              return (
                <button
                  key={facet.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    haptics.tick();
                    onSelectSubfilter(facet.id);
                  }}
                  className={`h-8 px-2.5 rounded-lg text-[11px] whitespace-nowrap shrink-0 cursor-pointer border transition-colors inline-flex items-center gap-1 ${
                    isActive
                      ? 'bg-[#1A1816] text-[#F5F1E8] border-[#1A1816] font-semibold'
                      : 'bg-[#FFFFFF]/70 text-[#57534E] border-[#1C1917]/12 hover:text-[#1A1816] hover:bg-[#EFE9DC]'
                  }`}
                >
                  <span>{facet.label}</span>
                  <span className="font-mono text-[10px] tabular-nums opacity-70">
                    ({facet.count})
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Controles compactos a la derecha: Colecciones + Orden + Tiendas Oficiales */}
        <div className="ml-auto flex items-center gap-2 pl-2 border-l border-[#1C1917]/12 shrink-0">
          {onSelectCollection && (
            <select
              aria-label="Seleccionar colección"
              value={selectedCollectionId}
              onChange={(e) => {
                haptics.tick();
                onSelectCollection(e.target.value as CategoryId | 'all');
              }}
              className="h-8 px-2.5 rounded-lg bg-[#FFFFFF] border border-[#1C1917]/12 text-xs font-medium text-[#1A1816] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
            >
              <option value="all">Todas las colecciones ▾</option>
              {CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.number} · {cat.name}
                </option>
              ))}
            </select>
          )}

          <div className="inline-flex items-center gap-1 rounded-lg bg-[#FFFFFF] border border-[#1C1917]/12 px-2 h-8">
            <ArrowUpDown
              className="w-3 h-3 text-[#57534E] shrink-0"
              aria-hidden="true"
            />
            <select
              id="subcategory-sort-select"
              aria-label="Ordenar productos"
              value={sortBy}
              onChange={(e) => {
                haptics.tick();
                onChangeSort(e.target.value as SortOptionId);
              }}
              className="bg-transparent text-xs font-semibold text-[#1A1816] cursor-pointer focus-visible:outline-none"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {onOpenOfficialStores && (
            <button
              type="button"
              onClick={onOpenOfficialStores}
              className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                activeStoreName
                  ? 'bg-[#045743] text-[#F5F1E8] border-[#045743]'
                  : 'bg-[#FFFFFF] text-[#1A1816] border-[#1C1917]/12 hover:bg-[#EFE9DC] hover:border-[#045743]/35 hover:text-[#045743]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{activeStoreName ?? 'Tiendas Oficiales'}</span>
            </button>
          )}
        </div>
      </nav>
    );
  }

  return (
    <nav
      aria-label="Sub-filtros y ordenamiento contextual"
      className="w-full h-12 border-b border-[#1A1816]/12 flex items-center"
    >
      <div className="flex items-center justify-between gap-2 w-full min-w-0">
        {/* Franja editorial de una sola fila horizontal */}
        <div
          role="tablist"
          aria-label="Filtrar resultados de la colección"
          className="flex flex-nowrap items-center gap-4 overflow-x-auto overscroll-x-contain no-scrollbar flex-1 min-w-0 py-0.5"
        >
          {facets.map((facet) => {
            const isActive = activeSubfilter === facet.id;
            return (
              <button
                key={facet.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  haptics.tick();
                  onSelectSubfilter(facet.id);
                }}
                className={`relative h-10 py-1.5 text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                  isActive
                    ? 'text-[#1A1816] font-semibold'
                    : 'text-[#1A1816]/65 font-medium hover:text-[#1A1816]'
                }`}
              >
                <span>{facet.label}</span>
                <span className="font-mono text-[11px] tabular-nums opacity-60">
                  ({facet.count})
                </span>
                {isActive && (
                  <m.span
                    layoutId="active-filter-underline"
                    transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                    className="absolute bottom-0 inset-x-0 h-[2px] bg-[#1A1816]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Selector minimalista de ordenamiento a la derecha */}
        <div className="flex items-center gap-1.5 shrink-0 min-w-fit pl-3 border-l border-[#1A1816]/10">
          <ArrowUpDown
            className="w-3.5 h-3.5 text-[#1A1816]/60 shrink-0"
            aria-hidden="true"
          />
          <label
            htmlFor="subcategory-sort-select"
            className="hidden sm:inline text-[11px] font-medium text-[#1A1816]/65 whitespace-nowrap"
          >
            Ordenar:
          </label>
          <select
            id="subcategory-sort-select"
            value={sortBy}
            onChange={(e) => {
              haptics.tick();
              onChangeSort(e.target.value as SortOptionId);
            }}
            className="h-9 bg-transparent pr-2 py-1 text-xs font-semibold text-[#1A1816] cursor-pointer hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] rounded-md"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </nav>
  );
}
