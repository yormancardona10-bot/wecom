import 'fake-indexeddb/auto';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PRODUCTS } from '../data/catalog';
import { dbRecordToProduct, ensureCatalogSeeded, wecomDb } from '../db/wecomDb';
import { filterCatalogProducts } from '../hooks/useStore';
import type { ConfirmedOrder } from '../types/store';
import { calculateCheckoutShipping } from '../utils/checkout';
import {
  MERCHANT_QUICK_REPLIES,
  ensureDemoConversationsSeeded,
  openOrCreateStoreConversation,
  sanitizeMessageWithDlp,
  sendConversationMessage,
} from '../utils/merchantChat';
import {
  advanceMerchantOrderStage,
  buildOrdersReportCsv,
  computeSalesReport,
  createStorePromotion,
  releaseMerchantOrderWithPin,
  simulateIncomingOrder,
  toggleProductPaused,
  toggleStorePromotionActive,
  updateMerchantProduct,
  updateMerchantStoreProfile,
} from '../utils/merchantOps';
import { calculateCartTotals } from '../utils/pricing';
import { buildOrderReceiptHtml } from '../utils/receiptExport';
import { CartDrawer } from '../components/CartDrawer';
import { MessagesCenterModal } from '../components/MessagesCenterModal';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('Fase 27.3 — Mi Comercio, Mensajería DLP, Recogida $0 y Comprobante', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(async () => {
    await wecomDb.products.clear();
    await wecomDb.orders.clear();
    await wecomDb.promotions.clear();
    await wecomDb.conversations.clear();
    await wecomDb.messages.clear();
    await wecomDb.stores.clear();
    await ensureCatalogSeeded();
  });

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    if (container) {
      container.remove();
      container = null;
    }
  });

  it('17_Editar_producto: actualiza nombre, categoría, precio COP, stock por variante y pausa en Dexie', async () => {
    const target = PRODUCTS[0];
    const updated = await updateMerchantProduct({
      id: target.id,
      name: 'Audífonos Studio ANC Edición Envigado',
      categoryId: target.categoryId,
      price: 159900,
      originalPrice: 249900,
      isFlashDeal: true,
      paused: false,
      variants: target.variants.map((v, idx) => ({
        ...v,
        stock: idx === 0 ? 18 : 7,
      })),
    });

    expect(updated).not.toBeNull();
    expect(updated?.name).toBe('Audífonos Studio ANC Edición Envigado');
    expect(updated?.price).toBe(159900);
    expect(updated?.originalPrice).toBe(249900);
    expect(updated?.variants[0].stock).toBe(18);
    expect(updated?.isFlashDeal).toBe(true);

    const persisted = await wecomDb.products.get(target.id);
    expect(persisted).toBeDefined();
    const persistedProduct = dbRecordToProduct(persisted!);
    expect(persistedProduct.name).toBe('Audífonos Studio ANC Edición Envigado');
    expect(persistedProduct.price).toBe(159900);

    // Pausar producto y verificar que se oculta de la grilla pública
    const pausedProd = await toggleProductPaused(target.id);
    expect(pausedProd?.paused).toBe(true);

    const allDbProducts = (await wecomDb.products.toArray()).map(dbRecordToProduct);
    const visibleCatalog = filterCatalogProducts('', 'all', allDbProducts, null);
    expect(visibleCatalog.some((p) => p.id === target.id)).toBe(false);
  });

  it('22_Promociones + Carrito: crea cupones de tienda en Dexie, los aplica en calculateCartTotals y los muestra en CartDrawer', async () => {
    const pctRes = await createStorePromotion({
      storeId: 'store-laureles-01',
      code: 'LAURELES20',
      title: '20% OFF fin de semana',
      discountType: 'percent',
      value: 20,
      minOrderCop: 80000,
    });
    expect(pctRes.ok).toBe(true);
    expect(pctRes.promotion?.code).toBe('LAURELES20');

    const fixedRes = await createStorePromotion({
      storeId: 'store-laureles-01',
      code: 'MEDALLO15K',
      title: '$15.000 OFF directo',
      discountType: 'fixed',
      value: 15000,
      minOrderCop: 50000,
    });
    expect(fixedRes.ok).toBe(true);

    const storePromos = await wecomDb.promotions.toArray();
    const cartLines = [
      {
        quantity: 1,
        unitPrice: 120000,
        unitOriginalPrice: 160000,
      },
    ];

    const withPercent = calculateCartTotals(cartLines, 'LAURELES20', storePromos);
    expect(withPercent.couponEligible).toBe(true);
    expect(withPercent.discountAmount).toBe(24000);
    expect(withPercent.activeCoupon?.source).toBe('store');

    const withFixed = calculateCartTotals(cartLines, 'MEDALLO15K', storePromos);
    expect(withFixed.couponEligible).toBe(true);
    expect(withFixed.discountAmount).toBe(15000);

    // Pausar cupón desactiva su aplicación
    const pausedPromo = await toggleStorePromotionActive(pctRes.promotion!.id);
    expect(pausedPromo?.active).toBe(false);
    const afterPausePromos = await wecomDb.promotions.toArray();
    const afterPauseTotals = calculateCartTotals(
      cartLines,
      'LAURELES20',
      afterPausePromos
    );
    expect(afterPauseTotals.activeCoupon).toBeNull();
    expect(afterPauseTotals.discountAmount).toBe(0);

    // Verificar render del cupón activo en CartDrawer
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    const onApplyCoupon = vi.fn(() => ({ ok: true, message: 'Aplicado' }));
    await act(async () => {
      root?.render(
        createElement(CartDrawer, {
          isOpen: true,
          cart: [
            {
              productId: PRODUCTS[0].id,
              variantId: PRODUCTS[0].variants[0].id,
              quantity: 1,
              product: PRODUCTS[0],
              variant: PRODUCTS[0].variants[0],
              unitPrice: 120000,
              lineTotal: 120000,
            },
          ],
          subtotal: 120000,
          discountAmount: 0,
          tier2DiscountAmount: 0,
          shippingCost: 0,
          total: 120000,
          totalSavings: 0,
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
          onApplyCoupon,
          onRemoveCoupon: vi.fn(),
          onSubmitOrder: vi.fn(),
          onTierCrossed: vi.fn(),
          onOpenMysteryBox: vi.fn(),
        })
      );
      await new Promise((r) => setTimeout(r, 80));
    });

    const toggleCouponBtn = Array.from(
      container.querySelectorAll('button')
    ).find((b) => b.textContent?.includes('cupón de descuento'));
    expect(toggleCouponBtn).toBeDefined();

    await act(async () => {
      toggleCouponBtn?.click();
      await new Promise((r) => setTimeout(r, 80));
    });

    expect(container.textContent).toContain('MEDALLO15K');
  });

  it('19_Detalle_pedido: simula pedido entrante, avanza estado y valida PIN de 6 dígitos para liberar Escrow', async () => {
    const order = await simulateIncomingOrder('Envigado', PRODUCTS[0]);
    expect(order.escrowStatus).toBe('HELD_IN_ESCROW');
    expect(order.deliveryPin).toMatch(/^\d{6}$/);

    const inTransit = await advanceMerchantOrderStage(order.id);
    expect(inTransit?.escrowStatus).toBe('IN_TRANSIT');

    const ready = await advanceMerchantOrderStage(order.id);
    expect(ready?.escrowStatus).toBe('DELIVERY_PIN_READY');

    const invalidPin = await releaseMerchantOrderWithPin(order.id, '000000');
    expect(invalidPin.ok).toBe(false);

    const validRelease = await releaseMerchantOrderWithPin(
      order.id,
      order.deliveryPin!
    );
    expect(validRelease.ok).toBe(true);
    expect(validRelease.order?.escrowStatus).toBe('RELEASED');

    const persistedOrder = await wecomDb.orders.get(order.id);
    expect(persistedOrder?.escrowStatus).toBe('RELEASED');
  });

  it('20_Reportes + 21_Perfil_Tienda: calcula métricas COP, exporta CSV seguro contra fórmulas y actualiza perfil de tienda', async () => {
    const now = Date.now();
    await wecomDb.orders.bulkPut([
      {
        id: 'WCM-9001',
        items: [
          {
            productName: '=SUM(A1:A9) Pieza Test',
            variantLabel: 'Negro',
            quantity: 1,
            unitPriceCop: 100000,
          },
        ],
        subtotalCop: 100000,
        discountCop: 10000,
        totalCop: 90000,
        couponCode: 'ABURRA10',
        paymentMethod: 'pse',
        customerCity: 'Medellín',
        createdAt: now - 2 * 3600_000,
        displayDate: '16/12/2026',
        escrowStatus: 'RELEASED',
        deliveryPin: '123456',
      },
      {
        id: 'WCM-9002',
        items: [
          {
            productName: 'Chaqueta Impermeable Sabaneta',
            variantLabel: 'M',
            quantity: 1,
            unitPriceCop: 200000,
          },
        ],
        subtotalCop: 200000,
        discountCop: 20000,
        totalCop: 180000,
        couponCode: null,
        paymentMethod: 'nequi_daviplata',
        customerCity: 'Sabaneta',
        createdAt: now - 10 * 86_400_000,
        displayDate: '06/12/2026',
        escrowStatus: 'HELD_IN_ESCROW',
        deliveryPin: '654321',
      },
    ]);

    const allOrders = await wecomDb.orders.toArray();
    const todayReport = computeSalesReport(allOrders, 'today', now);
    expect(todayReport.ordersCount).toBe(1);
    expect(todayReport.grossSalesCop).toBe(100000);
    expect(todayReport.discountsCop).toBe(10000);
    expect(todayReport.avgTicketCop).toBe(90000);

    const monthReport = computeSalesReport(allOrders, '30d', now);
    expect(monthReport.ordersCount).toBe(2);
    expect(monthReport.grossSalesCop).toBe(300000);
    expect(monthReport.avgTicketCop).toBe(135000);

    const csv = buildOrdersReportCsv(monthReport.orders, '30d');
    expect(csv).toContain('Orden,Fecha,Ciudad');
    expect(csv).toContain('WCM-9001');
    expect(csv).toContain('TOTAL,30d');
    // Verifica neutralización de fórmula en CSV
    expect(csv).not.toContain(',=SUM(');

    const profileRes = await updateMerchantStoreProfile({
      id: 'store-laureles-01',
      name: 'Studio Laureles Editorial',
      description: 'Taller de audio y diseño urbano en el Valle de Aburrá.',
      categoryId: PRODUCTS[0].categoryId,
      city: 'Envigado',
      neighborhood: 'El Dorado',
      address: 'Cra 43A # 36 Sur-18',
      whatsapp: '+57 314 785 2201',
      dispatchHours: 'Lun–Sáb 9:00 a.m. – 7:00 p.m.',
    });
    expect(profileRes.ok).toBe(true);
    const savedStore = await wecomDb.stores.get('store-laureles-01');
    expect(savedStore?.name).toBe('Studio Laureles Editorial');
    expect(savedStore?.city).toBe('Envigado');
  });

  it('24_Conversacion: aplica filtro DLP en teléfonos y enlaces externos, persiste en Dexie y renderiza MessagesCenterModal', async () => {
    const dlpCheck = sanitizeMessageWithDlp(
      'Escríbeme al 310 555 0199 o entra a https://wa.me/573105550199 para pagar por fuera',
      false
    );
    expect(dlpCheck.sanitizedByDlp).toBe(true);
    expect(dlpCheck.text).toContain('[protegido por Escrow]');
    expect(dlpCheck.text).not.toContain('310 555 0199');
    expect(dlpCheck.text).not.toContain('wa.me');

    await ensureDemoConversationsSeeded();
    const conv = await openOrCreateStoreConversation({
      storeId: 'studio-medellin',
      storeName: 'Studio Medellín',
      buyerId: 'buyer-test',
      buyerName: 'Camila Mejía',
      productId: PRODUCTS[0].id,
    });

    const sent = await sendConversationMessage({
      conversationId: conv.id,
      senderRole: 'cliente',
      senderName: 'Camila Mejía',
      rawText: 'Mi cel es 311 444 9988 y mi link https://externo.co/pago',
    });

    expect(sent.ok).toBe(true);
    expect(sent.sanitizedByDlp).toBe(true);
    expect(sent.message?.text).toContain('[protegido por Escrow]');
    expect(sent.message?.text).not.toContain('311 444 9988');

    const dbMsgs = await wecomDb.messages
      .where('conversationId')
      .equals(conv.id)
      .toArray();
    expect(dbMsgs.some((m) => m.sanitizedByDlp)).toBe(true);

    // Renderizar MessagesCenterModal con rol comerciante para verificar respuestas rápidas
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        createElement(MessagesCenterModal, {
          isOpen: true,
          authSession: {
            userId: 'demo-merchant-01',
            fullName: 'Mateo Arango',
            email: 'comercio@wecom.co',
            role: 'comerciante',
            city: 'Medellín',
            phone: '+57 314 785 2201',
            neighborhood: 'Laureles',
            storeId: 'studio-medellin',
            storeName: 'Studio Medellín',
            loggedInAt: Date.now(),
          },
          catalogProducts: PRODUCTS,
          initialTarget: {
            storeId: 'studio-medellin',
            storeName: 'Studio Medellín',
          },
          onClose: vi.fn(),
        })
      );
    });

    for (let i = 0; i < 10; i += 1) {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 30));
      });
      if (container?.textContent?.includes('DLP activo')) {
        break;
      }
    }

    expect(container.textContent).toContain('Mensajería Directa WECOM');
    expect(container.textContent).toContain('[protegido por Escrow]');
    expect(container.textContent).toContain('DLP activo');
    expect(container.textContent).toContain(MERCHANT_QUICK_REPLIES[0].slice(0, 36));
  });

  it('08_Checkout Recogida ($0 COP) y 10_Confirmacion Comprobante escapado con QR y PIN', () => {
    const pickupEstimate = calculateCheckoutShipping(
      45000,
      null,
      'Medellín',
      'recogida'
    );
    expect(pickupEstimate.shippingCost).toBe(0);
    expect(pickupEstimate.unlockReason).toBe('local_pickup');

    const urbanEstimate = calculateCheckoutShipping(
      45000,
      null,
      'Medellín',
      'domicilio'
    );
    expect(urbanEstimate.shippingCost).toBeGreaterThan(0);

    const confirmedOrder: ConfirmedOrder = {
      orderNumber: 'WCM-7741',
      createdAt: '16/12/2026 10:30',
      items: [
        {
          productName: PRODUCTS[0].name,
          variantLabel: 'Azul Medianoche',
          quantity: 1,
          unitPrice: 129900,
        },
      ],
      subtotal: 129900,
      discountAmount: 15000,
      shippingCost: 0,
      total: 114900,
      couponCode: 'MEDALLO15K',
      deliveryPin: '849201',
      escrowStatus: 'HELD_IN_ESCROW',
      customer: {
        fullName: 'Ana <script>alert(1)</script> Ríos',
        phone: '310 888 7766',
        city: 'Envigado',
        address: 'Recogida en local — Envigado · Parque Principal',
        deliveryMode: 'recogida',
        paymentMethod: 'pse',
      },
    };

    const html = buildOrderReceiptHtml(confirmedOrder);
    expect(html).toContain('<svg');
    expect(html).toContain('849201');
    expect(html).toContain('Recogida en local ($0 COP)');
    expect(html).toContain('$0 COP');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});
