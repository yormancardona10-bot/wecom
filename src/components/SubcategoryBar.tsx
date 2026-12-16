import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { m } from 'motion/react';
import { haptics } from '../utils/haptics';
import {
  SORT_OPTIONS,
  type SortOptionId,
  type SubfilterFacet,
  type SubfilterId,
} from '../utils/subcategoryFilters';

interface SubcategoryBarProps {
  facets: SubfilterFacet[];
  activeSubfilter: SubfilterId;
  sortBy: SortOptionId;
  onSelectSubfilter: (id: SubfilterId) => void;
  onChangeSort: (sort: SortOptionId) => void;
  collections?: Array<{ id: string; label: string }>;
  selectedCollectionId?: string;
  onSelectCollection?: (id: string) => void;
  onOpenFilters?: () => void;
  activeFiltersCount?: number;
}

const CONTROL_SELECT_CLASS =
  'h-9 pl-3.5 pr-8 rounded-full border border-[#1C1917]/15 bg-[#FFFFFF] text-[#1A1816] text-xs font-medium hover:border-[#1A1816] appearance-none cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]';

export function SubcategoryBar({
  facets,
  activeSubfilter,
  sortBy,
  onSelectSubfilter,
  onChangeSort,
  collections,
  selectedCollectionId = 'all',
  onSelectCollection,
  onOpenFilters,
  activeFiltersCount = 0,
}: SubcategoryBarProps) {
  return (
    <nav
      aria-label="Sub-filtros y ordenamiento contextual"
      className="w-full border-b border-[#1C1917]/12"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 py-1.5 min-w-0">
        {/* Franja editorial de pestañas planas */}
        <div
          role="tablist"
          aria-label="Filtrar resultados de la colección"
          className="flex flex-nowrap items-center gap-5 overflow-x-auto overscroll-x-contain no-scrollbar flex-1 min-w-0 py-0.5"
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
                className={`relative min-h-[44px] sm:min-h-[36px] py-1.5 text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                  isActive
                    ? 'text-[#1A1816] font-semibold'
                    : 'text-[#57534E] font-medium hover:text-[#1A1816]'
                }`}
              >
                <span>{facet.label}</span>
                <span className="font-mono text-[11px] tabular-nums opacity-65">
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

        {/* Controles unificados de 36px: Colección (opcional) + Ordenar + Filtros (opcional) */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 min-w-fit pb-1 sm:pb-0 sm:pl-4 sm:border-l sm:border-[#1C1917]/12">
          {collections && collections.length > 0 && onSelectCollection && (
            <div className="relative inline-flex items-center">
              <label htmlFor="subcategory-collection-select" className="sr-only">
                Colección
              </label>
              <select
                id="subcategory-collection-select"
                value={selectedCollectionId}
                onChange={(e) => {
                  haptics.tick();
                  onSelectCollection(e.target.value);
                }}
                className={CONTROL_SELECT_CLASS}
              >
                {collections.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-3.5 h-3.5 text-[#1A1816]/65 pointer-events-none absolute right-3"
                aria-hidden="true"
              />
            </div>
          )}

          <div className="relative inline-flex items-center">
            <label htmlFor="subcategory-sort-select" className="sr-only">
              Ordenar por
            </label>
            <select
              id="subcategory-sort-select"
              value={sortBy}
              onChange={(e) => {
                haptics.tick();
                onChangeSort(e.target.value as SortOptionId);
              }}
              className={CONTROL_SELECT_CLASS}
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  Ordenar: {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-3.5 h-3.5 text-[#1A1816]/65 pointer-events-none absolute right-3"
              aria-hidden="true"
            />
          </div>

          {onOpenFilters && (
            <button
              type="button"
              onClick={() => {
                haptics.tick();
                onOpenFilters();
              }}
              className="h-9 px-3.5 rounded-full border border-[#1C1917]/15 bg-[#FFFFFF] text-[#1A1816] text-xs font-medium hover:border-[#1A1816] inline-flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Filtros</span>
              {activeFiltersCount > 0 && (
                <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#1A1816] text-[#F5F1E8] tabular-nums leading-none">
                  {activeFiltersCount}
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}
