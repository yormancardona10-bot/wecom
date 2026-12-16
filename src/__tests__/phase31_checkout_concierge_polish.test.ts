import 'fake-indexeddb/auto';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CartDrawer } from '../components/CartDrawer';
import {
  CheckoutFlowModal,
  type CheckoutCartLine,
} from '../components/CheckoutFlowModal';
import { HelpConciergeDrawer } from '../components/HelpConciergeDrawer';
import { PRODUCTS } from '../data/catalog';
import type { ConfirmedOrder } from '../types/store';
import { HELP_FAQ_ITEMS } from '../utils/helpFaq';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function withMotion(node: React.ReactElement) {
  return React.createElement(
    LazyMotion,
    { features: domAnimation },
    React.createElement(MotionConfig, { reducedMotion: 'user' }, node)
  );
}

function makeLine(quantity = 1): CheckoutCartLine {
  const product = PRODUCTS[0];
  const variant = product.variants[0];
  const unitPrice = product.price + (variant.priceDelta ?? 0);
  return {
    productId: product.id,
    variantId: variant.id,
    quantity,
    product,
    variant,
    unitPrice,
    lineTotal: unitPrice * quantity,
    priceLock: null,
  };
}

describe('Fase 31 · Polish de CartDrawer, CheckoutFlowModal y HelpConciergeDrawer', () => {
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
    document.body.innerHTML = '';
  });

  it('renderiza CartDrawer con barra de progreso COP, ítems 56x56 y CTA único Continuar al pago seguro', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const line = makeLine(1);
    const mockOrder: ConfirmedOrder = {
      orderNumber: 'WCM-3101',
      createdAt: '16/12/2026',
      items: [
        {
          productName: line.product.name,
          variantLabel: line.variant.label,
          quantity: 1,
          unitPrice: line.unitPrice,
        },
      ],
      subtotal: line.lineTotal,
      discountAmount: 0,
      shippingCost: 9900,
      total: line.lineTotal + 9900,
      couponCode: null,
      deliveryPin: '491827',
      customer: {
        fullName: 'Laura Gómez',
        phone: '3001234567',
        city: 'Medellín',
        address: 'Circular 73B # 39-18',
        paymentMethod: 'pse',
      },
    };

    await act(async () => {
      root?.render(
        withMotion(
          React.createElement(CartDrawer, {
            isOpen: true,
            cart: [line],
            subtotal: 55000,
            discountAmount: 5000,
            tier2DiscountAmount: 0,
            shippingCost: 9900,
            total: 59900,
            totalSavings: 5000,
            activeCoupon: null,
            couponEligible: false,
            streakCount: 1,
            mysteryBoxClaimed: false,
            mysteryGiftName: null,
            getRemainingStock: () => 5,
            onClose: vi.fn(),
            onUpdateQuantity: vi.fn(),
            onRemoveItem: vi.fn(),
            onQuickAddAddon: vi.fn(),
            onApplyCoupon: vi.fn(() => ({ ok: true, message: 'Aplicado' })),
            onRemoveCoupon: vi.fn(),
            onSubmitOrder: () => mockOrder,
            onTierCrossed: vi.fn(),
            onOpenMysteryBox: vi.fn(),
          })
        )
      );
      await new Promise((r) => setTimeout(r, 40));
    });

    expect(host.textContent).toContain('Tu Selección');
    expect(host.textContent).toContain('Faltan $25.000 COP para envío prioritario');
    expect(host.textContent).toContain('Ahorro aplicado');
    expect(host.textContent).toContain('Total estimado COP');
    expect(host.textContent).toContain('Continuar al pago seguro');
  });

  it('renderiza selector de modalidad Domicilio vs Recogida en local en CheckoutFlowModal', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const line = makeLine(1);
    await act(async () => {
      root?.render(
        withMotion(
          React.createElement(CheckoutFlowModal, {
            isOpen: true,
            cart: [line],
            subtotal: line.lineTotal,
            discountAmount: 0,
            tier2DiscountAmount: 0,
            activeCoupon: null,
            couponEligible: false,
            mysteryBoxClaimed: false,
            mysteryGiftName: null,
            defaultUserName: 'Valeria Ospina',
            defaultUserCity: 'Medellín',
            onClose: vi.fn(),
            onBackToCart: vi.fn(),
            onSubmitOrder: vi.fn(
              (): ConfirmedOrder => ({
                orderNumber: 'WCM-3102',
                createdAt: '16/12/2026',
                items: [],
                subtotal: line.lineTotal,
                discountAmount: 0,
                shippingCost: 0,
                total: line.lineTotal,
                couponCode: null,
                deliveryPin: '619204',
                customer: {
                  fullName: 'Valeria Ospina',
                  phone: '3001234567',
                  city: 'Medellín',
                  address: 'Studio Medellín · Laureles',
                  deliveryMode: 'store_pickup',
                  paymentMethod: 'pse',
                },
              })
            ),
          })
        )
      );
      await new Promise((r) => setTimeout(r, 40));
    });

    expect(host.textContent).toContain('1 · Entrega');
    expect(host.textContent).toContain('2 · Pago Escrow');
    expect(host.textContent).toContain('3 · Comprobante');
    expect(host.textContent).toContain('Domicilio urbano (Valle de Aburrá)');
    expect(host.textContent).toContain('Recogida en local · $0 COP');

    const pickupRadio = Array.from(
      host.querySelectorAll('[role="radio"]')
    ).find((el) => el.textContent?.includes('Recogida en local · $0 COP')) as
      | HTMLButtonElement
      | undefined;
    expect(pickupRadio).toBeDefined();

    await act(async () => {
      pickupRadio?.click();
      await new Promise((r) => setTimeout(r, 30));
    });

    expect(pickupRadio?.getAttribute('aria-checked')).toBe('true');
    expect(host.textContent).toContain('Punto de recogida en el Valle de Aburrá');
  });

  it('garantiza higiene tipográfica sin textos pegados tras punto, coma o dos puntos en helpFaq.ts', () => {
    const gluedPunctuation = /[.,:][A-Za-zÁÉÍÓÚáéíóúñÑ]/;
    for (const item of HELP_FAQ_ITEMS) {
      expect(item.title).not.toMatch(gluedPunctuation);
      expect(item.answer).not.toMatch(gluedPunctuation);
    }
  });

  it('renderiza HelpConciergeDrawer con pestañas Respuestas, Mis Órdenes y Garantía sin truncamiento', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        withMotion(
          React.createElement(HelpConciergeDrawer, {
            isOpen: true,
            initialTab: 'guarantee',
            onClose: vi.fn(),
          })
        )
      );
      await new Promise((r) => setTimeout(r, 40));
    });

    const tabs = Array.from(host.querySelectorAll('[role="tab"]'));
    expect(tabs).toHaveLength(3);
    expect(tabs.map((t) => t.textContent?.trim())).toEqual([
      'Respuestas',
      'Mis Órdenes',
      'Garantía',
    ]);
    for (const tab of tabs) {
      expect(tab.className).toContain('whitespace-nowrap');
      expect(tab.className).not.toContain('truncate');
    }

    const cta = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Abrir Órdenes y Mediación Escrow')
    );
    expect(cta).toBeDefined();
    expect(cta?.className).toContain('whitespace-normal');
  });
});
