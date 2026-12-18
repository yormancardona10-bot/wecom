import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CompactHeader } from '../components/CompactHeader';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('Fase 33 · Barra Superior: Hamburguesa y Accesos Vender / Mi Comercio', () => {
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
  });

  async function renderHeader(
    overrides: Partial<React.ComponentProps<typeof CompactHeader>> = {}
  ) {
    const props: React.ComponentProps<typeof CompactHeader> = {
      query: '',
      quickFilter: 'all',
      points: 120,
      cartCount: 2,
      subtotal: 129900,
      isRailOpen: false,
      activeEscrowCount: 1,
      onGoHome: vi.fn(),
      onOpenToolsMenu: vi.fn(),
      onOpenOfficialStores: vi.fn(),
      onOpenSearchPalette: vi.fn(),
      onOpenRewardsHub: vi.fn(),
      onOpenProfile: vi.fn(),
      onOpenSellerPublish: vi.fn(),
      onOpenMerchant: vi.fn(),
      onOpenCart: vi.fn(),
      onFilterChange: vi.fn(),
      ...overrides,
    };

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root!.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(
            MotionConfig,
            { reducedMotion: 'user' },
            React.createElement(CompactHeader, props)
          )
        )
      );
    });
    return props;
  }

  it('elimina el botón hamburguesa, renderiza el botón textual Menú junto a WECOM y abre el Mega-Menú Editorial de 4 columnas', async () => {
    const props = await renderHeader({
      onSelectCategory: vi.fn(),
      onOpenHelp: vi.fn(),
    });
    expect(
      host!.querySelector('button[aria-label="Abrir menú de navegación"]')
    ).toBeNull();
    expect(host!.querySelector('path[d="M2 4H14M2 8H11M2 12H14"]')).toBeNull();

    const menuBtn = host!.querySelector(
      'button[aria-label="Abrir Menú Editorial WECOM"]'
    ) as HTMLButtonElement | null;
    expect(menuBtn).not.toBeNull();
    expect(menuBtn?.textContent).toContain('Menú');
    expect(menuBtn?.getAttribute('aria-expanded')).toBe('false');
    expect(host!.textContent).toContain('WECOM');

    await act(async () => {
      menuBtn?.click();
    });
    const megaMenu = host!.querySelector('#wecom-editorial-megamenu');
    expect(megaMenu).not.toBeNull();
    expect(megaMenu?.textContent).toContain('Colecciones y categorías');
    expect(megaMenu?.textContent).toContain('Explorar tienda');
    expect(megaMenu?.textContent).toContain('Juegos 3D y Mis Premios');
    expect(megaMenu?.textContent).toContain('Comercio y Soporte');
    expect(props.onGoHome).not.toHaveBeenCalled();
  });

  it('al hacer clic en Vender dispara onOpenSellerPublish', async () => {
    const props = await renderHeader();
    const sellBtn = Array.from(host!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Vender')
    );
    expect(sellBtn).toBeDefined();

    await act(async () => {
      sellBtn?.click();
    });
    expect(props.onOpenSellerPublish).toHaveBeenCalledTimes(1);
  });

  it('al hacer clic en Mi Comercio dispara onOpenMerchant y muestra indicador Escrow', async () => {
    const props = await renderHeader({ activeEscrowCount: 2 });
    const merchantBtn = Array.from(host!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Mi Comercio')
    );
    expect(merchantBtn).toBeDefined();

    const indicator = merchantBtn?.querySelector(
      '[aria-label="2 pedidos en custodia Escrow"]'
    );
    expect(indicator).not.toBeNull();

    await act(async () => {
      merchantBtn?.click();
    });
    expect(props.onOpenMerchant).toHaveBeenCalledTimes(1);
  });
});
