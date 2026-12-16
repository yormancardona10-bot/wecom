import React, { act } from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EditorialProductShowroom } from '../components/EditorialProductShowroom';
import { applyProductRecolorPixels } from '../utils/recolorProductCanvas';

const ROOT = process.cwd();

function readSrc(relPath: string): string {
  return readFileSync(resolve(ROOT, relPath), 'utf8');
}

describe('Phase 26 · Cierre integral de brechas de la orquesta', () => {
  const sampleDataUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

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

  it('EditorialProductShowroom no colapsa cuando views llega vacío y usa activeImageUrl como respaldo', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    if (typeof Element.prototype.scrollTo !== 'function') {
      Element.prototype.scrollTo = () => {};
    }

    await act(async () => {
      root?.render(
        React.createElement(EditorialProductShowroom, {
          views: [],
          activeViewId: 'front',
          onSelectView: vi.fn(),
          productName: 'Bolso Editorial Prueba',
          activeImageUrl: sampleDataUrl,
        })
      );
    });

    const slides = host.querySelectorAll('[aria-roledescription="slide"]');
    expect(slides.length).toBe(1);
    expect(host.textContent).toContain('01 / 01');
  });

  it('applyProductRecolorPixels eleva tonos neutros oscuros/medios a Arena Studio (#EAE3D5) y protege el papel de fondo', () => {
    // 3 píxeles: [0] sujeto neutro oscuro (52,52,52), [1] sujeto neutro medio (120,120,120), [2] papel crema fondo (245,241,232)
    const pixels = new Uint8ClampedArray([
      52, 52, 52, 255,
      120, 120, 120, 255,
      245, 241, 232, 255,
    ]);
    const arenaRgb: [number, number, number] = [234, 227, 213];

    applyProductRecolorPixels(pixels, arenaRgb);

    // Píxel oscuro neutral se eleva hacia tono cálido claro (R > B y brillo > 130)
    expect(pixels[0]).toBeGreaterThan(130);
    expect(pixels[0]).toBeGreaterThan(pixels[2]);

    // Píxel medio neutral también recibe tinte cálido y queda más claro que el oscuro (preserva volumen)
    expect(pixels[4]).toBeGreaterThan(pixels[0]);
    expect(pixels[4]).toBeGreaterThan(pixels[6]);

    // Papel de fondo permanece intacto
    expect(pixels[8]).toBe(245);
    expect(pixels[9]).toBe(241);
    expect(pixels[10]).toBe(232);
  });

  it('LiveSocialProofToast habilita clics en el botón del producto con pointer-events-auto', () => {
    const src = readSrc('src/components/LiveSocialProofToast.tsx');
    expect(src).toMatch(
      /onClick=\{\(\) => onSelectEvent\(current\.categoryId, current\.productId\)\}[\s\S]*?pointer-events-auto/
    );
  });

  it('CategoryImmersionView propaga displayedImage a Relieve 2.5D y ofrece Comparar Macro', () => {
    const src = readSrc('src/components/CategoryImmersionView.tsx');
    expect(src).toMatch(/<InteractiveDepth25DView[\s\S]*?imageSrc=\{displayedImage\}/);
    expect(src).toContain('category-macro-comparator');
    expect(src).toContain('Comparar Macro');
    expect(src).not.toMatch(/sku-promo-animatic[\s\S]*?animate-pulse/);
  });

  it('SellerPublishModal genera vistas base al pulsar Ambientar en escena real aunque generatedViews esté vacío', () => {
    const src = readSrc('src/components/SellerPublishModal.tsx');
    expect(src).toMatch(
      /handleAmbientInRealScene[\s\S]*?generatedViews\.length > 0[\s\S]*?generateMultiViewsFromImage/
    );
    expect(src).toMatch(/setSelectedViewIdx\(lifestyleIdx\)/);
    expect(src).not.toContain('const stageOverlay =');
  });

  it('elimina backdrop-blur sobre WebGL en SpinWheel3D/CouponCatch3D y pulsos decorativos en UI', () => {
    const wheelSrc = readSrc('src/components/games3d/SpinWheel3D.tsx');
    const catchSrc = readSrc('src/components/games3d/CouponCatch3D.tsx');
    const railSrc = readSrc('src/components/SlimRail.tsx');
    const streakSrc = readSrc('src/components/DailyStreakWidget.tsx');
    const comparatorSrc = readSrc('src/components/ProductTruthComparator.tsx');

    expect(wheelSrc).not.toContain('backdrop-blur');
    expect(catchSrc).not.toContain('backdrop-blur');
    expect(railSrc).not.toContain('animate-pulse');
    expect(streakSrc).not.toContain('animate-pulse');
    expect(comparatorSrc).not.toContain('animate-pulse');
    expect(streakSrc).toContain('RACHA15 (15%)');
    expect(streakSrc).toContain('RACHA30 (30%)');
  });
});
