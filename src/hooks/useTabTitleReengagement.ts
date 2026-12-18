import { useEffect, useRef } from 'react';
import { sanitizePlainText } from '../utils/securitySanitizer';
import { tabSyncBus, type TabSyncEvent } from '../utils/tabSyncBus';

export interface UseTabTitleReengagementOptions {
  cartCount: number;
  activeProductName?: string | null;
  activeEscrowUpdates?: number;
  disabled?: boolean;
}

function drawBadgeFaviconDataUrl(
  baseImage: HTMLImageElement | null,
  options: { count: number; isEscrowAlert: boolean }
): string | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    if (baseImage) {
      ctx.drawImage(baseImage, 0, 0, 32, 32);
    } else {
      // Monograma WECOM nítido sobre canvas 32x32
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.roundRect(0, 0, 32, 32, 7);
      ctx.fill();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(6.5, 10.5);
      ctx.lineTo(11, 21.5);
      ctx.lineTo(16, 12.5);
      ctx.lineTo(21, 21.5);
      ctx.lineTo(25.5, 10.5);
      ctx.stroke();
    }

    // Badge circular temporal con contador o punto Escrow
    const badgeColor = options.isEscrowAlert ? '#045743' : '#C84B28';
    ctx.fillStyle = badgeColor;
    ctx.beginPath();
    ctx.arc(24.5, 7.5, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    if (options.count > 0 && !options.isEscrowAlert) {
      const label = options.count > 9 ? '9+' : String(options.count);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 8px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 24.5, 7.8);
    }

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

export function buildReengagementFrames(params: {
  cartCount: number;
  activeProductName?: string | null;
  activeEscrowUpdates?: number;
}): string[] {
  const escrowUpdates = params.activeEscrowUpdates ?? 0;
  if (escrowUpdates > 0) {
    return ['🔔 Tu pedido Escrow cambió · WECOM  '];
  }

  if (params.cartCount > 0) {
    return [
      `🛒 (${params.cartCount}) Tu selección te espera · WECOM  `,
      '⏳ Aplica tu cupón disponible hoy · WECOM  ',
    ];
  }

  const shortName = sanitizePlainText(params.activeProductName ?? '', 26);
  if (shortName) {
    return [`👀 ¿Sigues mirando ${shortName}? · WECOM  `];
  }

  return ['✨ Nuevas piezas y retiro hoy · WECOM  '];
}

/**
 * Sincronización de pestaña inactiva con Page Visibility API, tabSyncBus y badge Canvas 32×32.
 * Prioridad:
 * 1. Alerta Escrow desde otra pestaña / órdenes activas
 * 2. Carrito con ítems
 * 3. Producto activo inspeccionado (sanitizado)
 * 4. Navegación general
 */
