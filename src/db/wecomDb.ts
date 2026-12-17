import Dexie, { type EntityTable } from 'dexie';
import { CATEGORIES, PRODUCTS } from '../data/catalog';
import type {
  AburraMunicipality,
  AiVideoModelId,
  CategoryId,
  CheckoutPaymentMethod,
  DbConversationRecord,
  DbMessageRecord,
  DbPromotionRecord,
  DbStoreRecord,
  DbUserRecord,
  EscrowHistoryEntry,
  EscrowStatus,
  Product,
} from '../types/store';
import { generateDeterministicPin } from '../utils/qrSvg';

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
  customerAddress?: string;
  deliveryMode?: 'domicilio' | 'recogida';
  createdAt: number;
  displayDate: string;
  escrowStatus?: EscrowStatus;
  deliveryPin?: string;
  escrowUpdatedAt?: number;
  escrowHistory?: EscrowHistoryEntry[];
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

class WecomDatabase extends Dexie {
  products!: EntityTable<DbProductRecord, 'id'>;
  events!: EntityTable<DbAnalyticsEvent, 'id'>;
  orders!: EntityTable<DbOrderRecord, 'id'>;
  searchLogs!: EntityTable<DbSearchLog, 'id'>;
  favorites!: EntityTable<DbFavoriteRecord, 'productId'>;
  users!: EntityTable<DbUserRecord, 'id'>;
  stores!: EntityTable<DbStoreRecord, 'id'>;
  promotions!: EntityTable<DbPromotionRecord, 'id'>;
  conversations!: EntityTable<DbConversationRecord, 'id'>;
  messages!: EntityTable<DbMessageRecord, 'id'>;

  constructor() {
    super('WecomDB');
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

    // Fase 27.1: 5 tablas del marketplace dual (migración limpia sobre v4 sin romper clientes existentes)
    this.version(5).stores({
      products:
        'id, category, priceCop, page, isFlashDeal, promoVideoProvider, updatedAt',
      events: '++id, type, productId, category, amountCop, timestamp',
      orders: 'id, paymentMethod, escrowStatus, createdAt, totalCop',
      searchLogs: '++id, query, mode, resultsCount, timestamp',
      favorites: 'productId, priceAtSaveCop, savedAt',
      users: 'id, role, email, storeId, createdAt',
      stores: 'id, ownerUserId, slug, categoryId, city, verified, createdAt',
      promotions: 'id, storeId, code, active, expiresAt',
      conversations: 'id, buyerId, storeId, updatedAt',
      messages: '++id, conversationId, createdAt',
    });

    // Fase 34: Expansión de catálogo a 78 SKUs curados con segmentos e imágenes únicas
    this.version(6).stores({
      products:
        'id, category, priceCop, page, isFlashDeal, promoVideoProvider, updatedAt',
      events: '++id, type, productId, category, amountCop, timestamp',
      orders: 'id, paymentMethod, escrowStatus, createdAt, totalCop',
      searchLogs: '++id, query, mode, resultsCount, timestamp',
      favorites: 'productId, priceAtSaveCop, savedAt',
      users: 'id, role, email, storeId, createdAt',
      stores: 'id, ownerUserId, slug, categoryId, city, verified, createdAt',
      promotions: 'id, storeId, code, active, expiresAt',
      conversations: 'id, buyerId, storeId, updatedAt',
      messages: '++id, conversationId, createdAt',
    });
  }
}

export const wecomDb = new WecomDatabase();

export const VALLE_ABURRA_MUNICIPALITIES: readonly AburraMunicipality[] = [
  'Medellín',
  'Itagüí',
  'Envigado',
  'Sabaneta',
  'Bello',
] as const;

export const DEMO_BUYER_EMAIL = 'comprador@wecom.co';
export const DEMO_MERCHANT_EMAIL = 'comercio@wecom.co';

const PASSWORD_HASH_SALT = 'wecom-local-v4::';

/**
 * Calcula un hash determinístico SHA-256 (Web Crypto) con respaldo local puro
 * para evitar almacenar contraseñas en texto plano en IndexedDB.
 */
