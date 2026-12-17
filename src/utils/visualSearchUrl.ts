/**
 * Resolves catalog image URLs safely inside Web Workers, preserving
 * http(s):, data:, and blob: URIs as-is and resolving relative paths against origin.
 */
export function resolveCatalogImageUrl(imageUrl: string, origin: string): string {
  const trimmed = imageUrl.trim();
  if (!trimmed) return '';
  if (/^(https?:|data:|blob:)/i.test(trimmed)) {
    return trimmed;
  }

  const fallbackOrigin =
    origin && /^https?:\/\//i.test(origin) ? origin : 'http://localhost';

  try {
    return new URL(trimmed, fallbackOrigin).href;
  } catch {
    if (trimmed.startsWith('/')) {
      return `${fallbackOrigin.replace(/\/+$/, '')}${trimmed}`;
    }
    return `${fallbackOrigin.replace(/\/+$/, '')}/${trimmed}`;
  }
}
