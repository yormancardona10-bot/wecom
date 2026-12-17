import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { PRODUCTS } from '../data/catalog';
import {
  clearAnalyticsData,
  ensureCatalogSeeded,
  restoreBaseCatalog24,
  seedScaledCatalog200,
  updateOrderEscrowStatus,
  verifyAndReleaseEscrow,
  wecomDb,
} from '../db/wecomDb';
import { recordOrderCompletedInDb } from '../utils/analytics';

describe('IndexedDB wecomDb: Escala +200 SKUs, telemetría y Escrow', () => {
  beforeEach(async () => {
    await clearAnalyticsData();
    await restoreBaseCatalog24();
  });

  it('siembra 24 SKUs base, escala a 200+ SKUs y restaura el catálogo base', async () => {
    await ensureCatalogSeeded();
    const initialCount = await wecomDb.products.count();
    expect(initialCount).toBe(PRODUCTS.length);

    const scaledCount = await seedScaledCatalog200();
    expect(scaledCount).toBeGreaterThanOrEqual(200);
    expect(await wecomDb.products.count()).toBe(scaledCount);

    const restoredCount = await restoreBaseCatalog24();
    expect(restoredCount).toBe(PRODUCTS.length);
    expect(await wecomDb.products.count()).toBe(PRODUCTS.length);
  });

  it('crea una orden en HELD_IN_ESCROW, valida PIN y libera fondos a RELEASED', async () => {
    const saved = await recordOrderCompletedInDb({
      orderNumber: 'WCM-9921',
      createdAt: '14 dic 2026',
      items: [
        {
          productName: 'Audífonos Inalámbricos Studio ANC Pro',
          variantLabel: 'Azul Medianoche',
          quantity: 1,
          unitPrice: 129900,
        },
      ],
      subtotal: 129900,
      discountAmount: 38970,
      shippingCost: 0,
      total: 90930,
      couponCode: 'WECOM30',
      customer: {
        fullName: 'Camila Restrepo',
        phone: '3001234567',
        city: 'Medellín',
        address: 'Calle 10 # 43A-20',
        paymentMethod: 'pse',
      },
    });

    expect(saved.escrowStatus).toBe('HELD_IN_ESCROW');
    expect(saved.deliveryPin).toMatch(/^\d{6}$/);

    const transit = await updateOrderEscrowStatus('WCM-9921', 'DELIVERY_PIN_READY');
    expect(transit?.escrowStatus).toBe('DELIVERY_PIN_READY');

    const badRelease = await verifyAndReleaseEscrow('WCM-9921', '000000');
    expect(badRelease.ok).toBe(false);

    const goodRelease = await verifyAndReleaseEscrow(
      'WCM-9921',
      saved.deliveryPin!
    );
    expect(goodRelease.ok).toBe(true);
    expect(goodRelease.order?.escrowStatus).toBe('RELEASED');

    const escrowEvents = await wecomDb.events
      .where('type')
      .equals('escrow_updated')
      .toArray();
    expect(escrowEvents.length).toBeGreaterThanOrEqual(2);
  });

  it('migra de forma idempotente un catálogo en caché parcial o desactualizado a los 78 SKUs', async () => {
    await wecomDb.products.clear();
    const staleSubset = PRODUCTS.slice(0, 12).map((p, idx) => ({
      id: p.id,
      code: p.code,
      category: p.categoryId,
      name: p.name,
      shortLabel: p.shortLabel,
      priceCop: p.price,
      originalPriceCop: p.originalPrice,
      discountPercent: p.discountPercent,
      page: 1 as const,
      image: idx === 0 ? '/stale-old-image.jpg' : p.image,
      isFlashDeal: p.isFlashDeal,
      isTopSeller: p.isTopSeller,
      updatedAt: Date.now() - 10000,
    }));
    await wecomDb.products.bulkPut([
      ...staleSubset,
      {
        id: 'custom-merchant-item-1',
        code: 'CST-001',
        category: 'moda-atelier',
        name: 'Producto Propio Comercio',
        shortLabel: 'Propio',
        priceCop: 89000,
        originalPriceCop: 109000,
        discountPercent: 18,
        page: 1,
        image: staleSubset[0].image,
        isFlashDeal: false,
        isTopSeller: false,
        updatedAt: Date.now(),
      },
    ]);

    await ensureCatalogSeeded();

    expect(await wecomDb.products.count()).toBe(PRODUCTS.length + 1);
    const updatedFirst = await wecomDb.products.get(PRODUCTS[0].id);
    expect(updatedFirst?.image).toBe(PRODUCTS[0].image);
    expect(updatedFirst?.productData?.segment).toBe(PRODUCTS[0].segment);
    expect(await wecomDb.products.get('custom-merchant-item-1')).toBeDefined();
  });
});
