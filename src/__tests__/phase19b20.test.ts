import fs from 'node:fs';
import path from 'node:path';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PromoStudioModal } from '../components/PromoStudioModal';
import { PRODUCTS } from '../data/catalog';
import {
  buildProceduralStudioGlbBuffer,
  reconstructGlbFromSingleImage,
} from '../utils/ai3dAdapter';
import { buildHeuristicAutoCatalog } from '../utils/autoCataloger';
import {
  buildProductPromoShareUrl,
  buildPromoReelScript,
  detectVideoEncoderSupport,
  resolveSkuDeepLink,
  synthesizePromoAudioPlanar,
} from '../utils/promoAudioSynth';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('Fase 19B & 20: 1 Foto = 360°, Auto-Catalogación, Estudio Publicitario y Deep-Link ?sku', () => {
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

  it('auto-cataloga comercialmente en español limpio desde nombre de archivo o caption, con 3 ganchos y COP', () => {
    const fromFile = buildHeuristicAutoCatalog({
      fileName: 'IMG_4021_SKU-998_lampara_bronce.jpg',
      dominantHex: '#C49A45',
      suggestedCategoryId: 'living-objects',
      catalogProducts: PRODUCTS,
    });

    expect(fromFile.cleanTitle).not.toMatch(/IMG_|SKU-/i);
    expect(fromFile.categoryId).toBe('living-objects');
    expect(fromFile.promoHooks).toHaveLength(3);
    expect(['Oferta Relámpago', 'Top Curaduría', 'Envío Gratis']).toContain(
      fromFile.promoBadge
    );
    expect(fromFile.suggestedPriceCop).toBeGreaterThanOrEqual(9900);
    expect(fromFile.suggestedOriginalCop).toBeGreaterThan(
      fromFile.suggestedPriceCop
    );

    const fromVision = buildHeuristicAutoCatalog({
      caption: 'a pair of wireless black headphones on a studio table',
      dominantHex: '#1A1816',
      catalogProducts: PRODUCTS,
    });
    expect(fromVision.source).toBe('vision-worker');
    expect(fromVision.categoryId).toBe('tech-core');
    expect(fromVision.cleanTitle).toContain('Audífonos');
  });

  it('construye el guion de Reel 8s @ 30FPS, sintetiza audio planar y detecta soporte WebCodecs sin errores', async () => {
    const product = PRODUCTS[0];
    const script = buildPromoReelScript(product);

    expect(script.durationSec).toBe(8);
    expect(script.fps).toBe(30);
    expect(script.beats).toHaveLength(4);
    expect(script.beats[0].startSec).toBe(0);
    expect(script.beats[3].endSec).toBe(8);
    expect(script.beats[0].badgeText).toContain(`-${product.discountPercent}% HOY`);
    expect(script.beats[2].badgeText).toBe('Compra Protegida Escrow');
    expect(script.shareUrl).toBe(
      `https://yormancardona10-bot.github.io/wecom/?sku=${encodeURIComponent(product.id)}`
    );

    const webcodecsCheck = detectVideoEncoderSupport();
    expect(typeof webcodecsCheck.supported).toBe('boolean');

    const audio = await synthesizePromoAudioPlanar(2, 8000);
    expect(audio.channels).toBe(2);
    expect(audio.sampleRate).toBe(8000);
    expect(audio.planarData.length).toBe(2 * 8000 * 2);
  });

  it('resuelve enlaces profundos ?sku=<id> por id o código de producto', () => {
    const target = PRODUCTS[4];
    expect(resolveSkuDeepLink(`?sku=${target.id}`, PRODUCTS)?.id).toBe(
      target.id
    );
    expect(resolveSkuDeepLink(`?foo=1&sku=${target.code}`, PRODUCTS)?.id).toBe(
      target.id
    );
    expect(resolveSkuDeepLink('?sku=no-existe', PRODUCTS)).toBeNull();
    expect(resolveSkuDeepLink('', PRODUCTS)).toBeNull();
  });

  it('genera un buffer .glb binario válido en modo simulación offline (ai3dAdapter)', async () => {
    const sampleDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
    const rawBuf = buildProceduralStudioGlbBuffer('#C84B28');
    expect(new DataView(rawBuf).getUint32(0, true)).toBe(0x46546c67);

    const res = await reconstructGlbFromSingleImage({
      imageDataUrl: sampleDataUrl,
      engine: 'tripo3d-v3.1',
      dominantHex: '#C84B28',
    });
    expect(res.mode).toBe('dry-run');
    expect(res.engine).toBe('tripo3d-v3.1');
    expect(res.glbDataUrl.startsWith('data:model/gltf-binary;base64,')).toBe(
      true
    );
  });

  it('renderiza PromoStudioModal con pestañas Reel MP4 y Flyer QR + URL ?sku=<id>', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const product = PRODUCTS[1];
    await act(async () => {
      root?.render(
        React.createElement(PromoStudioModal, {
          isOpen: true,
          product,
          onClose: vi.fn(),
        })
      );
    });

    expect(host.textContent).toContain('ESTUDIO PUBLICITARIO EN 1 CLIC');
    expect(host.textContent).toContain('Reel MP4 · 8s');
    expect(host.textContent).toContain('Flyer con QR');

    const flyerTab = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Flyer con QR')
    );
    expect(flyerTab).toBeDefined();

    await act(async () => {
      flyerTab?.click();
    });

    const expectedUrl = buildProductPromoShareUrl(product.id);
    expect(host.textContent).toContain(expectedUrl);
  });

  it('mantiene numThreads = 1 y fp32/q8 en autoCatalog.worker.ts sin fp16', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'src/workers/autoCatalog.worker.ts'),
      'utf8'
    );
    expect(src).toContain('env.backends.onnx.wasm.numThreads = 1');
    expect(src).toContain("dtype: 'fp32'");
    expect(src).toContain("dtype: 'q8'");
    expect(src).not.toContain('fp16');
  });
});
