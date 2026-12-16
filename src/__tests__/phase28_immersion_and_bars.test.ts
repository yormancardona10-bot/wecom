import fs from 'node:fs';
import path from 'node:path';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CategoryImmersionView } from '../components/CategoryImmersionView';
import { CompactHeader } from '../components/CompactHeader';
import { LiveSocialProofToast } from '../components/LiveSocialProofToast';
import { VelozaFlashGrid } from '../components/VelozaFlashGrid';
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

describe('Fase 28: Estudio Editorial Atmosférico en Ficha y Barras Consolidadas (<= 104px)', () => {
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

  it('CategoryImmersionView renderiza sobre lienzo claro #F5F1E8 sin fondo sólido saturado, integrando EditorialProductShowroom y tarjeta #FFFFFF', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const category = CATEGORIES[2]; // Electro Lab
    const product = PRODUCTS.find((p) => p.categoryId === category.id) ?? PRODUCTS[0];

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(CategoryImmersionView, {
            categoryId: category.id,
            initialProductId: product.id,
            catalogProducts: PRODUCTS,
            wishlist: [],
            compareIds: [],
            getRemainingStock: () => 5,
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
    expect(section?.className).toContain('bg-[#F5F1E8]');
    expect(section?.className).toContain('text-[#1A1816]');
    expect(section?.style.backgroundColor).toBe('');

    // Integra EditorialProductShowroom dentro del pedestal #EFE9DC
    const showroom = host.querySelector('[data-testid="editorial-product-showroom"]');
    expect(showroom).not.toBeNull();

    // Sello de confianza y Escrow legible en tinta oscura
    expect(host.textContent).toContain('Tienda Oficial · Envío');
    expect(host.textContent).toContain('Escrow');
    expect(host.textContent).toContain('Agregar a tu bolsa');
    expect(host.textContent).toContain('Kit Completo (3 uds)');
  });

  it('EditorialColumnsGrid.tsx permanece intacto como landing editorial de 4 columnas', () => {
    const gridPath = path.resolve(
      process.cwd(),
      'src/components/EditorialColumnsGrid.tsx'
    );
    const src = fs.readFileSync(gridPath, 'utf8');
    expect(src).toContain('EditorialColumnsGrid');
    expect(src).toContain('watermarkWord');
    expect(src).toContain('cat.bgColor');
  });

  it('CompactHeader + SubcategoryBar unificado cumple <= 104px (h-14 + h-12) y VelozaFlashGrid elimina banners oscuros', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const facets = buildDynamicSubfilters(PRODUCTS);

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(
            'div',
            null,
            React.createElement(CompactHeader, {
              query: '',
              quickFilter: 'flash',
              contextBreadcrumb: 'Inicio / Ofertas Relámpago',
              points: 180,
              favoritesCount: 2,
              cartCount: 1,
              subtotal: 49900,
              unifiedBar: {
                facets,
                activeSubfilter: 'all',
                sortBy: 'curated',
                selectedCollectionId: 'all',
                onSelectSubfilter: vi.fn(),
                onChangeSort: vi.fn(),
                onSelectCollection: vi.fn(),
              },
              onGoHome: vi.fn(),
              onOpenToolsMenu: vi.fn(),
              onOpenOfficialStores: vi.fn(),
              onOpenSearchPalette: vi.fn(),
              onOpenRewardsHub: vi.fn(),
              onOpenWatchlist: vi.fn(),
              onOpenProfile: vi.fn(),
              onOpenCart: vi.fn(),
              onFilterChange: vi.fn(),
            }),
            React.createElement(VelozaFlashGrid, {
              products: PRODUCTS,
              catalogProducts: PRODUCTS,
              activeLabel: 'Ofertas Relámpago',
              hideEmbeddedSubcategoryBar: true,
              onSelectProduct: vi.fn(),
              onQuickAdd: vi.fn(),
              onResetToEditorial: vi.fn(),
            })
          )
        )
      );
    });

    const header = host.querySelector('header');
    const level1 = header?.querySelector(':scope > div:nth-of-type(1)');
    const level2 = header?.querySelector(':scope > div:nth-of-type(2)');
    expect(level1?.className).toContain('h-14');
    expect(level2?.className).toContain('h-12');
    expect(level2?.className).toContain('duration-[180ms]');
    expect(host.textContent).toContain('Todas las colecciones');
    expect(host.textContent).toContain('Mayor descuento');

    // No deben existir tarjetas oscuras de bentoHighlightCats encima de la grilla
    const flashGridSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/VelozaFlashGrid.tsx'),
      'utf8'
    );
    expect(flashGridSrc).not.toContain('bentoHighlightCats');
  });

  it('LiveSocialProofToast se oculta en móvil (< md) cuando hideOnMobile está activo', async () => {
    vi.useFakeTimers();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        React.createElement(LiveSocialProofToast, {
          hideOnMobile: true,
          onSelectEvent: vi.fn(),
        })
      );
    });

    await act(async () => {
      vi.advanceTimersByTime(5200);
    });

    const toastEl = host.querySelector('[role="status"]');
    expect(toastEl).not.toBeNull();
    expect(toastEl?.className).toContain('hidden md:flex');
  });
});
