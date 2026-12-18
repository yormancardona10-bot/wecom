import Dexie, { type EntityTable } from 'dexie';
import { CATEGORIES, PRODUCTS } from '../data/catalog';
import type {
  AiVideoModelId,
  AuthUserRecord,
  CategoryId,
  ChatMessageRecord,
  CheckoutPaymentMethod,
  ConversationRecord,
  DeliveryMode,
  EscrowHistoryEntry,
  EscrowStatus,
  OfficialStoreId,
  Product,
  StoreProfileRecord,
  StorePromotionRecord,
} from '../types/store';
import { OFFICIAL_STORES, getOfficialStoreForProduct } from '../data/officialStores';
import { generateDeterministicPin } from '../utils/qrSvg';
import { tabSyncBus } from '../utils/tabSyncBus';

export type AnalyticsEventType =
  | 'view_product'
  | 'add_to_cart'
  | 'coupon_applied'
  | 'game_played'
  | 'tryon_used'
  | 'visual_search'
  | 'checkout_completed'
  | 'negotiation_started'
  | 'price_lock_accepted'
  | 'escrow_updated'
  | 'bundle_added'
  | 'product_published';

export interface DbProductRecord {
  id: string;
  code: string;
  category: CategoryId;
  name: string;
  shortLabel: string;
  priceCop: number;
  originalPriceCop: number;
  discountPercent: number;
  page: 1 | 2;
  image: string;
  isFlashDeal: boolean;
  isTopSeller: boolean;
  isActive?: boolean;
  officialStoreId?: OfficialStoreId;
  promoVideoUrl?: string;
  promoVideoProvider?: AiVideoModelId;
  updatedAt: number;
  productData?: Product;
}

export interface DbAnalyticsEvent {
  id?: number;
  type: AnalyticsEventType;
  productId?: string;
  category?: CategoryId;
  amountCop?: number;
  meta?: string;
  timestamp: number;
}

export interface DbOrderItem {
  productName: string;
  variantLabel: string;
  quantity: number;
  unitPriceCop: number;
}

export interface DbOrderRecord {
  id: string;
  items: DbOrderItem[];
  subtotalCop: number;
  discountCop: number;
  totalCop: number;
  couponCode: string | null;
  paymentMethod: CheckoutPaymentMethod;
  customerCity: string;
  createdAt: number;
  displayDate: string;
  escrowStatus?: EscrowStatus;
  deliveryPin?: string;
  escrowUpdatedAt?: number;
  escrowHistory?: EscrowHistoryEntry[];
  deliveryMode?: DeliveryMode;
  officialStoreId?: OfficialStoreId;
}

export interface DbSearchLog {
  id?: number;
  query: string;
  mode: 'text' | 'visual';
  resultsCount: number;
  timestamp: number;
}

export interface DbFavoriteRecord {
  productId: string;
  priceAtSaveCop: number;
  savedAt: number;
}

class WecomVelozaDatabase extends Dexie {
  products!: EntityTable<DbProductRecord, 'id'>;
  events!: EntityTable<DbAnalyticsEvent, 'id'>;
  orders!: EntityTable<DbOrderRecord, 'id'>;
  searchLogs!: EntityTable<DbSearchLog, 'id'>;
  favorites!: EntityTable<DbFavoriteRecord, 'productId'>;
  stores!: EntityTable<StoreProfileRecord, 'id'>;
  promotions!: EntityTable<StorePromotionRecord, 'id'>;
  conversations!: EntityTable<ConversationRecord, 'id'>;
  messages!: EntityTable<ChatMessageRecord, 'id'>;
  users!: EntityTable<AuthUserRecord, 'id'>;

