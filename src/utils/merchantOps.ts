import { CATEGORIES, formatCOP, PRODUCTS } from '../data/catalog';
import {
  dbRecordToProduct,
  ensureCatalogSeeded,
  ensureMarketplaceSeeded,
  productToDbRecord,
  slugifyStoreName,
  updateOrderEscrowStatus,
  verifyAndReleaseEscrow,
  wecomDb,
  type DbOrderRecord,
} from '../db/wecomDb';
import type {
  CategoryId,
  DbPromotionRecord,
  DbStoreRecord,
  EscrowStatus,
  Product,
  ProductVariant,
} from '../types/store';
import { generateDeterministicPin } from './qrSvg';

export interface EditProductPayload {
  id: string;
  name: string;
  categoryId: CategoryId;
  price: number;
  originalPrice: number;
  isFlashDeal: boolean;
  paused: boolean;
  variants: ProductVariant[];
}

export async function updateMerchantProduct(
  payload: EditProductPayload
): Promise<Product | null> {
  await ensureCatalogSeeded();
  const existingRecord = await wecomDb.products.get(payload.id);
  const baseProduct = existingRecord
    ? dbRecordToProduct(existingRecord)
    : PRODUCTS.find((p) => p.id === payload.id);
  if (!baseProduct) return null;

  const cleanName = payload.name.trim() || baseProduct.name;
  const safePrice = Math.max(1000, Math.round(payload.price));
  const safeOriginal = Math.max(safePrice, Math.round(payload.originalPrice));
  const discountPercent =
    safeOriginal > safePrice
      ? Math.min(
          85,
          Math.max(1, Math.round(((safeOriginal - safePrice) / safeOriginal) * 100))
        )
      : 0;

  const sanitizedVariants: ProductVariant[] = payload.variants.map((v) => ({
    ...v,
    label: v.label.trim() || 'Estándar',
    stock: Math.max(0, Math.round(v.stock)),
  }));

  const updatedProduct: Product = {
    ...baseProduct,
    name: cleanName,
    shortLabel:
      cleanName.length <= 28 ? cleanName : `${cleanName.slice(0, 26).trim()}…`,
    categoryId: payload.categoryId,
    price: safePrice,
    originalPrice: safeOriginal,
    discountPercent,
    isFlashDeal: payload.isFlashDeal,
    paused: payload.paused,
    variants: sanitizedVariants.length > 0 ? sanitizedVariants : baseProduct.variants,
  };

  await wecomDb.products.put(productToDbRecord(updatedProduct, Date.now()));
  return updatedProduct;
}

export async function toggleProductPaused(
  productId: string
): Promise<Product | null> {
  await ensureCatalogSeeded();
  const existingRecord = await wecomDb.products.get(productId);
  const baseProduct = existingRecord
    ? dbRecordToProduct(existingRecord)
    : PRODUCTS.find((p) => p.id === productId);
  if (!baseProduct) return null;

  const nextProduct: Product = {
    ...baseProduct,
    paused: !baseProduct.paused,
  };
  await wecomDb.products.put(productToDbRecord(nextProduct, Date.now()));
  return nextProduct;
}

export async function simulateIncomingOrder(
  city = 'Medellín',
  sampleProduct?: Product
): Promise<DbOrderRecord> {
  await ensureCatalogSeeded();
  const picked = sampleProduct ?? PRODUCTS[0];
  const variant = picked.variants[0];
  const now = Date.now();
  const num = Math.floor(5000 + (now % 4900));
  const orderId = `WCM-${num}`;
  const pin = generateDeterministicPin(orderId);
  const subtotalCop = picked.price;
  const discountCop = Math.round(subtotalCop * 0.1);
  const totalCop = Math.max(0, subtotalCop - discountCop);

  const record: DbOrderRecord = {
    id: orderId,
    items: [
      {
        productName: picked.name,
        variantLabel: variant?.label ?? 'Edición Estándar',
        quantity: 1,
        unitPriceCop: picked.price,
      },
    ],
    subtotalCop,
    discountCop,
    totalCop,
    couponCode: 'ABURRA10',
    paymentMethod: 'pse',
    customerCity: city,
    customerAddress: `Cra. 43A # 14-28 · ${city}, Valle de Aburrá`,
    deliveryMode: 'domicilio',
    createdAt: now,
    displayDate: new Date(now).toLocaleDateString('es-CO'),
    escrowStatus: 'HELD_IN_ESCROW',
    deliveryPin: pin,
    escrowUpdatedAt: now,
    escrowHistory: [
      {
        status: 'HELD_IN_ESCROW',
        label: 'Pedido recibido · Fondos protegidos en custodia Escrow',
        timestamp: now,
      },
    ],
  };

  await wecomDb.orders.put(record);
  await wecomDb.events.add({
    type: 'checkout_completed',
    amountCop: totalCop,
    meta: orderId,
    timestamp: now,
  });
  return record;
}