export async function hashLocalPassword(rawPassword: string): Promise<string> {
  const payload = `${PASSWORD_HASH_SALT}${rawPassword.trim()}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(payload);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Respaldo determinístico si subtle no está disponible
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < payload.length; i += 1) {
    const c = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  return `fnv-${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0)
    .toString(16)
    .padStart(8, '0')}`;
}

export function slugifyStoreName(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || `tienda-${Date.now().toString(36)}`;
}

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
    promoVideoUrl: p.promoVideoUrl,
    promoVideoProvider: p.promoVideoProvider,
    updatedAt,
    productData: p,
  };
}

export function dbRecordToProduct(record: DbProductRecord): Product {
  const baseProduct = BASE_PRODUCT_MAP.get(record.id);
  if (record.productData) {
    return {
      ...(baseProduct ?? {}),
      ...record.productData,
      image: record.productData.image || baseProduct?.image || record.image,
      department: record.productData.department ?? baseProduct?.department,
      segment: record.productData.segment ?? baseProduct?.segment,
      promoVideoUrl:
        record.promoVideoUrl ?? record.productData.promoVideoUrl,
      promoVideoProvider:
        record.promoVideoProvider ?? record.productData.promoVideoProvider,
    };
  }
  if (baseProduct) return baseProduct;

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
let marketplaceSeedPromise: Promise<void> | null = null;

export async function ensureMarketplaceSeeded(): Promise<void> {
  if (marketplaceSeedPromise) return marketplaceSeedPromise;
  marketplaceSeedPromise = (async () => {
    try {
      const [userCount, storeCount] = await Promise.all([
        wecomDb.users.count(),
        wecomDb.stores.count(),
      ]);

      const now = Date.now();

      if (userCount === 0) {
        const [buyerHash, merchantHash] = await Promise.all([
          hashLocalPassword('wecom-demo-comprador'),
          hashLocalPassword('wecom-demo-comercio'),
        ]);

        const demoUsers: DbUserRecord[] = [
          {
            id: 'demo-buyer-01',
            role: 'cliente',
            fullName: 'Valeria Ospina',
            email: DEMO_BUYER_EMAIL,
            phone: '+57 300 412 8890',
            city: 'Medellín',
            neighborhood: 'Laureles',
            passwordHash: buyerHash,
            createdAt: now - 86_400_000 * 14,
          },
          {
            id: 'demo-merchant-01',
            role: 'comerciante',
            fullName: 'Andrés Restrepo',
            email: DEMO_MERCHANT_EMAIL,
            phone: '+57 314 785 2201',
            city: 'Medellín',
            neighborhood: 'El Poblado',
            passwordHash: merchantHash,
            storeId: 'studio-medellin',
            createdAt: now - 86_400_000 * 30,
          },
        ];

        await wecomDb.users.bulkPut(demoUsers);
      }

      if (storeCount === 0) {
        const officialValleStores: DbStoreRecord[] = [
          {
            id: 'atelier-bogota',
            ownerUserId: 'owner-atelier-01',
            slug: 'atelier-poblado',
            name: 'Atelier Bogotá · Sede El Poblado',
            description:
              'Sastrería merino, lino orgánico y marroquinería de ruta con showroom en Provenza.',
            categoryId: 'moda-atelier',
            city: 'Medellín',
            neighborhood: 'El Poblado',
            address: 'Cra. 35 # 7-42, Provenza',
            whatsapp: '+57 310 441 8200',
            bannerAccent: '#9E1B32',
            rating: 4.9,
            verified: true,
            dispatchHours: 'Lun–Sáb 9:00 a.m. – 7:00 p.m. · Despacho 24h',
            createdAt: now - 86_400_000 * 45,
          },
          {
            id: 'studio-medellin',
            ownerUserId: 'demo-merchant-01',
            slug: 'studio-medellin-laureles',
            name: 'Studio Medellín',
            description:
              'Audio Hi-Fi, wearables de titanio y equipamiento barista con soporte técnico local.',
            categoryId: 'tech-core',
            city: 'Medellín',
            neighborhood: 'Laureles',
            address: 'Circular 73B # 39-18, Segundo Parque',
            whatsapp: '+57 314 785 2201',
            bannerAccent: '#0F1D3A',
            rating: 4.9,
            verified: true,
            dispatchHours: 'Lun–Sáb 8:30 a.m. – 6:30 p.m. · Mismo día Valle de Aburrá',
            createdAt: now - 86_400_000 * 40,
          },
          {
            id: 'optics-lab-co',
            ownerUserId: 'owner-optics-01',
            slug: 'optics-lab-envigado',
            name: 'Optics Lab CO',
            description:
              'Acetato italiano Mazzucchelli y calzado urbano en gamuza curados en Envigado.',
            categoryId: 'optics-film',
            city: 'Envigado',
            neighborhood: 'Jardines · Envigado',
            address: 'Calle 37 Sur # 43A-24, Local 104',
            whatsapp: '+57 317 620 4510',
            bannerAccent: '#163038',
            rating: 4.8,
            verified: true,
            dispatchHours: 'Lun–Sáb 9:30 a.m. – 6:30 p.m. · Envío 24–48h',
            createdAt: now - 86_400_000 * 35,
          },
          {
            id: 'botanic-house',
            ownerUserId: 'owner-botanic-01',
            slug: 'botanic-house-itagui',
            name: 'Botanic House',
            description:
              'Cerámica gres a 1.240 °C, travertino natural y ritual botánico desde Itagüí.',
            categoryId: 'botanic-lab',
            city: 'Itagüí',
            neighborhood: 'Parque Principal · Itagüí',
            address: 'Cra. 50 # 51-36, Taller 2B',
            whatsapp: '+57 320 908 3314',
            bannerAccent: '#1E3528',
            rating: 4.9,
            verified: true,
            dispatchHours: 'Lun–Vie 8:00 a.m. – 6:00 p.m. · Empaque artesanal',
            createdAt: now - 86_400_000 * 28,
          },
        ];

        await wecomDb.stores.bulkPut(officialValleStores);
      }

      const promoCount = await wecomDb.promotions.count();
      if (promoCount === 0) {
        await wecomDb.promotions.bulkPut([
          {
            id: 'promo-studio-aburra',
            storeId: 'studio-medellin',
            code: 'ABURRA20',
            title: '20% OFF en recogida o envío Valle de Aburrá',
            discountType: 'percent',
            value: 20,
            minOrderCop: 80000,
            usageCount: 18,
            active: true,
            expiresAt: now + 86_400_000 * 30,
          },
        ]);
      }
    } catch {
      // Ignorar errores en modo privado estricto
    } finally {
      marketplaceSeedPromise = null;
    }
  })();
  return marketplaceSeedPromise;
}

export async function ensureCatalogSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      const existingRecords = await wecomDb.products.toArray();
      const existingById = new Map<string, DbProductRecord>(
        existingRecords.map((rec) => [rec.id, rec])
      );
      const now = Date.now();
      const recordsToUpsert: DbProductRecord[] = [];

      for (const product of PRODUCTS) {
        const existing = existingById.get(product.id);
        const needsSync =
          !existing ||
          existing.image !== product.image ||
          existing.name !== product.name ||
          existing.priceCop !== product.price ||
          existing.originalPriceCop !== product.originalPrice ||
          existing.category !== product.categoryId ||
          !existing.productData ||
          existing.productData.image !== product.image ||
          existing.productData.department !== product.department ||
          existing.productData.segment !== product.segment ||
          existing.productData.brand !== product.brand;

        if (needsSync) {
          const merged: Product = {
            ...product,
            promoVideoUrl:
              existing?.promoVideoUrl ??
              existing?.productData?.promoVideoUrl ??
              product.promoVideoUrl,
            promoVideoProvider:
              existing?.promoVideoProvider ??
              existing?.productData?.promoVideoProvider ??
              product.promoVideoProvider,
          };
          recordsToUpsert.push(productToDbRecord(merged, now));
        }
      }

      if (recordsToUpsert.length > 0) {
        await wecomDb.products.bulkPut(recordsToUpsert);
      }

      await ensureMarketplaceSeeded();
    } catch {
      // Ignorar errores en modo privado estricto
    } finally {
      seedPromise = null;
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
        couponCode: 'WECOM20',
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