  constructor() {
    super('WecomVelozaDB');
    this.version(1).stores({
      products: 'id, category, priceCop, page, updatedAt',
      events: '++id, type, productId, category, amountCop, timestamp',
      orders: 'id, paymentMethod, createdAt, totalCop',
      searchLogs: '++id, query, mode, resultsCount, timestamp',
    });

    this.version(2)
      .stores({
        products: 'id, category, priceCop, page, isFlashDeal, updatedAt',
        events: '++id, type, productId, category, amountCop, timestamp',
        orders: 'id, paymentMethod, escrowStatus, createdAt, totalCop',
        searchLogs: '++id, query, mode, resultsCount, timestamp',
      })
      .upgrade((tx) => {
        return tx
          .table('orders')
          .toCollection()
          .modify((ord: DbOrderRecord) => {
            if (!ord.escrowStatus) {
              ord.escrowStatus = 'HELD_IN_ESCROW';
            }
            if (!ord.deliveryPin) {
              ord.deliveryPin = generateDeterministicPin(ord.id);
            }
            if (!ord.escrowUpdatedAt) {
              ord.escrowUpdatedAt = ord.createdAt;
            }
            if (!ord.escrowHistory) {
              ord.escrowHistory = [
                {
                  status: ord.escrowStatus,
                  label: 'Fondos protegidos en custodia Escrow',
                  timestamp: ord.createdAt,
                },
              ];
            }
          });
      });

    this.version(3).stores({
      products: 'id, category, priceCop, page, isFlashDeal, updatedAt',
      events: '++id, type, productId, category, amountCop, timestamp',
      orders: 'id, paymentMethod, escrowStatus, createdAt, totalCop',
      searchLogs: '++id, query, mode, resultsCount, timestamp',
      favorites: 'productId, priceAtSaveCop, savedAt',
    });

    this.version(4).stores({
      products:
        'id, category, priceCop, page, isFlashDeal, promoVideoProvider, updatedAt',
      events: '++id, type, productId, category, amountCop, timestamp',
      orders: 'id, paymentMethod, escrowStatus, createdAt, totalCop',
      searchLogs: '++id, query, mode, resultsCount, timestamp',
      favorites: 'productId, priceAtSaveCop, savedAt',
    });

    this.version(5).stores({
      products:
        'id, category, priceCop, page, isFlashDeal, promoVideoProvider, officialStoreId, isActive, updatedAt',
      events: '++id, type, productId, category, amountCop, timestamp',
      orders: 'id, paymentMethod, escrowStatus, officialStoreId, createdAt, totalCop',
      searchLogs: '++id, query, mode, resultsCount, timestamp',
      favorites: 'productId, priceAtSaveCop, savedAt',
      stores: 'id, municipality, updatedAt',
      promotions: 'id, storeId, code, active, createdAt',
      conversations: 'id, storeId, orderId, productId, updatedAt',
      messages: '++id, conversationId, sender, createdAt',
    });

    this.version(6).stores({
      products:
        'id, category, priceCop, page, isFlashDeal, promoVideoProvider, officialStoreId, isActive, updatedAt',
      events: '++id, type, productId, category, amountCop, timestamp',
      orders: 'id, paymentMethod, escrowStatus, officialStoreId, createdAt, totalCop',
      searchLogs: '++id, query, mode, resultsCount, timestamp',
      favorites: 'productId, priceAtSaveCop, savedAt',
      stores: 'id, municipality, updatedAt',
      promotions: 'id, storeId, code, active, createdAt',
      conversations: 'id, storeId, orderId, productId, updatedAt',
      messages: '++id, conversationId, sender, createdAt',
      users: 'id, email, role, storeId, createdAt',
    });
  }
}

export const wecomDb = new WecomVelozaDatabase();

const PAGE_BY_CATEGORY = new Map<CategoryId, 1 | 2>(
  CATEGORIES.map((c) => [c.id, c.page])
);

const BASE_PRODUCT_MAP = new Map<string, Product>(
  PRODUCTS.map((p) => [p.id, p])
);

export function productToDbRecord(
  p: Product,
  updatedAt = Date.now()
): DbProductRecord {
  return {
    id: p.id,
    code: p.code,
    category: p.categoryId,
    name: p.name,
    shortLabel: p.shortLabel,
    priceCop: p.price,
    originalPriceCop: p.originalPrice,
    discountPercent: p.discountPercent,
    page: PAGE_BY_CATEGORY.get(p.categoryId) ?? 1,
    image: p.image,
    isFlashDeal: p.isFlashDeal,
    isTopSeller: p.isTopSeller,
    isActive: true,
    officialStoreId: p.officialStoreId ?? getOfficialStoreForProduct(p).id,
    promoVideoUrl: p.promoVideoUrl,
    promoVideoProvider: p.promoVideoProvider,
    updatedAt,
    productData: p,
  };
}

