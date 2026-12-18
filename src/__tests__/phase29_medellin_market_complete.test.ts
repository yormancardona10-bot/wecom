import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { exportOrdersCsv } from '../components/merchant/MerchantReportsView';
import { sanitizeDlpMessage } from '../components/MessagesCenterModal';
import { PRODUCTS } from '../data/catalog';
import {
  ensureCatalogSeeded,
  productToDbRecord,
  verifyAndReleaseEscrow,
  wecomDb,
  type DbOrderRecord,
} from '../db/wecomDb';
import { generateDeterministicPin } from '../utils/qrSvg';

describe('Fase 29 · Módulos Operativos feat/medellin-market', () => {
  beforeEach(async () => {
    await wecomDb.products.clear();
    await wecomDb.orders.clear();
    await wecomDb.promotions.clear();
    await wecomDb.conversations.clear();
    await wecomDb.messages.clear();
    await wecomDb.stores.clear();
  });

  it('17 · permite editar producto, alternar Activo/Pausado y Oferta Relámpago en wecomDb.products', async () => {
    await ensureCatalogSeeded();
    const base = PRODUCTS[0];
    const record = productToDbRecord(base, Date.now());
    await wecomDb.products.put(record);

    const updated = {
      ...record,
      name: `${base.name} · Edición Medellín`,
      priceCop: 199900,
      isActive: false,
      isFlashDeal: true,
      updatedAt: Date.now() + 10,
      productData: {
        ...base,
        name: `${base.name} · Edición Medellín`,
        price: 199900,
        isFlashDeal: true,
      },
    };
    await wecomDb.products.put(updated);

    const stored = await wecomDb.products.get(base.id);
    expect(stored).toBeDefined();
    expect(stored?.name).toContain('Edición Medellín');
    expect(stored?.priceCop).toBe(199900);
    expect(stored?.isActive).toBe(false);
    expect(stored?.isFlashDeal).toBe(true);
  });

  it('22 · crea y valida cupones de tienda en wecomDb.promotions con minOrderCop', async () => {
    await wecomDb.promotions.put({
      id: 'promo-med-1',
      storeId: 'studio-medellin',
      code: 'PROVENZA15',
      discountType: 'percent',
      value: 15,
      minOrderCop: 100000,
      active: true,
      description: '15% en Studio Medellín',
      createdAt: Date.now(),
    });

    const promo = await wecomDb.promotions
      .where('code')
      .equals('PROVENZA15')
      .first();

    expect(promo).toBeDefined();
    expect(promo?.active).toBe(true);
    expect(promo?.discountType).toBe('percent');
    expect(promo?.value).toBe(15);

    const subtotalEligible = 150000;
    const subtotalTooLow = 80000;
    expect(subtotalEligible >= (promo?.minOrderCop ?? 0)).toBe(true);
    expect(subtotalTooLow >= (promo?.minOrderCop ?? 0)).toBe(false);
  });

  it('19 · valida PIN de 6 dígitos y libera fondos Escrow en wecomDb.orders', async () => {
    const orderId = 'WCM-TEST-9001';
    const pin = generateDeterministicPin(orderId);
    const now = Date.now();

    const order: DbOrderRecord = {
      id: orderId,
      items: [
        {
          productName: 'Audífonos Studio ANC Pro',
          variantLabel: 'Obsidiana',
          quantity: 1,
          unitPriceCop: 129900,
        },
      ],
      subtotalCop: 129900,
      discountCop: 0,
      totalCop: 129900,
      couponCode: null,
      paymentMethod: 'pse',
      customerCity: 'Medellín',
      createdAt: now,
      displayDate: '16/12/2026',
      escrowStatus: 'DELIVERY_PIN_READY',
      deliveryPin: pin,
      escrowUpdatedAt: now,
      escrowHistory: [
        {
          status: 'HELD_IN_ESCROW',
          label: 'Pago en custodia',
          timestamp: now - 10000,
        },
        {
          status: 'DELIVERY_PIN_READY',
          label: 'Listo para entrega (PIN/QR)',
          timestamp: now,
        },
      ],
      officialStoreId: 'studio-medellin',
    };
    await wecomDb.orders.put(order);

    const wrongAttempt = await verifyAndReleaseEscrow(orderId, '000000');
    expect(wrongAttempt.ok).toBe(false);

    const validAttempt = await verifyAndReleaseEscrow(orderId, pin);
    expect(validAttempt.ok).toBe(true);

    const updated = await wecomDb.orders.get(orderId);
    expect(updated?.escrowStatus).toBe('RELEASED');
    expect(updated?.escrowHistory?.some((h) => h.status === 'RELEASED')).toBe(
      true
    );
  });

  it('20 · exportOrdersCsv genera CSV válido con encabezados y montos en COP', () => {
    const csv = exportOrdersCsv([
      {
        id: 'WCM-CSV-1',
        items: [
          {
            productName: 'Cafetera Espresso Compacta',
            variantLabel: 'Acero Mate',
            quantity: 1,
            unitPriceCop: 389900,
          },
        ],
        subtotalCop: 389900,
        discountCop: 38990,
        totalCop: 350910,
        couponCode: 'MED10',
        paymentMethod: 'nequi_daviplata',
        customerCity: 'Envigado',
        createdAt: Date.now(),
        displayDate: '16/12/2026',
        escrowStatus: 'RELEASED',
        deliveryPin: '123456',
      },
    ]);

    const lines = csv.trim().split('\n');
    expect(lines[0]).toContain('id,fecha,ciudad,metodo_pago,subtotal_cop');
    expect(lines[1]).toContain('WCM-CSV-1');
    expect(lines[1]).toContain('Envigado');
    expect(lines[1]).toContain('350910');
    expect(lines[1]).toContain('Cafetera Espresso Compacta');
  });

  it('24 · sanitizeDlpMessage censura teléfonos colombianos y enlaces externos', () => {
    const phoneRes = sanitizeDlpMessage(
      'Escríbeme al +57 300 412 8890 o al 3109876543 para cuadrar'
    );
    expect(phoneRes.censored).toBe(true);
    expect(phoneRes.sanitized).not.toContain('300 412 8890');
    expect(phoneRes.sanitized).not.toContain('3109876543');
    expect(phoneRes.sanitized).toContain('[dato protegido por Escrow]');

    const linkRes = sanitizeDlpMessage(
      'Mira el catálogo en https://wa.me/573001112233 o www.ejemplo.co'
    );
    expect(linkRes.censored).toBe(true);
    expect(linkRes.sanitized).not.toContain('https://');
    expect(linkRes.sanitized).not.toContain('www.ejemplo.co');

    const cleanRes = sanitizeDlpMessage(
      'Confirmar disponibilidad hoy en Provenza'
    );
    expect(cleanRes.censored).toBe(false);
    expect(cleanRes.sanitized).toBe(
      'Confirmar disponibilidad hoy en Provenza'
    );
  });
});
