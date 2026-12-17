import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EditorialProductShowroom } from '../components/EditorialProductShowroom';
import { InteractiveDepth25DView } from '../components/InteractiveDepth25DView';
import { OpticalLoupe } from '../components/OpticalLoupe';
import { ResilientImage } from '../components/ResilientImage';
import { CatalogFlashGrid } from '../components/CatalogFlashGrid';
import { PRODUCTS } from '../data/catalog';
import { filterCatalogProducts } from '../hooks/useStore';

describe('Phase 32 · Catálogo curado, tarjetas limpias y zoom óptico de precisión', () => {
  const sampleDataUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  const mount = (node: React.ReactElement) => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root?.render(
        React.createElement(MotionConfig, { reducedMotion: 'user' }, node)
      );
    });
    return host;
  };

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

  it('todos los productos del catálogo tienen descripción extensa, uso, materiales, cuidados y sin textos genéricos', () => {
    expect(PRODUCTS.length).toBeGreaterThanOrEqual(28);

    for (const product of PRODUCTS) {
      expect(product.description.trim().length).toBeGreaterThanOrEqual(60);
      expect(product.usageHistory?.trim().length ?? 0).toBeGreaterThanOrEqual(45);
      expect(product.usageHistory).not.toContain('Curado para uso cotidiano con respaldo directo');
      expect(product.ingredientsOrMaterials?.trim().length ?? 0).toBeGreaterThanOrEqual(25);
      expect(product.ingredientsOrMaterials).not.toContain('Materiales seleccionados de calidad comercial certificada');
      expect(product.careInstructions?.trim().length ?? 0).toBeGreaterThanOrEqual(25);
      expect(product.specs.length).toBeGreaterThanOrEqual(3);
      expect(product.reviewBreakdown?.highlights?.length ?? 0).toBe(3);
      expect(product.image).toBeTruthy();
      expect(product.imageAlt.length).toBeGreaterThan(10);
    }

    const byId = new Map(PRODUCTS.map((p) => [p.id, p]));
    expect(byId.get('belleza-dior-sauvage')?.image).not.toBe(
      byId.get('botanic-bonsai-set')?.image
    );
    expect(byId.get('ferreteria-llave-torque')?.image).not.toBe(
      byId.get('electro-espresso-compact')?.image
    );
    expect(byId.get('mascotas-comedero-ceramica')?.image).not.toBe(
      byId.get('living-set-v60')?.image
    );
    expect(byId.get('juguetes-bloques-madera')?.image).not.toBe(
      byId.get('living-set-v60')?.image
    );
    expect(byId.get('living-organizadores-bandeja')?.image).not.toBe(
      byId.get('living-set-v60')?.image
    );
  });

  it('OpticalLoupe calcula posición exacta sobre <img> real sin deformar background-size 220% y alterna 2.2× / 3.2×', () => {
    const el = mount(
      React.createElement(
        'div',
        { style: { width: '400px', height: '400px' } },
        React.createElement(
          OpticalLoupe,
          {
            src: sampleDataUrl,
            active: true,
            children: React.createElement('img', {
              src: sampleDataUrl,
              alt: 'Producto zoom',
            }),
          }
        )
      )
    );

    const lens = el.querySelector('[data-testid="optical-loupe-lens"]') as HTMLDivElement | null;
    expect(lens).not.toBeNull();
    expect(lens?.style.backgroundSize || '').toBe('');
    const lensImg = lens?.querySelector('img') as HTMLImageElement | null;
    expect(lensImg).not.toBeNull();
    expect(lensImg?.getAttribute('src')).toBe(sampleDataUrl);

    const stage = lens?.parentElement as HTMLDivElement;
    vi.spyOn(stage, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 400,
      bottom: 400,
      width: 400,
      height: 400,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    act(() => {
      stage.dispatchEvent(
        new MouseEvent('pointermove', { bubbles: true, clientX: 100, clientY: 300 })
      );
    });

    expect(el.textContent).toContain('LUPA 2.2×');
    expect(el.textContent).toContain('X:25% Y:75%');
    expect(lens?.style.left).toBe('100px');
    expect(lens?.style.top).toBe('300px');

    const toggleZoomBtn = el.querySelector(
      'button[aria-label="Cambiar nivel de aumento de lupa"]'
    ) as HTMLButtonElement | null;
    expect(toggleZoomBtn).not.toBeNull();

    act(() => {
      toggleZoomBtn?.click();
    });
    expect(el.textContent).toContain('LUPA 3.2×');
  });

  it('EditorialProductShowroom abre modal HD interactivo y usa lupa de precisión integrada', () => {
    if (typeof Element.prototype.scrollTo !== 'function') {
      Element.prototype.scrollTo = () => {};
    }

    const views = [
      { id: 'front' as const, label: '01 · Estudio', image: sampleDataUrl },
      { id: 'params' as const, label: '02 · Medidas y Ficha', image: sampleDataUrl },
      { id: 'lifestyle' as const, label: '03 · En Uso Real', image: sampleDataUrl },
      { id: 'rear' as const, label: '04 · Atrás 180°', image: sampleDataUrl },
      { id: 'macro' as const, label: '05 · Macro', image: sampleDataUrl },
    ];

    const el = mount(
      React.createElement(EditorialProductShowroom, {
        views,
        activeViewId: 'front',
        onSelectView: vi.fn(),
        productName: 'Cafetera Espresso Barista',
        activeImageUrl: sampleDataUrl,
      })
    );

    const loupeBtn = el.querySelector(
      'button[aria-label="Activar lupa 2.2 aumentos"]'
    ) as HTMLButtonElement | null;
    expect(loupeBtn).not.toBeNull();

    act(() => {
      loupeBtn?.click();
    });

    expect(el.querySelector('[data-testid="optical-loupe-lens"]')).not.toBeNull();

    const hdBtn = el.querySelector(
      'button[aria-label="Ampliar imagen en pantalla completa HD"]'
    ) as HTMLButtonElement | null;
    expect(hdBtn).not.toBeNull();

    act(() => {
      hdBtn?.click();
    });

    const dialog = el.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain('Zoom 1.8×');

    const zoomInBtn = el.querySelector(
      'button[aria-label="Acercar imagen HD"]'
    ) as HTMLButtonElement | null;
    act(() => {
      zoomInBtn?.click();
    });
    expect(dialog?.textContent).toContain('Zoom 2.3×');

    const closeBtn = el.querySelector(
      'button[aria-label="Cerrar vista HD"]'
    ) as HTMLButtonElement | null;
    act(() => {
      closeBtn?.click();
    });
    expect(el.querySelector('[role="dialog"]')).toBeNull();
  });

  it('CatalogFlashGrid muestra tarjetas limpias con extracto de ficha, calificación y variantes de color', () => {
    const sampleProducts = PRODUCTS.slice(0, 4);
    const el = mount(
      React.createElement(CatalogFlashGrid, {
        products: sampleProducts,
        catalogProducts: PRODUCTS,
        activeLabel: 'Selección WECOM',
        onSelectProduct: vi.fn(),
        onQuickAdd: vi.fn(),
        onResetToEditorial: vi.fn(),
      })
    );

    for (const p of sampleProducts) {
      const card = el.querySelector(`[data-testid="catalog-product-card-${p.id}"]`);
      expect(card).not.toBeNull();
      expect(card?.textContent).toContain(p.specs[0]);
      expect(card?.textContent).not.toContain('Top Marca');
    }
  });

  it('InteractiveDepth25DView renderiza canvas nítido de 420×420', () => {
    const el = mount(
      React.createElement(InteractiveDepth25DView, {
        imageSrc: sampleDataUrl,
        alt: 'Pieza 2.5D',
      })
    );

    const canvas = el.querySelector('canvas');
    expect(canvas).not.toBeNull();
    expect(canvas?.getAttribute('width')).toBe('420');
    expect(canvas?.getAttribute('height')).toBe('420');
  });

  it('catálogo expandido a 78 SKUs reales con imágenes 100% únicas, ratings válidos y búsqueda por segmento', () => {
    expect(PRODUCTS).toHaveLength(78);

    const uniqueImages = new Set(PRODUCTS.map((p) => p.image));
    expect(uniqueImages.size).toBe(PRODUCTS.length);

    const segmentCounts = new Map<string, number>();
    for (const p of PRODUCTS) {
      expect(p.segment).toBeTruthy();
      expect(p.rating).toBeGreaterThanOrEqual(4.3);
      expect(p.rating).toBeLessThanOrEqual(5);
      expect(p.price).toBeGreaterThan(0);
      expect(p.originalPrice).toBeGreaterThan(p.price);
      expect(p.image).not.toMatch(/unsplash\.com|picsum\.photos/i);
      expect(p.description.toLowerCase()).not.toContain('lorem ipsum');
      segmentCounts.set(p.segment!, (segmentCounts.get(p.segment!) ?? 0) + 1);
    }

    expect(segmentCounts.get('ropa-hombre')).toBeGreaterThanOrEqual(7);
    expect(segmentCounts.get('ropa-mujer')).toBeGreaterThanOrEqual(6);
    expect(segmentCounts.get('accesorios-hombre')).toBeGreaterThanOrEqual(7);
    expect(segmentCounts.get('accesorios-mujer')).toBeGreaterThanOrEqual(7);
    expect(segmentCounts.get('hogar')).toBeGreaterThanOrEqual(11);
    expect(segmentCounts.get('tecnologia')).toBeGreaterThanOrEqual(7);
    expect(segmentCounts.get('belleza-salud')).toBeGreaterThanOrEqual(5);
    expect(segmentCounts.get('ferreteria')).toBeGreaterThanOrEqual(5);
    expect(segmentCounts.get('mascotas')).toBeGreaterThanOrEqual(5);
    expect(segmentCounts.get('juguetes')).toBeGreaterThanOrEqual(5);

    const bySegmentSearch = filterCatalogProducts('accesorios mujer', 'all', PRODUCTS);
    expect(bySegmentSearch.length).toBeGreaterThanOrEqual(6);
  });

  it('ResilientImage configura lazy/async/no-referrer y muestra fallback elegante #F4F4F1 con marca al fallar', () => {
    const el = mount(
      React.createElement(ResilientImage, {
        src: 'https://invalid.local/missing.jpg',
        alt: 'Chaqueta Bomber',
        fallbackTitle: 'Chaqueta Bomber Gabardina',
        fallbackBrand: 'WECOM Studio',
      })
    );

    const img = el.querySelector('img') as HTMLImageElement | null;
    expect(img).not.toBeNull();
    expect(img?.getAttribute('loading')).toBe('lazy');
    expect(img?.getAttribute('decoding')).toBe('async');
    expect(img?.getAttribute('referrerpolicy')).toBe('no-referrer');

    act(() => {
      img?.dispatchEvent(new Event('error'));
    });

    expect(el.querySelector('img')).toBeNull();
    const fallbackBox = el.querySelector('[role="img"]');
    expect(fallbackBox).not.toBeNull();
    expect(fallbackBox?.className).toContain('bg-[#F4F4F1]');
    expect(fallbackBox?.textContent).toContain('WECOM Studio');
    expect(fallbackBox?.textContent).toContain('Chaqueta Bomber Gabardina');
  });
});
