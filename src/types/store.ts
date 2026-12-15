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

export type ProductViewAngleId =
  | 'front'
  | 'left-34'
  | 'right-34'
  | 'rear'
  | 'macro';

export interface ProductDerivedView {
  id: ProductViewAngleId;
  label: string;
  image: string;
  sourceBadge?: 'Vista 3D · 1 Foto' | 'Foto Real Verificada';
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

export interface CheckoutFormData {
  fullName: string;
  phone: string;
  city: string;
  address: string;
  paymentMethod: CheckoutPaymentMethod;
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