export function getNextOrderStage(current: EscrowStatus): EscrowStatus | null {
  switch (current) {
    case 'HELD_IN_ESCROW':
      return 'IN_TRANSIT';
    case 'IN_TRANSIT':
      return 'DELIVERY_PIN_READY';
    default:
      return null;
  }
}

export async function advanceMerchantOrderStage(
  orderId: string
): Promise<DbOrderRecord | null> {
  const existing = await wecomDb.orders.get(orderId);
  if (!existing) return null;
  const current = existing.escrowStatus ?? 'HELD_IN_ESCROW';
  const next = getNextOrderStage(current);
  if (!next) return existing;
  return updateOrderEscrowStatus(orderId, next);
}

export async function releaseMerchantOrderWithPin(
  orderId: string,
  pin: string
): Promise<{ ok: boolean; message: string; order?: DbOrderRecord }> {
  return verifyAndReleaseEscrow(orderId, pin);
}

export type ReportRangeId = 'today' | '7d' | '30d';

export interface MerchantSalesReport {
  range: ReportRangeId;
  orders: DbOrderRecord[];
  ordersCount: number;
  grossSalesCop: number;
  discountsCop: number;
  netSalesCop: number;
  avgTicketCop: number;
  releasedCount: number;
}

export function computeSalesReport(
  allOrders: DbOrderRecord[],
  range: ReportRangeId,
  now = Date.now()
): MerchantSalesReport {
  const dayMs = 24 * 60 * 60 * 1000;
  const cutoff =
    range === 'today'
      ? now - dayMs
      : range === '7d'
        ? now - 7 * dayMs
        : now - 30 * dayMs;

  const orders = allOrders.filter((o) => o.createdAt >= cutoff);
  const grossSalesCop = orders.reduce((acc, o) => acc + o.subtotalCop, 0);
  const discountsCop = orders.reduce((acc, o) => acc + o.discountCop, 0);
  const netSalesCop = orders.reduce((acc, o) => acc + o.totalCop, 0);
  const ordersCount = orders.length;
  const avgTicketCop =
    ordersCount > 0 ? Math.round(netSalesCop / ordersCount) : 0;
  const releasedCount = orders.filter(
    (o) => o.escrowStatus === 'RELEASED'
  ).length;

  return {
    range,
    orders,
    ordersCount,
    grossSalesCop,
    discountsCop,
    netSalesCop,
    avgTicketCop,
    releasedCount,
  };
}

/**
 * Escapa celdas CSV y neutraliza fórmulas (=, +, -, @, tab, cr) para prevenir
 * inyección de fórmulas al abrir el reporte en Excel o Google Sheets.
 */
