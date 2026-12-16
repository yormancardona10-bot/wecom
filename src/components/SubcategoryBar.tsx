import { ArrowUpDown } from 'lucide-react';
import { m } from 'motion/react';
import {
  SORT_OPTIONS,
  type SortOptionId,
  type SubfilterFacet,
  type SubfilterId,
} from '../utils/subcategoryFilters';
import { haptics } from '../utils/haptics';

interface SubcategoryBarProps {
  facets: SubfilterFacet[];
  activeSubfilter: SubfilterId;
  sortBy: SortOptionId;
  onSelectSubfilter: (id: SubfilterId) => void;
  onChangeSort: (sort: SortOptionId) => void;
}

export function SubcategoryBar({
  facets,
  activeSubfilter,
  sortBy,
  onSelectSubfilter,
  onChangeSort,
}: SubcategoryBarProps) {
  return (
    <nav
      aria-label="Sub-filtros y ordenamiento contextual"
      className="w-full border-b border-[#1A1816]/12"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
        {/* Franja editorial de pestañas planas (sin cápsulas ni bordes repetidos) */}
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
                className={`relative min-h-[44px] sm:min-h-[38px] py-2 text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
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

        {/* Selector minimalista de ordenamiento estilo ghost a la derecha */}
        <div className="flex items-center gap-1.5 shrink-0 min-w-fit pb-1.5 sm:pb-0 sm:pl-4 sm:border-l sm:border-[#1A1816]/10">
          <ArrowUpDown
            className="w-3.5 h-3.5 text-[#1A1816]/60 shrink-0"
            aria-hidden="true"
          />
          <label
            htmlFor="subcategory-sort-select"
            className="text-[11px] font-medium text-[#1A1816]/65 whitespace-nowrap"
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
            className="min-h-[44px] sm:min-h-[34px] bg-transparent pr-2 py-1 text-xs font-semibold text-[#1A1816] cursor-pointer hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] rounded-md"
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
