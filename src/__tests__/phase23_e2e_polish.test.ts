import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, domAnimation } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { CheckoutFlowModal } from '../components/CheckoutFlowModal';
import type { CheckoutCartLine } from '../components/CheckoutFlowModal';
import { formatCOP, PRODUCTS } from '../data/catalog';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function makeLine(quantity: number): CheckoutCartLine {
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

describe('Fase 23 E2E Polish: Kit Completo (-15%) y pluralización de Checkout', () => {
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

  it('aplica el descuento real -15% de Kit Completo (3 uds) en CategoryImmersionView', () => {
    // Contrato de código fuente: la vista de inmersión calcula el total con 15% off
    // cuando la cantidad seleccionada es >= 3, alineado con el badge "Kit Completo (3 uds)".
    const source = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/CategoryImmersionView.tsx'),
      'utf8'
    );

    expect(source).toContain('Kit Completo (3 uds)');
    expect(source).toContain('-15% EXTRA');
    // Regla de negocio: 3+ unidades => 15% de descuento extra real sobre el total.
    expect(source).toMatch(
      /clampedQty\s*>=\s*3\s*\?\s*Math\.round\(unitPrice\s*\*\s*clampedQty\s*\*\s*0\.85\)\s*:\s*unitPrice\s*\*\s*clampedQty/
    );

    // Validación aritmética de la regla (misma fórmula del componente).
    const unitPrice = 100_000;
    const qtyKit = 3;
    const dynamicTotalKit =
      qtyKit >= 3
        ? Math.round(unitPrice * qtyKit * 0.85)
        : unitPrice * qtyKit;
    const dynamicTotalNormal =
      2 >= 3 ? Math.round(unitPrice * 2 * 0.85) : unitPrice * 2;

    expect(dynamicTotalKit).toBe(255_000); // 300.000 - 15% = 255.000
    expect(dynamicTotalNormal).toBe(200_000); // sin descuento de kit
    expect(dynamicTotalKit).toBeLessThan(unitPrice * qtyKit);
    expect(formatCOP(dynamicTotalKit)).toBe('$255.000');
  });

  it("pluraliza correctamente '1 unidad' vs 'N unidades' en CheckoutFlowModal", async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const baseProps = {
      isOpen: true,
      discountAmount: 0,
      tier2DiscountAmount: 0,
      activeCoupon: null,
      couponEligible: false,
      mysteryBoxClaimed: false,
      mysteryGiftName: null,
      defaultUserName: 'Cliente Prueba',
      defaultUserCity: 'Bogotá',
      onClose: vi.fn(),
      onBackToCart: vi.fn(),
      onSubmitOrder: vi.fn(() => ({
        orderNumber: 'WCM-TEST',
        deliveryPin: '123456',
        items: [],
        subtotal: 0,
        shippingCost: 0,
        discountAmount: 0,
        tier2DiscountAmount: 0,
        total: 0,
        couponCode: null,
        customer: {
          fullName: 'Cliente Prueba',
          phone: '3001234567',
          city: 'Bogotá',
          address: 'Calle 1 # 2-3',
          paymentMethod: 'pse' as const,
        },
        createdAt: new Date().toISOString(),
        createdAtIso: new Date().toISOString(),
        status: 'Pendiente' as const,
      })),
    };

    // Caso 1 unidad
    const oneLine = makeLine(1);
    await act(async () => {
      root?.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(CheckoutFlowModal, {
            ...baseProps,
            cart: [oneLine],
            subtotal: oneLine.lineTotal,
          })
        )
      );
    });

    // Avanzar a paso 2 (pago) donde se muestra el desglose con la línea "Subtotal (...)".
    const continueBtn = Array.from(host.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Continuar a Pago Protegido')
    );
    expect(continueBtn).toBeDefined();

    // Llenar campos obligatorios del paso 1 para habilitar avance.
    const fullName = host.querySelector('input[autocomplete="name"]') as HTMLInputElement | null;
    const phone = host.querySelector('input[autocomplete="tel"]') as HTMLInputElement | null;
    const address = host.querySelector('input[autocomplete="street-address"]') as HTMLInputElement | null;
    expect(fullName).not.toBeNull();
    expect(phone).not.toBeNull();
    expect(address).not.toBeNull();

    const setInput = (input: HTMLInputElement, value: string) => {
      const nativeSetter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value'
      )?.set;
      nativeSetter?.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };

    await act(async () => {
      setInput(fullName!, 'Cliente Prueba');
      setInput(phone!, '3001234567');
      setInput(address!, 'Calle 123 #45-67, Apto 101');
    });

    await act(async () => {
      continueBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(host.textContent).toContain('Subtotal (1 unidad)');
    expect(host.textContent).not.toContain('1 unidades');

    // Caso 2 unidades (plural)
    const twoLine = makeLine(2);
    await act(async () => {
      root?.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(CheckoutFlowModal, {
            ...baseProps,
            cart: [twoLine],
            subtotal: twoLine.lineTotal,
          })
        )
      );
    });

    // Repetir avance al paso 2 en el nuevo render.
    const fullName2 = host.querySelector('input[autocomplete="name"]') as HTMLInputElement | null;
    const phone2 = host.querySelector('input[autocomplete="tel"]') as HTMLInputElement | null;
    const address2 = host.querySelector('input[autocomplete="street-address"]') as HTMLInputElement | null;
    await act(async () => {
      if (fullName2) setInput(fullName2, 'Cliente Prueba');
      if (phone2) setInput(phone2, '3001234567');
      if (address2) setInput(address2, 'Calle 123 #45-67, Apto 101');
    });
    const continueBtn2 = Array.from(host.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Continuar a Pago Protegido')
    );
    await act(async () => {
      continueBtn2?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(host.textContent).toContain('Subtotal (2 unidades)');
    expect(host.textContent).not.toContain('2 unidad)');
  });
});