export function dbRecordToProduct(record: DbProductRecord): Product {
  if (record.productData) {
    return {
      ...record.productData,
      promoVideoUrl:
        record.promoVideoUrl ?? record.productData.promoVideoUrl,
      promoVideoProvider:
        record.promoVideoProvider ?? record.productData.promoVideoProvider,
    };
  }
  const fallback = BASE_PRODUCT_MAP.get(record.id);
  if (fallback) return fallback;

  return {
    id: record.id,
    code: record.code,
    categoryId: record.category,
    name: record.name,
    shortLabel: record.shortLabel,
    price: record.priceCop,
    originalPrice: record.originalPriceCop,
    discountPercent: record.discountPercent,
    rating: 4.8,
    reviewCount: 48,
    soldCount: 120,
    viewsCount: 950,
    image: record.image,
    imageAlt: record.name,
    description: `${record.name} · Edición curada del catálogo WECOM.`,
    specs: ['Garantía Escrow WECOM', 'Despacho nacional asegurado'],
    isFlashDeal: record.isFlashDeal,
    isTopSeller: record.isTopSeller,
    promoVideoUrl: record.promoVideoUrl,
    promoVideoProvider: record.promoVideoProvider,
    variants: [
      {
        id: `${record.id}-v1`,
        label: 'Edición Estándar',
        colorHex: '#1C1917',
        stock: 9,
      },
    ],
  };
}

let seedPromise: Promise<void> | null = null;

export async function ensureCatalogSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      const existingCount = await wecomDb.products.count();
      if (existingCount >= PRODUCTS.length) return;

      const now = Date.now();
      const records = PRODUCTS.map((p) => productToDbRecord(p, now));
      await wecomDb.products.bulkPut(records);
    } catch {
      // Ignorar errores en modo privado estricto
    }
  })();
  return seedPromise;
}

const SCALED_EDITIONS = [
  { suffix: 'Edición Cuarzo', factor: 0.92, colorHex: '#D6D3D1', colorName: 'Cuarzo Arena' },
  { suffix: 'Serie Atelier', factor: 1.08, colorHex: '#1C1917', colorName: 'Carbón Mate' },
  { suffix: 'Lote Nocturno', factor: 1.04, colorHex: '#0F1D3A', colorName: 'Azul Noche' },
  { suffix: 'Cápsula Terracota', factor: 0.96, colorHex: '#C84B28', colorName: 'Terracota' },
  { suffix: 'Versión Studio', factor: 1.12, colorHex: '#1E3528', colorName: 'Verde Bosque' },
  { suffix: 'Edición Ligera', factor: 0.88, colorHex: '#78716C', colorName: 'Titanio Suave' },
  { suffix: 'Línea Mineral', factor: 1.02, colorHex: '#57534E', colorName: 'Basalto' },
  { suffix: 'Serie Numerada', factor: 1.15, colorHex: '#721829', colorName: 'Burdeos' },
];

export function generateScaledCatalog200(): Product[] {
  const scaled: Product[] = [...PRODUCTS];
  let seq = 101;

  for (const base of PRODUCTS) {
    for (let idx = 0; idx < SCALED_EDITIONS.length; idx++) {
      const ed = SCALED_EDITIONS[idx];
      const nextId = `${base.id}-sku-${seq}`;
      const price = Math.round((base.price * ed.factor) / 100) * 100;
      const originalPrice = Math.max(
        price + 10000,
        Math.round((base.originalPrice * ed.factor) / 100) * 100
      );
      const discountPercent = Math.max(
        10,
        Math.min(72, Math.round(((originalPrice - price) / originalPrice) * 100))
      );

      scaled.push({
        ...base,
        id: nextId,
        code: `WCM-${seq}`,
        name: `${base.shortLabel} · ${ed.suffix}`,
        shortLabel: `${base.shortLabel} ${ed.suffix.split(' ')[1] ?? idx + 1}`,
        price,
        originalPrice,
        discountPercent,
        rating: Number((4.6 + ((seq % 4) * 0.1)).toFixed(1)),
        reviewCount: 24 + (seq % 85),
        soldCount: 40 + (seq % 210),
        viewsCount: 400 + (seq % 1800),
        isFlashDeal: seq % 3 === 0,
        isTopSeller: seq % 4 === 0,
        variants: base.variants.map((v, vIdx) => ({
          ...v,
          id: `${nextId}-v${vIdx + 1}`,
          label: vIdx === 0 ? ed.colorName : v.label,
          colorHex: vIdx === 0 ? ed.colorHex : v.colorHex,
          stock: 4 + ((seq + vIdx) % 9),
        })),
      });
      seq += 1;
    }
  }

  return scaled;
}

