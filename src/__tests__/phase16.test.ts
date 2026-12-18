import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CompactHeader } from '../components/CompactHeader';
import { SlimRail, type SlimRailProps } from '../components/SlimRail';
import { CATEGORIES } from '../data/catalog';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function createHandlers(): Omit<
  SlimRailProps,
  'cartCount' | 'favoritesCount' | 'points' | 'activeView' | 'isToolsOpen' | 'onToolsOpenChange'
> {
  return {
    onGoHome: vi.fn(),
    onSelectCategory: vi.fn(),
    onOpenFlashDeals: vi.fn(),
    onOpenOfficialStores: vi.fn(),
    onOpenWatchlist: vi.fn(),
    onOpenBundleBuilder: vi.fn(),
    onOpenRewardsHub: vi.fn(),
    onOpenWelcomeModal: vi.fn(),
    onOpenCart: vi.fn(),
    onOpenDashboard: vi.fn(),
    onOpenPublish: vi.fn(),
    onOpenHelp: vi.fn(),
  };
}

describe('Fase 16: Rediseño UX SlimRail + Menú Bento 1px', () => {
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

  function renderSlimRail(overrides: Partial<SlimRailProps> = {}) {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    const handlers = createHandlers();
    const props: SlimRailProps = {
      cartCount: 3,
      favoritesCount: 2,
      points: 450,
      activeView: 'store',
      isToolsOpen: true,
      onToolsOpenChange: vi.fn(),
      ...handlers,
      ...overrides,
    };

    act(() => {
      root?.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(
            MotionConfig,
            { reducedMotion: 'user' },
            React.createElement(SlimRail, props)
          )
        )
      );
    });

    return { host, props };
  }

  it('muestra cabecera WECOM · MENÚ con puntos, favoritos y safe area pb-24 en nav', () => {
    const { host } = renderSlimRail({
      points: 680,
      favoritesCount: 4,
      cartCount: 2,
    });

    const nav = host.querySelector('nav[data-lenis-prevent]');
    expect(nav).not.toBeNull();
    expect(nav?.className).toContain('pb-24');
    expect(host.textContent).toContain('WECOM · MENÚ');
    expect(host.textContent).toContain('Atajos, colecciones y tu cuenta');
    expect(host.textContent).toContain('680 pts');
    expect(host.textContent).toContain('4 guardados');
  });

  it('renderiza el Grid Bento 2×2 y dispara cada acceso rápido cerrando el menú', () => {
    const onToolsOpenChange = vi.fn();
    const { host, props } = renderSlimRail({ onToolsOpenChange });

    const buttons = Array.from(host.querySelectorAll('nav button'));
    const findByText = (needle: string) =>
      buttons.find((btn) => btn.textContent?.includes(needle));

    const flashBtn = findByText('Relámpago');
    const storesBtn = findByText('Tiendas (4)');
    const bundleBtn = findByText('Armar Set');
    const gamesBtn = findByText('Juegos');

    expect(flashBtn).toBeDefined();
    expect(storesBtn).toBeDefined();
    expect(bundleBtn).toBeDefined();
    expect(gamesBtn).toBeDefined();

    act(() => {
      flashBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(props.onOpenFlashDeals).toHaveBeenCalledTimes(1);
    expect(onToolsOpenChange).toHaveBeenLastCalledWith(false);

    act(() => {
      storesBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(props.onOpenOfficialStores).toHaveBeenCalledTimes(1);

    act(() => {
      bundleBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(props.onOpenBundleBuilder).toHaveBeenCalledTimes(1);

    act(() => {
      gamesBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(props.onOpenRewardsHub).toHaveBeenCalledTimes(1);
  });

  it('colapsa por defecto Explorar colecciones (08) con miniaturas y expande las 8 tarjetas visuales con imagen destacada', () => {
    const { host, props } = renderSlimRail();

    const toggle = host.querySelector(
      'button[aria-controls="slim-rail-collections-grid"]'
    ) as HTMLButtonElement | null;
    expect(toggle).not.toBeNull();
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    expect(host.querySelector('#slim-rail-collections-grid')).toBeNull();
    expect(host.textContent).toContain('Tech, Moda, Óptica, Botánica y 4 más');
    expect(toggle?.querySelectorAll('img').length).toBe(4);

    act(() => {
      toggle?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(toggle?.getAttribute('aria-expanded')).toBe('true');
    expect(toggle?.querySelectorAll('img').length).toBe(0);
    const grid = host.querySelector('#slim-rail-collections-grid');
    expect(grid).not.toBeNull();
    expect(grid?.className).toContain('grid-cols-2');

    const categoryButtons = grid?.querySelectorAll('button') ?? [];
    expect(categoryButtons.length).toBe(CATEGORIES.length);

    const cardImages = Array.from(grid?.querySelectorAll('img') ?? []);
    expect(cardImages.length).toBe(CATEGORIES.length);
    for (const img of cardImages) {
      expect(img.getAttribute('src')).toBeTruthy();
      expect(img.getAttribute('alt')?.trim().length).toBeGreaterThan(0);
    }

    act(() => {
      categoryButtons[2]?.dispatchEvent(
        new MouseEvent('click', { bubbles: true })
      );
    });
    expect(props.onSelectCategory).toHaveBeenCalledWith(CATEGORIES[2].id);
  });

  it('muestra filas limpias de Mi Espacio y Vendedor & Sistema con todas las acciones intactas', () => {
    const { host, props } = renderSlimRail({
      favoritesCount: 5,
      cartCount: 3,
    });

    const buttons = Array.from(host.querySelectorAll('nav button'));
    const clickByText = (label: string) => {
      const target = buttons.find((b) => b.textContent?.includes(label));
      expect(target).toBeDefined();
      act(() => {
        target?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      });
    };

    clickByText('Favoritos');
    expect(props.onOpenWatchlist).toHaveBeenCalledTimes(1);

    clickByText('Tu Bolsa');
    expect(props.onOpenCart).toHaveBeenCalledTimes(1);

    clickByText('Centro de Ayuda y Escrow');
    expect(props.onOpenHelp).toHaveBeenCalledTimes(1);

    clickByText('Publicar producto');
    expect(props.onOpenPublish).toHaveBeenCalledTimes(1);

    clickByText('Panel WECOM STORE');
    expect(props.onOpenDashboard).toHaveBeenCalledTimes(1);

    clickByText('Guía de bienvenida');
    expect(props.onOpenWelcomeModal).toHaveBeenCalledTimes(1);
  });

  it('incluye tooltips en el rail fijo de 56px y cierra el menú con Escape', () => {
    const onToolsOpenChange = vi.fn();
    const { host } = renderSlimRail({
      activeView: 'dashboard',
      isToolsOpen: true,
      onToolsOpenChange,
    });

    const tooltips = Array.from(
      host.querySelectorAll('aside [role="tooltip"]')
    ).map((el) => el.textContent?.trim());

    expect(tooltips).toContain('Menú');
    expect(tooltips).toContain('Favoritos');
    expect(tooltips).toContain('Publicar');
    expect(tooltips).toContain('Panel');
    expect(tooltips).toContain('Ayuda');
    expect(tooltips).toContain('Bolsa');

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(onToolsOpenChange).toHaveBeenCalledWith(false);
  });

  it('extiende y da respiro visual al Nivel 2 de CompactHeader manteniendo filtros y Tiendas Oficiales', () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const onFilterChange = vi.fn();
    const onOpenOfficialStores = vi.fn();

    act(() => {
      root?.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(
            MotionConfig,
            { reducedMotion: 'user' },
            React.createElement(CompactHeader, {
              query: '',
              quickFilter: 'tech',
              points: 320,
              cartCount: 1,
              subtotal: 49900,
              onGoHome: vi.fn(),
              onOpenToolsMenu: vi.fn(),
              onOpenOfficialStores,
              onOpenSearchPalette: vi.fn(),
              onOpenRewardsHub: vi.fn(),
              onOpenProfile: vi.fn(),
              onOpenCart: vi.fn(),
              onFilterChange,
            })
          )
        )
      );
    });

    const level2 = host.querySelector('header > div:nth-of-type(2)');
    expect(level2).not.toBeNull();
    expect(level2?.className).toContain('min-h-[54px]');

    const filterNav = level2?.querySelector('nav[aria-label="Filtros rápidos de catálogo"]');
    expect(filterNav).not.toBeNull();
    expect(filterNav?.className).toContain('lg:justify-between');

    const prefsBtn = level2?.querySelector(
      'button[aria-label="Filtros de búsqueda y preferencias"]'
    ) as HTMLButtonElement | null;
    act(() => {
      prefsBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    const prefsPopover = level2?.querySelector('#header-search-prefs-popover');
    const techBtn = Array.from(prefsPopover?.querySelectorAll('button') ?? []).find(
      (btn) => btn.textContent?.includes('Tech & Electro')
    );
    expect(techBtn?.getAttribute('aria-pressed')).toBe('true');

    const flashBtn = Array.from(filterNav?.querySelectorAll('button') ?? []).find(
      (btn) => btn.textContent?.includes('Relámpago')
    );
    act(() => {
      flashBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onFilterChange).toHaveBeenCalledWith('flash');

    const storesBtn = Array.from(level2?.querySelectorAll('button') ?? []).find(
      (btn) => btn.textContent?.includes('Tiendas Oficiales')
    );
    act(() => {
      storesBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onOpenOfficialStores).toHaveBeenCalledTimes(1);
  });
});
