import 'fake-indexeddb/auto';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CategoryImmersionView } from '../components/CategoryImmersionView';
import { ProductTruthComparator } from '../components/ProductTruthComparator';
import { PromoStudioModal } from '../components/PromoStudioModal';
import { CATEGORIES, PRODUCTS } from '../data/catalog';
import {
  dbRecordToProduct,
  productToDbRecord,
  restoreBaseCatalog24,
  saveProductPromoVideo,
  wecomDb,
} from '../db/wecomDb';
import type { Product } from '../types/store';
import {
  AI_VIDEO_GATEWAYS,
  AI_VIDEO_MODELS,
  buildAiVideoGatewayPayload,
  buildAiVideoPrompt,
  buildSkuReferenceBundle,
  evaluateSkuFidelity,
  generateAiVideo,
  isAiVideoSimulationMode,
  isPlayableVideoUrl,
  REQUIRED_SKU_VIEWS,
  resolveAiVideoGatewayUrl,
} from '../utils/aiVideoProviders';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function wrapMotion(node: React.ReactNode) {
  return React.createElement(
    LazyMotion,
    { features: domAnimation },
    React.createElement(MotionConfig, { reducedMotion: 'user' }, node)
  );
}

describe('Fase 21: Estudio de Video IA Cinematográfico y Comparador Visual', () => {
  let host: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(async () => {
    await restoreBaseCatalog24();
  });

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
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function render(node: React.ReactNode) {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root?.render(node);
    });
  }

  it('registra los 3 motores (Kling 3.0, Veo 3.1, Seedance 2.0) y los 4 gateways con detección de simulación offline', () => {
    expect(AI_VIDEO_MODELS.map((m) => m.id)).toEqual([
      'kling-3.0',
      'veo-3.1',
      'seedance-2.0',
    ]);
    expect(AI_VIDEO_MODELS.map((m) => m.scenario)).toEqual([
      'Órbita 360°',
      'Escena de Uso + Audio Nativo',
      'Anuncio Multi-Toma 9:16',
    ]);
    expect(AI_VIDEO_MODELS.find((m) => m.id === 'veo-3.1')?.nativeAudio).toBe(
      true
    );

    expect(AI_VIDEO_GATEWAYS.map((g) => g.id)).toEqual([
      'fal',
      'replicate',
      'runway',
      'higgsfield',
    ]);

    expect(resolveAiVideoGatewayUrl('')).toBe('');
    expect(isAiVideoSimulationMode('')).toBe(true);
    expect(resolveAiVideoGatewayUrl('https://video.gateway.test/api')).toBe(
      'https://video.gateway.test/api'
    );
    expect(isAiVideoSimulationMode('https://video.gateway.test/api')).toBe(
      false
    );
    expect(isPlayableVideoUrl('https://cdn.wecom.test/promo.mp4')).toBe(true);
    expect(isPlayableVideoUrl('data:image/png;base64,abc')).toBe(false);
  });

  it('garantiza Image-to-Video obligatorio con las 4 vistas del SKU (front, left-34, rear, macro) y prompt con precio COP', () => {
    const product = PRODUCTS[0];
    const frames = buildSkuReferenceBundle(product);

    expect(frames.map((f) => f.view)).toEqual(REQUIRED_SKU_VIEWS);
    expect(frames).toHaveLength(4);
    expect(frames.every((f) => f.mandatory && Boolean(f.image))).toBe(true);

    const fidelity = evaluateSkuFidelity(frames);
    expect(fidelity.mandatoryImageToVideo).toBe(true);
    expect(fidelity.requiredViews).toEqual([
      'front',
      'left-34',
      'rear',
      'macro',
    ]);
    expect(fidelity.missingViews).toEqual([]);
    expect(fidelity.maxIdentityDrift).toBeLessThanOrEqual(0.05);

    const prompt = buildAiVideoPrompt('veo-3.1', product, frames);
    expect(prompt).toContain('Image-to-Video obligatorio');
    expect(prompt).toContain(`${product.price}`);
    expect(prompt).toContain('COP');
    expect(prompt).toContain('front');
    expect(prompt).toContain('left-34');
    expect(prompt).toContain('rear');
    expect(prompt).toContain('macro');
    expect(prompt.toLowerCase()).toContain('audio nativo');

    const payload = buildAiVideoGatewayPayload(
      { product, model: 'seedance-2.0', gateway: 'replicate', takeSeed: 3 },
      frames,
      prompt
    ) as Record<string, unknown>;

    expect(payload.mode).toBe('image-to-video');
    expect(payload.engine).toBe('seedance-2.0');
    expect(payload.gateway).toBe('replicate');
    expect(payload.takeSeed).toBe(3);
    expect(Object.keys(payload.referenceImages as object)).toEqual([
      'front',
      'left-34',
      'rear',
      'macro',
    ]);
  });

  it('genera en modo simulación local offline para los 3 motores sin VITE_AI_VIDEO_GATEWAY_URL', async () => {
    const product = PRODUCTS[0];

    for (const engine of AI_VIDEO_MODELS) {
      const result = await generateAiVideo({
        product,
        model: engine.id,
        gateway: 'fal',
        takeSeed: 2,
      });

      expect(result.ok).toBe(true);
      expect(result.mode).toBe('simulation');
      expect(result.model).toBe(engine.id);
      expect(result.gateway).toBe('fal');
      expect(result.takeSeed).toBe(2);
      expect(result.posterUrl).toBe(product.image);
      expect(result.videoUrl).toBeTruthy();
      expect(result.prompt).toContain(engine.scenario);
      expect(result.skuFidelity.providedViews).toEqual([
        'front',
        'left-34',
        'rear',
        'macro',
      ]);
      expect(result.message).toContain('Simulación local offline');
      expect(Object.keys(result.referenceImages)).toEqual([
        'front',
        'left-34',
        'rear',
        'macro',
      ]);
    }
  });

  it('envía el payload Image-to-Video al gateway configurado y devuelve la URL de video', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => 'application/json' },
      json: async () => ({ videoUrl: 'https://cdn.example.com/take.webm' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateAiVideo({
      product: PRODUCTS[2],
      model: 'kling-3.0',
      gateway: 'runway',
      gatewayUrl: 'https://video.gateway.test/api',
      takeSeed: 4,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://video.gateway.test/api');
    const sent = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(sent.mode).toBe('image-to-video');
    expect(sent.gateway).toBe('runway');
    expect(Object.keys(sent.referenceImages as object)).toEqual([
      'front',
      'left-34',
      'rear',
      'macro',
    ]);
    expect(result.ok).toBe(true);
    expect(result.mode).toBe('gateway');
    expect(result.videoUrl).toBe('https://cdn.example.com/take.webm');
    expect(result.mediaKind).toBe('video');
  });

  it('ProductTruthComparator exige los 3 checks para habilitar publicación y permite regenerar toma', async () => {
    const product = PRODUCTS[0];
    const result = await generateAiVideo({
      product,
      model: 'kling-3.0',
      takeSeed: 1,
    });
    const onRegenerate = vi.fn();
    const onApprove = vi.fn();

    await render(
      React.createElement(ProductTruthComparator, {
        product,
        result,
        generating: false,
        onRegenerate,
        onApprove,
      })
    );

    const text = host?.textContent ?? '';
    expect(text).toContain('Referencia Real');
    expect(text).toContain('Resultado Generado');
    expect(text).toContain('Silueta y proporciones fieles');
    expect(text).toContain('Color y marca intactos');
    expect(text).toContain('Precio en COP correcto');
    expect(text).toContain('Regenerar toma');
    expect(host?.querySelector('video')).not.toBeNull();

    const findButton = (label: string) =>
      Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
        b.textContent?.includes(label)
      ) as HTMLButtonElement | undefined;

    const regenerateBtn = findButton('Regenerar toma');
    expect(regenerateBtn).toBeDefined();
    await act(async () => {
      regenerateBtn?.click();
    });
    expect(onRegenerate).toHaveBeenCalledTimes(1);

    const approveBtn = findButton('Aprobar y publicar video en ficha');
    expect(approveBtn).toBeDefined();
    expect(approveBtn?.disabled).toBe(true);

    const checkboxes = Array.from(
      host?.querySelectorAll('input[type="checkbox"]') ?? []
    ) as HTMLInputElement[];
    expect(checkboxes).toHaveLength(3);

    await act(async () => {
      checkboxes[0].click();
      checkboxes[1].click();
    });
    expect(approveBtn?.disabled).toBe(true);

    await act(async () => {
      checkboxes[2].click();
    });
    expect(approveBtn?.disabled).toBe(false);

    await act(async () => {
      approveBtn?.click();
      await Promise.resolve();
    });
    expect(onApprove).toHaveBeenCalledWith({
      productId: product.id,
      promoVideoUrl: result.videoUrl,
      promoVideoProvider: 'kling-3.0',
    });
  });

  it('persiste promoVideoUrl y promoVideoProvider en Dexie y los expone en la ficha', async () => {
    const product = PRODUCTS[0];
    const saved = await saveProductPromoVideo(
      product,
      'https://cdn.example.com/wecom-promo.mp4',
      'veo-3.1'
    );

    expect(saved.promoVideoUrl).toBe('https://cdn.example.com/wecom-promo.mp4');
    expect(saved.promoVideoProvider).toBe('veo-3.1');

    const record = await wecomDb.products.get(product.id);
    expect(record?.promoVideoUrl).toBe(
      'https://cdn.example.com/wecom-promo.mp4'
    );
    expect(record?.promoVideoProvider).toBe('veo-3.1');

    const roundtrip = dbRecordToProduct(productToDbRecord(saved));
    expect(roundtrip.promoVideoUrl).toBe(
      'https://cdn.example.com/wecom-promo.mp4'
    );
    expect(roundtrip.promoVideoProvider).toBe('veo-3.1');

    const productWithPromo: Product = {
      ...product,
      promoVideoUrl: 'https://cdn.example.com/wecom-promo.mp4',
      promoVideoProvider: 'veo-3.1',
    };

    await render(
      wrapMotion(
        React.createElement(CategoryImmersionView, {
          categoryId: CATEGORIES[0].id,
          initialProductId: productWithPromo.id,
          catalogProducts: [productWithPromo],
          wishlist: [],
          getRemainingStock: () => 5,
          onBack: vi.fn(),
          onAddToCart: vi.fn(),
          onToggleWishlist: vi.fn(),
          onOpenCart: vi.fn(),
        })
      )
    );

    // Las 5 vistas editoriales claras siguen intactas
    expect(host?.textContent).toContain('Puntos de vista (5)');
    expect(host?.textContent).toContain('Video IA · Veo 3.1');

    const video = host?.querySelector('video') as HTMLVideoElement | null;
    expect(video).not.toBeNull();
    expect(video?.getAttribute('src')).toBe(
      'https://cdn.example.com/wecom-promo.mp4'
    );
    expect(video?.loop).toBe(true);
    expect(video?.muted).toBe(true);
    expect(video?.autoplay).toBe(true);
    expect(video?.hasAttribute('playsinline')).toBe(true);

    const soundBtn = Array.from(host?.querySelectorAll('button') ?? []).find(
      (b) => b.getAttribute('aria-label') === 'Activar sonido del video'
    );
    expect(soundBtn).toBeDefined();

    await act(async () => {
      soundBtn?.click();
    });
    expect(video?.muted).toBe(false);
    expect(
      Array.from(host?.querySelectorAll('button') ?? []).some(
        (b) => b.getAttribute('aria-label') === 'Silenciar video'
      )
    ).toBe(true);
  });

  it('PromoStudioModal muestra la pestaña Video IA Estudio con motores, gateways, 4 vistas SKU y comparador', async () => {
    await render(
      React.createElement(PromoStudioModal, {
        isOpen: true,
        product: PRODUCTS[1],
        onClose: vi.fn(),
      })
    );

    const tab = Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Video IA Estudio')
    );
    expect(tab).toBeDefined();

    await act(async () => {
      tab?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
      await Promise.resolve();
    });

    const text = host?.textContent ?? '';
    expect(text).toContain('Router Multi-Modelo Image-to-Video');
    expect(text).toContain('Kling 3.0');
    expect(text).toContain('Órbita 360°');
    expect(text).toContain('Veo 3.1');
    expect(text).toContain('Escena de Uso + Audio Nativo');
    expect(text).toContain('Seedance 2.0');
    expect(text).toContain('Anuncio Multi-Toma 9:16');
    expect(text).toContain('fal.ai');
    expect(text).toContain('Replicate');
    expect(text).toContain('Runway');
    expect(text).toContain('Higgsfield');
    expect(text).toContain('Image-to-Video obligatorio');
    expect(text).toContain('Modo simulación local offline');
    expect(text).toContain('Referencia Real');
    expect(text).toContain('Resultado Generado');
    expect(text).toContain('Regenerar toma');

    const veoBtn = Array.from(host?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Escena de Uso + Audio Nativo')
    );
    expect(veoBtn?.getAttribute('aria-pressed')).toBe('false');
    await act(async () => {
      veoBtn?.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
      await Promise.resolve();
    });
    expect(veoBtn?.getAttribute('aria-pressed')).toBe('true');
  });
});
