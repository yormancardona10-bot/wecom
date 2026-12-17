import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ProductStage3D from '../../components/ProductStage3D';
import { SellerPublishModal } from '../../components/SellerPublishModal';
import { PRODUCTS } from '../../data/catalog';
import {
  buildFallbackMultiViews,
  computeHeuristicDepthMapFromImage,
  computeHeuristicDepthMapFromPixels,
  findMacroHotspotCenter,
  formatCopInputDisplay,
  generateMultiViewsFromImage,
  nameColorInSpanish,
  parseCopInputValue,
  PRODUCT_TRUTH_REAR_HINT,
  validateSellerPricing,
} from '../multiViewGenerator';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('Fase 17 & 19A: Generador Multi-Vista (Product Truth), Profundidad 2.5D y Publicador', () => {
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

  it('desbloquea las 5 vistas (incluyendo Atrás 180°) desde 1 foto y mejora el badge al subir foto trasera real', async () => {
    const sampleDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
    const authenticRearUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAQAAAD62q2SAAAADUlEQVR42mNk+M9QDwAEBgGAW2hV5wAAAABJRU5ErkJggg==';

    const fallbackOnePhoto = buildFallbackMultiViews(sampleDataUrl);
    expect(fallbackOnePhoto).toHaveLength(5);
    expect(fallbackOnePhoto.map((v) => v.id)).toEqual([
      'front',
      'params',
      'lifestyle',
      'rear',
      'macro',
    ]);
    expect(fallbackOnePhoto[3].sourceBadge).toBe('Vista 3D · 1 Foto');
    expect(fallbackOnePhoto[1].label).toContain('Medidas y Ficha');
    expect(fallbackOnePhoto[2].label).toContain('En Uso Real');

    const viewsOnePhoto = await generateMultiViewsFromImage(sampleDataUrl);
    expect(viewsOnePhoto).toHaveLength(5);
    expect(viewsOnePhoto.some((v) => v.id === 'rear')).toBe(true);
    expect(viewsOnePhoto[3].sourceBadge).toBe('Vista 3D · 1 Foto');

    const viewsWithRear = await generateMultiViewsFromImage(
      sampleDataUrl,
      authenticRearUrl
    );
    expect(viewsWithRear).toHaveLength(5);
    expect(viewsWithRear.map((v) => v.id)).toEqual([
      'front',
      'params',
      'lifestyle',
      'rear',
      'macro',
    ]);
    expect(viewsWithRear[3].label).toContain('Atrás 180°');
    expect(viewsWithRear[3].sourceBadge).toBe('Foto Real Verificada');

    // Buffer RGBA sintético 24x24 con sujeto de bordes nítidos
    const w = 24;
    const h = 24;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const isSubject = x >= 8 && x <= 16 && y >= 8 && y <= 16;
        const stripe = isSubject && (x + y) % 2 === 0 ? 235 : 40;
        rgba[idx] = stripe;
        rgba[idx + 1] = stripe;
        rgba[idx + 2] = stripe;
        rgba[idx + 3] = 255;
      }
    }

    const depth = computeHeuristicDepthMapFromPixels(rgba, w, h);
    expect(depth.source).toBe('heuristic');
    expect(depth.width).toBe(w);
    expect(depth.height).toBe(h);
    expect(depth.values).toHaveLength(w * h);

    const centerVal = depth.values[12 * w + 12];
    const cornerVal = depth.values[0];
    expect(centerVal).toBeGreaterThan(cornerVal);
    expect(Math.max(...depth.values)).toBeLessThanOrEqual(255);
    expect(Math.min(...depth.values)).toBeGreaterThanOrEqual(0);

    const hotspot = findMacroHotspotCenter(rgba, w, h);
    expect(hotspot.cx).toBeGreaterThan(0.2);
    expect(hotspot.cx).toBeLessThan(0.85);
    expect(hotspot.cy).toBeGreaterThan(0.2);
    expect(hotspot.cy).toBeLessThan(0.85);

    const imgDepth = await computeHeuristicDepthMapFromImage(sampleDataUrl);
    expect(imgDepth.values.length).toBe(48 * 48);
  });

  it('mapea colores hexadecimales a nombres en español y valida precios COP', () => {
    expect(nameColorInSpanish('#3B82F6')).toBe('Azul Cobalto');
    expect(nameColorInSpanish('#C84B28')).toContain('Terracota');
    expect(nameColorInSpanish('#111111')).toBe('Negro Obsidiana');
    expect(nameColorInSpanish('#F5F1E8')).toBe('Blanco Marfil');
    expect(nameColorInSpanish('#3B82F6')).not.toContain('#');

    expect(formatCopInputDisplay('89900')).toBe('89.900');
    expect(parseCopInputValue('$89.900 COP')).toBe(89900);

    const lowPrice = validateSellerPricing(3000, 10000);
    expect(lowPrice.valid).toBe(false);
    expect(lowPrice.error).toContain('$5.000');

    const invalidList = validateSellerPricing(90000, 80000);
    expect(invalidList.valid).toBe(false);
    expect(invalidList.error).toContain('mayor al precio');

    const equalList = validateSellerPricing(90000, 90000);
    expect(equalList.valid).toBe(false);

    const validResult = validateSellerPricing(89900, 129900);
    expect(validResult.valid).toBe(true);
    expect(validResult.error).toBeNull();
    expect(validResult.discountPercent).toBe(31);
    expect(validResult.savingsCop).toBe(40000);
    expect(validResult.netEscrowCop).toBe(89900);
  });

  it('renderiza SellerPublishModal en 2 pasos con aviso de Product Truth en Atrás, cámara guiada, subida .glb y paso de precio', () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root?.render(
        React.createElement(
          LazyMotion,
          { features: domAnimation },
          React.createElement(
            MotionConfig,
            { reducedMotion: 'user' },
            React.createElement(SellerPublishModal, {
              isOpen: true,
              onPublished: vi.fn(),
              onClose: vi.fn(),
            })
          )
        )
      );
    });

    const step1Text = host.textContent ?? '';
    expect(step1Text).toContain('Publicar nueva pieza');
    expect(step1Text).toContain('Privacidad activa: metadatos GPS eliminados');
    expect(step1Text).toContain('Paso 1 de 2 · Fotos y Puntos de Vista');
    expect(step1Text).toContain('Tomar foto');
    expect(step1Text).toContain('Foto trasera');
    expect(step1Text).toContain('Modelo .glb');
    expect(step1Text).toContain(PRODUCT_TRUTH_REAR_HINT);
    expect(step1Text).not.toContain('SNAP-TO-LIST');
    expect(step1Text).not.toContain('P25');
    expect(step1Text).toContain('Vista catálogo (reposo)');

    const nextBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Continuar a Nombre y Precio')
    );
    expect(nextBtn).toBeDefined();

    act(() => {
      nextBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const step2Text = host.textContent ?? '';
    expect(step2Text).toContain('Venta Rápida');
    expect(step2Text).toContain('Precio Recomendado');
    expect(step2Text).toContain('Edición Premium');
    expect(step2Text).toContain('protegidos por Escrow al entregar');
    expect(step2Text).toContain('Publicar en WECOM ahora');
  });

  it('habilita Atrás · 180° y los 3 pines del reverso en ProductStage3D desde 1 sola foto y muestra badge verificado con foto trasera Pro', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const productWithoutRear = {
      ...PRODUCTS[0],
      model3dUrl: undefined,
      galleryViews: undefined,
    };

    await act(async () => {
      root?.render(
        React.createElement(ProductStage3D, {
          product: productWithoutRear,
          activeVariant: productWithoutRear.variants[0],
          lightingMode: 'day',
          sizeScaleClass: '',
        })
      );
    });

    expect(host.textContent).toContain('Vista 3D · 1 Foto');

    const onePhotoRearBtn = Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Atrás'
    );
    expect(onePhotoRearBtn).toBeDefined();
    expect(onePhotoRearBtn?.disabled).toBe(false);

    await act(async () => {
      onePhotoRearBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(host.textContent).toContain('Estudio 3D · Vista Atrás');
    expect(host.textContent).toContain('Garantía WECOM 30 días');

    const productWithAuthenticRear = {
      ...productWithoutRear,
      galleryViews: [
        {
          id: 'rear' as const,
          label: '04 · Atrás 180°',
          image: 'https://cdn.example.com/rear-real.jpg',
        },
      ],
    };

    await act(async () => {
      root?.render(
        React.createElement(ProductStage3D, {
          product: productWithAuthenticRear,
          activeVariant: productWithAuthenticRear.variants[0],
          lightingMode: 'day',
          sizeScaleClass: '',
        })
      );
    });

    expect(host.textContent).toContain('Foto Real Verificada');
  });
});
