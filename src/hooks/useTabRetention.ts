import { useEffect, useRef } from 'react';
import { formatCOP } from '../data/catalog';

interface UseTabRetentionOptions {
  cartCount: number;
  subtotal: number;
  disabled?: boolean;
}

const ALERT_FAVICON_DATA_URI =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">' +
      '<rect width="32" height="32" rx="7" fill="#1A1816"/>' +
      '<path d="M7 10L11.5 22L16 12.5L20.5 22L25 10" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
      '<circle cx="26" cy="6" r="5" fill="#C84B28" stroke="#FFFFFF" stroke-width="1.5"/>' +
      '</svg>'
  );

/**
 * Construye el mensaje de retención para document.title cuando la pestaña queda inactiva.
 */
export function buildRetentionTitleMessage(
  cartCount: number,
  subtotal: number
): string {
  if (cartCount > 0) {
    const itemLabel = cartCount === 1 ? 'producto' : 'productos';
    return `🛒 Tienes ${cartCount} ${itemLabel} en tu bolsa (${formatCOP(subtotal)}) · ¡Vuelve a WECOM! · `;
  }
  return '✨ ¡No te vayas! Ofertas Relámpago WECOM esperándote · ¡Vuelve! · ';
}

/**
 * Page Visibility API: cuando el usuario cambia a otra pestaña, anima dinámicamente
 * document.title y muestra un aviso sutil en el favicon. Al regresar, restaura
 * inmediatamente el título y el favicon originales.
 */
export function useTabRetention({
  cartCount,
  subtotal,
  disabled = false,
}: UseTabRetentionOptions): void {
  const originalTitleRef = useRef<string | null>(null);
  const originalFaviconRef = useRef<string | null>(null);
  const intervalRef = useRef<number | null>(null);
  const latestCartRef = useRef({ cartCount, subtotal });

  latestCartRef.current = { cartCount, subtotal };

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const getFaviconLink = (): HTMLLinkElement | null =>
      document.querySelector('link[rel="icon"]');

    const stopRetention = () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (originalTitleRef.current !== null) {
        document.title = originalTitleRef.current;
        originalTitleRef.current = null;
      }
      const iconLink = getFaviconLink();
      if (iconLink && originalFaviconRef.current !== null) {
        iconLink.setAttribute('href', originalFaviconRef.current);
        originalFaviconRef.current = null;
      }
    };

    if (disabled) {
      stopRetention();
      return;
    }

    const startRetention = () => {
      if (originalTitleRef.current === null) {
        originalTitleRef.current = document.title;
      }
      const iconLink = getFaviconLink();
      if (iconLink && originalFaviconRef.current === null) {
        originalFaviconRef.current = iconLink.getAttribute('href') ?? '';
      }
      if (iconLink) {
        iconLink.setAttribute('href', ALERT_FAVICON_DATA_URI);
      }

      const { cartCount: count, subtotal: total } = latestCartRef.current;
      const fullMessage = buildRetentionTitleMessage(count, total);

      const prefersReduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (prefersReduced) {
        document.title = fullMessage.replace(/\s·\s$/, '');
        return;
      }

      let offset = 0;
      const chars = Array.from(fullMessage);
      document.title = fullMessage;

      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
      }
      intervalRef.current = window.setInterval(() => {
        offset = (offset + 1) % chars.length;
        const rotated = [...chars.slice(offset), ...chars.slice(0, offset)].join('');
        document.title = rotated;
      }, 260);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        startRetention();
      } else {
        stopRetention();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      stopRetention();
    };
  }, [disabled]);
}
