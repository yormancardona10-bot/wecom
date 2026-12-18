import fs from 'node:fs';
import path from 'node:path';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ANNOUNCEMENT_DISMISS_STORAGE_KEY,
  ANNOUNCEMENT_ITEMS,
  AnnouncementMarquee,
} from '../components/AnnouncementMarquee';
import { MerchantWorkspaceView } from '../components/MerchantWorkspaceView';
import {
  buildReengagementFrames,
  useTabTitleReengagement,
  type UseTabTitleReengagementOptions,
} from '../hooks/useTabTitleReengagement';
import { tabSyncBus } from '../utils/tabSyncBus';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function TabReengagementHarness(props: UseTabTitleReengagementOptions) {
  useTabTitleReengagement(props);
  return null;
}

describe('Fase 39 · Pivote Blanco Retail, AnnouncementMarquee y Pestaña Dinámica con tabSyncBus', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;
  const initialTitle = 'WECOM · Veloza — E-Commerce Editorial & Ofertas Relámpago';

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
    document.querySelectorAll('link[rel="icon"]').forEach((el) => el.remove());
    try {
      window.sessionStorage.removeItem(ANNOUNCEMENT_DISMISS_STORAGE_KEY);
    } catch {
      // Ignorar si sessionStorage no existe
    }
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => false,
    });
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
    document.title = initialTitle;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('AnnouncementMarquee duplica pista con aria-hidden="true", guarda cierre en sessionStorage y respeta hidden', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        React.createElement(AnnouncementMarquee, {
          hidden: false,
          onOpenFlashDeals: vi.fn(),
          onOpenEscrowGuarantee: vi.fn(),
          onOpenRewardsHub: vi.fn(),
        })
      );
    });

    const region = host.querySelector('[role="region"]');
    expect(region).not.toBeNull();
    expect(region?.className).toContain('h-8');

    const track = host.querySelector('.wecom-marquee-track');
    expect(track).not.toBeNull();
    const trackCopies = Array.from(track?.children ?? []);
    expect(trackCopies).toHaveLength(2);
    expect(trackCopies[0]?.getAttribute('aria-hidden')).toBe('false');
    expect(trackCopies[1]?.getAttribute('aria-hidden')).toBe('true');

    for (const item of ANNOUNCEMENT_ITEMS) {
      expect(host.textContent).toContain(item);
    }

    const closeBtn = host.querySelector(
      'button[aria-label="Cerrar anuncios de la franja superior"]'
    ) as HTMLButtonElement | null;
    expect(closeBtn).not.toBeNull();

    await act(async () => {
      closeBtn?.click();
    });

    expect(host.querySelector('[role="region"]')).toBeNull();
    expect(
      window.sessionStorage.getItem(ANNOUNCEMENT_DISMISS_STORAGE_KEY)
    ).toBe('1');

    // Al remontar dentro de la misma sesión permanece oculto
    await act(async () => {
      root?.unmount();
    });
    root = createRoot(host);
    await act(async () => {
      root?.render(React.createElement(AnnouncementMarquee, { hidden: false }));
    });
    expect(host.querySelector('[role="region"]')).toBeNull();

    // Limpiar sesión y validar hidden=true (Centro del Comerciante)
    window.sessionStorage.removeItem(ANNOUNCEMENT_DISMISS_STORAGE_KEY);
    await act(async () => {
      root?.unmount();
    });
    root = createRoot(host);
    await act(async () => {
      root?.render(React.createElement(AnnouncementMarquee, { hidden: true }));
    });
    expect(host.querySelector('[role="region"]')).toBeNull();
  });

  it('buildReengagementFrames respeta prioridades Escrow > Carrito > Producto sanitizado > General', () => {
    expect(
      buildReengagementFrames({
        cartCount: 3,
        activeProductName: 'Audífonos Studio',
        activeEscrowUpdates: 1,
      })
    ).toEqual(['🔔 Tu pedido Escrow cambió · WECOM  ']);

    expect(
      buildReengagementFrames({
        cartCount: 2,
        activeProductName: 'Audífonos Studio',
        activeEscrowUpdates: 0,
      })
    ).toEqual([
      '🛒 (2) Tu selección te espera · WECOM  ',
      '⏳ Aplica tu cupón disponible hoy · WECOM  ',
    ]);

    expect(
      buildReengagementFrames({
        cartCount: 0,
        activeProductName: 'Reloj\u0007\u0000 Crono',
        activeEscrowUpdates: 0,
      })
    ).toEqual(['👀 ¿Sigues mirando Reloj Crono? · WECOM  ']);

    expect(
      buildReengagementFrames({
        cartCount: 0,
        activeProductName: null,
        activeEscrowUpdates: 0,
      })
    ).toEqual(['✨ Nuevas piezas y retiro hoy · WECOM  ']);
  });

  it('useTabTitleReengagement ejecuta ciclo hidden -> visible, restaura título/favicon, limpia intervalos y escucha tabSyncBus', async () => {
    vi.useFakeTimers();
    const clearIntervalSpy = vi.spyOn(window, 'clearInterval');
    const setIntervalSpy = vi.spyOn(window, 'setInterval');

    document.title = initialTitle;
    const iconLink = document.createElement('link');
    iconLink.setAttribute('rel', 'icon');
    iconLink.setAttribute('href', './icon.svg');
    document.head.appendChild(iconLink);

    // Mock Canvas 2D mínimo en jsdom para verificar badge 32x32
    const fakeCtx = {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'round',
      lineJoin: 'round',
      font: '',
      textAlign: 'center',
      textBaseline: 'middle',
      beginPath: vi.fn(),
      roundRect: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      arc: vi.fn(),
      fillText: vi.fn(),
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D;

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((
      contextId: string
    ) => (contextId === '2d' ? fakeCtx : null)) as typeof HTMLCanvasElement.prototype.getContext);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
      'data:image/png;base64,WECOM32BADGE'
    );

    let hiddenFlag = false;
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => hiddenFlag,
    });

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        React.createElement(TabReengagementHarness, {
          cartCount: 2,
          activeProductName: 'Cafetera V60',
          activeEscrowUpdates: 0,
          disabled: false,
        })
      );
    });

    // 1. Pasa a pestaña oculta -> muestra carrito y badge canvas
    hiddenFlag = true;
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(document.title).toContain('🛒 (2) Tu selección te espera · WECOM');
    expect(iconLink.getAttribute('href')).toBe(
      'data:image/png;base64,WECOM32BADGE'
    );
    expect(setIntervalSpy).toHaveBeenCalledTimes(1);

    // 2. Evento remoto ORDER_CREATED vía tabSyncBus (simulando otra pestaña) -> prioridad Escrow
    await act(async () => {
      const busInternal = tabSyncBus as unknown as {
        handleIncoming: (raw: unknown) => void;
      };
      busInternal.handleIncoming({
        type: 'ORDER_CREATED',
        senderId: 'other-tab-99',
        timestamp: Date.now(),
        table: 'orders',
      });
    });

    expect(document.title).toContain('🔔 Tu pedido Escrow cambió · WECOM');

    // 3. Regresa a pestaña visible -> limpia intervalo y restaura título y favicon originales
    hiddenFlag = false;
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(clearIntervalSpy).toHaveBeenCalled();
    expect(document.title).toBe(initialTitle);
    expect(iconLink.getAttribute('href')).toBe('./icon.svg');
  });

  it('useTabTitleReengagement usa modo estático bajo prefers-reduced-motion y no actúa cuando disabled=true', async () => {
    vi.useFakeTimers();
    const setIntervalSpy = vi.spyOn(window, 'setInterval');
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    document.title = initialTitle;
    let hiddenFlag = false;
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => hiddenFlag,
    });

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        React.createElement(TabReengagementHarness, {
          cartCount: 0,
          activeProductName: 'Lámpara Halo',
          activeEscrowUpdates: 0,
          disabled: false,
        })
      );
    });

    hiddenFlag = true;
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(document.title).toBe('👀 ¿Sigues mirando Lámpara Halo? · WECOM');
    expect(setIntervalSpy).not.toHaveBeenCalled();

    // Con disabled=true (Centro del Comerciante) restaura y no vuelve a cambiar título
    await act(async () => {
      root?.render(
        React.createElement(TabReengagementHarness, {
          cartCount: 4,
          activeProductName: 'Lámpara Halo',
          activeEscrowUpdates: 2,
          disabled: true,
        })
      );
    });

    expect(document.title).toBe(initialTitle);
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(document.title).toBe(initialTitle);
  });

  it('mantiene tokens Blancos Retail en index.css y oculta AnnouncementMarquee, CompactHeader y SubcategoryBar en view.kind === "merchant"', async () => {
    const css = fs.readFileSync(
      path.resolve(process.cwd(), 'src/index.css'),
      'utf8'
    );
    expect(css).toContain('--bg-canvas: #FFFFFF');
    expect(css).toContain('--bg-surface: #F7F7F7');
    expect(css).toContain('--bg-surface-alt: #F3F4F6');
    expect(css).toContain('--border-retail: #E5E7EB');
    expect(css).toContain('--ink-primary: #111827');
    expect(css).toContain('@keyframes wecom-marquee');

    const appSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/App.tsx'),
      'utf8'
    );
    expect(appSrc).toContain('<AnnouncementMarquee');
    expect(appSrc).toContain("hidden={view.kind === 'merchant'}");
    expect(appSrc).toContain("view.kind !== 'merchant'");
    expect(appSrc).toContain('useTabTitleReengagement');

    // Renderizar MerchantWorkspaceView directamente y verificar aislamiento total de barras de comprador
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(
            MotionConfig,
            { reducedMotion: 'user' },
            React.createElement(
              React.Fragment,
              null,
              React.createElement(AnnouncementMarquee, { hidden: true }),
              React.createElement(MerchantWorkspaceView, {
                onBackToStore: vi.fn(),
                onOpenNewProduct: vi.fn(),
                onOpenMessages: vi.fn(),
              })
            )
          )
        )
      );
    });

    expect(
      host.querySelector(
        '[aria-label="Anuncios de envío, custodia Escrow y beneficios WECOM"]'
      )
    ).toBeNull();
    expect(
      host.querySelector('button[aria-label="Abrir Menú Editorial WECOM"]')
    ).toBeNull();
    expect(
      host.querySelector(
        'nav[aria-label="Sub-filtros y ordenamiento contextual"]'
      )
    ).toBeNull();
    expect(host.textContent).toContain('Centro del Comerciante');
  });
});
