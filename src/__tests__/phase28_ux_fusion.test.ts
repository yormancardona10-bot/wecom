import fs from 'node:fs';
import path from 'node:path';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CategoryImmersionView } from '../components/CategoryImmersionView';
import { CompactHeader } from '../components/CompactHeader';
import { LiveSocialProofToast } from '../components/LiveSocialProofToast';
import { MobileThumbIsland } from '../components/MobileThumbIsland';
import { SubcategoryBar } from '../components/SubcategoryBar';
import { CATEGORIES, PRODUCTS } from '../data/catalog';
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

describe('Fase 28 UX Fusion: Navegación Híbrida + Estudio Galería 4+5+3 con Decisión Guiada', () => {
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
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('CategoryImmersionView renderiza lienzo blanco galería #FFFFFF, 3 pasos guiados (1 · Color, 2 · Kit, 3 · Entrega) y bandeja Completa el set', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const category = CATEGORIES[0];
    const product =
      PRODUCTS.find((p) => p.categoryId === category.id) ?? PRODUCTS[0];
    const onMessageStore = vi.fn();

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(CategoryImmersionView, {
            categoryId: category.id,
            initialProductId: product.id,
            catalogProducts: PRODUCTS,
            wishlist: [],
            compareIds: [],
            getRemainingStock: () => 6,
            onMessageStore,
            onBack: vi.fn(),
            onAddToCart: vi.fn(),
            onToggleWishlist: vi.fn(),
            onOpenCart: vi.fn(),
          })
        )
      );
    });

    const section = host.querySelector(
      '[data-testid="category-immersion-studio"]'
    ) as HTMLElement | null;
    expect(section).not.toBeNull();
    expect(section?.className).toContain('bg-[#FFFFFF]');
    expect(section?.className).toContain('text-[#1A1816]');
    expect(section?.style.backgroundColor).toBe('rgb(255, 255, 255)');

    const text = host.textContent ?? '';
    expect(text).toContain('1 · Color');
    expect(text).toContain('2 · Kit / Paquete');
    expect(text).toContain('3 · Entrega');
    expect(text).toContain('Domicilio 24–48h');
    expect(text).toContain('Recogida en local');
    expect(text).toContain('Compra Protegida Escrow');
    expect(text).toContain('Completa el set');
    expect(text).toContain('Escribir a la tienda');

    const msgBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Escribir a la tienda')
    );
    expect(msgBtn).toBeDefined();
    act(() => {
      msgBtn?.click();
    });
    expect(onMessageStore).toHaveBeenCalledTimes(1);
  });

  it('Navegación híbrida consolidada: CompactHeader, SubcategoryBar 36px, isla móvil y EditorialColumnsGrid.tsx intacto', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const facets = buildDynamicSubfilters(PRODUCTS);
    const onOpenFilters = vi.fn();

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(
            'div',
            null,
            React.createElement(CompactHeader, {
              query: '',
              quickFilter: 'all',
              points: 200,
              cartCount: 3,
              subtotal: 120000,
              onGoHome: vi.fn(),
              onOpenToolsMenu: vi.fn(),
              onOpenOfficialStores: vi.fn(),
              onOpenSearchPalette: vi.fn(),
              onOpenRewardsHub: vi.fn(),
              onOpenProfile: vi.fn(),
              onOpenCart: vi.fn(),
              onFilterChange: vi.fn(),
            }),
            React.createElement(SubcategoryBar, {
              facets,
              activeSubfilter: 'all',
              sortBy: 'curated',
              onSelectSubfilter: vi.fn(),
              onChangeSort: vi.fn(),
              onOpenFilters,
            }),
            React.createElement(MobileThumbIsland, {
              activeSection: 'home',
              favoritesCount: 2,
              cartCount: 3,
              hidden: false,
              onGoHome: vi.fn(),
              onExplore: vi.fn(),
              onOpenWatchlist: vi.fn(),
              onOpenCart: vi.fn(),
            })
          )
        )
      );
    });

    const header = host.querySelector('header');
    const level1 = header?.querySelector(':scope > div:nth-of-type(1)');
    expect(level1?.className).toContain('h-[56px]');

    const thumbIsland = host.querySelector('[data-testid="mobile-thumb-island"]');
    expect(thumbIsland).not.toBeNull();
    expect(thumbIsland?.textContent).toContain('Inicio');
    expect(thumbIsland?.textContent).toContain('Explorar');
    expect(thumbIsland?.textContent).toContain('Favoritos');
    expect(thumbIsland?.textContent).toContain('Bolsa (3)');

    // Botón [ Filtros ] en SubcategoryBar
    const filtrosBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Filtros')
    );
    expect(filtrosBtn).toBeDefined();
    expect(filtrosBtn?.className).toContain('h-9');
    act(() => {
      filtrosBtn?.click();
    });
    expect(onOpenFilters).toHaveBeenCalledTimes(1);

    // EditorialColumnsGrid.tsx intacto como landing 4 columnas
    const gridPath = path.resolve(
      process.cwd(),
      'src/components/EditorialColumnsGrid.tsx'
    );
    const src = fs.readFileSync(gridPath, 'utf8');
    expect(src).toContain('EditorialColumnsGrid');
    expect(src).toContain('watermarkWord');
    expect(src).toContain('cat.bgColor');
  });

  it('LiveSocialProofToast se pausa y no renderiza mientras paused=true (inmersión)', async () => {
    vi.useFakeTimers();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        React.createElement(LiveSocialProofToast, {
          paused: true,
          onSelectEvent: vi.fn(),
        })
      );
    });

    await act(async () => {
      vi.advanceTimersByTime(6000);
    });

    expect(host.querySelector('[role="status"]')).toBeNull();
  });
});
