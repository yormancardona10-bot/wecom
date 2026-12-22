import 'fake-indexeddb/auto';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CategoryImmersionView } from '../components/CategoryImmersionView';
import { PRODUCTS } from '../data/catalog';
import { wecomDb } from '../db/wecomDb';
import { getOfficialStoreForProduct } from '../data/officialStores';
import {
  ABURRA_MUNICIPALITY_STORAGE_KEY,
  loadSavedMunicipality,
} from '../utils/pdpMetadata';
import { tabSyncBus } from '../utils/tabSyncBus';
import { runViewTransition } from '../utils/viewTransition';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function wrapMotion(node: React.ReactNode) {
  return React.createElement(
    LazyMotion,
    { features: domAnimation },
    React.createElement(MotionConfig, { reducedMotion: 'user' }, node)
  );
}

describe('Fase 40 · PDP Nivel Falabella Colombia, Carruseles Scroll Snap y Opiniones', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(async () => {
    window.localStorage.clear();
    await wecomDb.promotions.clear();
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
    window.localStorage.clear();
    await wecomDb.promotions.clear();
    vi.restoreAllMocks();
  });

  it('renderiza Buy Box Falabella, persiste municipio Aburrá y aplica cupón de wecomDb.promotions vía tabSyncBus', async () => {
    const product = PRODUCTS[0];
    const store = getOfficialStoreForProduct(product);

    await wecomDb.promotions.put({
      id: 'promo-fase40-test',
      storeId: store.id,
      code: 'MEDELLIN15',
      discountType: 'percent',
      value: 15,
      minOrderCop: 40000,
      active: true,
      createdAt: Date.now(),
    });

    const onApplyCoupon = vi.fn(() => ({
      ok: true,
      message: 'Cupón MEDELLIN15 aplicado.',
    }));
    const onOpenStorefront = vi.fn();
    const onOpenRewardsHub = vi.fn();
    const emitSpy = vi.spyOn(tabSyncBus, 'emit');

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(CategoryImmersionView, {
            categoryId: product.categoryId,
            initialProductId: product.id,
            catalogProducts: PRODUCTS,
            wishlist: [],
            compareIds: [],
            activeCouponCode: null,
            getRemainingStock: () => 5,
            onApplyCoupon,
            onOpenStorefront,
            onOpenRewardsHub,
            onBack: vi.fn(),
            onAddToCart: vi.fn(),
            onToggleWishlist: vi.fn(),
            onOpenCart: vi.fn(),
          })
        )
      );
      await new Promise((r) => setTimeout(r, 30));
    });

    await vi.waitFor(
      () => {
        expect(host?.textContent).toContain('MEDELLIN15');
      },
      { timeout: 2000 }
    );

    const text = host.textContent ?? '';
    expect(text).toContain('Vendido por');
    expect(text).toContain(store.name);
    expect(text).toContain('puntos WECOM');
    expect(text).toContain('Llega mañana');
    expect(text).toContain('Retira hoy');
    expect(text).toContain('Despacho a domicilio 24–48 h');
    expect(text).toContain('Retira tu compra hoy — $0 COP');
    expect(text).toContain('Stock en tienda');
    expect(text).toContain('MEDELLIN15');

    // Cambiar municipio logístico y verificar persistencia en localStorage
    const munSelect = host.querySelector(
      'select[aria-label="Municipio del Valle de Aburrá"]'
    ) as HTMLSelectElement | null;
    expect(munSelect).not.toBeNull();

    await act(async () => {
      if (munSelect) {
        munSelect.value = 'Envigado';
        munSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    expect(window.localStorage.getItem(ABURRA_MUNICIPALITY_STORAGE_KEY)).toBe(
      'Envigado'
    );
    expect(loadSavedMunicipality()).toBe('Envigado');

    // Aplicar cupón desde la píldora interactiva
    const applyBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Aplicar en bolsa')
    );
    expect(applyBtn).toBeDefined();
    await act(async () => {
      applyBtn?.click();
    });

    expect(onApplyCoupon).toHaveBeenCalledWith('MEDELLIN15');
    expect(host.textContent).toContain('¡Aplicado!');
    expect(emitSpy).toHaveBeenCalledWith(
      'CACHE_UPDATED',
      expect.objectContaining({
        meta: expect.objectContaining({
          domain: 'coupon',
          couponCode: 'MEDELLIN15',
        }),
      })
    );

    // Clic en "Vendido por [Tienda]" y "Ver opciones"
    const soldByBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Vendido por')
    );
    act(() => {
      soldByBtn?.click();
    });
    expect(onOpenStorefront).toHaveBeenCalledWith(store.id);

    const rewardsBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Ver opciones')
    );
    act(() => {
      rewardsBtn?.click();
    });
    expect(onOpenRewardsHub).toHaveBeenCalledTimes(1);
  });

  it('muestra Información adicional (Mostrar más/menos), tabla de Especificaciones, bloque legal Colombia y 3 carruseles Scroll Snap', async () => {
    const product = PRODUCTS[0];
    const onAddToCart = vi.fn();

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(CategoryImmersionView, {
            categoryId: product.categoryId,
            initialProductId: product.id,
            catalogProducts: PRODUCTS,
            wishlist: [],
            compareIds: [],
            getRemainingStock: () => 5,
            onBack: vi.fn(),
            onAddToCart,
            onToggleWishlist: vi.fn(),
            onOpenCart: vi.fn(),
          })
        )
      );
    });

    // Toggle Mostrar más / Mostrar menos
    const showMoreBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Mostrar más')
    );
    expect(showMoreBtn).toBeDefined();
    expect(showMoreBtn?.getAttribute('aria-expanded')).toBe('false');

    await act(async () => {
      showMoreBtn?.click();
    });
    expect(showMoreBtn?.getAttribute('aria-expanded')).toBe('true');
    expect(host.textContent).toContain('Mostrar menos');
    expect(host.textContent).toContain('Curaduría y control de calidad WECOM');

    // Tabla de Especificaciones 2 columnas (#F9FAFB / #FFFFFF)
    const tableRows = Array.from(host.querySelectorAll('table tr'));
    expect(tableRows.length).toBeGreaterThanOrEqual(7);
    expect(tableRows[0].className).toContain('bg-[#F9FAFB]');
    expect(tableRows[1].className).toContain('bg-[#FFFFFF]');
    const tableText = host.querySelector('table')?.textContent ?? '';
    expect(tableText).toContain('Marca / Taller');
    expect(tableText).toContain('Garantía');
    expect(tableText).toContain('Contenido del empaque');

    // Bloque legal Colombia: Devolver es fácil y gratis
    const returnsBlock = host.querySelector('#wecom-pdp-returns');
    expect(returnsBlock).not.toBeNull();
    expect(returnsBlock?.textContent).toContain('Devolver es fácil y gratis');
    expect(returnsBlock?.textContent).toContain('5 días hábiles de retracto legal');
    expect(returnsBlock?.textContent).toContain('Ley 1480 de 2011');
    expect(returnsBlock?.textContent).toContain('Ley 2439 de 2024');
    expect(returnsBlock?.textContent).toContain('30 días para devolución por garantía');

    // 3 Carruseles Scroll Snap
    const text = host.textContent ?? '';
    expect(text).toContain('Varias personas después miran');
    expect(text).toContain('Más opciones similares');
    expect(text).toContain('También podría interesarte');

    const snapTracks = host.querySelectorAll(
      '[data-testid="pdp-discovery-carousel"] .snap-x.snap-mandatory'
    );
    expect(snapTracks.length).toBe(3);

    const quickAddCarouselBtn = Array.from(
      snapTracks[0].querySelectorAll('button')
    ).find((b) => b.textContent?.includes('Agregar'));
    expect(quickAddCarouselBtn).toBeDefined();
    act(() => {
      quickAddCarouselBtn?.click();
    });
    expect(onAddToCart).toHaveBeenCalledTimes(1);
  });

  it('Opiniones de este producto filtra por estrellas, ordena y permite crear una reseña sanitizada', async () => {
    const product = PRODUCTS[0];

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        wrapMotion(
          React.createElement(CategoryImmersionView, {
            categoryId: product.categoryId,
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

    const reviewsSection = host.querySelector('#wecom-pdp-opiniones');
    expect(reviewsSection).not.toBeNull();
    expect(reviewsSection?.textContent).toContain('Opiniones de este producto');
    expect(reviewsSection?.textContent).toContain('Resumen automático de reseñas');
    expect(reviewsSection?.textContent).toContain('/ 5');

    // Filtrar por 5 ★
    const fiveStarBtn = Array.from(
      reviewsSection!.querySelectorAll('button')
    ).find((b) => b.textContent?.includes('5 ★'));
    expect(fiveStarBtn).toBeDefined();

    await act(async () => {
      fiveStarBtn?.click();
    });
    expect(fiveStarBtn?.getAttribute('aria-pressed')).toBe('true');
    expect(reviewsSection?.textContent).toContain('Mostrando opiniones de 5★');

    // Volver a todas y crear reseña nueva sanitizada
    const writeReviewBtn = Array.from(
      reviewsSection!.querySelectorAll('button')
    ).find((b) => b.textContent?.includes('Escribir opinión'));
    expect(writeReviewBtn).toBeDefined();

    await act(async () => {
      writeReviewBtn?.click();
    });

    const nameInput = reviewsSection!.querySelector(
      'input[placeholder="Ej. Juliana M."]'
    ) as HTMLInputElement | null;
    const commentBox = reviewsSection!.querySelector(
      'textarea'
    ) as HTMLTextAreaElement | null;
    const formEl = reviewsSection!.querySelector('form');

    expect(nameInput).not.toBeNull();
    expect(commentBox).not.toBeNull();
    expect(formEl).not.toBeNull();

    // Simular texto con caracteres de control para validar sanitización
    await act(async () => {
      if (nameInput) {
        const setter = Object.getOwnPropertyDescriptor(
          window.HTMLInputElement.prototype,
          'value'
        )?.set;
        setter?.call(nameInput, 'Sebastián P.\u0007');
        nameInput.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (commentBox) {
        const setter = Object.getOwnPropertyDescriptor(
          window.HTMLTextAreaElement.prototype,
          'value'
        )?.set;
        setter?.call(commentBox, 'Excelente sonido y entrega rápida.\u0000');
        commentBox.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });

    await act(async () => {
      formEl?.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
    });

    expect(reviewsSection?.textContent).toContain('Sebastián P.');
    expect(reviewsSection?.textContent).toContain(
      'Excelente sonido y entrega rápida.'
    );
  });

  it('runViewTransition ejecuta callback directamente en prefers-reduced-motion y sin startViewTransition', () => {
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: true,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    const spyReduced = vi.fn();
    const usedTransition = runViewTransition(spyReduced);
    expect(spyReduced).toHaveBeenCalledTimes(1);
    expect(usedTransition).toBe(false);

    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: originalMatchMedia,
    });

    const startSpy = vi.fn(() => {
      throw new Error('Unsupported');
    });
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      value: startSpy,
    });

    const spyFallback = vi.fn();
    const fallbackResult = runViewTransition(spyFallback);
    expect(spyFallback).toHaveBeenCalledTimes(1);
    expect(fallbackResult).toBe(false);
  });
});