export function escapeCsvCell(raw: string | number | null | undefined): string {
  const str = String(raw ?? '');
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

export function buildOrdersReportCsv(
  orders: DbOrderRecord[],
  range: ReportRangeId
): string {
  const headers = [
    'Orden',
    'Fecha',
    'Ciudad',
    'MetodoPago',
    'EstadoEscrow',
    'Cupon',
    'SubtotalCOP',
    'DescuentoCOP',
    'TotalCOP',
    'DetallePiezas',
  ];

  const rows = orders.map((o) => [
    o.id,
    o.displayDate,
    o.customerCity,
    o.paymentMethod,
    o.escrowStatus ?? 'HELD_IN_ESCROW',
    o.couponCode ?? '',
    o.subtotalCop,
    o.discountCop,
    o.totalCop,
    o.items.map((it) => `${it.quantity}x ${it.productName}`).join(' | '),
  ]);

  const summary = computeSalesReport(orders, range);
  const footerRow = [
    'TOTAL',
    range,
    '',
    '',
    `${summary.ordersCount} pedidos`,
    '',
    summary.grossSalesCop,
    summary.discountsCop,
    summary.netSalesCop,
    `Ticket promedio: ${formatCOP(summary.avgTicketCop)}`,
  ];

  return [headers, ...rows, footerRow]
    .map((cols) => cols.map((c) => escapeCsvCell(c)).join(','))
    .join('\r\n');
}

export function downloadOrdersReportCsv(
  orders: DbOrderRecord[],
  range: ReportRangeId
): string {
  const csv = buildOrdersReportCsv(orders, range);
  if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `wecom-reporte-${range}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  return csv;
}

export interface CreateStorePromotionInput {
  storeId: string;
  code: string;
  title?: string;
  discountType: 'percent' | 'fixed';
  value: number;
  minOrderCop: number;
  daysValid?: number;
}

export async function createStorePromotion(
  input: CreateStorePromotionInput
): Promise<{ ok: boolean; promotion?: DbPromotionRecord; error?: string }> {
  await ensureMarketplaceSeeded();
  const code = input.code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
  if (code.length < 3 || code.length > 18) {
    return {
      ok: false,
      error: 'El código debe tener entre 3 y 18 caracteres alfanuméricos.',
    };
  }
  const value = Math.round(input.value);
  if (input.discountType === 'percent' && (value < 5 || value > 80)) {
    return {
      ok: false,
      error: 'El porcentaje de descuento debe estar entre 5% y 80%.',
    };
  }
  if (input.discountType === 'fixed' && value < 5000) {
    return {
      ok: false,
      error: 'El descuento fijo mínimo es de $5.000 COP.',
    };
  }

  const existing = await wecomDb.promotions
    .where('code')
    .equals(code)
    .first();
  if (existing) {
    return {
      ok: false,
      error: `Ya existe un cupón con el código ${code}.`,
    };
  }

  const now = Date.now();
  const promo: DbPromotionRecord = {
    id: `promo-${slugifyStoreName(code)}-${now.toString(36).slice(-4)}`,
    storeId: input.storeId,
    code,
    title:
      input.title?.trim() ||
      (input.discountType === 'percent'
        ? `${value}% OFF en tienda`
        : `${formatCOP(value)} OFF en tienda`),
    discountType: input.discountType,
    value,
    minOrderCop: Math.max(0, Math.round(input.minOrderCop)),
    usageCount: 0,
    active: true,
    expiresAt: now + (input.daysValid ?? 30) * 86_400_000,
  };

  await wecomDb.promotions.put(promo);
  return { ok: true, promotion: promo };
}

export async function toggleStorePromotionActive(
  promoId: string
): Promise<DbPromotionRecord | null> {
  const existing = await wecomDb.promotions.get(promoId);
  if (!existing) return null;
  const updated: DbPromotionRecord = { ...existing, active: !existing.active };
  await wecomDb.promotions.put(updated);
  return updated;
}

export interface UpdateStoreProfileInput {
  id: string;
  name: string;
  description: string;
  categoryId: CategoryId;
  city: string;
  neighborhood: string;
  address: string;
  whatsapp: string;
  dispatchHours: string;
}

export async function updateMerchantStoreProfile(
  input: UpdateStoreProfileInput
): Promise<{ ok: boolean; store?: DbStoreRecord; error?: string }> {
  await ensureMarketplaceSeeded();
  const cleanName = input.name.trim();
  if (cleanName.length < 2) {
    return { ok: false, error: 'El nombre comercial es obligatorio.' };
  }
  const existing = await wecomDb.stores.get(input.id);
  const cat =
    CATEGORIES.find((c) => c.id === input.categoryId) ?? CATEGORIES[0];
  const now = Date.now();

  const updated: DbStoreRecord = {
    id: input.id,
    ownerUserId: existing?.ownerUserId ?? 'demo-merchant-01',
    slug: slugifyStoreName(cleanName),
    name: cleanName,
    description: input.description.trim() || existing?.description || '',
    categoryId: cat.id,
    city: input.city.trim() || 'Medellín',
    neighborhood: input.neighborhood.trim() || 'Laureles',
    address: input.address.trim() || existing?.address || '',
    whatsapp: input.whatsapp.trim() || existing?.whatsapp || '+57 314 785 2201',
    bannerAccent: cat.accentColor,
    rating: existing?.rating ?? 4.9,
    verified: existing?.verified ?? true,
    dispatchHours:
      input.dispatchHours.trim() ||
      existing?.dispatchHours ||
      'Lun–Sáb 9:00 a.m. – 6:30 p.m. · Despacho 24h',
    createdAt: existing?.createdAt ?? now,
  };

  await wecomDb.stores.put(updated);
  return { ok: true, store: updated };
}
