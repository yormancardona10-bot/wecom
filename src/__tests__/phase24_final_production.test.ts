import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { recolorProductCanvas } from '../utils/recolorProductCanvas';
import {
  buildFallbackMultiViews,
  generateMultiViewsFromImage,
} from '../utils/multiViewGenerator';

describe('Phase 24 Final Production', () => {
  describe('(a) SEO/producción: index.html + public/404.html', () => {
    it('index.html contiene meta tags Open Graph, canonical y JSON-LD con moneda COP', () => {
      const indexPath = path.resolve(process.cwd(), 'index.html');
      const html = fs.readFileSync(indexPath, 'utf8');

      // Canonical
      expect(html).toContain('rel="canonical"');
      expect(html).toContain('href="https://yormancardona10-bot.github.io/wecom/"');

      // Open Graph básicos
      expect(html).toContain('property="og:title"');
      expect(html).toContain('property="og:description"');
      expect(html).toContain('property="og:type"');
      expect(html).toContain('property="og:url"');
      expect(html).toContain('property="og:image"');
      expect(html).toContain('property="og:site_name"');
      expect(html).toContain('property="og:locale" content="es_CO"');

      // Twitter cards (complemento social)
      expect(html).toContain('name="twitter:card"');
      expect(html).toContain('name="twitter:image"');

      // JSON-LD estructurado y moneda COP
      expect(html).toContain('type="application/ld+json"');
      expect(html).toContain('"@type": "OnlineStore"');
      expect(html).toContain('"priceCurrency": "COP"');
      expect(html).toContain('"currenciesAccepted": "COP"');
    });

    it('public/404.html existe para fallback SPA en producción', () => {
      const notFoundPath = path.resolve(process.cwd(), 'public/404.html');
      expect(fs.existsSync(notFoundPath)).toBe(true);

      const content = fs.readFileSync(notFoundPath, 'utf8');
      // Debe ser un documento HTML válido (fallback de ruta)
      expect(content.toLowerCase()).toContain('<!doctype html');
      expect(content).toContain('wecom');
    });
  });

  describe('(b) recolorProductCanvas: existencia y prueba básica con #EAE3D5', () => {
    const sampleDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

    it('existe como función exportada', () => {
      expect(typeof recolorProductCanvas).toBe('function');
    });

    it('prueba básica con #EAE3D5: resuelve sin lanzar y devuelve string', async () => {
      // En entorno jsdom/canvas limitado puede devolver la imagen original (fallback seguro).
      // El contrato clave: no lanza y retorna una cadena (data URL o la original).
      await expect(recolorProductCanvas(sampleDataUrl, '#EAE3D5')).resolves.toEqual(
        expect.any(String)
      );

      const result = await recolorProductCanvas(sampleDataUrl, '#EAE3D5');
      expect(result.length).toBeGreaterThan(0);
      // Mantiene formato de imagen data URL o la misma fuente original como fallback seguro.
      expect(
        result === sampleDataUrl ||
          result.startsWith('data:image/') ||
          result.startsWith('blob:')
      ).toBe(true);
    });

    it('con #EAE3D5 sobre entrada vacía devuelve string vacío (fallback seguro)', async () => {
      await expect(recolorProductCanvas('', '#EAE3D5')).resolves.toBe('');
    });
  });

  describe('(c) multiView: existencia y soporte de opción de variante activa', () => {
    const sampleDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

    it('buildFallbackMultiViews existe y genera 5 vistas', () => {
      expect(typeof buildFallbackMultiViews).toBe('function');
      const views = buildFallbackMultiViews(sampleDataUrl);
      expect(views).toHaveLength(5);
      expect(views.map((v) => v.id)).toEqual([
        'front',
        'params',
        'lifestyle',
        'rear',
        'macro',
      ]);
    });

    it('buildFallbackMultiViews acepta opción de variante activa sin romper el fallback', () => {
      // La opción de variante activa se modela como opción de categoría/variante en el arg.
      // El generador debe seguir devolviendo las 5 vistas editoriales determinísticamente.
      const activeVariantOption = {
        categoryId: 'living-objects',
        activeVariantId: 'variant-a',
      } as unknown as Parameters<typeof buildFallbackMultiViews>[2];

      const views = buildFallbackMultiViews(sampleDataUrl, undefined, activeVariantOption);

      expect(views).toHaveLength(5);
      expect(views[0]).toMatchObject({ id: 'front' });
      expect(views[4]).toMatchObject({ id: 'macro' });
    });

    it('generateMultiViewsFromImage existe y resuelve 5 vistas con opción de variante activa', async () => {
      expect(typeof generateMultiViewsFromImage).toBe('function');

      const activeVariantOption = {
        categoryId: 'living-objects',
        activeVariantId: 'variant-a',
      } as unknown as Parameters<typeof generateMultiViewsFromImage>[3];

      const views = await generateMultiViewsFromImage(
        sampleDataUrl,
        undefined,
        'Producto prueba variante',
        activeVariantOption
      );

      expect(views).toHaveLength(5);
      expect(views.map((v) => v.id)).toEqual([
        'front',
        'params',
        'lifestyle',
        'rear',
        'macro',
      ]);
    });

    it('generateMultiViewsFromImage mantiene resultado válido al cambiar la variante activa (misma foto base)', async () => {
      const baseArgs = [sampleDataUrl, undefined, 'Producto variante'] as const;
      const variantAOption = {
        categoryId: 'living-objects',
        activeVariantId: 'variant-a',
      } as unknown as Parameters<typeof generateMultiViewsFromImage>[3];
      const variantBOption = {
        categoryId: 'living-objects',
        activeVariantId: 'variant-b',
      } as unknown as Parameters<typeof generateMultiViewsFromImage>[3];

      const variantA = await generateMultiViewsFromImage(...baseArgs, variantAOption);
      const variantB = await generateMultiViewsFromImage(...baseArgs, variantBOption);

      // Ambas variantes deben producir un set completo de 5 vistas válidas.
      expect(variantA).toHaveLength(5);
      expect(variantB).toHaveLength(5);
      expect(variantA.map((v) => v.id)).toEqual(variantB.map((v) => v.id));
      // La fuente base se preserva en el resultado (no se pierde la imagen).
      expect(variantA[0].image.length).toBeGreaterThan(0);
      expect(variantB[0].image.length).toBeGreaterThan(0);
    });
  });
});
