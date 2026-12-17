import { useCallback, useMemo, useRef, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { CATEGORIES } from '../data/catalog';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { useScrollDirection } from '../hooks/useScrollDirection';
import { haptics } from '../utils/haptics';
import {
  PRICE_RANGE_OPTIONS,
  SORT_OPTIONS,
  type PriceRangeId,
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
  priceRange?: PriceRangeId;
  onChangePriceRange?: (range: PriceRangeId) => void;
  onResetAllFilters?: () => void;
  onOpenFilters?: () => void;
  activeFiltersCount?: number;
}

const DEFAULT_COLLECTIONS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'Todas las colecciones' },
  ...CATEGORIES.map((c) => ({ id: c.id, label: c.name })),
];

const QUICK_PRIORITY_IDS: SubfilterId[] = [
  'all',
  'flash',
  'fast24h',
  'under50k',
  'audio',
  'fashion',
  'barista',
  'wearables',
  'optics',
  'living',
];

export function SubcategoryBar({
  facets,
  activeSubfilter,
  sortBy,
  onSelectSubfilter,
  onChangeSort,
  collections,
  selectedCollectionId = 'all',
  onSelectCollection,
  priceRange: controlledPriceRange,
  onChangePriceRange,
  onResetAllFilters,
  onOpenFilters,
  activeFiltersCount,
}: SubcategoryBarProps) {
  const prefersReduced = useReducedMotion();
  const { isHidden } = useScrollDirection(8);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [internalPriceRange, setInternalPriceRange] = useState<PriceRangeId>('all');
  const [internalCollectionId, setInternalCollectionId] = useState<string>('all');
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const effectivePriceRange = controlledPriceRange ?? internalPriceRange;
  const effectiveCollectionId = onSelectCollection
    ? selectedCollectionId
    : internalCollectionId;
  const collectionOptions = useMemo(() => {
    if (collections && collections.length > 0) {
      return collections.some((c) => c.id === 'all')
        ? collections
        : [{ id: 'all', label: 'Todas las colecciones' }, ...collections];
    }
    return DEFAULT_COLLECTIONS;
  }, [collections]);

  const closePanel = useCallback(() => {
    setIsPanelOpen(false);
  }, []);

  useDialogA11y(isPanelOpen, closePanel, closeBtnRef);

  const handleSelectPriceRange = (next: PriceRangeId) => {
    haptics.tick();
    setInternalPriceRange(next);
    onChangePriceRange?.(next);
  };

  const handleSelectCollection = (next: string) => {
    haptics.tick();
    setInternalCollectionId(next);
    onSelectCollection?.(next);
  };

  const handleClearAll = () => {
    haptics.tick();
    onSelectSubfilter('all');
    onChangeSort('curated');
    setInternalPriceRange('all');
    onChangePriceRange?.('all');
    setInternalCollectionId('all');
    onSelectCollection?.('all');
    onResetAllFilters?.();
  };

  // Máximo 5 accesos rápidos esenciales en la barra respirable
  const quickFacets = useMemo(() => {
    const ordered: SubfilterFacet[] = [];
    for (const id of QUICK_PRIORITY_IDS) {
      const found = facets.find((f) => f.id === id);
      if (found && ordered.length < 5) ordered.push(found);
    }
    for (const facet of facets) {
      if (ordered.length >= 5) break;
      if (!ordered.some((o) => o.id === facet.id)) {
        ordered.push(facet);
      }
    }
    if (
      activeSubfilter !== 'all' &&
      !ordered.some((o) => o.id === activeSubfilter)
    ) {
      const activeFacet = facets.find((f) => f.id === activeSubfilter);
      if (activeFacet && ordered.length > 0) {
        ordered[ordered.length - 1] = activeFacet;
      }
    }
    return ordered;
  }, [facets, activeSubfilter]);

  const computedSecondaryCount =
    (effectiveCollectionId !== 'all' ? 1 : 0) +
    (sortBy !== 'curated' ? 1 : 0) +
    (effectivePriceRange !== 'all' ? 1 : 0);

  const badgeCount =
    activeFiltersCount !== undefined ? activeFiltersCount : computedSecondaryCount;

  const activeChips: Array<{
    key: string;
    label: string;
    onRemove: () => void;
  }> = [];

  if (effectiveCollectionId !== 'all') {
    const colLabel =
      collectionOptions.find((c) => c.id === effectiveCollectionId)?.label ??
      effectiveCollectionId;
    activeChips.push({
      key: `col-${effectiveCollectionId}`,
      label: colLabel,
      onRemove: () => handleSelectCollection('all'),
    });
  }

  if (activeSubfilter !== 'all') {
    const subLabel =
      facets.find((f) => f.id === activeSubfilter)?.label ?? activeSubfilter;
    activeChips.push({
      key: `sub-${activeSubfilter}`,
      label: subLabel,
      onRemove: () => {
        haptics.tick();
        onSelectSubfilter('all');
      },
    });
  }

  if (sortBy !== 'curated') {
    const sortLabel =
      SORT_OPTIONS.find((s) => s.id === sortBy)?.label ?? sortBy;
    activeChips.push({
      key: `sort-${sortBy}`,
      label: sortLabel,
      onRemove: () => {
        haptics.tick();
        onChangeSort('curated');
      },
    });
  }

  if (effectivePriceRange !== 'all') {
    const priceLabel =
      PRICE_RANGE_OPTIONS.find((p) => p.id === effectivePriceRange)?.label ??
      effectivePriceRange;
    activeChips.push({
      key: `price-${effectivePriceRange}`,
      label: priceLabel,
      onRemove: () => handleSelectPriceRange('all'),
    });
  }

  const shouldCollapse = isHidden && !isPanelOpen && !prefersReduced;

  return (
    <nav
      aria-label="Sub-filtros y ordenamiento contextual"
      className={`relative w-full transition-all duration-150 ${
        shouldCollapse
          ? '-translate-y-2 opacity-0 pointer-events-none'
          : 'translate-y-0 opacity-100'
      }`}
    >
      {/* Fila única respirable (44px) */}
      <div className="min-h-[44px] bg-[#FFFFFF]/96 backdrop-blur-md border-b border-[#1C1917]/10 flex items-center justify-between gap-3 py-1 min-w-0">
        <div
          role="tablist"
          aria-label="Accesos rápidos de colección"
          className="flex items-center gap-1.5 overflow-x-auto overscroll-x-contain no-scrollbar flex-1 min-w-0 py-0.5"
        >
          {quickFacets.map((facet) => {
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
                className={`h-8 px-3 rounded-full text-xs whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
                  isActive
                    ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816] font-semibold'
                    : 'bg-transparent text-[#57534E] border-transparent font-medium hover:bg-[#F7F7F7] hover:text-[#1A1816]'
                }`}
              >
                <span>{facet.label}</span>
                {facet.id === 'all' && (
                  <span className="font-mono text-[11px] tabular-nums opacity-65">
                    ({facet.count})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Botón único protagonista: Filtros */}
        <div className="shrink-0 flex items-center pl-3 border-l border-[#1C1917]/12">
          <button
            type="button"
            aria-expanded={isPanelOpen}
            aria-controls="wecom-filters-panel"
            onClick={() => {
              haptics.tick();
              setIsPanelOpen((prev) => !prev);
              onOpenFilters?.();
            }}
            className={`inline-flex items-center gap-2 h-9 px-3.5 rounded-full border bg-[#FFFFFF] text-[#1A1816] text-xs font-medium hover:border-[#1A1816] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816] ${
              badgeCount > 0 || isPanelOpen
                ? 'border-[#1A1816]'
                : 'border-[#1C1917]/18'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Filtros</span>
            {badgeCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#C84B28] text-[#FFFFFF] font-mono text-[10px] font-bold tabular-nums leading-none">
                {badgeCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Riel ultrafino de chips activos (solo visible cuando hay filtros aplicados) */}
      {activeChips.length > 0 && (
        <div className="py-1.5 flex flex-wrap items-center gap-1.5 border-b border-[#1C1917]/10">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              aria-label={`Quitar filtro ${chip.label}`}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full border border-[#1C1917]/14 bg-[#FFFFFF] text-[#1A1816] text-[11px] font-medium hover:border-[#C84B28] hover:text-[#C84B28] transition-colors cursor-pointer"
            >
              <span>{chip.label}</span>
              <X className="w-3 h-3 opacity-70" aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            onClick={handleClearAll}
            className="text-[11px] font-medium text-[#57534E] hover:text-[#C84B28] underline underline-offset-2 px-1.5 py-1 cursor-pointer"
          >
            Limpiar todo
          </button>
        </div>
      )}

      {/* Panel desplegable de Filtros: Popover editorial (md+) / Bottom-sheet táctil (< md) */}
      {isPanelOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={closePanel}
            className="fixed inset-0 z-40 bg-[#1A1816]/25 md:bg-transparent"
          />
          <section
            id="wecom-filters-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Panel de filtros editoriales"
            data-lenis-prevent
            className="fixed inset-x-0 bottom-0 z-50 md:absolute md:inset-x-auto md:bottom-auto md:right-0 md:top-full md:mt-2 w-full md:w-[440px] max-h-[82vh] md:max-h-[75vh] bg-[#FFFFFF] border border-[#1C1917]/14 rounded-t-2xl md:rounded-2xl shadow-xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#1C1917]/10">
              <div>
                <h2 className="text-sm font-semibold text-[#1A1816]">
                  Filtros del catálogo
                </h2>
                <p className="text-[11px] text-[#57534E]">
                  Refina por colección, orden y rango en COP
                </p>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={closePanel}
                aria-label="Cerrar panel de filtros"
                className="w-8 h-8 rounded-full border border-[#1C1917]/12 bg-[#F7F7F7] text-[#1A1816] hover:border-[#1A1816] flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1816]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto flex-1">
              {/* 1. Colecciones */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#1A1816]">Colecciones</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {collectionOptions.map((col) => {
                    const active = effectiveCollectionId === col.id;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectCollection(col.id)}
                        className={`h-8 px-3 rounded-lg border text-xs text-left truncate transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816] font-semibold'
                            : 'bg-[#F7F7F7] text-[#1A1816] border-[#1C1917]/12 hover:bg-[#EFEFEF]'
                        }`}
                      >
                        {col.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Subcategorías */}
              {facets.length > 1 && (
                <div className="space-y-2 pt-3 border-t border-[#1C1917]/10">
                  <p className="text-xs font-semibold text-[#1A1816]">
                    Subcategorías
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {facets.map((facet) => {
                      const active = activeSubfilter === facet.id;
                      return (
                        <button
                          key={facet.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            haptics.tick();
                            onSelectSubfilter(facet.id);
                          }}
                          className={`h-8 px-3 rounded-full border text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816] font-semibold'
                              : 'bg-[#FFFFFF] text-[#57534E] border-[#1C1917]/14 hover:border-[#1A1816] hover:text-[#1A1816]'
                          }`}
                        >
                          <span>{facet.label}</span>
                          <span className="font-mono text-[10px] tabular-nums opacity-70">
                            {facet.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. Ordenar por */}
              <div className="space-y-2 pt-3 border-t border-[#1C1917]/10">
                <p className="text-xs font-semibold text-[#1A1816]">Ordenar por</p>
                <div className="flex flex-wrap gap-1.5">
                  {SORT_OPTIONS.map((opt) => {
                    const active = sortBy === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          haptics.tick();
                          onChangeSort(opt.id);
                        }}
                        className={`h-8 px-3 rounded-full border text-xs transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816] font-semibold'
                            : 'bg-[#FFFFFF] text-[#57534E] border-[#1C1917]/14 hover:border-[#1A1816] hover:text-[#1A1816]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Rango de precio COP */}
              <div className="space-y-2 pt-3 border-t border-[#1C1917]/10">
                <p className="text-xs font-semibold text-[#1A1816]">
                  Rango de precio COP
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {PRICE_RANGE_OPTIONS.map((opt) => {
                    const active = effectivePriceRange === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectPriceRange(opt.id)}
                        className={`h-8 px-3 rounded-lg border text-xs tabular-nums transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1A1816] text-[#FFFFFF] border-[#1A1816] font-semibold'
                            : 'bg-[#F7F7F7] text-[#1A1816] border-[#1C1917]/12 hover:bg-[#EFEFEF]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Pie fijo del panel */}
            <div className="px-4 py-3 border-t border-[#1C1917]/10 bg-[#F7F7F7] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleClearAll}
                className="text-xs font-medium text-[#57534E] hover:text-[#1A1816] underline underline-offset-2 px-1 py-1.5 cursor-pointer"
              >
                Limpiar filtros
              </button>
              <button
                type="button"
                onClick={closePanel}
                className="h-9 px-4 rounded-full bg-[#1A1816] text-[#FFFFFF] text-xs font-semibold hover:bg-[#C84B28] transition-colors cursor-pointer"
              >
                Ver resultados
              </button>
            </div>
          </section>
        </>
      )}
    </nav>
  );
}