export async function seedScaledCatalog200(): Promise<number> {
  const scaledProducts = generateScaledCatalog200();
  const now = Date.now();
  const records = scaledProducts.map((p) => productToDbRecord(p, now));
  await wecomDb.products.clear();
  await wecomDb.products.bulkPut(records);
  return records.length;
}

export async function restoreBaseCatalog24(): Promise<number> {
  const now = Date.now();
  const records = PRODUCTS.map((p) => productToDbRecord(p, now));
  await wecomDb.products.clear();
  await wecomDb.products.bulkPut(records);
  return records.length;
}

export async function saveProductPromoVideo(
  product: Product,
  promoVideoUrl: string,
  promoVideoProvider: AiVideoModelId
): Promise<Product> {
  const updatedProduct: Product = {
    ...product,
    promoVideoUrl,
    promoVideoProvider,
  };
  try {
    await ensureCatalogSeeded();
    const existing = await wecomDb.products.get(product.id);
    const base = existing ? dbRecordToProduct(existing) : product;
    const merged: Product = {
      ...base,
      ...updatedProduct,
      promoVideoUrl,
      promoVideoProvider,
    };
    await wecomDb.products.put(productToDbRecord(merged, Date.now()));
    await wecomDb.events.add({
      type: 'product_published',
      productId: product.id,
      category: product.categoryId,
      amountCop: product.price,
      meta: `promo-video:${promoVideoProvider}`,
      timestamp: Date.now(),
    });
    return merged;
  } catch {
    return updatedProduct;
  }
}

export async function upsertPublishedProduct(product: Product): Promise<void> {
  await ensureCatalogSeeded();
  const now = Date.now();
  await wecomDb.products.put(productToDbRecord(product, now));
  await wecomDb.events.add({
    type: 'product_published',
    productId: product.id,
    category: product.categoryId,
    amountCop: product.price,
    meta: product.code,
    timestamp: now,
  });
}

const ESCROW_STAGE_LABELS: Record<EscrowStatus, string> = {
  HELD_IN_ESCROW: 'Pago retenido en custodia Escrow WECOM',
  IN_TRANSIT: 'Paquete despachado en ruta nacional',
  DELIVERY_PIN_READY: 'En punto de entrega · PIN y QR listos para validar',
  RELEASED: 'PIN verificado · Fondos liberados al taller curado',
  DISPUTE_FROZEN: 'Disputa abierta · Fondos congelados por mediación',
};

export async function updateOrderEscrowStatus(
  orderId: string,
  nextStatus: EscrowStatus,
  customNote?: string
): Promise<DbOrderRecord | null> {
  const existing = await wecomDb.orders.get(orderId);
  if (!existing) return null;

  const now = Date.now();
  const pin = existing.deliveryPin || generateDeterministicPin(existing.id);
  const history = [...(existing.escrowHistory ?? [])];
  history.push({
    status: nextStatus,
    label: customNote ?? ESCROW_STAGE_LABELS[nextStatus],
    timestamp: now,
  });

  const updated: DbOrderRecord = {
    ...existing,
    deliveryPin: pin,
    escrowStatus: nextStatus,
    escrowUpdatedAt: now,
    escrowHistory: history,
  };

  await wecomDb.orders.put(updated);
  tabSyncBus.emit('CACHE_UPDATED', {
    table: 'orders',
    action: 'updating',
    meta: { domain: 'escrow', orderId, status: nextStatus },
  });
  await wecomDb.events.add({
    type: 'escrow_updated',
    meta: `${orderId}:${nextStatus}`,
    timestamp: now,
  });
  return updated;
}