export function useTabTitleReengagement({
  cartCount,
  activeProductName = null,
  activeEscrowUpdates = 0,
  disabled = false,
}: UseTabTitleReengagementOptions): void {
  const originalTitleRef = useRef<string | null>(null);
  const originalFaviconRef = useRef<string | null>(null);
  const intervalRef = useRef<number | null>(null);

  const remoteEscrowDeltaRef = useRef(0);
  const remoteCartOverrideRef = useRef<number | null>(null);
  const latestPropsRef = useRef({
    cartCount,
    activeProductName,
    activeEscrowUpdates,
  });

  latestPropsRef.current = {
    cartCount,
    activeProductName,
    activeEscrowUpdates,
  };

  useEffect(() => {
    remoteCartOverrideRef.current = null;
  }, [cartCount]);

  useEffect(() => {
    remoteEscrowDeltaRef.current = 0;
  }, [activeEscrowUpdates]);

  useEffect(() => {
    if (typeof document === 'undefined') return;

    let cancelled = false;
    const getFaviconLink = (): HTMLLinkElement | null =>
      document.querySelector('link[rel="icon"]');

    const clearTimer = () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };

    const restoreTabLook = () => {
      clearTimer();
      remoteEscrowDeltaRef.current = 0;
      if (originalTitleRef.current !== null) {
        document.title = originalTitleRef.current;
        originalTitleRef.current = null;
      }
      const iconLink = getFaviconLink();
      if (iconLink && originalFaviconRef.current !== null) {
        try {
          iconLink.setAttribute('href', originalFaviconRef.current);
        } catch {
          // Ignorar errores de atributo DOM
        }
        originalFaviconRef.current = null;
      }
    };

    if (disabled) {
      restoreTabLook();
      return;
    }

    const applyBadgeFavicon = (count: number, isEscrowAlert: boolean) => {
      const iconLink = getFaviconLink();
      if (!iconLink) return;
      if (originalFaviconRef.current === null) {
        originalFaviconRef.current = iconLink.getAttribute('href') ?? '';
      }

      const fallbackUri = drawBadgeFaviconDataUrl(null, { count, isEscrowAlert });
      if (fallbackUri) {
        try {
          iconLink.setAttribute('href', fallbackUri);
        } catch {
          // Ignorar
        }
      }

      const srcHref = originalFaviconRef.current;
      if (srcHref && typeof Image === 'function') {
        try {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            if (cancelled || !document.hidden) return;
            const drawn = drawBadgeFaviconDataUrl(img, { count, isEscrowAlert });
            if (drawn) {
              try {
                iconLink.setAttribute('href', drawn);
              } catch {
                // Ignorar
              }
            }
          };
          img.onerror = () => {
            // Ya tenemos fallbackUri dibujado con el monograma WECOM
          };
          img.src = srcHref;
        } catch {
          // Fallback canvas ya aplicado
        }
      }
    };

    const renderHiddenState = () => {
      if (originalTitleRef.current === null) {
        originalTitleRef.current = document.title;
      }

      const effectiveCart =
        remoteCartOverrideRef.current ?? latestPropsRef.current.cartCount;
      const effectiveEscrow =
        latestPropsRef.current.activeEscrowUpdates + remoteEscrowDeltaRef.current;

      const frames = buildReengagementFrames({
        cartCount: effectiveCart,
        activeProductName: latestPropsRef.current.activeProductName,
        activeEscrowUpdates: effectiveEscrow,
      });

      applyBadgeFavicon(effectiveCart, effectiveEscrow > 0);
      clearTimer();

      const prefersReduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (prefersReduced) {
        document.title = frames[0].trimEnd();
        return;
      }

      let frameIdx = 0;
      let charOffset = 0;
      let stepCounter = 0;
      document.title = frames[0];

      intervalRef.current = window.setInterval(() => {
        const activeFrame = frames[frameIdx % frames.length];
        const chars = Array.from(activeFrame);
        charOffset = (charOffset + 1) % Math.max(1, chars.length);
        const rotated = [
          ...chars.slice(charOffset),
          ...chars.slice(0, charOffset),
        ].join('');
        document.title = rotated;

        stepCounter += 1;
        if (frames.length > 1 && stepCounter % 14 === 0) {
          frameIdx = (frameIdx + 1) % frames.length;
          charOffset = 0;
        }
      }, 280);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        renderHiddenState();
      } else {
        restoreTabLook();
      }
    };

    const unsubscribeSync = tabSyncBus.subscribe((event: TabSyncEvent) => {
      const isEscrowMutation =
        event.type === 'ORDER_CREATED' ||
        (event.type === 'DB_MUTATION' && event.table === 'orders') ||
        (event.type === 'CACHE_UPDATED' && event.meta?.domain === 'escrow');

      if (isEscrowMutation) {
        remoteEscrowDeltaRef.current += 1;
        if (document.hidden) {
          renderHiddenState();
        }
      }

      if (
        event.type === 'CACHE_UPDATED' &&
        event.meta?.domain === 'cart' &&
        typeof event.meta.cartCount === 'number'
      ) {
        remoteCartOverrideRef.current = Math.max(0, event.meta.cartCount);
        if (document.hidden) {
          renderHiddenState();
        }
      }
    });

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      unsubscribeSync();
      restoreTabLook();
    };
  }, [disabled]);
}
