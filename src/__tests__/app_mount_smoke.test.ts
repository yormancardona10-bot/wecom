import 'fake-indexeddb/auto';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('virtual:pwa-register', () => ({
  registerSW: vi.fn(),
}));
import App from '../App';
import { ModuleErrorBoundary } from '../components/ModuleErrorBoundary';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('App mount smoke check', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    if (!window.matchMedia) {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: vi.fn().mockImplementation((query: string) => ({
          matches: false,
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        })),
      });
    }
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
    vi.restoreAllMocks();
  });

  it('monta App completo sin errores ni bloqueos', async () => {
    const consoleErr = vi.spyOn(console, 'error').mockImplementation(() => {});
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root?.render(
        React.createElement(ModuleErrorBoundary, {
          moduleName: 'WecomRoot',
          children: React.createElement(App),
        })
      );
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 200));
    });

    expect(host.textContent).toContain('WECOM');
    expect(host.textContent).toContain('Explorar');
    expect(host.textContent).not.toContain('Ocurrió una interrupción temporal');
    expect(consoleErr).not.toHaveBeenCalled();
  });
});