export async function verifyAndReleaseEscrow(
  orderId: string,
  enteredPin: string
): Promise<{ ok: boolean; message: string; order?: DbOrderRecord }> {
  const existing = await wecomDb.orders.get(orderId);
  if (!existing) {
    return { ok: false, message: 'No encontramos esa orden en IndexedDB.' };
  }

  const expectedPin = existing.deliveryPin || generateDeterministicPin(existing.id);
  if (enteredPin.trim() !== expectedPin) {
    return {
      ok: false,
      message: 'El PIN ingresado no coincide con el código de entrega Escrow.',
    };
  }

  const updated = await updateOrderEscrowStatus(
    orderId,
    'RELEASED',
    `PIN ${expectedPin} validado · Fondos liberados al vendedor`
  );
  return {
    ok: true,
    message: 'Entrega confirmada. Escrow liberado exitosamente.',
    order: updated ?? undefined,
  };
}

export async function seedDemoAnalytics(): Promise<void> {
  try {
    await ensureCatalogSeeded();
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    const demoOrders: DbOrderRecord[] = [
      {
        id: 'WCM-4812',
        items: [
          {
            productName: 'Audífonos Inalámbricos Studio ANC Pro',
            variantLabel: 'Azul Medianoche',
            quantity: 1,
            unitPriceCop: 129900,
          },
          {
            productName: 'Gafas Solis Acetato Italiano Carey',
            variantLabel: 'Carey Ámbar',
            quantity: 1,
            unitPriceCop: 79900,
          },
        ],
        subtotalCop: 209800,
        discountCop: 62940,
        totalCop: 146860,
        couponCode: 'WECOM30',
        paymentMethod: 'contraentrega',
        customerCity: 'Medellín',
        createdAt: now - 5 * dayMs,
        displayDate: new Date(now - 5 * dayMs).toLocaleDateString('es-CO'),
        escrowStatus: 'RELEASED',
        deliveryPin: generateDeterministicPin('WCM-4812'),
        escrowUpdatedAt: now - 3 * dayMs,
        escrowHistory: [
          {
            status: 'HELD_IN_ESCROW',
            label: ESCROW_STAGE_LABELS.HELD_IN_ESCROW,
            timestamp: now - 5 * dayMs,
          },
          {
            status: 'DELIVERY_PIN_READY',
            label: ESCROW_STAGE_LABELS.DELIVERY_PIN_READY,
            timestamp: now - 4 * dayMs,
          },
          {
            status: 'RELEASED',
            label: ESCROW_STAGE_LABELS.RELEASED,
            timestamp: now - 3 * dayMs,
          },
        ],
      },
      {
        id: 'WCM-4895',
        items: [
          {
            productName: 'Cafetera Espresso Barista Terracota 20 Bar',
            variantLabel: 'Terracota Mate',
            quantity: 1,
            unitPriceCop: 389900,
          },
        ],
        subtotalCop: 389900,
        discountCop: 38990,
        totalCop: 350910,
        couponCode: 'VELOZA20',
        paymentMethod: 'pse',
        customerCity: 'Bogotá',
        createdAt: now - 3 * dayMs,
        displayDate: new Date(now - 3 * dayMs).toLocaleDateString('es-CO'),
        escrowStatus: 'DELIVERY_PIN_READY',
        deliveryPin: generateDeterministicPin('WCM-4895'),
        escrowUpdatedAt: now - dayMs,
        escrowHistory: [
          {
            status: 'HELD_IN_ESCROW',
            label: ESCROW_STAGE_LABELS.HELD_IN_ESCROW,
            timestamp: now - 3 * dayMs,
          },
          {
            status: 'IN_TRANSIT',
            label: ESCROW_STAGE_LABELS.IN_TRANSIT,
            timestamp: now - 2 * dayMs,
          },
          {
            status: 'DELIVERY_PIN_READY',
            label: ESCROW_STAGE_LABELS.DELIVERY_PIN_READY,
            timestamp: now - dayMs,
          },
        ],
      },
      {
        id: 'WCM-4931',
        items: [
          {
            productName: 'WECOM Chrono Watch Inteligente',
            variantLabel: '45mm',
            quantity: 1,
            unitPriceCop: 149900,
          },
          {
            productName: 'Organizadores Modulares de Escritorio × 4',
            variantLabel: 'Grafito Mate',
            quantity: 2,
            unitPriceCop: 38900,
          },
        ],
        subtotalCop: 227700,
        discountCop: 68310,
        totalCop: 159390,
        couponCode: 'WECOM30',
        paymentMethod: 'contraentrega',
        customerCity: 'Cali',
        createdAt: now - 1 * dayMs,
        displayDate: new Date(now - 1 * dayMs).toLocaleDateString('es-CO'),
        escrowStatus: 'IN_TRANSIT',
        deliveryPin: generateDeterministicPin('WCM-4931'),
        escrowUpdatedAt: now - 12 * 3600 * 1000,
        escrowHistory: [
          {
            status: 'HELD_IN_ESCROW',
            label: ESCROW_STAGE_LABELS.HELD_IN_ESCROW,
            timestamp: now - 1 * dayMs,
          },
          {
            status: 'IN_TRANSIT',
            label: ESCROW_STAGE_LABELS.IN_TRANSIT,
            timestamp: now - 12 * 3600 * 1000,
          },
        ],
      },
      {
        id: 'WCM-4974',
        items: [
          {
            productName: 'Tenis Bajos Court en Gamuza & Cuero',
            variantLabel: 'Talla 41',
            quantity: 1,
            unitPriceCop: 169900,
          },
        ],
        subtotalCop: 169900,
        discountCop: 16990,
        totalCop: 152910,
        couponCode: null,
        paymentMethod: 'pse',
        customerCity: 'Barranquilla',
        createdAt: now - 3600 * 1000 * 4,
        displayDate: new Date(now).toLocaleDateString('es-CO'),
        escrowStatus: 'HELD_IN_ESCROW',
        deliveryPin: generateDeterministicPin('WCM-4974'),
        escrowUpdatedAt: now - 3600 * 1000 * 4,
        escrowHistory: [
          {
            status: 'HELD_IN_ESCROW',
            label: ESCROW_STAGE_LABELS.HELD_IN_ESCROW,
            timestamp: now - 3600 * 1000 * 4,
          },
        ],
      },
    ];

    const demoEvents: DbAnalyticsEvent[] = [
      { type: 'view_product', productId: 'tech-studio-anc', category: 'tech-core', timestamp: now - 6 * dayMs },
      { type: 'view_product', productId: 'optics-solis-carey', category: 'optics-film', timestamp: now - 5 * dayMs },
      { type: 'tryon_used', productId: 'optics-solis-carey', category: 'optics-film', timestamp: now - 5 * dayMs },
      { type: 'add_to_cart', productId: 'tech-studio-anc', category: 'tech-core', amountCop: 129900, timestamp: now - 5 * dayMs },
      { type: 'coupon_applied', meta: 'WECOM30', timestamp: now - 5 * dayMs },
      { type: 'checkout_completed', amountCop: 146860, meta: 'WCM-4812', timestamp: now - 5 * dayMs },
      { type: 'view_product', productId: 'electro-espresso-compact', category: 'electro-lab', timestamp: now - 4 * dayMs },
      { type: 'view_product', productId: 'electro-espresso-compact', category: 'electro-lab', timestamp: now - 3 * dayMs },
      { type: 'add_to_cart', productId: 'electro-espresso-compact', category: 'electro-lab', amountCop: 389900, timestamp: now - 3 * dayMs },
      { type: 'checkout_completed', amountCop: 350910, meta: 'WCM-4895', timestamp: now - 3 * dayMs },
      { type: 'game_played', meta: 'scratch', timestamp: now - 2 * dayMs },
      { type: 'visual_search', meta: 'Audífonos', timestamp: now - 2 * dayMs },
      { type: 'view_product', productId: 'tech-chrono-watch', category: 'tech-core', timestamp: now - 1 * dayMs },
      { type: 'add_to_cart', productId: 'tech-chrono-watch', category: 'tech-core', amountCop: 149900, timestamp: now - 1 * dayMs },
      { type: 'coupon_applied', meta: 'WECOM30', timestamp: now - 1 * dayMs },
      { type: 'checkout_completed', amountCop: 159390, meta: 'WCM-4931', timestamp: now - 1 * dayMs },
      { type: 'view_product', productId: 'footwear-court-plum', category: 'footwear-studio', timestamp: now - 3600 * 1000 * 5 },
      { type: 'add_to_cart', productId: 'footwear-court-plum', category: 'footwear-studio', amountCop: 169900, timestamp: now - 3600 * 1000 * 5 },
      { type: 'checkout_completed', amountCop: 152910, meta: 'WCM-4974', timestamp: now - 3600 * 1000 * 4 },
    ];

    await wecomDb.orders.bulkPut(demoOrders);
    await wecomDb.events.bulkAdd(demoEvents);
    await wecomDb.searchLogs.bulkAdd([
      { query: 'Gafas acetato', mode: 'text', resultsCount: 2, timestamp: now - 4 * dayMs },
      { query: 'Búsqueda visual', mode: 'visual', resultsCount: 4, timestamp: now - 2 * dayMs },
    ]);
  } catch {
    // Ignorar errores de almacenamiento
  }
}

