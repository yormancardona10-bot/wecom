export type CategoryId =
  | 'tech-core'
  | 'moda-atelier'
  | 'electro-lab'
  | 'living-objects'
  | 'footwear-studio'
  | 'optics-film'
  | 'carry-travel'
  | 'botanic-lab';

export interface CategoryDefinition {
  id: CategoryId;
  number: string;
  name: string;
  subtitle: string;
  bgColor: string;
  accentColor: string;
  watermarkWord: string;
  maxDiscountPercent: number;
  heroImage: string;
  page: 1 | 2;
}

export interface ProductVariant {
  id: string;
  label: string;
  colorHex: string;
  stock: number;
  priceDelta?: number;
  customImage?: string;
  discountPercent?: number;
}

export interface ProductHotspot {
  id: string;
  label: string;
  detail: string;
  position: string;
  xPct: number;
  yPct: number;
}

export type LightingPreset = 'studio' | 'warm' | 'night';

export type AiVideoModelId = 'kling-3.0' | 'veo-3.1' | 'seedance-2.0';

export type EditorialViewAngleId =
  | 'front'
  | 'params'
  | 'lifestyle'
  | 'rear'
  | 'macro';

export type ProductViewAngleId =
  | EditorialViewAngleId
  | 'left-34'
  | 'right-34'
  | 'scene-marble'
  | 'scene-terracotta'
  | 'scene-obsidian'
  | 'scene-botanic';

export interface ProductDerivedView {
  id: ProductViewAngleId;
  label: string;
  image: string;
  sourceBadge?: 'Vista 3D · 1 Foto' | 'Foto Real Verificada' | 'Escena IA · Fondo';
  sceneTheme?: string;
}

export interface ProductDepthMapData {
  width: number;
  height: number;
  values: number[];
  source: 'neural' | 'heuristic';
}

export type OfficialStoreId =
  | 'atelier-bogota'
  | 'studio-medellin'
  | 'optics-lab-co'
  | 'botanic-house';

export interface Product {
  id: string;
  code: string;
  categoryId: CategoryId;
  officialStoreId?: OfficialStoreId;
  name: string;
  shortLabel: string;
  price: number;
  originalPrice: number;
  discountPercent: number;
  rating: number;
  reviewCount: number;
  soldCount: number;
  viewsCount: number;
  image: string;
  dimensionsLabel?: string;
  weightLabel?: string;
  materialLabel?: string;
  imageAlt: string;
  description: string;
  specs: string[];
  promoHooks?: string[];
  promoBadge?: string;
  isFlashDeal: boolean;
  isTopSeller: boolean;
  variants: ProductVariant[];
  model3dUrl?: string;
  hotspots?: ProductHotspot[];
  lightingPreset?: LightingPreset;
  galleryViews?: ProductDerivedView[];
  depthMap?: ProductDepthMapData;
  promoVideoUrl?: string;
  promoVideoProvider?: AiVideoModelId;
}

export interface CartItem {
  productId: string;
  variantId: string;
  quantity: number;
}

export interface CouponDefinition {
  code: string;
  discountPercent: number;
  freeShipping: boolean;
  minOrder: number;
  description: string;
}

export type CheckoutPaymentMethod =
  | 'pse'
  | 'nequi_daviplata'
  | 'tarjeta'
  | 'contraentrega';

export type DeliveryMode = 'urban_aburra' | 'store_pickup';

export interface CheckoutFormData {
  fullName: string;
  phone: string;
  city: string;
  address: string;
  paymentMethod: CheckoutPaymentMethod;
  deliveryMode?: DeliveryMode;
  aburraMunicipality?: string;
}

export type EscrowStatus =
  | 'HELD_IN_ESCROW'
  | 'IN_TRANSIT'
  | 'DELIVERY_PIN_READY'
  | 'RELEASED'
  | 'DISPUTE_FROZEN';

export interface EscrowHistoryEntry {
  status: EscrowStatus;
  label: string;
  timestamp: number;
}

export interface PriceLockToken {
  tokenId: string;
  productId: string;
  variantId: string;
  originalUnitPriceCop: number;
  lockedUnitPriceCop: number;
  discountPct: number;
  sellerName: string;
  createdAt: number;
  expiresAt: number;
}

export interface ConfirmedOrder {
  orderNumber: string;
  createdAt: string;
  items: Array<{
    productName: string;
    variantLabel: string;
    quantity: number;
    unitPrice: number;
  }>;
  subtotal: number;
  discountAmount: number;
  shippingCost: number;
  total: number;
  couponCode: string | null;
  customer: CheckoutFormData;
  deliveryPin?: string;
  escrowStatus?: EscrowStatus;
  deliveryMode?: DeliveryMode;
}

export type QuickFilterType =
  | 'all'
  | 'flash'
  | 'top'
  | 'premium'
  | 'rated'
  | 'tech'
  | 'living'
  | 'under49';

export type AntioquiaMunicipality =
  | 'Medellín'
  | 'Itagüí'
  | 'Envigado'
  | 'Sabaneta'
  | 'Bello';

export interface StoreProfileRecord {
  id: OfficialStoreId;
  name: string;
  description: string;
  municipality: AntioquiaMunicipality | string;
  neighborhood: string;
  whatsapp: string;
  schedule: string;
  dispatchPromise: string;
  websiteUrl?: string;
  updatedAt: number;
}

export interface StorePromotionRecord {
  id: string;
  storeId: OfficialStoreId;
  code: string;
  discountType: 'percent' | 'fixed';
  value: number;
  minOrderCop: number;
  active: boolean;
  description?: string;
  createdAt: number;
}

export interface ConversationRecord {
  id: string;
  storeId: OfficialStoreId;
  customerName: string;
  productId?: string;
  productName?: string;
  orderId?: string;
  lastMessage: string;
  unreadCount: number;
  updatedAt: number;
}

export interface ChatMessageRecord {
  id?: number;
  conversationId: string;
  sender: 'customer' | 'merchant';
  body: string;
  censored: boolean;
  createdAt: number;
}

export type AuthRole = 'customer' | 'merchant';

export interface AuthUserRecord {
  id: string;
  email: string;
  name: string;
  role: AuthRole;
  city: string;
  storeId?: OfficialStoreId | string;
  createdAt: number;
}
