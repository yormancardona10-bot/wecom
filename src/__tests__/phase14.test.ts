import 'fake-indexeddb/auto';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { LazyMotion, domAnimation } from 'motion/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@google/model-viewer', () => ({}));

import { CartDrawer } from '../components/CartDrawer';
import { CategoryImmersionView } from '../components/CategoryImmersionView';
import { EditorialColumnsGrid } from '../components/EditorialColumnsGrid';
import ProductStage3D from '../components/ProductStage3D';
import { PRODUCTS } from '../data/catalog';
import { ESCROW_STATUS_LABELS, formatEscrowStatusLabel } from '../utils/escrowLabels';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('Fase 14: Español Integral, Scroll Libre, Divulgación Progresiva y Showroom 3D', () => {
  let host: HTMLDivElement | null = null;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
  });

  afterEach(() => {
    if (host) {
      host.remove();
      host = null;
    }
    vi.restoreAllMocks();
  });

  it('EditorialColumnsGrid cambia entre secciones 01–04 y 05–08 al hacer scroll y por CTA explícito en español', () => {
    const root = createRoot(host!);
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
            onExploreCategory: vi.fn(),
            onToggleWishlist: vi.fn(),
            onToggleCompare: vi.fn(),
            onPageChange,
          })
        )
      );
    });

    const gridRoot = host!.firstElementChild;
    expect(gridRoot).not.toBeNull();

    // Disparar wheel hacia abajo en página 1 cambia a sección 2
    act(() => {
      gridRoot?.dispatchEvent(
        new WheelEvent('wheel', { deltaY: 160, bubbles: true })
      );
    });
    expect(onPageChange).toHaveBeenCalledWith(2);

    // En página 2, disparar wheel hacia arriba vuelve a sección 1 (tras pasar cooldown)
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 1000);
    act(() => {
      root.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(EditorialColumnsGrid, {
            page: 2,
            catalogProducts: PRODUCTS,
            wishlist: [],
            compareIds: [],
            onExploreCategory: vi.fn(),
            onToggleWishlist: vi.fn(),
            onToggleCompare: vi.fn(),
            onPageChange,
          })
        )
      );
    });

    act(() => {
      gridRoot?.dispatchEvent(
        new WheelEvent('wheel', { deltaY: -160, bubbles: true })
      );
    });
    expect(onPageChange).toHaveBeenCalledWith(1);

    // Etiquetas visibles 100% en español
    expect(host!.textContent).toContain('Explorar');
    expect(host!.textContent).not.toContain('Explore');
    expect(host!.textContent).not.toContain('Watchlist');

    // Botón explícito al pie de la grilla para volver a colecciones 01-04
    const prevPageBtn = Array.from(host!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Volver a colecciones 01–04')
    );
    expect(prevPageBtn).toBeDefined();

    act(() => {
      prevPageBtn?.click();
    });
    expect(onPageChange).toHaveBeenCalledTimes(3);

    act(() => {
      root.unmount();
    });
  });

  it('formatEscrowStatusLabel traduce todos los estados técnicos de Escrow a español natural', () => {
    expect(Object.keys(ESCROW_STATUS_LABELS)).toHaveLength(5);
    expect(formatEscrowStatusLabel('HELD_IN_ESCROW')).toBe('Pago en custodia');
    expect(formatEscrowStatusLabel('IN_TRANSIT')).toBe('En camino');
    expect(formatEscrowStatusLabel('DELIVERY_PIN_READY')).toBe(
      'Listo para entrega (PIN/QR)'
    );
    expect(formatEscrowStatusLabel('RELEASED')).toBe('Fondos liberados');
    expect(formatEscrowStatusLabel('DISPUTE_FROZEN')).toBe('En revisión');
  });

  it('CartDrawer + TieredRewardBar ocultan add-ons y cupones por defecto con patrón Baymard', () => {
    const root = createRoot(host!);
    const product = PRODUCTS[0];
    const variant = product.variants[0];

    act(() => {
      root.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(CartDrawer, {
            isOpen: true,
            cart: [
              {
                productId: product.id,
                variantId: variant.id,
                quantity: 1,
                product,
                variant,
                unitPrice: 49900,
                lineTotal: 49900,
                priceLock: {
                  tokenId: 'lock-test-1',
                  productId: product.id,
                  variantId: variant.id,
                  originalUnitPriceCop: product.price,
                  lockedUnitPriceCop: 49900,
                  discountPct: 20,
                  sellerName: 'Veloza Oficial',
                  createdAt: Date.now(),
                  expiresAt: Date.now() + 600_000,
                },
              },
            ],
            subtotal: 49900,
            discountAmount: 0,
            tier2DiscountAmount: 0,
            shippingCost: 12000,
            total: 61900,
            totalSavings: 0,
            activeCoupon: null,
            couponEligible: true,
            streakCount: 0,
            mysteryBoxClaimed: false,
            mysteryGiftName: null,
            getRemainingStock: () => 5,
            onClose: vi.fn(),
            onUpdateQuantity: vi.fn(),
            onRemoveItem: vi.fn(),
            onQuickAddAddon: vi.fn(),
            onApplyCoupon: vi.fn(() => ({ ok: true, message: 'Aplicado' })),
            onRemoveCoupon: vi.fn(),
            onSubmitOrder: vi.fn(),
            onTierCrossed: vi.fn(),
            onOpenMysteryBox: vi.fn(),
          })
        )
      );
    });

    // Etiqueta de precio protegido en español
    expect(host!.textContent).toContain('Precio protegido -20%');
    expect(host!.textContent).not.toContain('LOCK -20%');

    // Add-ons colapsados inicialmente
    const addonsToggle = Array.from(host!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Completar envío gratis / ver recomendados')
    );
    expect(addonsToggle).toBeDefined();
    expect(addonsToggle?.getAttribute('aria-expanded')).toBe('false');

    act(() => {
      addonsToggle?.click();
    });
    expect(addonsToggle?.getAttribute('aria-expanded')).toBe('true');

    // Cupón colapsado inicialmente tras el enlace "¿Tienes un cupón de descuento?"
    expect(host!.textContent).not.toContain('WECOM30');
    const couponToggle = Array.from(host!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('¿Tienes un cupón de descuento?')
    );
    expect(couponToggle).toBeDefined();

    act(() => {
      couponToggle?.click();
    });
    expect(host!.textContent).toContain('WECOM30');
    expect(host!.textContent).toContain('VELOZA35');
    expect(host!.textContent).toContain('ENVIOGRATIS');

    act(() => {
      root.unmount();
    });
  });

  it('CategoryImmersionView organiza descripción, especificaciones, envío/escrow y reseñas en 4 pestañas 1px y usa "Agregar a tu bolsa"', () => {
    const root = createRoot(host!);
    const onOpenBundleBuilder = vi.fn();

    act(() => {
      root.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(CategoryImmersionView, {
            categoryId: 'tech-core',
            catalogProducts: PRODUCTS,
            wishlist: [],
            compareIds: [],
            getRemainingStock: () => 6,
            onOpenBundleBuilder,
            onBack: vi.fn(),
            onAddToCart: vi.fn(),
            onToggleWishlist: vi.fn(),
            onOpenCart: vi.fn(),
          })
        )
      );
    });

    expect(host!.textContent).toContain('Agregar a tu bolsa');
    expect(host!.textContent).not.toContain('Drop in the basket');
    expect(host!.textContent).toContain(
      'Tienda Oficial · Envío 24-48h · Garantía WECOM'
    );

    const tabs = Array.from(host!.querySelectorAll('[role="tab"]'));
    expect(tabs).toHaveLength(4);
    expect(tabs.map((t) => t.textContent)).toEqual([
      'Descripción',
      'Especificaciones',
      'Envío y Escrow',
      'Reseñas y Preguntas',
    ]);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    act(() => {
      (tabs[2] as HTMLButtonElement).click();
    });
    expect(tabs[2].getAttribute('aria-selected')).toBe('true');
    expect(host!.textContent).toContain('Custodia Escrow WECOM');

    const bundleCta = Array.from(host!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Combinar en Set (-12%)')
    );
    expect(bundleCta).toBeDefined();

    act(() => {
      bundleCta?.click();
    });
    expect(onOpenBundleBuilder).toHaveBeenCalledTimes(1);

    act(() => {
      root.unmount();
    });
  });

  it('ProductStage3D ofrece 3 ambientes de luz, presets de cámara, zoom, acabado y hotspots 01/02 con cierre Escape', () => {
    const root = createRoot(host!);
    const showroomProduct = {
      ...PRODUCTS[0],
      model3dUrl: undefined,
    };

    act(() => {
      root.render(
        React.createElement(ProductStage3D, {
          product: showroomProduct,
          activeVariant: showroomProduct.variants[0],
          lightingMode: 'day',
          sizeScaleClass: 'scale-100',
        })
      );
    });

    // 3 ambientes de iluminación
    expect(host!.textContent).toContain('Estudio Día');
    expect(host!.textContent).toContain('Luz Cálida');
    expect(host!.textContent).toContain('Noche');

    // Acabado activo
    expect(host!.textContent).toContain(
      `Acabado: ${showroomProduct.variants[0].label}`
    );

    // Controles de cámara y zoom
    expect(host!.textContent).toContain('Frente');
    expect(host!.textContent).toContain('3/4');
    expect(host!.textContent).toContain('Perfil');
    expect(host!.textContent).toContain('Auto-giro 360°');
    expect(host!.textContent).toContain('1.0×');

    const zoomInBtn = host!.querySelector(
      'button[aria-label="Acercar vista 3D"]'
    ) as HTMLButtonElement | null;
    expect(zoomInBtn).not.toBeNull();
    act(() => {
      zoomInBtn?.click();
    });
    expect(host!.textContent).toContain('1.3×');

    // Hotspot 01 abre diálogo y Escape lo cierra
    const hotspotPin = host!.querySelector(
      'button[aria-label^="Punto clave 01"]'
    ) as HTMLButtonElement | null;
    expect(hotspotPin).not.toBeNull();

    act(() => {
      hotspotPin?.click();
    });
    expect(host!.querySelector('[role="dialog"]')).not.toBeNull();

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
      );
    });
    expect(host!.querySelector('[role="dialog"]')).toBeNull();

    act(() => {
      root.unmount();
    });
  });
});
