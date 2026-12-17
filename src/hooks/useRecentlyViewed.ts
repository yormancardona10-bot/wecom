import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Product } from '../types/store';

export const RECENTLY_VIEWED_STORAGE_KEY = 'wecom_recently_viewed_v1';
const RECENTLY_VIEWED_EVENT = 'wecom:recently-viewed-change';
export const MAX_RECENTLY_VIEWED = 8;

export function readRecentlyViewedIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENTLY_VIEWED_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, MAX_RECENTLY_VIEWED);
  } catch {
    return [];
  }
}

function writeRecentlyViewedIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  const sanitized = ids.slice(0, MAX_RECENTLY_VIEWED);
  try {
    window.localStorage.setItem(
      RECENTLY_VIEWED_STORAGE_KEY,
      JSON.stringify(sanitized),
    );
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
  window.dispatchEvent(
    new CustomEvent<string[]>(RECENTLY_VIEWED_EVENT, { detail: sanitized }),
  );
}

export function recordRecentlyViewedId(productId: string): string[] {
  const cleanId = productId.trim();
  if (!cleanId) return readRecentlyViewedIds();
  const prev = readRecentlyViewedIds();
  const next = [cleanId, ...prev.filter((id) => id !== cleanId)].slice(
    0,
    MAX_RECENTLY_VIEWED,
  );
  writeRecentlyViewedIds(next);
  return next;
}

export function clearRecentlyViewedIds(): void {
  writeRecentlyViewedIds([]);
}

export function useRecentlyViewed(catalogProducts: Product[]) {
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() =>
    readRecentlyViewedIds(),
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleCustom = (event: Event) => {
      const custom = event as CustomEvent<string[]>;
      if (Array.isArray(custom.detail)) {
        setRecentlyViewedIds(custom.detail);
      } else {
        setRecentlyViewedIds(readRecentlyViewedIds());
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === RECENTLY_VIEWED_STORAGE_KEY) {
        setRecentlyViewedIds(readRecentlyViewedIds());
      }
    };

    window.addEventListener(RECENTLY_VIEWED_EVENT, handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(RECENTLY_VIEWED_EVENT, handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const recordViewedProduct = useCallback((productId: string) => {
    const next = recordRecentlyViewedId(productId);
    setRecentlyViewedIds(next);
  }, []);

  const clearRecentlyViewed = useCallback(() => {
    clearRecentlyViewedIds();
    setRecentlyViewedIds([]);
  }, []);

  const recentlyViewedProducts = useMemo(() => {
    const productMap = new Map(catalogProducts.map((p) => [p.id, p]));
    return recentlyViewedIds
      .map((id) => productMap.get(id))
      .filter((p): p is Product => Boolean(p));
  }, [catalogProducts, recentlyViewedIds]);

  return {
    recentlyViewedIds,
    recentlyViewedProducts,
    recordViewedProduct,
    clearRecentlyViewed,
  };
}
