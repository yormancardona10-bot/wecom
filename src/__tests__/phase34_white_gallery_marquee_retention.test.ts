import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TopMarqueeBanner } from '../components/TopMarqueeBanner';
import {
  buildRetentionTitleMessage,
  useTabRetention,
} from '../hooks/useTabRetention';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('Fase 34 · Blanco Galería, Franja Marquee y Retención de Pestaña', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    if (host) {
      host.remove();
      host = null;
    }
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('TopMarqueeBanner renderiza mensajes continuos y se oculta en Centro del Comerciante', async () => {
    const onOpenFlashDeals = vi.fn();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root!.render(
        React.createElement(TopMarqueeBanner, {
          hidden: false,
          onOpenFlashDeals,
        })
      );
    });

    const region = host.querySelector('[role="region"]');
    expect(region).not.toBeNull();
    expect(host.textContent).toContain('ENVÍO GRATIS EN PEDIDOS DESDE $99.000 COP');
    expect(host.textContent).toContain('COMPRA PROTEGIDA CON CUSTODIA ESCROW');

    const flashBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('OFERTAS RELÁMPAGO')
    );
    expect(flashBtn).toBeDefined();
    await act(async () => {
      flashBtn?.click();
    });
    expect(onOpenFlashDeals).toHaveBeenCalledTimes(1);

    await act(async () => {
      root!.render(
        React.createElement(TopMarqueeBanner, {
          hidden: true,
          onOpenFlashDeals,
        })
      );
    });
    expect(host.querySelector('[role="region"]')).toBeNull();
  });

  it('buildRetentionTitleMessage incluye conteo de bolsa cuando hay productos', () => {
    const emptyMsg = buildRetentionTitleMessage(0, 0);
    expect(emptyMsg).toContain('Ofertas Relámpago WECOM');

    const cartMsg = buildRetentionTitleMessage(2, 149900);
    expect(cartMsg).toContain('2 productos');
    expect(cartMsg).toContain('149.900');
  });

  it('useTabRetention anima document.title y favicon al ocultar pestaña y los restaura al volver', async () => {
    vi.useFakeTimers();
    const originalTitle = 'WECOM · Galería Oficial';
    const originalFavicon = '/icon.svg';
    document.title = originalTitle;

    const iconLink = document.createElement('link');
    iconLink.setAttribute('rel', 'icon');
    iconLink.setAttribute('href', originalFavicon);
    document.head.appendChild(iconLink);

    function Harness({ cartCount, subtotal }: { cartCount: number; subtotal: number }) {
      useTabRetention({ cartCount, subtotal });
      return null;
    }

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root!.render(React.createElement(Harness, { cartCount: 1, subtotal: 89900 }));
    });

    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => true,
    });
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(document.title).toContain('1 producto');
    expect(iconLink.getAttribute('href')).toContain('data:image/svg+xml');

    const firstAnimatedTitle = document.title;
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(document.title).not.toBe(firstAnimatedTitle);

    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => false,
    });
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(document.title).toBe(originalTitle);
    expect(iconLink.getAttribute('href')).toBe(originalFavicon);

    iconLink.remove();
  });
});
