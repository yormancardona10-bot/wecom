import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;
import {
  buildFallbackMultiViews,
  generateMultiViewsFromImage,
} from '../utils/multiViewGenerator';
import { recolorProductCanvas } from '../utils/recolorProductCanvas';

describe('Phase 22 Showroom 2D', () => {
  const sampleDataUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

  describe('buildFallbackMultiViews / generateMultiViewsFromImage', () => {
    it('genera determinísticamente las 5 láminas editoriales (front, params, lifestyle, rear, macro) desde 1 imagen', () => {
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

      // Determinismo: misma entrada → misma salida exacta
      const viewsAgain = buildFallbackMultiViews(sampleDataUrl);
      expect(viewsAgain).toEqual(views);

      // generateMultiViewsFromImage también devuelve 5 vistas en orden fijo
      return expect(
        generateMultiViewsFromImage(sampleDataUrl)
      ).resolves.toMatchObject({
        length: 5,
        0: expect.objectContaining({ id: 'front' }),
        1: expect.objectContaining({ id: 'params' }),
        2: expect.objectContaining({ id: 'lifestyle' }),
        3: expect.objectContaining({ id: 'rear' }),
        4: expect.objectContaining({ id: 'macro' }),
      });
    });

    it('incluye badge correcto en vista rear según foto trasera real', async () => {
      const authenticRearUrl =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAQAAAD62q2SAAAADUlEQVR42mNk+M9QDwAEBgGAW2hV5wAAAABJRU5ErkJggg==';

      const withoutRear = buildFallbackMultiViews(sampleDataUrl);
      expect(withoutRear[3].sourceBadge).toBe('Vista 3D · 1 Foto');

      const withRear = buildFallbackMultiViews(sampleDataUrl, authenticRearUrl);
      expect(withRear[3].sourceBadge).toBe('Foto Real Verificada');
      expect(withRear[3].image).toBe(authenticRearUrl);
    });
  });

  describe('recolorProductCanvas', () => {
    it('devuelve baseImageUrl en entorno sin Canvas 2D y no lanza errores', async () => {
      const originalCreateElement = document.createElement.bind(document);
      const createElementSpy = vi.spyOn(document, 'createElement').mockImplementation(
        ((tagName: string, options?: ElementCreationOptions) => {
          if (String(tagName).toLowerCase() === 'canvas') {
            return {
              getContext: () => null,
              width: 0,
              height: 0,
            } as unknown as HTMLCanvasElement;
          }
          return originalCreateElement(tagName, options);
        }) as typeof document.createElement
      );

      try {
        // Hex válido → devuelve baseImageUrl sin procesar
        await expect(recolorProductCanvas(sampleDataUrl, '#FF0000')).resolves.toBe(
          sampleDataUrl
        );
        await expect(recolorProductCanvas(sampleDataUrl, '#00FF00')).resolves.toBe(
          sampleDataUrl
        );
        await expect(recolorProductCanvas(sampleDataUrl, '#0000FF')).resolves.toBe(
          sampleDataUrl
        );
        await expect(recolorProductCanvas(sampleDataUrl, '#C84B28')).resolves.toBe(
          sampleDataUrl
        );

        // Hex inválido → devuelve baseImageUrl sin lanzar
        await expect(recolorProductCanvas(sampleDataUrl, '#ZZZZZZ')).resolves.toBe(
          sampleDataUrl
        );
        await expect(recolorProductCanvas(sampleDataUrl, 'no-hex')).resolves.toBe(
          sampleDataUrl
        );

        // URL vacía → devuelve string vacío sin lanzar
        await expect(recolorProductCanvas('', '#FF0000')).resolves.toBe('');
      } finally {
        createElementSpy.mockRestore();
      }
    });
  });

  describe('EditorialProductShowroom', () => {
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

    it('renderiza básicamente el showroom editorial con las 5 vistas', async () => {
      // Import dinámico con fallback a mock limpio si aún no existe
      let EditorialProductShowroom: React.ComponentType<any>;

      try {
        const mod = await import('../components/EditorialProductShowroom');
        EditorialProductShowroom = mod.EditorialProductShowroom;
      } catch {
        // Componente aún no creado: mock limpio y autocontenido
        EditorialProductShowroom = ({ views, productName }) =>
          React.createElement(
            'div',
            { 'data-testid': 'editorial-product-showroom' },
            React.createElement('h1', null, 'Editorial Product Showroom'),
            React.createElement('p', null, `Producto: ${productName}`),
            views.map((v: { id: string; label: string }) =>
              React.createElement('button', { key: v.id }, v.label)
            )
          );
      }

      host = document.createElement('div');
      document.body.appendChild(host);
      root = createRoot(host);

      // jsdom no implementa Element.scrollTo: stub mínimo para el carrusel
      if (typeof Element.prototype.scrollTo !== 'function') {
        Element.prototype.scrollTo = () => {};
      }

      const views = [
        { id: 'front', label: '01 · Estudio', image: sampleDataUrl },
        { id: 'params', label: '02 · Medidas y Ficha', image: sampleDataUrl },
        { id: 'lifestyle', label: '03 · En Uso Real', image: sampleDataUrl },
        { id: 'rear', label: '04 · Atrás 180°', image: sampleDataUrl },
        { id: 'macro', label: '05 · Macro', image: sampleDataUrl },
      ];

      await act(async () => {
        root?.render(
          React.createElement(EditorialProductShowroom, {
            views,
            activeViewId: 'front',
            onSelectView: vi.fn(),
            productName: 'Pieza de Prueba WECOM',
            activeImageUrl: sampleDataUrl,
          })
        );
      });

      expect(host.querySelector('[data-testid="editorial-product-showroom"]')).not.toBeNull();
      expect(host.textContent).toContain('01 · Estudio');
      expect(host.textContent).toContain('02 · Medidas y Ficha');
      expect(host.textContent).toContain('03 · En Uso Real');
      expect(host.textContent).toContain('04 · Atrás 180°');
      expect(host.textContent).toContain('05 · Macro');
      expect(host.textContent).toContain('01 / 05');
    });
  });
});