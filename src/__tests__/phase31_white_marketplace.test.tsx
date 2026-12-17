import 'fake-indexeddb/auto';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CategoryImmersionView } from '../components/CategoryImmersionView';
import { CompactHeader } from '../components/CompactHeader';
import { CatalogFlashGrid } from '../components/CatalogFlashGrid';
import { DEPARTMENTS, formatCOP, PRODUCTS } from '../data/catalog';
import type { MarketplaceFilterState } from '../types/store';
import {
  buildMarketplaceBreadcrumbs,
  DEFAULT_MARKETPLACE_FILTERS,
  filterByMarketplaceState,
  getEffectiveProductPrice,
} from '../utils/catalogFiltering';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function wrapMotion(node: React.ReactNode) {
  return React.createElement(
    LazyMotion,
    { features: domAnimation },
    React.createElement(MotionConfig, { reducedMotion: 'user' }, node)
  );
}

describe('Fase 31: Arquitectura Blanca Luminosa, Buscador Instantáneo, 2 Bloques de Filtros, Mayorista y PDP 4 Zonas', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    if (host) {
      host.remove();
      host = null;
    }
    vi.restoreAllMocks();
  });

  it('Paso 1: CompactHeader muestra los 8 departamentos, Mejores Marcas, vista previa instantánea al escribir y estado vacío con Limpiar búsqueda', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const onQueryChange = vi.fn();
    const onSelectDepartment = vi.fn();
    const sauvage = PRODUCTS.find((p) => p.id === 'belleza-dior-sauvage') ?? PRODUCTS[0];

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(CompactHeader, {
            query: 'Sauvage',
            quickFilter: 'all',
            catalogProducts: PRODUCTS,
            recentlyViewedProducts: [PRODUCTS[0]],
            points: 200,
            favoritesCount: 1,
            cartCount: 0,
            subtotal: 0,
            onGoHome: vi.fn(),
            onQueryChange,
            onSelectDepartment,
            onToggleBestBrands: vi.fn(),
            onSelectBrand: vi.fn(),
            onSelectProduct: vi.fn(),
            onOpenToolsMenu: vi.fn(),
            onOpenOfficialStores: vi.fn(),
            onOpenSearchPalette: vi.fn(),
            onOpenRewardsHub: vi.fn(),
            onOpenProfile: vi.fn(),
            onOpenCart: vi.fn(),
            onFilterChange: vi.fn(),
          })
        )
      );
    });

    // 8 departamentos principales
    expect(DEPARTMENTS).toHaveLength(8);
    for (const dept of DEPARTMENTS) {
      expect(host.textContent).toContain(dept.label);
    }
    expect(host.textContent).toContain('Mejores Marcas');
    expect(host.textContent).toContain('Tiendas Oficiales');

    // Al enfocar el buscador con "Sauvage" aparece dropdown con foto, marca, estrellas y COP
    const searchInput = host.querySelector(
      'input[type="search"]'
    ) as HTMLInputElement | null;
    expect(searchInput).not.toBeNull();

    await act(async () => {
      searchInput?.focus();
    });

    const dropdown = host.querySelector('[data-testid="live-search-preview"]');
    expect(dropdown).not.toBeNull();
    expect(dropdown?.textContent).toContain('Dior');
    expect(dropdown?.textContent).toContain(formatCOP(sauvage.price));
    expect(dropdown?.textContent).toContain('4.6');

    // Estado vacío con "Vistos recientemente" y botón "Limpiar búsqueda"
    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(CompactHeader, {
            query: 'terminoinexistente999',
            quickFilter: 'all',
            catalogProducts: PRODUCTS,
            recentlyViewedProducts: [PRODUCTS[0]],
            points: 200,
            favoritesCount: 1,
            cartCount: 0,
            subtotal: 0,
            onGoHome: vi.fn(),
            onQueryChange,
            onSelectDepartment,
            onToggleBestBrands: vi.fn(),
            onSelectBrand: vi.fn(),
            onSelectProduct: vi.fn(),
            onOpenToolsMenu: vi.fn(),
            onOpenOfficialStores: vi.fn(),
            onOpenSearchPalette: vi.fn(),
            onOpenRewardsHub: vi.fn(),
            onOpenProfile: vi.fn(),
            onOpenCart: vi.fn(),
            onFilterChange: vi.fn(),
          })
        )
      );
    });

    const emptyDropdown = host.querySelector('[data-testid="live-search-preview"]');
    expect(emptyDropdown?.textContent).toContain('Vistos recientemente');
    expect(emptyDropdown?.textContent).toContain('Limpiar búsqueda');

    // Breadcrumbs máximos de 3 niveles
    const crumbs = buildMarketplaceBreadcrumbs({
      viewKind: 'immersion',
      filters: DEFAULT_MARKETPLACE_FILTERS,
      quickFilter: 'all',
      selectedStoreId: null,
      searchQuery: '',
      activeCategoryId: sauvage.categoryId,
      activeProduct: sauvage,
      onGoHome: vi.fn(),
      onSelectDepartment: vi.fn(),
    });
    expect(crumbs.length).toBeLessThanOrEqual(3);
    expect(crumbs[0].label).toBe('Inicio');
    expect(crumbs[1].label).toBe('Belleza - Perfumes');
  });

  it('Paso 2: CatalogFlashGrid muestra 2 bloques de filtros, chips dinámicos de perfumería, drawer móvil y recalcula precios en modo mayorista', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const beautyFilters: MarketplaceFilterState = {
      ...DEFAULT_MARKETPLACE_FILTERS,
      department: 'belleza-salud',
    };
    const filtered = filterByMarketplaceState(PRODUCTS, beautyFilters);
    const sauvage = PRODUCTS.find((p) => p.id === 'belleza-dior-sauvage')!;

    function GridHarness() {
      const [filters, setFilters] = React.useState<MarketplaceFilterState>(beautyFilters);
      const visible = filterByMarketplaceState(PRODUCTS, filters);
      return wrapMotion(
        React.createElement(CatalogFlashGrid, {
          products: visible,
          catalogProducts: PRODUCTS,
          activeLabel: 'Belleza y Salud',
          marketplaceFilters: filters,
          onChangeMarketplaceFilters: setFilters,
          onSelectProduct: vi.fn(),
          onQuickAdd: vi.fn(),
          onResetToEditorial: vi.fn(),
        })
      );
    }

    await act(async () => {
      root?.render(React.createElement(GridHarness));
    });

    expect(filtered.some((p) => p.id === sauvage.id)).toBe(true);

    // Bloque A y Bloque B presentes
    const panel = host.querySelector('[data-testid="catalog-filters-panel"]');
    expect(panel).not.toBeNull();
    expect(panel?.textContent).toContain('Cuándo y cómo lo recibo');
    expect(panel?.textContent).toContain('Llega mañana');
    expect(panel?.textContent).toContain('4 ★ o más');
    expect(panel?.textContent).toContain('Eau de parfum (EDP)');
    expect(panel?.textContent).toContain('60 ML');
    expect(panel?.textContent).toContain('Bergamota');

    // Precio al detal inicialmente
    const cardPriceBefore = host.querySelector(`[data-testid="card-price-${sauvage.id}"]`);
    expect(cardPriceBefore?.textContent).toBe(formatCOP(sauvage.price));

    // Cambiar a Precio al por mayor recalcula COP en tarjetas
    const wholesaleBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Precio al por mayor')
    );
    expect(wholesaleBtn).toBeDefined();

    await act(async () => {
      wholesaleBtn?.click();
    });

    const expectedWholesale = getEffectiveProductPrice(sauvage, 'mayorista').unitPrice;
    const cardPriceAfter = host.querySelector(`[data-testid="card-price-${sauvage.id}"]`);
    expect(cardPriceAfter?.textContent).toBe(formatCOP(expectedWholesale));
    expect(host.textContent).toContain('Mayorista 6+ uds');

    // Botón móvil de Filtros (N) abre el drawer
    const mobileTrigger = host.querySelector(
      '[data-testid="mobile-filters-trigger"]'
    ) as HTMLButtonElement | null;
    expect(mobileTrigger).not.toBeNull();
    expect(mobileTrigger?.textContent).toContain('Filtros');
  });

  it('Paso 3: CategoryImmersionView implementa PDP de 4 zonas con registro sanitario, políticas de devolución, modo mayorista y barras de reseñas 1-5★', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const sauvage = PRODUCTS.find((p) => p.id === 'belleza-dior-sauvage')!;
    const onSelectBrand = vi.fn();

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(CategoryImmersionView, {
            categoryId: sauvage.categoryId,
            initialProductId: sauvage.id,
            catalogProducts: PRODUCTS,
            wishlist: [],
            compareIds: [],
            getRemainingStock: () => 12,
            onSelectBrand,
            onBack: vi.fn(),
            onAddToCart: vi.fn(),
            onToggleWishlist: vi.fn(),
            onOpenCart: vi.fn(),
          })
        )
      );
    });

    // Zona 1: Marca enlazable, rating 4.6 ★ (139), CTA Agregar al carrito
    const brandLink = host.querySelector('[data-testid="pdp-brand-link"]') as HTMLButtonElement | null;
    expect(brandLink?.textContent).toContain('Dior');
    expect(host.textContent).toContain('4.6 ★ (139)');
    expect(host.textContent).toContain('Agregar al carrito');

    await act(async () => {
      brandLink?.click();
    });
    expect(onSelectBrand).toHaveBeenCalledWith('Dior');

    // Zona 2: Modal de Políticas de devolución
    const policyBtn = host.querySelector(
      '[data-testid="return-policy-trigger"]'
    ) as HTMLButtonElement | null;
    expect(policyBtn).not.toBeNull();

    await act(async () => {
      policyBtn?.click();
    });

    const policyModal = host.querySelector('[role="dialog"]');
    expect(policyModal).not.toBeNull();
    expect(policyModal?.textContent).toContain('5 días hábiles');
    expect(policyModal?.textContent).toContain('perfumería');

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });

    // Zona 3: Tab "Ficha técnica y seguridad" muestra NSOC83481-18CO
    const tabs = Array.from(host.querySelectorAll('[role="tab"]')) as HTMLButtonElement[];
    expect(tabs.map((t) => t.textContent)).toEqual([
      'Descripción e historia',
      'Ficha técnica y seguridad',
      'Armar Set (-12%)',
    ]);

    await act(async () => {
      tabs[1]?.click();
    });
    expect(host.textContent).toContain('NSOC83481-18CO');
    expect(host.textContent).toContain('Ingredientes / Materiales');

    // Zona 4: Bloque visual de opiniones con barras horizontales 1-5★ y destacados
    const starBars = host.querySelector('[data-testid="reviews-star-bars"]');
    expect(starBars).not.toBeNull();
    expect(host.textContent).toContain('Duración en piel');
    expect(host.textContent).toContain('Aroma');
    expect(host.textContent).toContain('Presentación');
  });
});
