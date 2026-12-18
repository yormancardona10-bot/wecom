import { describe, expect, it, vi } from 'vitest';
import { buildFallbackMultiViews, recolorVariantImage } from '../utils/multiViewGenerator';

describe('Phase 22', () => {
  it('buildFallbackMultiViews devuelve las 5 vistas editoriales por defecto (front, params, lifestyle, rear y macro)', () => {
    const sampleDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

    const views = buildFallbackMultiViews(sampleDataUrl);

    expect(views).toHaveLength(5);
    expect(views.map((v) => v.id)).toEqual([
      'front',
      'params',
      'lifestyle',
      'rear',
      'macro',
    ]);

    expect(views.map((v) => v.label)).toEqual([
      '01 · Estudio',
      '02 · Medidas y Ficha',
      '03 · En Uso Real',
      '04 · Atrás 180°',
      '05 · Macro',
    ]);
  });

  it('recolorVariantImage devuelve la misma URL en entorno sin Canvas 2D y no lanza errores con hex válidos', async () => {
    const sampleDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

    const originalCreateElement = document.createElement.bind(document);
    const createElementSpy = vi.spyOn(document, 'createElement').mockImplementation(((tagName: string, options?: ElementCreationOptions) => {
      if (String(tagName).toLowerCase() === 'canvas') {
        return {
          getContext: () => null,
          width: 0,
          height: 0,
        } as unknown as HTMLCanvasElement;
      }
      return originalCreateElement(tagName, options);
    }) as typeof document.createElement);

    try {
      await expect(recolorVariantImage(sampleDataUrl, '#FF0000')).resolves.toBe(sampleDataUrl);
      await expect(recolorVariantImage(sampleDataUrl, '#00FF00')).resolves.toBe(sampleDataUrl);
      await expect(recolorVariantImage(sampleDataUrl, '#0000FF')).resolves.toBe(sampleDataUrl);
      await expect(recolorVariantImage(sampleDataUrl, '#C84B28')).resolves.toBe(sampleDataUrl);
    } finally {
      createElementSpy.mockRestore();
    }
  });
});
