import {
  CATEGORIES,
  FREE_SHIPPING_THRESHOLD,
  TIER_2_EXTRA_DISCOUNT_THRESHOLD,
  TIER_3_MYSTERY_BOX_THRESHOLD,
} from '../data/catalog';
import type { CategoryId, Product } from '../types/store';

const BEHAVIOR_STORAGE_KEY = 'wecom_behavior_v1';
const MAX_HISTORY_ITEMS = 60;

interface BehaviorEntry {
  productId: string;
  categoryId: CategoryId;
  priceCop: number;
  dwellMs: number;
  timestamp: number;
}

interface BehaviorProfile {
  entries: BehaviorEntry[];
  categoryWeights: Partial<Record<CategoryId, number>>;
}

const EMPTY_PROFILE: BehaviorProfile = {
  entries: [],
  categoryWeights: {},
};

function loadBehaviorProfile(): BehaviorProfile {
  if (typeof window === 'undefined') return EMPTY_PROFILE;
  try {
    const raw = window.localStorage.getItem(BEHAVIOR_STORAGE_KEY);
    if (!raw) return EMPTY_PROFILE;
    const parsed = JSON.parse(raw) as Partial<BehaviorProfile>;
    return {
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
      categoryWeights:
        parsed.categoryWeights && typeof parsed.categoryWeights === 'object'
          ? parsed.categoryWeights
          : {},
    };
  } catch {
    return EMPTY_PROFILE;
  }
}

function saveBehaviorProfile(profile: BehaviorProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BEHAVIOR_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignorar error de cuota
  }
}

export function recordProductInteraction(
  product: Product,
  dwellMs = 1500
): void {
  const profile = loadBehaviorProfile();
  const weightGain = Math.max(1, Math.min(6, Math.round(dwellMs / 2500)));

  const nextEntries: BehaviorEntry[] = [
    {
      productId: product.id,
      categoryId: product.categoryId,
      priceCop: product.price,
      dwellMs,
      timestamp: Date.now(),
    },
    ...profile.entries,
  ].slice(0, MAX_HISTORY_ITEMS);

  const prevWeight = profile.categoryWeights[product.categoryId] ?? 0;
  const nextWeights: Partial<Record<CategoryId, number>> = {
    ...profile.categoryWeights,
    [product.categoryId]: prevWeight + weightGain,
  };

  saveBehaviorProfile({
    entries: nextEntries,
    categoryWeights: nextWeights,
  });
}

export interface RecommendedProductItem {
  product: Product;
  reason: string;
  score: number;
}

export function getRecommendedProducts(
  allProducts: Product[],
  excludeIds: string[] = [],
  limit = 4
): RecommendedProductItem[] {
  const profile = loadBehaviorProfile();
  const excludeSet = new Set(excludeIds);
  const recentIds = new Set(profile.entries.slice(0, 6).map((e) => e.productId));

  const avgPrice =
    profile.entries.length > 0
      ? profile.entries.reduce((sum, e) => sum + e.priceCop, 0) /
        profile.entries.length
      : 120000;

  const hasHistory = profile.entries.length > 0;
  const catNames = new Map(CATEGORIES.map((c) => [c.id, c.name]));

  const scored = allProducts
    .filter((p) => !excludeSet.has(p.id))
    .map((product) => {
      const catWeight = profile.categoryWeights[product.categoryId] ?? 0;
      const priceDiffRatio = Math.abs(product.price - avgPrice) / Math.max(avgPrice, 1);
      const priceScore = Math.max(0, 1.5 - priceDiffRatio);
      const noveltyBonus = recentIds.has(product.id) ? 0.3 : 1.1;
      const flashBonus = product.isFlashDeal ? 0.6 : 0;
      const topBonus = product.isTopSeller ? 0.5 : 0;

      const totalScore =
        catWeight * 2.2 + priceScore + noveltyBonus + flashBonus + topBonus;

      let reason = 'Selección editorial WECOM';
      if (hasHistory && catWeight > 0) {
        reason = `Afinidad · ${catNames.get(product.categoryId) ?? 'Colección'}`;
      } else if (hasHistory && priceDiffRatio < 0.35) {
        reason = 'En tu rango COP ideal';
      } else if (product.isFlashDeal) {
        reason = `-${product.discountPercent}% Relámpago`;
      }

      return { product, reason, score: totalScore };
    })
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit);
}

export function getSmartCartAddons(
  allProducts: Product[],
  cartProductIds: string[],
  subtotal: number,
  limit = 4
): Product[] {
  const profile = loadBehaviorProfile();
  const inCartSet = new Set(cartProductIds);

  const nextThreshold =
    subtotal < FREE_SHIPPING_THRESHOLD
      ? FREE_SHIPPING_THRESHOLD
      : subtotal < TIER_2_EXTRA_DISCOUNT_THRESHOLD
        ? TIER_2_EXTRA_DISCOUNT_THRESHOLD
        : TIER_3_MYSTERY_BOX_THRESHOLD;

  const gapToNextTier = Math.max(15000, nextThreshold - subtotal);

  return allProducts
    .filter((p) => !inCartSet.has(p.id) && p.price <= 95000)
    .map((p) => {
      const catWeight = profile.categoryWeights[p.categoryId] ?? 0;
      const under50kBonus = p.price < 50000 ? 6 : 0;
      const gapDiff = Math.abs(p.price - Math.min(gapToNextTier, 49900));
      const thresholdFitScore = Math.max(0, 3 - gapDiff / 20000);
      const score =
        under50kBonus +
        catWeight * 1.5 +
        thresholdFitScore +
        (p.isFlashDeal ? 0.5 : 0);
      return { product: p, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.product);
}

export function hasBehaviorHistory(): boolean {
  return loadBehaviorProfile().entries.length > 0;
}
