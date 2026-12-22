import fs from 'node:fs';
import path from 'node:path';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CompactHeader } from '../components/CompactHeader';
import { EditorialColumnsGrid } from '../components/EditorialColumnsGrid';
import { LiveSocialProofToast } from '../components/LiveSocialProofToast';
import { ProductReviewsSection } from '../components/ProductReviewsSection';
import { QuickCompareBar } from '../components/QuickCompareBar';
import {
  RecentlyViewedRail,
} from '../components/RecentlyViewedRail';
import {
  RECENT_SEARCHES_STORAGE_KEY,
  SearchCommandOverlay,
} from '../components/SearchCommandOverlay';
import { VelozaFlashGrid } from '../components/VelozaFlashGrid';
import { CATEGORIES, PRODUCTS } from '../data/catalog';
import {
  MAX_RECENTLY_VIEWED,
  clearRecentlyViewed,
  loadRecentlyViewedIds,
  recordRecentlyViewed,
} from '../utils/recentlyViewed';
import { TabSyncBus } from '../utils/tabSyncBus';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function wrapMotion(node: React.ReactNode) {
  return React.createElement(
    LazyMotion,
    { features: domAnimation },
    React.createElement(MotionConfig, { reducedMotion: 'user' }, node)
  );
}

describe('Fase 43 · Cierre (39/40) + Vitrina y Conversión Retail Avanzada', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
  });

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

  it('01 · Mega-Menú Retail Blanco muestra conteo por categoría y actualiza 2 tarjetas destacadas al pasar sobre cada categoría', async () => {
    const onSelectFeaturedProduct = vi.fn();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(CompactHeader, {
            query: '',
            quickFilter: 'all',
            catalogProducts: PRODUCTS,
            points: 180,
            cartCount: 0,
            subtotal: 0,
            onGoHome: vi.fn(),
            onOpenToolsMenu: vi.fn(),
            onSelectCategory: vi.fn(),
            onSelectFeaturedProduct,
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

    // Sin botón hamburguesa de 3 líneas
    expect(
      host.querySelector('button[aria-label="Abrir menú de navegación"]')
    ).toBeNull();

    const menuTrigger = host.querySelector(
      'button[aria-label="Abrir Menú Editorial WECOM"]'
    ) as HTMLButtonElement | null;
    expect(menuTrigger).not.toBeNull();

    await act(async () => {
      menuTrigger?.click();
    });

    const megaMenu = host.querySelector('#wecom-editorial-megamenu');
    expect(megaMenu).not.toBeNull();
    expect(megaMenu?.textContent).toContain('Retiro hoy Valle de Aburrá');
    expect(megaMenu?.textContent).toContain('pzs');

    const featuredGrid = megaMenu?.querySelector(
      '[data-testid="megamenu-featured-cards"]'
    );
    expect(featuredGrid?.querySelectorAll('button').length).toBe(2);

    const secondCat = CATEGORIES[1];
    const secondCatBtn = Array.from(megaMenu?.querySelectorAll('button') ?? []).find(
      (b) => b.textContent?.includes(secondCat.name)
    );
    expect(secondCatBtn).toBeDefined();

    await act(async () => {
      (secondCatBtn as HTMLButtonElement).focus();
      secondCatBtn?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });

    expect(megaMenu?.textContent).toContain(`Destacados en ${secondCat.name}`);
    const featuredButtons = Array.from(
      megaMenu?.querySelectorAll<HTMLButtonElement>(
        '[data-testid="megamenu-featured-cards"] button'
      ) ?? []
    );
    expect(featuredButtons.length).toBeGreaterThanOrEqual(1);

    await act(async () => {
      featuredButtons[0]?.click();
    });
    expect(onSelectFeaturedProduct).toHaveBeenCalledTimes(1);
    expect(onSelectFeaturedProduct.mock.calls[0]?.[0]).toBe(secondCat.id);
  });

  it('02 · SearchCommandOverlay filtra con debounce ~150ms, limpia búsquedas recientes sanitizadas y soporta fallback de voz es-CO', async () => {
    vi.useFakeTimers();
    const onSelectSearch = vi.fn();
    window.localStorage.setItem(
      RECENT_SEARCHES_STORAGE_KEY,
      JSON.stringify(['Audífonos\u0007', 'Reloj'])
    );

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(SearchCommandOverlay, {
            isOpen: true,
            catalogProducts: PRODUCTS,
            recentSearches: ['Perfumes'],
            unlockedCoupons: ['WECOM30'],
            onClose: vi.fn(),
            onSelectSearch,
            onSelectProduct: vi.fn(),
            onSelectCategory: vi.fn(),
            onOpenOfficialStores: vi.fn(),
            onApplyCoupon: vi.fn(),
          })
        )
      );
    });

    // Sin soporte SpeechRecognition en jsdom: botón de voz no debe renderizarse
    expect(
      host.querySelector('button[aria-label*="Buscar por voz"]')
    ).toBeNull();

    // Limpiar búsquedas recientes
    const clearBtn = Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Limpiar'
    );
    expect(clearBtn).toBeDefined();
    await act(async () => {
      clearBtn?.click();
    });
    expect(
      JSON.parse(window.localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY) ?? '[]')
    ).toEqual([]);

    // Escribir término y validar debounce 150ms
    const input = host.querySelector('input[type="text"]') as HTMLInputElement;
    expect(input).not.toBeNull();

    const targetProduct = PRODUCTS[0];
    const queryTerm = targetProduct.shortLabel.split(' ')[0] || 'Reloj';
    const nativeSetter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    )?.set;

    await act(async () => {
      nativeSetter?.call(input, queryTerm);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await act(async () => {
      vi.advanceTimersByTime(180);
    });

    expect(host.textContent).toContain('Resultados en vivo');
    expect(host.textContent).toContain('Llega mañana');

    // Simular soporte SpeechRecognition es-CO en otra instancia
    class FakeSpeechRecognition {
      lang = '';
      interimResults = false;
      continuous = false;
      maxAlternatives = 1;
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: ((ev: { error: string }) => void) | null = null;
      onresult: ((ev: { resultIndex: number; results: unknown[] }) => void) | null =
        null;
      start = () => {
        this.onstart?.();
        this.onresult?.({
          resultIndex: 0,
          results: [{ isFinal: true, 0: { transcript: 'Guayos Pro' } }],
        });
      };
      stop = () => {
        this.onend?.();
      };
      abort = () => {
        this.onend?.();
      };
    }
    (
      window as Window & { webkitSpeechRecognition?: unknown }
    ).webkitSpeechRecognition = FakeSpeechRecognition;

    await act(async () => {
      root?.unmount();
    });
    root = createRoot(host);
    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(SearchCommandOverlay, {
            isOpen: true,
            catalogProducts: PRODUCTS,
            recentSearches: [],
            unlockedCoupons: [],
            onClose: vi.fn(),
            onSelectSearch,
            onSelectProduct: vi.fn(),
            onSelectCategory: vi.fn(),
            onOpenOfficialStores: vi.fn(),
            onApplyCoupon: vi.fn(),
          })
        )
      );
    });

    const voiceBtn = host.querySelector(
      'button[aria-label*="Buscar por voz"]'
    ) as HTMLButtonElement | null;
    expect(voiceBtn).not.toBeNull();
    await act(async () => {
      voiceBtn?.click();
    });

    const updatedInput = host.querySelector(
      'input[type="text"]'
    ) as HTMLInputElement;
    expect(updatedInput.value).toBe('Guayos Pro');
    delete (window as Window & { webkitSpeechRecognition?: unknown })
      .webkitSpeechRecognition;
  });

  it('03 · VelozaFlashGrid y EditorialColumnsGrid permiten seleccionar swatches de variante y propagan variantId + feedback Agregar', async () => {
    const productWithVariants =
      PRODUCTS.find((p) => p.variants.length >= 2) ?? PRODUCTS[0];
    const secondVariant = productWithVariants.variants[1];
    const onQuickAdd = vi.fn();
    const onSelectProduct = vi.fn();
    const onToggleCompare = vi.fn();

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(VelozaFlashGrid, {
            products: [productWithVariants],
            catalogProducts: PRODUCTS,
            activeLabel: 'Selección',
            onSelectProduct,
            onQuickAdd,
            onToggleCompare,
            onResetToEditorial: vi.fn(),
          })
        )
      );
    });

    const swatchBtn = host.querySelector(
      `button[aria-label="Seleccionar variante ${secondVariant.label} de ${productWithVariants.shortLabel}"]`
    ) as HTMLButtonElement | null;
    expect(swatchBtn).not.toBeNull();

    await act(async () => {
      swatchBtn?.click();
    });
    expect(swatchBtn?.getAttribute('aria-pressed')).toBe('true');

    const addBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Agregar')
    ) as HTMLButtonElement | undefined;
    expect(addBtn).toBeDefined();
    expect(addBtn?.className).toContain('min-h-[44px]');

    await act(async () => {
      addBtn?.click();
    });
    expect(onQuickAdd).toHaveBeenCalledWith(
      productWithVariants.id,
      secondVariant.id
    );
    expect(host.textContent).toContain('✓ Agregado');

    expect(onSelectProduct).not.toHaveBeenCalled();

    const flashArticle = host.querySelector('article') as HTMLElement | null;
    await act(async () => {
      flashArticle?.click();
    });
    expect(onSelectProduct).toHaveBeenCalledTimes(1);
    expect(onSelectProduct).toHaveBeenCalledWith(
      productWithVariants.categoryId,
      productWithVariants.id,
      secondVariant.id
    );

    const titleHeading = host.querySelector('article h3') as HTMLElement | null;
    await act(async () => {
      titleHeading?.click();
    });
    expect(onSelectProduct).toHaveBeenCalledTimes(2);

    // EditorialColumnsGrid mantiene WCAG y cualquier parte de la tarjeta actúa como Explorar
    const onExploreCategory = vi.fn();
    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(EditorialColumnsGrid, {
            page: 1,
            catalogProducts: PRODUCTS,
            onPageChange: vi.fn(),
            onExploreCategory,
          })
        )
      );
    });
    expect(host.querySelectorAll('[role="button"] button')).toHaveLength(0);
    const firstColumnArticle = host.querySelector('article') as HTMLElement | null;
    await act(async () => {
      firstColumnArticle?.click();
    });
    expect(onExploreCategory).toHaveBeenCalledTimes(1);

    const exploreBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Explorar')
    );
    await act(async () => {
      exploreBtn?.click();
    });
    expect(onExploreCategory).toHaveBeenCalledTimes(2);
    expect(onExploreCategory.mock.calls[1]?.[2]).toBeTruthy();
  });

  it('04 · RecentlyViewedRail guarda máx 10 IDs sanitizados en localStorage y limpia historial', async () => {
    for (let i = 0; i < 12; i += 1) {
      const p = PRODUCTS[i % PRODUCTS.length];
      recordRecentlyViewed(`${p.id}\u0007`);
    }
    const stored = loadRecentlyViewedIds();
    expect(stored.length).toBeLessThanOrEqual(MAX_RECENTLY_VIEWED);
    expect(stored.every((id) => !id.includes('\u0007'))).toBe(true);

    clearRecentlyViewed();
    recordRecentlyViewed(PRODUCTS[0].id);
    recordRecentlyViewed(PRODUCTS[1].id);

    const onSelectProduct = vi.fn();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        React.createElement(RecentlyViewedRail, {
          catalogProducts: PRODUCTS,
          onSelectProduct,
        })
      );
    });

    const rail = host.querySelector('[data-testid="recently-viewed-rail"]');
    expect(rail).not.toBeNull();
    expect(rail?.textContent).toContain('Vistos recientemente');
    expect(host.querySelector('#recently-viewed-track')).toBeNull();

    const toggleBtn = Array.from(rail?.querySelectorAll('button') ?? []).find(
      (b) => b.textContent?.includes('Ver vistos')
    );
    expect(toggleBtn).toBeDefined();

    await act(async () => {
      toggleBtn?.click();
    });
    expect(host.querySelector('#recently-viewed-track')).not.toBeNull();

    const clearHistoryBtn = Array.from(rail?.querySelectorAll('button') ?? []).find(
      (b) => b.textContent?.includes('Limpiar historial')
    );
    expect(clearHistoryBtn).toBeDefined();

    await act(async () => {
      clearHistoryBtn?.click();
    });
    expect(host.querySelector('[data-testid="recently-viewed-rail"]')).toBeNull();
  });

  it('05 · QuickCompareBar aparece con 2–3 piezas, respeta safe-area-inset-bottom y abre modal comparador', async () => {
    const onOpenCompare = vi.fn();
    const onRemoveProduct = vi.fn();
    const onClear = vi.fn();

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    // Con 1 producto no se muestra la barra blanca flotante (requiere 2–3)
    await act(async () => {
      root?.render(
        React.createElement(QuickCompareBar, {
          products: [PRODUCTS[0]],
          onOpenCompare,
          onRemoveProduct,
          onClear,
        })
      );
    });
    expect(host.querySelector('[data-testid="quick-compare-bar"]')).toBeNull();

    await act(async () => {
      root?.render(
        React.createElement(QuickCompareBar, {
          products: PRODUCTS.slice(0, 3),
          onOpenCompare,
          onRemoveProduct,
          onClear,
        })
      );
    });

    const bar = host.querySelector('[data-testid="quick-compare-bar"]');
    expect(bar).not.toBeNull();
    expect(bar?.className).toContain('safe-area-inset-bottom');
    expect(bar?.textContent).toContain('Comparando 3/3 piezas');

    const compareNowBtn = Array.from(bar?.querySelectorAll('button') ?? []).find(
      (b) => b.textContent?.includes('Comparar ahora')
    );
    await act(async () => {
      compareNowBtn?.click();
    });
    expect(onOpenCompare).toHaveBeenCalledTimes(1);
  });

  it('06 · Puntos de cierre Fase 40: #wecom-pdp-opiniones scroll-mt-36, LiveSocialProofToast blanco/pausado y tabSyncBus anti-eco', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        React.createElement(ProductReviewsSection, {
          product: PRODUCTS[0],
          sectionId: 'wecom-pdp-opiniones',
          onOpenQuestion: vi.fn(),
        })
      );
    });

    const reviewsSection = host.querySelector('#wecom-pdp-opiniones');
    expect(reviewsSection?.className).toContain('scroll-mt-36');

    vi.useFakeTimers();
    await act(async () => {
      root?.render(
        React.createElement(LiveSocialProofToast, {
          paused: false,
          onSelectEvent: vi.fn(),
        })
      );
    });
    await act(async () => {
      vi.advanceTimersByTime(5200);
    });
    const toast = host.querySelector('[role="status"]');
    expect(toast).not.toBeNull();
    expect(toast?.className).toContain('bg-[#FFFFFF]/95');

    // Anti-eco estricto en tabSyncBus CACHE_UPDATED
    const bus = new TabSyncBus('wecom_test_phase43');
    const listener = vi.fn();
    bus.subscribe(listener);
    const busInternal = bus as unknown as { handleIncoming: (raw: unknown) => void };
    busInternal.handleIncoming({
      type: 'CACHE_UPDATED',
      senderId: bus.tabId,
      timestamp: Date.now(),
      meta: { domain: 'coupon', couponCode: 'WECOM30' },
    });
    expect(listener).not.toHaveBeenCalled();

    busInternal.handleIncoming({
      type: 'CACHE_UPDATED',
      senderId: 'other-tab-43',
      timestamp: Date.now(),
      meta: { domain: 'coupon', couponCode: 'WECOM30' },
    });
    expect(listener).toHaveBeenCalledTimes(1);
    bus.close();

    // Contrato documentado existe en raíz
    expect(
      fs.existsSync(path.resolve(process.cwd(), 'CONTRATO_STUDIO_A_GRAVITY.md'))
    ).toBe(true);
  });
});
