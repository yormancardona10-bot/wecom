const prefetchedUrls = new Set<string>();

export function prefetchProductImage(url: string | undefined): void {
  if (typeof window === 'undefined' || !url) return;
  if (prefetchedUrls.has(url)) return;
  prefetchedUrls.add(url);

  if (prefetchedUrls.size > 120) {
    prefetchedUrls.clear();
    prefetchedUrls.add(url);
  }

  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
  } catch {
    // Ignorar fallos de precarga silenciosamente
  }
}
