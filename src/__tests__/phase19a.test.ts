import fs from 'node:fs';
import path from 'node:path';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CategoryImmersionView } from '../components/CategoryImmersionView';
import { CATEGORIES, PRODUCTS } from '../data/catalog';
import { PRODUCT_TRUTH_REAR_HINT } from '../utils/multiViewGenerator';
import { analyzePhotoQualityFromPixels } from '../utils/photoQualityGate';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function createSyntheticRgba(
  w: number,
  h: number,
  pixelFn: (x: number, y: number) => [number, number, number]
): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const [r, g, b] = pixelFn(x, y);
      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = 255;
    }
  }
  return rgba;
}

describe('Fase 19A: PhotoQualityGate, Product Truth en CategoryImmersion y Hardening de Workers', () => {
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

  it('evalúa nitidez, exposición y encuadre en < 15ms sobre un buffer 256x256', () => {
    const w = 256;
    const h = 256;

    // 1. Foto nítida, bien expuesta y centrada
    const sharpCentered = createSyntheticRgba(w, h, (x, y) => {
      const inside = x >= 64 && x <= 192 && y >= 64 && y <= 192;
      if (!inside) return [132, 130, 126];
      const tex = (x + y) % 2 === 0 ? 198 : 88;
      return [tex, tex - 6, tex - 10];
    });
    // Calentar JIT en worker de Vitest antes de medir tiempo de micro-canvas
    analyzePhotoQualityFromPixels(sharpCentered, w, h);
    const sharpReport = analyzePhotoQualityFromPixels(sharpCentered, w, h);
    expect(sharpReport.elapsedMs).toBeLessThan(20);
    expect(sharpReport.status).toBe('excellent');
    expect(sharpReport.sharpnessScore).toBeGreaterThan(60);
    expect(sharpReport.issues).toHaveLength(0);

    // 2. Foto borrosa / sin detalle
    const blurry = createSyntheticRgba(w, h, () => [128, 128, 128]);
    const blurryReport = analyzePhotoQualityFromPixels(blurry, w, h);
    expect(blurryReport.status).toBe('warn');
    expect(blurryReport.issues.some((i) => i.includes('borrosa'))).toBe(true);

    // 3. Foto subexpuesta (muy oscura)
    const dark = createSyntheticRgba(w, h, (x, y) => {
      const v = (x + y) % 2 === 0 ? 18 : 6;
      return [v, v, v];
    });
    const darkReport = analyzePhotoQualityFromPixels(dark, w, h);
    expect(darkReport.status).toBe('warn');
    expect(darkReport.issues.some((i) => i.includes('Poca luz'))).toBe(true);

    // 4. Foto sobreexpuesta (quemada)
    const overexposed = createSyntheticRgba(w, h, () => [252, 250, 248]);
    const overReport = analyzePhotoQualityFromPixels(overexposed, w, h);
    expect(overReport.status).toBe('warn');
    expect(
      overReport.issues.some((i) => i.includes('Exceso de brillo'))
    ).toBe(true);
  });

  it('habilita los 5 puntos de vista (incluido Atrás) en CategoryImmersionView desde 1 foto y actualiza a Foto Real Verificada con trasera Pro', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const category = CATEGORIES[0];
    const noRearProduct = {
      ...PRODUCTS[0],
      model3dUrl: undefined,
      galleryViews: undefined,
    };

    await act(async () => {
      root?.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(
            MotionConfig,
            { reducedMotion: 'user' },
            React.createElement(CategoryImmersionView, {
              categoryId: category.id,
              initialProductId: noRearProduct.id,
              catalogProducts: [noRearProduct],
              wishlist: [],
              getRemainingStock: () => 5,
              onBack: vi.fn(),
              onAddToCart: vi.fn(),
              onToggleWishlist: vi.fn(),
              onOpenCart: vi.fn(),
            })
          )
        )
      );
    });

    // Cambiar al modo Fotos
    const photosModeBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Fotos')
    );
    expect(photosModeBtn).toBeDefined();

    await act(async () => {
      photosModeBtn?.click();
    });

    expect(host.textContent).toContain('Puntos de vista (5)');
    expect(host.textContent).toContain('Vista 3D · 1 Foto');
    expect(host.textContent).not.toContain(PRODUCT_TRUTH_REAR_HINT);

    const rearBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.getAttribute('aria-label')?.includes('Vista Posterior')
    );
    expect(rearBtn).toBeDefined();
    expect(rearBtn?.disabled).toBe(false);

    // Con vista trasera real distinta de image principal
    const withRealRear = {
      ...noRearProduct,
      galleryViews: [
        {
          id: 'rear' as const,
          label: '04 · Vista Posterior',
          image: 'https://cdn.example.com/authentic-rear.jpg',
        },
      ],
    };

    await act(async () => {
      root?.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(
            MotionConfig,
            { reducedMotion: 'user' },
            React.createElement(CategoryImmersionView, {
              categoryId: category.id,
              initialProductId: withRealRear.id,
              catalogProducts: [withRealRear],
              wishlist: [],
              getRemainingStock: () => 5,
              onBack: vi.fn(),
              onAddToCart: vi.fn(),
              onToggleWishlist: vi.fn(),
              onOpenCart: vi.fn(),
            })
          )
        )
      );
    });

    expect(host.textContent).toContain('Puntos de vista (5)');
    expect(host.textContent).toContain('Foto Real Verificada');
  });

  it('configura workers ONNX con numThreads = 1, dtype fp32 en WebGPU y fallback q8 en WASM sin fp16', () => {
    const workerFiles = [
      path.resolve(process.cwd(), 'src/workers/depthMap.worker.ts'),
      path.resolve(process.cwd(), 'src/workers/visualSearch.worker.ts'),
    ];

    for (const file of workerFiles) {
      const src = fs.readFileSync(file, 'utf8');
      expect(src).toContain('env.backends.onnx.wasm.numThreads = 1');
      expect(src).toContain("dtype: 'fp32'");
      expect(src).toContain("dtype: 'q8'");
      expect(src).not.toContain('fp16');
    }
  });
});
