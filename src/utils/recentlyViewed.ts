import { sanitizePlainText } from './securitySanitizer';

export const RECENTLY_VIEWED_STORAGE_KEY = 'wecom_recently_viewed_v1';
export const RECENTLY_VIEWED_EVENT = 'wecom:recently-viewed';
export const MAX_RECENTLY_VIEWED = 10;

export function loadRecentlyViewedIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENTLY_VIEWED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const unique: string[] = [];
    for (const item of parsed) {
      if (typeof item !== 'string') continue;
      const clean = sanitizePlainText(item, 64);
      if (clean && !unique.includes(clean)) {
        unique.push(clean);
      }
      if (unique.length >= MAX_RECENTLY_VIEWED) break;
    }
    return unique;
  } catch {
    return [];
  }
}

function saveRecentlyViewedIds(ids: string[]): string[] {
  const trimmed = ids.slice(0, MAX_RECENTLY_VIEWED);
  if (typeof window === 'undefined') return trimmed;
  try {
    window.localStorage.setItem(
      RECENTLY_VIEWED_STORAGE_KEY,
      JSON.stringify(trimmed)
    );
    window.dispatchEvent(new CustomEvent(RECENTLY_VIEWED_EVENT));
  } catch {
    // Ignorar errores de almacenamiento
  }
  return trimmed;
}

export function recordRecentlyViewed(productId: string): string[] {
  const cleanId = sanitizePlainText(productId, 64);
  if (!cleanId) return loadRecentlyViewedIds();
  const current = loadRecentlyViewedIds();
  const next = [cleanId, ...current.filter((id) => id !== cleanId)].slice(
    0,
    MAX_RECENTLY_VIEWED
  );
  return saveRecentlyViewedIds(next);
}

export function clearRecentlyViewed(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(RECENTLY_VIEWED_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(RECENTLY_VIEWED_EVENT));
  } catch {
    // Ignorar errores de almacenamiento
  }
}
