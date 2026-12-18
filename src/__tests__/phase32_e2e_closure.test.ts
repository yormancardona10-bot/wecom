import 'fake-indexeddb/auto';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomerOrdersView } from '../components/CustomerOrdersView';
import { exportOrdersCsv } from '../components/merchant/MerchantReportsView';
import { sanitizeDlpMessage } from '../components/MessagesCenterModal';
import {
  productToDbRecord,
  verifyAndReleaseEscrow,
  wecomDb,
  type DbOrderRecord,
} from '../db/wecomDb';
import { useAuthSession, type UseAuthSessionReturn } from '../hooks/useAuthSession';
import type { OfficialStoreId, Product } from '../types/store';
import { generateDeterministicPin } from '../utils/qrSvg';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('Fase 32 · Ciclo E2E Completo 24/24 sobre WecomVelozaDB v6', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(async () => {
    window.localStorage.clear();
    await Promise.all([
      wecomDb.users.clear(),
      wecomDb.stores.clear(),
      wecomDb.products.clear(),
      wecomDb.promotions.clear(),
      wecomDb.orders.clear(),
      wecomDb.conversations.clear(),
      wecomDb.messages.clear(),
    ]);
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

  it('ejecuta el ciclo completo: registro comercio -> publicación -> cupón -> recogida local -> DLP -> PIN Escrow -> CSV -> reorden', async () => {
    // 1. Registrar nuevo comercio en Antioquia (Envigado) y publicar pieza
    let authRef: UseAuthSessionReturn | null = null;
    function AuthHarness() {
      authRef = useAuthSession();
      return null;
    }

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root!.render(React.createElement(AuthHarness));
    });

    await act(async () => {
      await authRef!.registerMerchant({
        name: 'Valeria Montoya',
        email: 'valeria@atelieraburra.co',
        storeName: 'Atelier Aburrá',
        category: 'moda-atelier',
        municipality: 'Envigado',
        neighborhood: 'Jardines · Envigado',
        whatsapp: '+57 301 555 0199',
        dispatchPromise: 'Despacho mismo día (2–4 h)',
      });
    });

    const createdStore = (await wecomDb.stores.toArray()).find(
      (s) => s.name === 'Atelier Aburrá'
    );
    expect(createdStore).toBeDefined();
    const storeId = createdStore!.id as OfficialStoreId;

    const newProduct: Product = {
      id: 'aburra-lino-jacket',
      code: 'ABR-01',
      categoryId: 'moda-atelier',
      officialStoreId: storeId,
      name: 'Chaqueta Lino Aburrá',
      shortLabel: 'Chaqueta Lino',
      price: 220000,
      originalPrice: 260000,
      discountPercent: 15,
      rating: 4.9,
      reviewCount: 12,
      soldCount: 4,
      viewsCount: 45,
      image: '/placeholder.jpg',
      imageAlt: 'Chaqueta Lino Aburrá',
      description: 'Tejido fresco confeccionado en Envigado.',
      specs: ['100% Lino orgánico'],
      isFlashDeal: false,
      isTopSeller: true,
      variants: [
        { id: 'v-arena', label: 'Arena M', colorHex: '#D8CFC2', stock: 5 },
      ],
    };

    await wecomDb.products.put(productToDbRecord(newProduct, Date.now()));
    const storedProduct = await wecomDb.products.get(newProduct.id);
    expect(storedProduct?.officialStoreId).toBe(storeId);

    // 2. Crear cupón activo del comercio y aplicarlo al carrito
    await wecomDb.promotions.put({
      id: 'promo-aburra-10',
      storeId,
      code: 'ENVIGADO10',
      discountType: 'percent',
      value: 10,
      minOrderCop: 100000,
      active: true,
      description: '10% en Atelier Aburrá',
      createdAt: Date.now(),
    });

    const promo = await wecomDb.promotions
      .where('code')
      .equals('ENVIGADO10')
      .first();
    expect(promo?.active).toBe(true);

    const subtotalCop = newProduct.price;
    const discountCop =
      subtotalCop >= (promo?.minOrderCop ?? 0)
        ? Math.round((subtotalCop * (promo?.value ?? 0)) / 100)
        : 0;
    const shippingCop = 0; // Modalidad Recogida en local ($0 COP)
    const totalCop = subtotalCop - discountCop + shippingCop;
    expect(discountCop).toBe(22000);
    expect(totalCop).toBe(198000);

    // 3. Generar orden con Recogida en local ($0 COP) y PIN Escrow de 6 dígitos
    const orderId = 'WCM-E2E-3201';
    const deliveryPin = generateDeterministicPin(orderId);
    expect(deliveryPin).toMatch(/^\d{6}$/);

    const now = Date.now();
    const order: DbOrderRecord = {
      id: orderId,
      items: [
        {
          productName: newProduct.name,
          variantLabel: 'Arena M',
          quantity: 1,
          unitPriceCop: newProduct.price,
        },
      ],
      subtotalCop,
      discountCop,
      totalCop,
      couponCode: 'ENVIGADO10',
      paymentMethod: 'nequi_daviplata',
      customerCity: 'Envigado (Recogida en local)',
      createdAt: now,
      displayDate: '16/12/2026',
      escrowStatus: 'DELIVERY_PIN_READY',
      deliveryPin,
      escrowUpdatedAt: now,
      deliveryMode: 'store_pickup',
      officialStoreId: storeId,
      escrowHistory: [
        {
          status: 'HELD_IN_ESCROW',
          label: 'Pago en custodia',
          timestamp: now - 5000,
        },
        {
          status: 'DELIVERY_PIN_READY',
          label: 'Listo para entrega (PIN/QR)',
          timestamp: now,
        },
      ],
    };
    await wecomDb.orders.put(order);

    // 4. Enviar mensaje verificando filtro DLP
    const rawMsg =
      'Paso por Jardines, escríbeme al +57 301 555 0199 o entra a https://wa.me/573015550199';
    const dlp = sanitizeDlpMessage(rawMsg);
    expect(dlp.censored).toBe(true);
    expect(dlp.sanitized).not.toContain('301 555 0199');
    expect(dlp.sanitized).not.toContain('https://wa.me');

    await wecomDb.messages.add({
      conversationId: 'conv-e2e-32',
      sender: 'customer',
      body: dlp.sanitized,
      censored: dlp.censored,
      createdAt: Date.now(),
    });
    const savedMsgs = await wecomDb.messages
      .where('conversationId')
      .equals('conv-e2e-32')
      .toArray();
    expect(savedMsgs[0]?.censored).toBe(true);

    // 5. Validar PIN de 6 dígitos liberando Escrow + verificar CSV + CustomerOrdersView
    const release = await verifyAndReleaseEscrow(orderId, deliveryPin);
    expect(release.ok).toBe(true);

    const releasedOrder = await wecomDb.orders.get(orderId);
    expect(releasedOrder?.escrowStatus).toBe('RELEASED');

    const csv = exportOrdersCsv(releasedOrder ? [releasedOrder] : []);
    expect(csv).toContain(orderId);
    expect(csv).toContain('198000');
    expect(csv).toContain('Fondos liberados');

    const onReorder = vi.fn();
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
    expect(host.textContent).toContain(deliveryPin);

    const reorderBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Volver a pedir')
    );
    await act(async () => {
      reorderBtn?.click();
    });
    expect(onReorder).toHaveBeenCalledTimes(1);
    expect(onReorder.mock.calls[0]?.[0]?.[0]?.productName).toBe(newProduct.name);
  });
});
