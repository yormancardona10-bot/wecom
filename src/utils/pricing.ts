import {
  COUPONS,
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SHIPPING_COST,
  TIER_2_EXTRA_DISCOUNT_THRESHOLD,
  TIER_3_MYSTERY_BOX_THRESHOLD,
} from '../data/catalog';
import type { CouponDefinition } from '../types/store';

export interface PricedLineInput {
  unitPrice: number;
  unitOriginalPrice: number;
  quantity: number;
}

export interface CartTotalsSummary {
  subtotal: number;
  originalSubtotal: number;
  activeCoupon: CouponDefinition | null;
  couponEligible: boolean;
  discountAmount: number;
  tier2DiscountAmount: number;
  tier1Unlocked: boolean;
  tier2Unlocked: boolean;
  tier3Unlocked: boolean;
  hasFreeShipping: boolean;
  shippingCost: number;
  amountToFreeShipping: number;
  totalSavings: number;
  total: number;
}

export function calculateCartTotals(
  lines: PricedLineInput[],
  couponCode: string | null
): CartTotalsSummary {
  const subtotal = lines.reduce(
    (acc, line) => acc + line.unitPrice * line.quantity,
    0
  );
  const originalSubtotal = lines.reduce(
    (acc, line) => acc + line.unitOriginalPrice * line.quantity,
    0
  );

  const normalizedCode = couponCode ? couponCode.trim().toUpperCase() : null;
  const activeCoupon = normalizedCode ? COUPONS[normalizedCode] ?? null : null;
  const couponEligible = activeCoupon ? subtotal >= activeCoupon.minOrder : false;

  const discountAmount =
    activeCoupon && couponEligible && activeCoupon.discountPercent > 0
      ? Math.round((subtotal * activeCoupon.discountPercent) / 100)
      : 0;

  const tier1Unlocked = subtotal >= FREE_SHIPPING_THRESHOLD;
  const tier2Unlocked = subtotal >= TIER_2_EXTRA_DISCOUNT_THRESHOLD;
  const tier3Unlocked = subtotal >= TIER_3_MYSTERY_BOX_THRESHOLD;

  const tier2DiscountAmount = tier2Unlocked ? Math.round(subtotal * 0.1) : 0;

  const hasFreeShipping =
    tier1Unlocked ||
    Boolean(activeCoupon?.freeShipping && couponEligible) ||
    subtotal === 0;

  const shippingCost = hasFreeShipping ? 0 : STANDARD_SHIPPING_COST;
  const total = Math.max(
    0,
    subtotal - discountAmount - tier2DiscountAmount + shippingCost
  );
  const amountToFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const totalSavings = Math.max(
    0,
    originalSubtotal - subtotal + discountAmount + tier2DiscountAmount
  );

  return {
    subtotal,
    originalSubtotal,
    activeCoupon,
    couponEligible,
    discountAmount,
    tier2DiscountAmount,
    tier1Unlocked,
    tier2Unlocked,
    tier3Unlocked,
    hasFreeShipping,
    shippingCost,
    amountToFreeShipping,
    totalSavings,
    total,
  };
}
