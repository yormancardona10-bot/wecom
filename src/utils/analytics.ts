import {
  ensureCatalogSeeded,
  wecomDb,
  type AnalyticsEventType,
  type DbOrderRecord,
} from '../db/wecomDb';
import type { CategoryId, ConfirmedOrder } from '../types/store';
import { generateDeterministicPin } from './qrSvg';

export interface TrackEventInput {
  type: AnalyticsEventType;
  productId?: string;
  category?: CategoryId;
  amountCop?: number;
  meta?: string;
}

export function trackEvent(input: TrackEventInput): void {
  if (typeof window === 'undefined') return;
  void (async () => {
    try {
      await ensureCatalogSeeded();
      await wecomDb.events.add({
        type: input.type,
        productId: input.productId,
        category: input.category,
        amountCop: input.amountCop,
        meta: input.meta,
        timestamp: Date.now(),
      });
    } catch {
      // No bloquear en modos incógnito o cuotas restringidas
    }
  })();
}

export async function recordOrderCompletedInDb(
  order: ConfirmedOrder
): Promise<DbOrderRecord> {
  await ensureCatalogSeeded();
  const now = Date.now();
  const pin = order.deliveryPin || generateDeterministicPin(order.orderNumber);
  const record: DbOrderRecord = {
    id: order.orderNumber,
    items: order.items.map((it) => ({
      productName: it.productName,
      variantLabel: it.variantLabel,
      quantity: it.quantity,
      unitPriceCop: it.unitPrice,
    })),
    subtotalCop: order.subtotal,
    discountCop: order.discountAmount,
    totalCop: order.total,
    couponCode: order.couponCode,
    paymentMethod: order.customer.paymentMethod,
    customerCity: order.customer.city,
    customerAddress: order.customer.address,
    deliveryMode: order.customer.deliveryMode ?? 'domicilio',
    createdAt: now,
    displayDate: order.createdAt,
    escrowStatus: order.escrowStatus ?? 'HELD_IN_ESCROW',
    deliveryPin: pin,
    escrowUpdatedAt: now,
    escrowHistory: [
      {
        status: order.escrowStatus ?? 'HELD_IN_ESCROW',
        label: 'Pago retenido en custodia Escrow WECOM',
        timestamp: now,
      },
    ],
  };

  await wecomDb.orders.put(record);
  await wecomDb.events.add({
    type: 'checkout_completed',
    amountCop: order.total,
    meta: order.orderNumber,
    timestamp: now,
  });
  return record;
}

export function trackOrderCompleted(order: ConfirmedOrder): void {
  if (typeof window === 'undefined') return;
  void recordOrderCompletedInDb(order).catch(() => {
    // No bloquear experiencia de checkout
  });
}

export async function syncLegacyOrdersToDexie(
  legacyOrders: ConfirmedOrder[]
): Promise<number> {
  if (legacyOrders.length === 0) return 0;
  await ensureCatalogSeeded();
  let migrated = 0;

  for (const ord of legacyOrders) {
    if (!ord?.orderNumber) continue;
    const existing = await wecomDb.orders.get(ord.orderNumber);
    if (!existing) {
      await recordOrderCompletedInDb(ord);
      migrated += 1;
    }
  }
  return migrated;
}

export function trackSearchLog(
  query: string,
  mode: 'text' | 'visual',
  resultsCount: number
): void {
  if (typeof window === 'undefined' || !query.trim()) return;
  void (async () => {
    try {
      await wecomDb.searchLogs.add({
        query: query.trim(),
        mode,
        resultsCount,
        timestamp: Date.now(),
      });
    } catch {
      // Ignorar errores en modo incógnito
    }
  })();
}
