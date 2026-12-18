import {
  COUPONS,
  FREE_SHIPPING_THRESHOLD,
  TIER_2_EXTRA_DISCOUNT_THRESHOLD,
  TIER_3_MYSTERY_BOX_THRESHOLD,
} from '../data/catalog';
import type { Product } from '../types/store';

export const BUNDLE_DISCOUNT_RATE = 0.12;
export const BUNDLE_COUPON_CODE = 'SET12';
export const BUNDLE_MIN_ITEMS = 2;
export const BUNDLE_MAX_ITEMS = 3;

export interface BundleSummary {
  isValid: boolean;
  validationError: string | null;
  itemCount: number;
  distinctCategoriesCount: number;
  subtotalCop: number;
  bundleDiscountCop: number;
  finalTotalCop: number;
  nextTierLabel: string;
  amountToNextTierCop: number;
}

export function validateBundleSelection(products: Product[]): {
  isValid: boolean;
  error: string | null;
} {
  if (products.length < BUNDLE_MIN_ITEMS) {
    return {
      isValid: false,
      error: `Selecciona al menos ${BUNDLE_MIN_ITEMS} piezas de categorías distintas.`,
    };
  }
  if (products.length > BUNDLE_MAX_ITEMS) {
    return {
      isValid: false,
      error: `El Set editorial admite máximo ${BUNDLE_MAX_ITEMS} piezas.`,
    };
  }

  const seenCategories = new Set(products.map((p) => p.categoryId));
  if (seenCategories.size !== products.length) {
    return {
      isValid: false,
      error: 'Cada pieza del Set debe pertenecer a una categoría diferente.',
    };
  }

  return { isValid: true, error: null };
}

export function calculateBundleSummary(products: Product[]): BundleSummary {
  const validation = validateBundleSelection(products);
  const subtotalCop = products.reduce((sum, item) => sum + item.price, 0);
  const discountPct = COUPONS[BUNDLE_COUPON_CODE]?.discountPercent ?? 12;
  const bundleDiscountCop = validation.isValid
    ? Math.round((subtotalCop * discountPct) / 100)
    : 0;
  const finalTotalCop = Math.max(0, subtotalCop - bundleDiscountCop);
  const distinctCategoriesCount = new Set(products.map((p) => p.categoryId)).size;

  let nextTierLabel = 'Envío Gratis ($80.000)';
  let amountToNextTierCop = Math.max(0, FREE_SHIPPING_THRESHOLD - finalTotalCop);

  if (finalTotalCop >= TIER_3_MYSTERY_BOX_THRESHOLD) {
    nextTierLabel = '3 hitos desbloqueados (Envío + 10% + Caja)';
    amountToNextTierCop = 0;
  } else if (finalTotalCop >= TIER_2_EXTRA_DISCOUNT_THRESHOLD) {
    nextTierLabel = 'Caja Misteriosa ($250.000)';
    amountToNextTierCop = Math.max(0, TIER_3_MYSTERY_BOX_THRESHOLD - finalTotalCop);
  } else if (finalTotalCop >= FREE_SHIPPING_THRESHOLD) {
    nextTierLabel = '10% Extra Carrito ($160.000)';
    amountToNextTierCop = Math.max(
      0,
      TIER_2_EXTRA_DISCOUNT_THRESHOLD - finalTotalCop
    );
  }

  return {
    isValid: validation.isValid,
    validationError: validation.error,
    itemCount: products.length,
    distinctCategoriesCount,
    subtotalCop,
    bundleDiscountCop,
    finalTotalCop,
    nextTierLabel,
    amountToNextTierCop,
  };
}
