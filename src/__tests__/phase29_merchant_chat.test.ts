import 'fake-indexeddb/auto';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CartDrawer } from '../components/CartDrawer';
import { CheckoutFlowModal } from '../components/CheckoutFlowModal';
import { MerchantWorkspaceView } from '../components/MerchantWorkspaceView';
import { MessagesCenterModal } from '../components/MessagesCenterModal';
import { PRODUCTS } from '../data/catalog';
import { dbRecordToProduct, ensureCatalogSeeded, wecomDb } from '../db/wecomDb';
import { filterCatalogProducts } from '../hooks/useStore';
import type { ConfirmedOrder } from '../types/store';
import {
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
  updateMerchantProduct,
  updateMerchantStoreProfile,
} from '../utils/merchantOps';
import { calculateCartTotals } from '../utils/pricing';
import { buildOrderReceiptHtml } from '../utils/receiptExport';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('Fase 29 — Hub Comerciante, Mensajería DLP, Entrega y Comprobante', () => {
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

  it('edita producto en wecomDb.products y controla visibilidad activo/pausado', async () => {
    const base = PRODUCTS[0];
    const edited = await updateMerchantProduct({
      id: base.id,
      name: 'Audífonos Studio ANC Edición Provenza',
      categoryId: base.categoryId,
      price: 164900,
      originalPrice: 249900,
      isFlashDeal: true,
      paused: false,
      variants: base.variants.map((v, idx) => ({
        ...v,
        stock: idx === 0 ? 14 : 6,
      })),
    });

    expect(edited).not.toBeNull();
    expect(edited?.name).toBe('Audífonos Studio ANC Edición Provenza');
    expect(edited?.price).toBe(164900);
    expect(edited?.variants[0].stock).toBe(14);

    const dbItem = await wecomDb.products.get(base.id);
    expect(dbRecordToProduct(dbItem!).price).toBe(164900);

    const toggled = await toggleProductPaused(base.id);
    expect(toggled?.paused).toBe(true);
    const catalogAfterPause = (await wecomDb.products.toArray()).map(dbRecordToProduct);
    expect(filterCatalogProducts('', 'all', catalogAfterPause, null).some((p) => p.id === base.id)).toBe(false);
  });

  it('crea cupón en wecomDb.promotions y lo aplica en carrito y CartDrawer', async () => {
    const promoRes = await createStorePromotion({
      storeId: 'studio-medellin',
      code: 'PROVENZA15',
      title: '15% OFF tienda Provenza',
      discountType: 'percent',
      value: 15,
      minOrderCop: 50000,
    });
    expect(promoRes.ok).toBe(true);

    const promos = await wecomDb.promotions.toArray();
    const totals = calculateCartTotals(
      [{ quantity: 1, unitPrice: 100000, unitOriginalPrice: 140000 }],
      'PROVENZA15',
      promos
    );
    expect(totals.couponEligible).toBe(true);
    expect(totals.discountAmount).toBe(15000);
    expect(totals.activeCoupon?.source).toBe('store');

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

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
              unitPrice: 100000,
              lineTotal: 100000,
            },
          ],
          subtotal: 100000,
          discountAmount: 15000,
          tier2DiscountAmount: 0,
          shippingCost: 0,
          total: 85000,
          totalSavings: 55000,
          activeCoupon: totals.activeCoupon,
          couponEligible: true,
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
          onSubmitOrder: vi.fn(),
          onTierCrossed: vi.fn(),
          onOpenMysteryBox: vi.fn(),
        })
      );
      await new Promise((r) => setTimeout(r, 80));
    });

    expect(container.textContent).toContain('PROVENZA15');
  });

  it('valida PIN Escrow en pedido entrante y muestra dirección en Valle de Aburrá en MerchantWorkspaceView', async () => {
    const order = await simulateIncomingOrder('Envigado', PRODUCTS[0]);
    expect(order.customerAddress).toContain('Envigado');
    expect(order.deliveryPin).toMatch(/^\d{6}$/);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        createElement(MerchantWorkspaceView, {
          authSession: null,
          initialTab: 'pedidos',
          onBackToStore: vi.fn(),
          onOpenPublish: vi.fn(),
          onOpenDashboardAnalytics: vi.fn(),
          onOpenMessages: vi.fn(),
        })
      );
    });

    for (let i = 0; i < 20; i += 1) {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 30));
      });
      if (container?.textContent?.includes(order.id)) {
        break;
      }
    }

    expect(container.textContent).toContain(order.id);
    expect(container.textContent).toContain('Valle de Aburrá');

    await advanceMerchantOrderStage(order.id);
    const wrongPin = await releaseMerchantOrderWithPin(order.id, '000000');
    expect(wrongPin.ok).toBe(false);

    const released = await releaseMerchantOrderWithPin(order.id, order.deliveryPin!);
    expect(released.ok).toBe(true);
    expect(released.order?.escrowStatus).toBe('RELEASED');
  });

  it('calcula reporte COP, exporta CSV seguro y actualiza perfil de tienda en wecomDb.stores', async () => {
    const now = Date.now();
    await wecomDb.orders.put({
      id: 'WCM-2901',
      items: [
        {
          productName: '=CMD|calc!A0 Pieza',
          variantLabel: 'Grafito',
          quantity: 2,
          unitPriceCop: 75000,
        },
      ],
      subtotalCop: 150000,
      discountCop: 15000,
      totalCop: 135000,
      couponCode: 'PROVENZA15',
      paymentMethod: 'pse',
      customerCity: 'Medellín',
      customerAddress: 'Circular 73B # 39-18, Laureles',
      createdAt: now - 1000,
      displayDate: '16/12/2026',
      escrowStatus: 'RELEASED',
      deliveryPin: '291045',
    });

    const allOrders = await wecomDb.orders.toArray();
    const report = computeSalesReport(allOrders, 'today', now);
    expect(report.ordersCount).toBe(1);
    expect(report.grossSalesCop).toBe(150000);
    expect(report.avgTicketCop).toBe(135000);

    const csv = buildOrdersReportCsv(report.orders, 'today');
    expect(csv).toContain('WCM-2901');
    expect(csv).toContain('TOTAL,today');
    expect(csv).not.toContain(',=CMD');

    const storeRes = await updateMerchantStoreProfile({
      id: 'studio-medellin',
      name: 'Studio Medellín Laureles',
      description: 'Laboratorio editorial Valle de Aburrá',
      categoryId: PRODUCTS[0].categoryId,
      city: 'Medellín',
      neighborhood: 'Laureles',
      address: 'Circular 73B # 39-18',
      whatsapp: '+57 314 785 2201',
      dispatchHours: 'Lun–Sáb 8:30 a.m. – 6:30 p.m.',
    });
    expect(storeRes.ok).toBe(true);
    const updatedStore = await wecomDb.stores.get('studio-medellin');
    expect(updatedStore?.name).toBe('Studio Medellín Laureles');
  });

  it('censura teléfonos/enlaces con filtro DLP en mensajería y genera comprobante descargable con QR y Recogida $0 COP', async () => {
    const dlp = sanitizeMessageWithDlp(
      'Llámame al +57 312 654 9870 o entra a https://pagos-externos.co',
      false
    );
    expect(dlp.sanitizedByDlp).toBe(true);
    expect(dlp.text).toContain('[protegido por Escrow]');
    expect(dlp.text).not.toContain('312 654 9870');
    expect(dlp.text).not.toContain('pagos-externos.co');

    await ensureDemoConversationsSeeded();
    const conv = await openOrCreateStoreConversation({
      storeId: 'studio-medellin',
      storeName: 'Studio Medellín',
      buyerId: 'buyer-29',
      buyerName: 'Mateo Londoño',
      productId: PRODUCTS[0].id,
    });
    const sent = await sendConversationMessage({
      conversationId: conv.id,
      senderRole: 'cliente',
      senderName: 'Mateo Londoño',
      rawText: 'Mi cel 300 123 4567 y www.externo.com',
    });
    expect(sent.sanitizedByDlp).toBe(true);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        createElement(MessagesCenterModal, {
          isOpen: true,
          authSession: null,
          catalogProducts: PRODUCTS,
          initialTarget: { storeId: 'studio-medellin', storeName: 'Studio Medellín' },
          onClose: vi.fn(),
        })
      );
    });

    for (let i = 0; i < 20; i += 1) {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 30));
      });
      if (container?.textContent?.includes('[protegido por Escrow]')) {
        break;
      }
    }

    expect(container.textContent).toContain('Mensajería Directa WECOM');
    expect(container.textContent).toContain('[protegido por Escrow]');

    // Verificar CheckoutFlowModal selector Recogida en local ($0 COP) y botón Guardar comprobante
    const mockOrder: ConfirmedOrder = {
      orderNumber: 'WCM-2999',
      createdAt: '16 dic 2026',
      items: [
        {
          productName: PRODUCTS[0].name,
          variantLabel: PRODUCTS[0].variants[0].label,
          quantity: 1,
          unitPrice: PRODUCTS[0].price,
        },
      ],
      subtotal: PRODUCTS[0].price,
      discountAmount: 0,
      shippingCost: 0,
      total: PRODUCTS[0].price,
      couponCode: null,
      deliveryPin: '619402',
      escrowStatus: 'HELD_IN_ESCROW',
      customer: {
        fullName: 'Sofía Vélez',
        phone: '310 555 0101',
        city: 'Medellín',
        address: 'Studio Medellín · Laureles',
        deliveryMode: 'recogida',
        paymentMethod: 'pse',
      },
    };

    await act(async () => {
      root?.render(
        createElement(CheckoutFlowModal, {
          isOpen: true,
          cart: [
            {
              productId: PRODUCTS[0].id,
              variantId: PRODUCTS[0].variants[0].id,
              quantity: 1,
              product: PRODUCTS[0],
              variant: PRODUCTS[0].variants[0],
              unitPrice: PRODUCTS[0].price,
              lineTotal: PRODUCTS[0].price,
            },
          ],
          subtotal: PRODUCTS[0].price,
          discountAmount: 0,
          tier2DiscountAmount: 0,
          activeCoupon: null,
          couponEligible: false,
          mysteryBoxClaimed: false,
          mysteryGiftName: null,
          onClose: vi.fn(),
          onBackToCart: vi.fn(),
          onSubmitOrder: () => mockOrder,
        })
      );
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(container.textContent).toContain('Domicilio urbano (Valle de Aburrá)');
    expect(container.textContent).toContain('Recogida en local · $0 COP');

    const receiptHtml = buildOrderReceiptHtml(mockOrder);
    expect(receiptHtml).toContain('WCM-2999');
    expect(receiptHtml).toContain('619402');
    expect(receiptHtml).toContain('<svg');
  });
});
