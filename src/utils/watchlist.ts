import { wecomDb, type DbFavoriteRecord } from '../db/wecomDb';
import type { PriceLockToken, Product } from '../types/store';
import { isPriceLockValid } from './negotiation';

export interface WatchlistAlertInfo {
  hasPriceDrop: boolean;
  reason: string | null;
  effectivePriceCop: number;
  savingsCop: number;
}

export async function toggleFavoriteInDb(
  product: Product
): Promise<{ saved: boolean }> {
  const existing = await wecomDb.favorites.get(product.id);
  if (existing) {
    await wecomDb.favorites.delete(product.id);
    return { saved: false };
  }
  await wecomDb.favorites.put({
    productId: product.id,
    priceAtSaveCop: product.price,
    savedAt: Date.now(),
  });
  return { saved: true };
}

export async function removeFavoriteInDb(productId: string): Promise<void> {
  await wecomDb.favorites.delete(productId);
}

export function getFavoritePriceDropInfo(
  favorite: DbFavoriteRecord,
  product: Product,
  options?: {
    activeLock?: PriceLockToken | null;
    activeCouponCode?: string | null;
    nowMs?: number;
  }
): WatchlistAlertInfo {
  const now = options?.nowMs ?? Date.now();
  const validLock = isPriceLockValid(options?.activeLock ?? null, now)
    ? options?.activeLock ?? null
    : null;

  if (validLock) {
    const savings = Math.max(
      0,
      favorite.priceAtSaveCop - validLock.lockedUnitPriceCop
    );
    return {
      hasPriceDrop: true,
      reason: `Precio bloqueado ${validLock.tokenId} (-${validLock.discountPct}%)`,
      effectivePriceCop: validLock.lockedUnitPriceCop,
      savingsCop: savings,
    };
  }

  if (product.price < favorite.priceAtSaveCop) {
    return {
      hasPriceDrop: true,
      reason: 'Bajó respecto al precio guardado',
      effectivePriceCop: product.price,
      savingsCop: favorite.priceAtSaveCop - product.price,
    };
  }

  if (product.isFlashDeal) {
    return {
      hasPriceDrop: true,
      reason: `En Oferta Relámpago (-${product.discountPercent}%)`,
      effectivePriceCop: product.price,
      savingsCop: Math.max(0, product.originalPrice - product.price),
    };
  }

  if (options?.activeCouponCode) {
    return {
      hasPriceDrop: true,
      reason: `Compatible con cupón ${options.activeCouponCode}`,
      effectivePriceCop: product.price,
      savingsCop: 0,
    };
  }

  return {
    hasPriceDrop: false,
    reason: null,
    effectivePriceCop: product.price,
    savingsCop: 0,
  };
}