export async function clearAnalyticsData(): Promise<void> {
  try {
    await Promise.all([
      wecomDb.events.clear(),
      wecomDb.orders.clear(),
      wecomDb.searchLogs.clear(),
    ]);
  } catch {
    // Ignorar errores de almacenamiento
  }
}

export async function ensureStoresSeeded(): Promise<void> {
  try {
    const count = await wecomDb.stores.count();
    if (count > 0) return;
    const now = Date.now();
    const defaults: StoreProfileRecord[] = OFFICIAL_STORES.map((s) => ({
      id: s.id,
      name: s.name,
      description: s.specialty,
      municipality: s.city.includes('Medellín') ? 'Medellín' : 'Envigado',
      neighborhood: s.id === 'studio-medellin' ? 'El Poblado · Provenza' : 'Laureles · Primer Parque',
      whatsapp: '+57 300 412 8890',
      schedule: 'Lun–Sáb 9:30 a.m. – 7:00 p.m.',
      dispatchPromise: 'Despacho mismo día en Valle de Aburrá (2–4 h)',
      updatedAt: now,
    }));
    await wecomDb.stores.bulkPut(defaults);
  } catch {
    // Ignorar errores de almacenamiento
  }
}

export async function ensureConversationsSeeded(): Promise<void> {
  try {
    const count = await wecomDb.conversations.count();
    if (count > 0) return;
    const now = Date.now();
    await wecomDb.conversations.bulkPut([
      {
        id: 'conv-med-01',
        storeId: 'studio-medellin',
        customerName: 'Camila Restrepo',
        productId: 'tech-studio-anc',
        productName: 'Audífonos Studio ANC Pro',
        orderId: 'WCM-4812',
        lastMessage: '¿Hacen entrega hoy en Laureles antes de las 5 p.m.?',
        unreadCount: 1,
        updatedAt: now - 15 * 60 * 1000,
      },
      {
        id: 'conv-med-02',
        storeId: 'studio-medellin',
        customerName: 'Mateo Londoño',
        productId: 'electro-espresso-compact',
        productName: 'Cafetera Espresso Compacta',
        lastMessage: 'Quedo atento para recoger en punto físico de Provenza.',
        unreadCount: 0,
        updatedAt: now - 3 * 3600 * 1000,
      },
    ]);
    await wecomDb.messages.bulkAdd([
      {
        conversationId: 'conv-med-01',
        sender: 'customer',
        body: 'Hola, ¿hacen entrega hoy en Laureles antes de las 5 p.m.?',
        censored: false,
        createdAt: now - 16 * 60 * 1000,
      },
      {
        conversationId: 'conv-med-01',
        sender: 'merchant',
        body: '¡Hola Camila! Sí, si confirmas antes de las 3 p.m. sale con mensajero urbano.',
        censored: false,
        createdAt: now - 15 * 60 * 1000,
      },
      {
        conversationId: 'conv-med-02',
        sender: 'customer',
        body: 'Quedo atento para recoger en punto físico de Provenza.',
        censored: false,
        createdAt: now - 3 * 3600 * 1000,
      },
    ]);
  } catch {
    // Ignorar errores de almacenamiento
  }
}
