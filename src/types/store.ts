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

export type DepartmentId =
  | 'all'
  | 'tecnologia'
  | 'moda-mujer'
  | 'moda-hombre'
  | 'belleza-salud'
  | 'hogar'
  | 'ferreteria'
  | 'mascotas'
  | 'juguetes';

export interface WholesaleTier {
  minQty: number;
  label: string;
  unitPriceCop: number;
}

export interface ProductDeliveryOptions {
  arrivesTomorrow?: boolean;
  pickupToday?: boolean;
  homeDelivery?: boolean;
  inStoreStock?: boolean;
  cities?: string[];
}

export interface ProductReviewBreakdown {
  five: number;
  four: number;
  three: number;
  two: number;
  one: number;
  highlights?: string[];
}

export type ProductSegmentId =
  | 'ropa-hombre'
  | 'ropa-mujer'
  | 'accesorios-hombre'
  | 'accesorios-mujer'
  | 'hogar'
  | 'tecnologia'
  | 'belleza-salud'
  | 'ferreteria'
  | 'mascotas'
  | 'juguetes';

export interface Product {
  id: string;
  code: string;
  categoryId: CategoryId;
  department?: Exclude<DepartmentId, 'all'>;
  segment?: ProductSegmentId;
  brand?: string;
  isBestBrand?: boolean;
  officialStoreId?: OfficialStoreId;
  name: string;
  shortLabel: string;
  price: number;
  originalPrice: number;
  discountPercent: number;
  wholesaleTiers?: WholesaleTier[];
  deliveryOptions?: ProductDeliveryOptions;
  gender?: 'Hombre' | 'Mujer' | 'Unisex';
  volumeSize?: string;
  concentrationType?: string;
  olfactiveFamily?: string;
  olfactiveNotes?: string[];
  sanitaryRegistry?: string;
  ingredientsOrMaterials?: string;
  careInstructions?: string;
  usageHistory?: string;
  personalUseRestriction?: boolean;
  reviewBreakdown?: ProductReviewBreakdown;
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
  paused?: boolean;
}

export interface MarketplaceFilterState {
  department: DepartmentId;
  bestBrandsOnly: boolean;
  officialStoresOnly: boolean;
  selectedBrand: string | null;
  deliveryLocation: string;
  arrivesTomorrow: boolean;
  pickupToday: boolean;
  homeDelivery: boolean;
  inStoreStock: boolean;
  minPriceCop: number | null;
  maxPriceCop: number | null;
  activeCouponsOnly: boolean;
  minRating: 0 | 4;
  pricingMode: 'detal' | 'mayorista';
  dynamicAttrs: Record<string, string[]>;
}

export interface CartItem {
  productId: string;
  variantId: string;
  quantity: number;
}

export interface CouponDefinition {
  code: string;
  discountPercent: number;
  discountFixedCop?: number;
  freeShipping: boolean;
  minOrder: number;
  description: string;
  source?: 'global' | 'store';
  storeId?: string;
}

export type CheckoutPaymentMethod =
  | 'pse'
  | 'nequi_daviplata'
  | 'tarjeta'
  | 'contraentrega';

export type CheckoutDeliveryMode = 'domicilio' | 'recogida';

export interface CheckoutFormData {
  fullName: string;
  phone: string;
  email?: string;
  city: string;
  address: string;
  paymentMethod: CheckoutPaymentMethod;
  deliveryMode?: CheckoutDeliveryMode;
  pickupStoreLabel?: string;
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
}

export type QuickFilterType =
  | 'all'
  | 'flash'
  | 'top'
  | 'tech'
  | 'living'
  | 'under49';

export type UserRole = 'cliente' | 'comerciante';

export type AburraMunicipality =
  | 'Medellín'
  | 'Itagüí'
  | 'Envigado'
  | 'Sabaneta'
  | 'Bello';

export interface DbUserRecord {
  id: string;
  role: UserRole;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  neighborhood: string;
  passwordHash: string;
  storeId?: string;
  createdAt: number;
}

export interface DbStoreRecord {
  id: string;
  ownerUserId: string;
  slug: string;
  name: string;
  description: string;
  categoryId: CategoryId;
  city: string;
  neighborhood: string;
  address: string;
  whatsapp: string;
  bannerAccent: string;
  rating: number;
  verified: boolean;
  dispatchHours: string;
  createdAt: number;
}

export interface DbPromotionRecord {
  id: string;
  storeId: string;
  code: string;
  title: string;
  discountType: 'percent' | 'fixed';
  value: number;
  minOrderCop: number;
  usageCount: number;
  active: boolean;
  expiresAt: number;
}

export interface DbConversationRecord {
  id: string;
  buyerId: string;
  storeId: string;
  buyerName: string;
  storeName: string;
  productId?: string;
  orderNumber?: string;
  lastMessage: string;
  unreadBuyer: number;
  unreadSeller: number;
  updatedAt: number;
}

export interface DbMessageRecord {
  id?: number;
  conversationId: string;
  senderRole: UserRole;
  senderName: string;
  text: string;
  sanitizedByDlp: boolean;
  createdAt: number;
}

export interface AuthSession {
  userId: string;
  role: UserRole;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  neighborhood: string;
  storeId?: string;
  storeName?: string;
  loggedInAt: number;
}

