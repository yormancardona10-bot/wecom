import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MysteryBoxModal } from '../components/MysteryBoxModal';
import {
  OfflineStatusBanner,
  PWAInstallButton,
} from '../components/PWAInstallButton';
import { PerfDiagnosticsOverlay } from '../components/PerfDiagnosticsOverlay';
import { wecomDb, type DbProductRecord } from '../db/wecomDb';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const runtimeVitalsMock = vi.hoisted(() => ({
  getRuntimeVitalsSnapshot: vi.fn(() => ({
    lcpMs: 1450,
    clsScore: 0.021,
    inpMs: 88,
    ttfbMs: 120,
    heapUsedMb: 42.5,
    events: [],
  })),
  subscribeRuntimeVitals: vi.fn(() => () => undefined),
  recordRuntimeEvent: vi.fn(),
  initRuntimeVitals: vi.fn(),
}));

vi.mock('../utils/runtimeVitals', () => runtimeVitalsMock);

function installMatchMedia(): void {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

describe('Fase 42 · PWA Install, Diagnóstico de Rendimiento, 404 Seguro, MysteryBox y Cierre Documental', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;
  let originalMatchMedia: typeof window.matchMedia;
  const navigatorRestorers: Array<() => void> = [];

  function overrideNavigatorProperty(key: string, value: unknown): void {
    const ownDescriptor = Object.getOwnPropertyDescriptor(navigator, key);
    Object.defineProperty(navigator, key, {
      configurable: true,
      value,
    });
    navigatorRestorers.push(() => {
      if (ownDescriptor) {
        Object.defineProperty(navigator, key, ownDescriptor);
      } else {
        delete (navigator as unknown as Record<string, unknown>)[key];
      }
    });
  }

  function renderWithMotion(element: React.ReactElement): void {
    root?.render(
      React.createElement(
        LazyMotion,
        { features: domAnimation },
        React.createElement(
          MotionConfig,
          { reducedMotion: 'user' },
          element
        )
      )
    );
  }

  async function waitFor(
    assertion: () => void,
    timeoutMs: number = 2000
  ): Promise<void> {
    const startedAt = Date.now();
    let lastError: unknown;
    while (Date.now() - startedAt < timeoutMs) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
      try {
        assertion();
        return;
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error('waitFor agotó el tiempo de espera');
  }

  function findButtonByText(
    container: ParentNode,
    text: string
  ): HTMLButtonElement | null {
    return (
      Array.from(container.querySelectorAll('button')).find((button) =>
        button.textContent?.includes(text)
      ) ?? null
    );
  }

  beforeEach(async () => {
    originalMatchMedia = window.matchMedia;
    installMatchMedia();
    window.localStorage.clear();
    window.history.replaceState({}, '', '/');
    await wecomDb.products.clear();
  });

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
    while (navigatorRestorers.length > 0) {
      navigatorRestorers.pop()?.();
    }
    window.matchMedia = originalMatchMedia;
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
  });

  it('Prueba 1 · PWAInstallButton captura beforeinstallprompt, guía iOS/iPadOS con Escape y OfflineStatusBanner reacciona a offline/online', async () => {
    // 1.a beforeinstallprompt -> botón Instalar App -> prompt()
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      renderWithMotion(React.createElement(PWAInstallButton));
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    expect(host.textContent).not.toContain('Instalar App');

    const promptMock = vi.fn(() => Promise.resolve());
    const installEvent = new Event('beforeinstallprompt', {
      cancelable: true,
    });
    Object.defineProperty(installEvent, 'prompt', { value: promptMock });
    Object.defineProperty(installEvent, 'userChoice', {
      value: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
    });

    await act(async () => {
      window.dispatchEvent(installEvent);
    });

    expect(installEvent.defaultPrevented).toBe(true);
    await waitFor(() => {
      expect(host!.textContent).toContain('Instalar App');
    });

    const installBtn = findButtonByText(host, 'Instalar App');
    expect(installBtn).not.toBeNull();
    await act(async () => {
      installBtn!.click();
      await new Promise((resolve) => setTimeout(resolve, 30));
    });

    await waitFor(() => {
      expect(promptMock).toHaveBeenCalledTimes(1);
      expect(host!.textContent).not.toContain('Instalar App');
    });

    await act(async () => {
      root?.unmount();
    });
    root = null;
    host.remove();
    host = null;

    // 1.b iPadOS moderno (MacIntel + maxTouchPoints > 1) -> guía paso a paso y cierre con Escape
    overrideNavigatorProperty('platform', 'MacIntel');
    overrideNavigatorProperty('maxTouchPoints', 5);

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      renderWithMotion(React.createElement(PWAInstallButton));
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    await waitFor(() => {
      expect(host!.textContent).toContain('Instalar App');
    });

    const iosBtn = findButtonByText(host, 'Instalar App');
    await act(async () => {
      iosBtn!.click();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    const dialog = host.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute('aria-label')).toBe('Instalar WECOM en iOS');
    expect(host.textContent).toContain('Compartir');
    expect(host.textContent).toContain('Agregar a pantalla de inicio');
    expect(host.textContent).toContain('Agregar');

    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
      );
    });

    await waitFor(() => {
      expect(host!.querySelector('[role="dialog"]')).toBeNull();
    });

    await act(async () => {
      root?.unmount();
    });
    root = null;
    host.remove();
    host = null;

    // 1.c OfflineStatusBanner con eventos offline / online
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root!.render(React.createElement(OfflineStatusBanner));
    });

    expect(host.querySelector('[role="status"]')).toBeNull();
    expect(host.textContent).not.toContain('Sin conexión');

    await act(async () => {
      window.dispatchEvent(new Event('offline'));
    });
    await waitFor(() => {
      expect(host!.textContent).toContain('Sin conexión');
      expect(host!.querySelector('[role="status"]')).not.toBeNull();
    });

    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => {
      expect(host!.querySelector('[role="status"]')).toBeNull();
    });
  });

  it('Prueba 2 · PerfDiagnosticsOverlay oculto por defecto, visible con forceEnabled/?perf=1 con métricas y minimizable/restaurable', async () => {
    const productBase: Omit<DbProductRecord, 'id' | 'name'> = {
      code: 'PERF-01',
      category: 'tech-core',
      shortLabel: 'Perf',
      priceCop: 89900,
      originalPriceCop: 99900,
      discountPercent: 10,
      page: 1,
      image: '',
      isFlashDeal: false,
      isTopSeller: false,
      updatedAt: Date.now(),
    };
    await wecomDb.products.bulkPut([
      { ...productBase, id: 'perf-sku-1', name: 'Audífonos Perf Uno' },
      { ...productBase, id: 'perf-sku-2', name: 'Reloj Perf Dos', code: 'PERF-02' },
    ]);

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    // Oculto sin query ni forceEnabled
    await act(async () => {
      root!.render(React.createElement(PerfDiagnosticsOverlay));
    });
    expect(host.querySelector('aside')).toBeNull();
    expect(host.textContent).toBe('');

    // Visible con forceEnabled={true}
    await act(async () => {
      root!.render(
        React.createElement(PerfDiagnosticsOverlay, { forceEnabled: true })
      );
    });

    await waitFor(() => {
      const aside = host!.querySelector('aside');
      expect(aside).not.toBeNull();
      expect(aside?.getAttribute('aria-label')).toBe(
        'Diagnóstico de rendimiento WECOM'
      );
      expect(host!.textContent).toContain('2 SKUs');
    });

    const content = host.textContent ?? '';
    expect(content).toMatch(/\d+ FPS/);
    expect(content).toMatch(/IDB [\d.]+ ms/);
    expect(content).toContain('LCP 1450 ms');
    expect(content).toContain('CLS 0.021');
    expect(content).toContain('INP 88 ms');
    expect(content).toContain('Online');
    expect(content).toMatch(/\d+ pestañas/);

    // Online / Offline reactivo
    await act(async () => {
      window.dispatchEvent(new Event('offline'));
    });
    await waitFor(() => {
      expect(host!.textContent).toContain('Offline');
      expect(host!.textContent).not.toContain('Online');
    });
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => {
      expect(host!.textContent).toContain('Online');
    });

    // Minimizar y restaurar
    const hideBtn = host.querySelector(
      'button[aria-label="Ocultar diagnóstico de rendimiento"]'
    ) as HTMLButtonElement | null;
    expect(hideBtn).not.toBeNull();
    await act(async () => {
      hideBtn!.click();
    });
    await waitFor(() => {
      expect(host!.querySelector('aside')).toBeNull();
      const restoreBtn = host!.querySelector(
        'button[aria-label="Mostrar diagnóstico de rendimiento"]'
      );
      expect(restoreBtn?.textContent).toContain('Perf');
    });

    const restoreBtn = host.querySelector(
      'button[aria-label="Mostrar diagnóstico de rendimiento"]'
    ) as HTMLButtonElement | null;
    await act(async () => {
      restoreBtn!.click();
    });
    await waitFor(() => {
      expect(host!.querySelector('aside')).not.toBeNull();
    });

    await act(async () => {
      root?.unmount();
    });
    root = null;
    host.remove();
    host = null;

    // Visible con ?perf=1 sin forceEnabled
    window.history.replaceState({}, '', '/?perf=1');
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root!.render(React.createElement(PerfDiagnosticsOverlay));
    });

    await waitFor(() => {
      expect(host!.querySelector('aside')).not.toBeNull();
      expect(host!.textContent).toContain('SKUs');
      expect(host!.textContent).toContain('FPS');
    });
  });

  it('Prueba 3 · 404 seguro con lang es-CO, redirección anti open-redirect y MysteryBoxModal #FFFFFF copia MYSTERY35', async () => {
    const html404 = fs.readFileSync(
      path.resolve(process.cwd(), 'public/404.html'),
      'utf8'
    );
    expect(html404).toContain('lang="es-CO"');
    expect(html404).toContain("var BASE = '/wecom/';");
    expect(html404).toContain('window.location.replace(target);');
    expect(html404).toContain('target.indexOf(BASE) === 0');
    expect(html404).toContain("target.indexOf('//') !== 0");
    expect(html404).toContain('!/^[a-z][a-z0-9+.-]*:/i.test(target)');
    expect(html404).toContain('target = BASE;');
    expect(html404).toMatch(/#ffffff/i);
    expect(html404).toMatch(/#045743/i);
    expect(html404).toContain('url=/wecom/');

    const writeText = vi.fn().mockResolvedValue(undefined);
    overrideNavigatorProperty('clipboard', { writeText });

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const onClose = vi.fn();
    await act(async () => {
      renderWithMotion(
        React.createElement(MysteryBoxModal, {
          isOpen: true,
          alreadyClaimed: true,
          claimedGiftName: null,
          onClose,
          onClaimBox: vi.fn(),
          onApplyCoupon: vi.fn(),
        })
      );
    });

    await waitFor(() => {
      const dialog = host!.querySelector('[role="dialog"]');
      expect(dialog).not.toBeNull();
      const surface = dialog?.firstElementChild as HTMLElement | null;
      expect(surface?.className).toContain('bg-[#FFFFFF]');
      expect(surface?.className).toContain('text-[#111827]');
      expect(host!.textContent).toContain('MYSTERY35');
    });

    const copyBtn = host.querySelector(
      'button[aria-label="Copiar código MYSTERY35"]'
    ) as HTMLButtonElement | null;
    expect(copyBtn).not.toBeNull();

    await act(async () => {
      copyBtn!.click();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    expect(writeText).toHaveBeenCalledWith('MYSTERY35');
    await waitFor(() => {
      expect(host!.textContent).toContain('Copiado');
    });
  });

  it('Prueba 4 · Cierre de territorio documental con INTEGRACION_PENDIENTE_STUDIO.md y DOCUMENTO_IMPLEMENTACION_WECOM.md (10 tablas v6)', () => {
    const integracionPath = path.resolve(
      process.cwd(),
      'INTEGRACION_PENDIENTE_STUDIO.md'
    );
    const documentoPath = path.resolve(
      process.cwd(),
      'DOCUMENTO_IMPLEMENTACION_WECOM.md'
    );

    expect(fs.existsSync(integracionPath)).toBe(true);
    expect(fs.existsSync(documentoPath)).toBe(true);

    const integracion = fs.readFileSync(integracionPath, 'utf8');
    const documento = fs.readFileSync(documentoPath, 'utf8');

    const tables = [
      'products',
      'events',
      'orders',
      'searchLogs',
      'favorites',
      'stores',
      'promotions',
      'conversations',
      'messages',
      'users',
    ];
    for (const table of tables) {
      expect(integracion).toContain(table);
      expect(documento).toContain(table);
    }

    expect(integracion).toMatch(/WecomVelozaDB\s+v6/i);
    expect(documento).toMatch(/WecomVelozaDB\s+v6/i);
    expect(integracion).toContain('VaultBackupPanel');
    expect(integracion).toContain('Escrow');
    expect(integracion).toContain('PWA');
  });
});
