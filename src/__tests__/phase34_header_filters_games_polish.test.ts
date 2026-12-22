import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CompactHeader } from '../components/CompactHeader';
import { SubcategoryBar } from '../components/SubcategoryBar';
import { KineticRewardButton } from '../components/ui/KineticRewardButton';
import { PRODUCTS } from '../data/catalog';
import { filterCatalogProducts } from '../hooks/useStore';
import { buildDynamicSubfilters } from '../utils/subcategoryFilters';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function wrapMotion(node: React.ReactNode) {
  return React.createElement(
    LazyMotion,
    { features: domAnimation },
    React.createElement(MotionConfig, { reducedMotion: 'user' }, node)
  );
}

describe('Fase 34 · Sistema Unificado Header, Botón Juegos y Barra de Filtros', () => {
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

  it('CompactHeader renderiza controles unificados WECOM, Menú editorial sin hamburguesa, Juegos, Vender, Mi Comercio y Bolsa', async () => {
    const onOpenRewardsHub = vi.fn();
    const onOpenSellerPublish = vi.fn();
    const onOpenMerchant = vi.fn();
    const onOpenCart = vi.fn();
    const onOpenToolsMenu = vi.fn();

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(CompactHeader, {
            query: '',
            quickFilter: 'all',
            points: 240,
            pendingRewardsCount: 2,
            cartCount: 3,
            subtotal: 150000,
            activeEscrowCount: 1,
            onGoHome: vi.fn(),
            onOpenToolsMenu,
            onOpenOfficialStores: vi.fn(),
            onOpenSearchPalette: vi.fn(),
            onOpenRewardsHub,
            onOpenProfile: vi.fn(),
            onOpenSellerPublish,
            onOpenMerchant,
            onOpenCart,
            onFilterChange: vi.fn(),
          })
        )
      );
    });

    expect(host.textContent).toContain('WECOM');
    expect(
      host.querySelector('button[aria-label="Abrir menú de navegación"]')
    ).toBeNull();
    expect(
      host.querySelector('button[aria-label="Abrir Menú Editorial WECOM"]')
    ).not.toBeNull();
    expect(
      host.querySelector('button[aria-label="Vender o publicar producto"]')
    ).not.toBeNull();
    expect(
      host.querySelector('button[aria-label="Mi Comercio"]')
    ).not.toBeNull();
    expect(
      host.querySelector('button[aria-label="Abrir bolsa (3 artículos)"]')
    ).not.toBeNull();

    const gamesBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Juegos')
    );
    expect(gamesBtn).toBeDefined();
    expect(gamesBtn?.getAttribute('aria-label')).toContain('Juegos');

    await act(async () => {
      gamesBtn?.click();
    });
    expect(onOpenRewardsHub).toHaveBeenCalledTimes(1);
  });

  it('KineticRewardButton muestra explícitamente el texto Juegos y dispara onClick hacia el hub de juegos', async () => {
    const onClick = vi.fn();

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(KineticRewardButton, {
            points: 350,
            pendingRewardsCount: 3,
            onClick,
          })
        )
      );
    });

    const btn = host.querySelector('button');
    expect(btn).not.toBeNull();
    expect(btn?.textContent).toContain('Juegos');
    expect(btn?.textContent).toContain('3');
    expect(host.textContent).toContain('Arena de Premios WECOM · 3D');
    expect(host.textContent).toContain('Gana cupones aplicables en COP');

    await act(async () => {
      btn?.click();
    });
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('SubcategoryBar muestra el botón Filtros, despliega el panel con Colecciones/Ordenar/Precio COP y permite limpiar filtros', async () => {
    const facets = buildDynamicSubfilters(PRODUCTS);
    const onSelectSubfilter = vi.fn();
    const onChangeSort = vi.fn();
    const onSelectCollection = vi.fn();
    const onChangePriceRange = vi.fn();
    const onResetAllFilters = vi.fn();

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(SubcategoryBar, {
            facets,
            activeSubfilter: 'all',
            sortBy: 'price_asc',
            selectedCollectionId: 'tech-core',
            priceRange: 'under49',
            onSelectSubfilter,
            onChangeSort,
            onSelectCollection,
            onChangePriceRange,
            onResetAllFilters,
          })
        )
      );
    });

    const filtrosBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Filtros')
    );
    expect(filtrosBtn).toBeDefined();
    expect(filtrosBtn?.textContent).toContain('3');

    await act(async () => {
      filtrosBtn?.click();
    });

    const dialog = host.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain('Colecciones');
    expect(dialog?.textContent).toContain('Ordenar por');
    expect(dialog?.textContent).toContain('Rango de precio COP');

    const clearBtn = Array.from(dialog?.querySelectorAll('button') ?? []).find(
      (b) => b.textContent?.includes('Limpiar filtros')
    );
    expect(clearBtn).toBeDefined();

    await act(async () => {
      clearBtn?.click();
    });

    expect(onSelectSubfilter).toHaveBeenCalledWith('all');
    expect(onChangeSort).toHaveBeenCalledWith('curated');
    expect(onSelectCollection).toHaveBeenCalledWith('all');
    expect(onChangePriceRange).toHaveBeenCalledWith('all');
    expect(onResetAllFilters).toHaveBeenCalledTimes(1);
  });

  it('CompactHeader Nivel 2 despeja la fila a 4 accesos limpios y agrupa Más caros / Preferidos ★ / colecciones dentro de Preferencias', async () => {
    const onFilterChange = vi.fn();
    const onSelectSearchTerm = vi.fn();

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(CompactHeader, {
            query: '',
            quickFilter: 'all',
            points: 100,
            cartCount: 1,
            subtotal: 89900,
            recentSearches: ['Audífonos'],
            onGoHome: vi.fn(),
            onOpenToolsMenu: vi.fn(),
            onOpenOfficialStores: vi.fn(),
            onOpenSearchPalette: vi.fn(),
            onOpenRewardsHub: vi.fn(),
            onOpenProfile: vi.fn(),
            onSelectSearchTerm,
            onOpenCart: vi.fn(),
            onFilterChange,
          })
        )
      );
    });

    const level2 = host.querySelector('header > div:nth-of-type(2)');
    expect(level2).not.toBeNull();
    const navButtons = level2?.querySelectorAll('nav[aria-label="Filtros rápidos de catálogo"] button') ?? [];
    expect(navButtons.length).toBe(4);
    expect(level2?.textContent).toContain('Todo WECOM');
    expect(level2?.textContent).toContain('Más vendidos');
    expect(level2?.textContent).toContain('Relámpago');
    expect(level2?.textContent).toContain('Menos de $50.000');

    const prefsBtn = host.querySelector(
      'button[aria-label="Filtros de búsqueda y preferencias"]'
    ) as HTMLButtonElement | null;
    expect(prefsBtn).not.toBeNull();

    await act(async () => {
      prefsBtn?.click();
    });

    const popover = host.querySelector('#header-search-prefs-popover');
    expect(popover).not.toBeNull();
    expect(popover?.textContent).toContain('Preferencias y filtros del catálogo');
    expect(popover?.textContent).toContain('Más caros');
    expect(popover?.textContent).toContain('Preferidos ★');
    expect(popover?.textContent).toContain('Tech & Electro');

    const expensiveBtn = Array.from(popover?.querySelectorAll('button') ?? []).find(
      (b) => b.textContent?.includes('Más caros')
    );
    expect(expensiveBtn).toBeDefined();

    await act(async () => {
      expensiveBtn?.click();
    });
    expect(onFilterChange).toHaveBeenCalledWith('premium');

    await act(async () => {
      prefsBtn?.click();
    });
    const reopenedPopover = host.querySelector('#header-search-prefs-popover');
    const quickTermBtn = Array.from(reopenedPopover?.querySelectorAll('button') ?? []).find(
      (b) => b.textContent?.trim() === 'Reloj'
    );
    expect(quickTermBtn).toBeDefined();

    await act(async () => {
      quickTermBtn?.click();
    });
    expect(onSelectSearchTerm).toHaveBeenCalledWith('Reloj');

    const premiumList = filterCatalogProducts('', 'premium', PRODUCTS);
    expect(premiumList.length).toBeGreaterThan(0);
    expect(premiumList[0].price).toBeGreaterThanOrEqual(premiumList[premiumList.length - 1].price);
    expect(premiumList.every((p) => p.price >= 150000)).toBe(true);

    const topList = filterCatalogProducts('', 'top', PRODUCTS);
    expect(topList[0].soldCount).toBeGreaterThanOrEqual(topList[1].soldCount);
  });
});
