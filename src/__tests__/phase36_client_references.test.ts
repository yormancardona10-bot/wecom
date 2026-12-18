import fs from 'node:fs';
import path from 'node:path';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CategoryImmersionView } from '../components/CategoryImmersionView';
import { QuickViewModal } from '../components/QuickViewModal';
import { TopMarqueeBanner } from '../components/TopMarqueeBanner';
import { VelozaFlashGrid } from '../components/VelozaFlashGrid';
import { CATEGORIES, PRODUCTS } from '../data/catalog';
import { useTabRetention } from '../hooks/useTabRetention';
import {
  ABURRA_MUNICIPALITIES,
  estimateAburraDelivery,
} from '../utils/deliveryEstimator';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function wrapMotion(node: React.ReactNode) {
  return React.createElement(
    LazyMotion,
    { features: domAnimation },
    React.createElement(MotionConfig, { reducedMotion: 'user' }, node)
  );
}

function TabRetentionHarness({
  cartCount,
  subtotal,
  disabled,
}: {
  cartCount: number;
  subtotal: number;
  disabled?: boolean;
}) {
  useTabRetention({ cartCount, subtotal, disabled });
  return null;
}

describe('Fase 36 · Blanco Galería (#FFFFFF), Arena Editorial, Marquee, Retención, Estimador Aburrá y Vista Rápida', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;
  const initialTitle = 'WECOM · Veloza Marketplace';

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
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => false,
    });
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
    document.title = initialTitle;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('define tokens --bg-canvas: #FFFFFF y respaldo opcional [data-theme="arena"] en src/index.css', () => {
    const cssPath = path.resolve(process.cwd(), 'src/index.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    expect(css).toContain('--bg-canvas: #FFFFFF');
    expect(css).toContain('--bg-surface: #F7F7F7');
    expect(css).toContain('[data-theme="arena"]');
    expect(css).toContain('wecom-marquee-scroll');
  });

  it('TopMarqueeBanner soporta Escrow, Arena 3D y ocultamiento en Mi Comercio', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const onOpenFlashDeals = vi.fn();
    const onOpenEscrowGuarantee = vi.fn();
    const onOpenRewardsHub = vi.fn();

    await act(async () => {
      root?.render(
        React.createElement(TopMarqueeBanner, {
          hidden: false,
          onOpenFlashDeals,
          onOpenEscrowGuarantee,
          onOpenRewardsHub,
        })
      );
    });

    const region = host.querySelector('[role="region"]');
    expect(region).not.toBeNull();
    expect(region?.className).toContain('bg-[#18181B]');

    const escrowBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('ESCROW')
    );
    expect(escrowBtn).toBeDefined();
    act(() => {
      escrowBtn?.click();
    });
    expect(onOpenEscrowGuarantee).toHaveBeenCalledTimes(1);

    const rewardsBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('ARENA 3D')
    );
    expect(rewardsBtn).toBeDefined();
    act(() => {
      rewardsBtn?.click();
    });
    expect(onOpenRewardsHub).toHaveBeenCalledTimes(1);
  });

  it('useTabRetention respeta disabled=true en Centro del Comerciante sin alterar document.title', async () => {
    vi.useFakeTimers();
    document.title = initialTitle;

    let hiddenFlag = false;
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => hiddenFlag,
    });

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        React.createElement(TabRetentionHarness, {
          cartCount: 2,
          subtotal: 138000,
          disabled: true,
        })
      );
    });

    hiddenFlag = true;
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(document.title).toBe(initialTitle);
  });

  it('deliveryEstimator calcula promesas Valle de Aburrá y $0 COP en recogida', () => {
    for (const mun of ABURRA_MUNICIPALITIES) {
      const homeEst = estimateAburraDelivery({
        municipality: mun,
        mode: 'urban_aburra',
        subtotalCop: 120000,
        referenceDate: new Date('2026-12-17T10:00:00Z'),
      });
      expect(homeEst.isFree).toBe(true);
      expect(homeEst.shippingCostCop).toBe(0);
      expect(homeEst.estimatedDateText).toContain('GRATIS');

      const pickupEst = estimateAburraDelivery({
        municipality: mun,
        mode: 'store_pickup',
        subtotalCop: 30000,
      });
      expect(pickupEst.shippingCostCop).toBe(0);
      expect(pickupEst.estimatedDateText).toContain('$0 COP');
      expect(pickupEst.estimatedDateText).toContain(mun);
    }
  });

  it('CategoryImmersionView, VelozaFlashGrid y QuickViewModal integran caja Antes/Hoy, Aburrá, Guía de tallas y Vista rápida', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const modaCat =
      CATEGORIES.find((c) => c.id === 'moda-atelier') ?? CATEGORIES[0];
    const modaProd =
      PRODUCTS.find((p) => p.categoryId === modaCat.id) ?? PRODUCTS[0];
    const onAddToCart = vi.fn();

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(CategoryImmersionView, {
            categoryId: modaCat.id,
            initialProductId: modaProd.id,
            catalogProducts: PRODUCTS,
            wishlist: [],
            compareIds: [],
            getRemainingStock: () => 4,
            onBack: vi.fn(),
            onAddToCart,
            onToggleWishlist: vi.fn(),
            onOpenCart: vi.fn(),
          })
        )
      );
    });

    const studio = host.querySelector('[data-testid="category-immersion-studio"]');
    expect(studio?.className).toContain('bg-[#FFFFFF]');
    expect(host.textContent).toContain('Antes');
    expect(host.textContent).toContain('Medellín');
    expect(host.textContent).toContain('Envigado');
    expect(host.textContent).toContain('Envío y Escrow');
    expect(host.textContent).toContain('Guía de tallas');

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(VelozaFlashGrid, {
            products: [modaProd],
            catalogProducts: PRODUCTS,
            activeLabel: 'Moda',
            onSelectProduct: vi.fn(),
            onQuickAdd: vi.fn(),
            onAddToCart,
            onResetToEditorial: vi.fn(),
          })
        )
      );
    });

    const quickViewBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Vista rápida')
    );
    expect(quickViewBtn).toBeDefined();

    await act(async () => {
      quickViewBtn?.click();
    });

    const qv = host.querySelector('[data-testid="quick-view-modal"]');
    expect(qv).not.toBeNull();
    expect(qv?.textContent).toContain('Vista rápida');

    const qvStandaloneHost = document.createElement('div');
    document.body.appendChild(qvStandaloneHost);
    const qvRoot = createRoot(qvStandaloneHost);
    await act(async () => {
      qvRoot.render(
        wrapMotion(
          React.createElement(QuickViewModal, {
            product: modaProd,
            onClose: vi.fn(),
            onAddToCart,
            onInspectFull: vi.fn(),
          })
        )
      );
    });
    expect(
      qvStandaloneHost.querySelector('[data-testid="quick-view-modal"]')
    ).not.toBeNull();
    await act(async () => {
      qvRoot.unmount();
    });
    qvStandaloneHost.remove();

    const appSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/App.tsx'),
      'utf8'
    );
    expect(appSrc).toContain('TopMarqueeBanner');
    expect(appSrc).toContain('useTabRetention');
    expect(appSrc).toContain("disabled: view.kind === 'merchant'");
  });
});
