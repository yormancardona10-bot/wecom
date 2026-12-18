import 'fake-indexeddb/auto';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomerOrdersView } from '../components/CustomerOrdersView';
import { StorefrontView } from '../components/StorefrontView';
import { GeometricBrandMark } from '../components/ui/GeometricBrandMark';
import { wecomDb } from '../db/wecomDb';
import { useAuthSession, type UseAuthSessionReturn } from '../hooks/useAuthSession';
import { generateDeterministicPin } from '../utils/qrSvg';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('Fase 30 · Cierre Completo 24/24 Pantallas', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(async () => {
    window.localStorage.clear();
    await wecomDb.users.clear();
    await wecomDb.stores.clear();
    await wecomDb.orders.clear();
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
    vi.restoreAllMocks();
  });

  it('GeometricBrandMark renderiza SVG facetado para variantes W, M y V', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    for (const variant of ['W', 'M', 'V'] as const) {
      await act(async () => {
        root!.render(React.createElement(GeometricBrandMark, { variant, size: 48 }));
      });
      const svg = host.querySelector('svg');
      expect(svg).not.toBeNull();
      expect(svg?.getAttribute('aria-hidden')).toBe('true');
      const polygons = host.querySelectorAll('polygon');
      expect(polygons.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('useAuthSession.registerMerchant crea usuario en wecomDb.users y tienda en wecomDb.stores', async () => {
    let capturedAuth: UseAuthSessionReturn | null = null;
    function Harness() {
      capturedAuth = useAuthSession();
      return null;
    }

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root!.render(React.createElement(Harness));
    });

    expect(capturedAuth).not.toBeNull();

    await act(async () => {
      await capturedAuth!.registerMerchant({
        name: 'Santiago Vélez',
        email: 'santiago@tallerprovenza.co',
        storeName: 'Taller Provenza',
        category: 'moda-atelier',
        municipality: 'Envigado',
        neighborhood: 'Jardines · Calle 37 Sur',
        whatsapp: '+57 300 555 1234',
        dispatchPromise: 'Despacho mismo día (2–4 h)',
      });
    });

    const users = await wecomDb.users.toArray();
    const stores = await wecomDb.stores.toArray();
    expect(users.length).toBe(1);
    expect(users[0]?.role).toBe('merchant');
    expect(stores.some((s) => s.name === 'Taller Provenza' && s.municipality === 'Envigado')).toBe(
      true
    );
    const latestAuth = capturedAuth as UseAuthSessionReturn | null;
    expect(latestAuth?.isMerchant).toBe(true);
  });

  it('06 · StorefrontView renderiza tienda oficial, cupones activos y catálogo', async () => {
    await wecomDb.promotions.put({
      id: 'promo-sf-1',
      storeId: 'studio-medellin',
      code: 'ABURRA20',
      discountType: 'percent',
      value: 20,
      minOrderCop: 50000,
      active: true,
      description: '20% en Studio Medellín',
      createdAt: Date.now(),
    });

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root!.render(
        React.createElement(StorefrontView, {
          storeId: 'studio-medellin',
          onBackToStore: vi.fn(),
          onInspectProduct: vi.fn(),
          onAddToCart: vi.fn(),
          onOpenMessages: vi.fn(),
        })
      );
    });

    // Esperar a que useLiveQuery resuelva
    await act(async () => {
      await new Promise((r) => setTimeout(r, 60));
    });

    expect(host.textContent).toContain('Studio Medellín');
    expect(host.textContent).toContain('ABURRA20');
    expect(host.textContent).toContain('Escribir a la tienda');
  });

  it('11-12 · CustomerOrdersView muestra PIN Escrow y dispara onReorder al pulsar [ Volver a pedir ]', async () => {
    const orderId = 'WCM-ORD-30';
    const pin = generateDeterministicPin(orderId);
    await wecomDb.orders.put({
      id: orderId,
      items: [
        {
          productName: 'Audífonos Studio ANC Pro',
          variantLabel: 'Obsidiana',
          quantity: 2,
          unitPriceCop: 129900,
        },
      ],
      subtotalCop: 259800,
      discountCop: 0,
      totalCop: 259800,
      couponCode: null,
      paymentMethod: 'pse',
      customerCity: 'Medellín',
      createdAt: Date.now(),
      displayDate: '16/12/2026',
      escrowStatus: 'DELIVERY_PIN_READY',
      deliveryPin: pin,
      escrowUpdatedAt: Date.now(),
      escrowHistory: [
        {
          status: 'HELD_IN_ESCROW',
          label: 'Pago en custodia',
          timestamp: Date.now() - 5000,
        },
        {
          status: 'DELIVERY_PIN_READY',
          label: 'Listo para entrega (PIN/QR)',
          timestamp: Date.now(),
        },
      ],
    });

    const onReorder = vi.fn();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root!.render(
        React.createElement(CustomerOrdersView, {
          onBackToStore: vi.fn(),
          onReorder,
        })
      );
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 60));
    });

    expect(host.textContent).toContain(orderId);
    expect(host.textContent).toContain(pin);

    const reorderBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Volver a pedir')
    );
    expect(reorderBtn).toBeDefined();

    await act(async () => {
      reorderBtn?.click();
    });

    expect(onReorder).toHaveBeenCalledTimes(1);
    expect(onReorder.mock.calls[0]?.[0]?.[0]?.productName).toBe(
      'Audífonos Studio ANC Pro'
    );
  });
});
