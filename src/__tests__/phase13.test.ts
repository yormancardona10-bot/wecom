import 'fake-indexeddb/auto';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { LazyMotion, domAnimation } from 'motion/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EditorialColumnsGrid } from '../components/EditorialColumnsGrid';
import {
  AnimatedCOP,
  AnimatedCount,
  formatAnimatedCOPValue,
  prefersReducedMotion,
} from '../components/ui/AnimatedNumber';
import {
  MAX_EDITORIAL_TOASTS,
  clearEditorialToasts,
  dismissEditorialToast,
  dismissToastItem,
  enqueueToastItem,
  getEditorialToastQueueSnapshot,
  pushEditorialToast,
} from '../components/ui/EditorialToast';
import { PRODUCTS } from '../data/catalog';
import { clearAnalyticsData, restoreBaseCatalog24, wecomDb } from '../db/wecomDb';
import type { ConfirmedOrder } from '../types/store';
import {
  recordOrderCompletedInDb,
  syncLegacyOrdersToDexie,
} from '../utils/analytics';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function makeOrder(orderNumber: string, total = 149900): ConfirmedOrder {
  return {
    orderNumber,
    createdAt: '14 dic 2026',
    items: [
      {
        productName: 'Audífonos Inalámbricos Studio ANC Pro',
        variantLabel: 'Azul Medianoche',
        quantity: 1,
        unitPrice: total,
      },
    ],
    subtotal: total,
    discountAmount: 0,
    shippingCost: 0,
    total,
    couponCode: 'WECOM30',
    customer: {
      fullName: 'Valeria Gómez',
      phone: '3005550199',
      city: 'Bogotá',
      address: 'Carrera 15 # 93-40',
      paymentMethod: 'pse',
    },
  };
}

describe('Fase 13: Accesibilidad WCAG 2.2, Single Source of Truth, Toast Bus y AnimatedNumber', () => {
  let host: HTMLDivElement | null = null;
  let originalMatchMedia: typeof window.matchMedia | undefined;

  beforeEach(async () => {
    clearEditorialToasts();
    originalMatchMedia = window.matchMedia;
    await clearAnalyticsData();
    await restoreBaseCatalog24();
  });

  afterEach(() => {
    clearEditorialToasts();
    if (host) {
      host.remove();
      host = null;
    }
    if (originalMatchMedia) {
      window.matchMedia = originalMatchMedia;
    }
    vi.restoreAllMocks();
  });

  it('EditorialColumnsGrid cumple WCAG 2.2 sin controles interactivos anidados ni role="button" en <article>', () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);

    const onExploreCategory = vi.fn();
    const onToggleWishlist = vi.fn();
    const onToggleCompare = vi.fn();
    const onPageChange = vi.fn();

    act(() => {
      root.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(EditorialColumnsGrid, {
            page: 1,
            catalogProducts: PRODUCTS,
            wishlist: [],
            compareIds: [],
            onExploreCategory,
            onToggleWishlist,
            onToggleCompare,
            onPageChange,
          })
        )
      );
    });

    const articles = Array.from(host.querySelectorAll('article'));
    expect(articles).toHaveLength(4);

    for (const article of articles) {
      expect(article.getAttribute('role')).toBeNull();
      expect(article.getAttribute('tabindex')).toBeNull();
    }

    // Ningún botón dentro de un contenedor [role="button"]
    expect(host.querySelectorAll('[role="button"] button')).toHaveLength(0);

    // Botones hermanos independientes en la primera columna
    const firstArticleButtons = Array.from(
      articles[0].querySelectorAll('button')
    );
    expect(firstArticleButtons.length).toBeGreaterThanOrEqual(3);

    const watchlistBtn = firstArticleButtons.find((btn) =>
      btn.getAttribute('aria-label')?.includes('Favoritos')
    );
    const exploreBtn = firstArticleButtons.find((btn) =>
      btn.getAttribute('aria-label')?.startsWith('Explorar ')
    );

    expect(watchlistBtn).toBeDefined();
    expect(exploreBtn).toBeDefined();

    act(() => {
      watchlistBtn?.click();
    });
    expect(onToggleWishlist).toHaveBeenCalledTimes(1);
    expect(onExploreCategory).not.toHaveBeenCalled();

    act(() => {
      exploreBtn?.click();
    });
    expect(onExploreCategory).toHaveBeenCalledTimes(1);

    act(() => {
      root.unmount();
    });
  });

  it('EditorialToast encola, deduplica en ventana corta, limita a 4 y descarta correctamente', () => {
    let queue = enqueueToastItem([], { title: 'Guardado en Watchlist' }, 1000);
    // Duplicado en <700ms debe consolidarse sin duplicar
    queue = enqueueToastItem(queue, { title: 'Guardado en Watchlist' }, 1200);
    expect(queue).toHaveLength(1);

    for (let i = 1; i <= 6; i += 1) {
      queue = enqueueToastItem(
        queue,
        { id: `t-${i}`, title: `Evento ${i}` },
        2000 + i * 1000
      );
    }
    expect(queue).toHaveLength(MAX_EDITORIAL_TOASTS);
    expect(queue.map((q) => q.id)).toEqual(['t-3', 't-4', 't-5', 't-6']);

    const afterDismiss = dismissToastItem(queue, 't-4');
    expect(afterDismiss.map((q) => q.id)).toEqual(['t-3', 't-5', 't-6']);

    const pushedId = pushEditorialToast({
      title: 'Cupón aplicado',
      description: 'AHORRA30 activo (-30%)',
      tone: 'success',
      durationMs: 0,
    });
    expect(getEditorialToastQueueSnapshot()).toHaveLength(1);
    dismissEditorialToast(pushedId);
    expect(getEditorialToastQueueSnapshot()).toHaveLength(0);
  });

  it('AnimatedCOP y AnimatedCount formatean COP y respetan prefers-reduced-motion: reduce sin demora', () => {
    expect(formatAnimatedCOPValue(149900)).toBe('$149.900');

    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    expect(prefersReducedMotion()).toBe(true);

    host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);

    act(() => {
      root.render(
        React.createElement(
          'div',
          null,
          React.createElement(AnimatedCOP, { value: 149900 }),
          React.createElement(AnimatedCount, { value: 1250, suffix: ' pts' })
        )
      );
    });

    expect(host.textContent).toContain('$149.900');
    expect(host.textContent).toContain('1.250 pts');

    act(() => {
      root.unmount();
    });
  });

  it('wecomDb.orders actúa como única fuente de verdad y migra órdenes legacy de forma idempotente', async () => {
    const legacyA = makeOrder('WCM-1001', 89900);
    const legacyB = makeOrder('WCM-1002', 199900);

    // Pre-existir WCM-1001 en Dexie
    await recordOrderCompletedInDb(legacyA);

    const firstMigration = await syncLegacyOrdersToDexie([legacyA, legacyB]);
    expect(firstMigration).toBe(1);

    // Segunda ejecución debe ser idempotente (0 nuevas migraciones)
    const secondMigration = await syncLegacyOrdersToDexie([legacyA, legacyB]);
    expect(secondMigration).toBe(0);

    const allOrders = await wecomDb.orders.toArray();
    expect(allOrders).toHaveLength(2);

    const orderB = await wecomDb.orders.get('WCM-1002');
    expect(orderB?.escrowStatus).toBe('HELD_IN_ESCROW');
    expect(orderB?.deliveryPin).toMatch(/^\d{6}$/);
    expect(orderB?.totalCop).toBe(199900);
  });
});
